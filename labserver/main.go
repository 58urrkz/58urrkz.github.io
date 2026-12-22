// The lab serves only its own generated data. It never reads portfolio users' data.
package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	_ "github.com/go-sql-driver/mysql"
	"github.com/redis/go-redis/v9"
)

var db *sql.DB
var cache *redis.Client
var slots = make(chan struct{}, 2)
var mu sync.Mutex
var last time.Time

func id() string {
	var b [12]byte
	if _, err := rand.Read(b[:]); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b[:])
}
func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}
func main() {
	var err error
	db, err = sql.Open("mysql", os.Getenv("LAB_DSN"))
	if err != nil {
		log.Fatal("LAB_DSN invalid")
	}
	defer db.Close()
	db.SetMaxOpenConns(16)
	cache = redis.NewClient(&redis.Options{Addr: env("LAB_REDIS", "127.0.0.1:6379"), Password: os.Getenv("LAB_REDIS_PASSWORD"), Protocol: 2, DisableIdentity: true, MaxRetries: -1})
	defer cache.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err = cache.Ping(ctx).Err(); err != nil {
		log.Fatal(err)
	}
	_, err = db.ExecContext(ctx, "CREATE TABLE IF NOT EXISTS yk_lab_seats(run_id CHAR(24), seat INT, owner INT DEFAULT 0, rev INT DEFAULT 0, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(run_id, seat)) ENGINE=InnoDB")
	if err != nil {
		log.Fatal(err)
	}
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Recovery())
	router.GET("/api/ready", func(c *gin.Context) { c.JSON(200, gin.H{"engine": "yk-go"}) })
	api := router.Group("/api", func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		if c.GetHeader("Sec-Fetch-Site") == "cross-site" {
			c.AbortWithStatus(403)
			return
		}
		mu.Lock()
		busy := time.Since(last) < 500*time.Millisecond
		if !busy {
			last = time.Now()
		}
		mu.Unlock()
		if busy {
			c.AbortWithStatus(429)
			return
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			c.AbortWithStatus(429)
			return
		}
		ctx, cancel := context.WithTimeout(c.Request.Context(), 12*time.Second)
		defer cancel()
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	})
	api.GET("/race", race)
	api.GET("/match", match)
	api.GET("/settle", settle)
	dir := env("LAB_WEB", "../dist")
	files := http.FileServer(http.Dir(dir))
	router.NoRoute(func(c *gin.Context) {
		if strings.HasPrefix(c.Request.URL.Path, "/api/") {
			c.Status(404)
			return
		}
		files.ServeHTTP(c.Writer, c.Request)
	})
	srv := &http.Server{Addr: env("LAB_ADDR", "127.0.0.1:8787"), Handler: router, ReadHeaderTimeout: 4 * time.Second, WriteTimeout: 20 * time.Second, IdleTimeout: 30 * time.Second}
	log.Fatal(srv.ListenAndServe())
}

type event struct {
	Buyer   int
	Seat    int
	Outcome string
	Micros  int64
}

func acquire(ctx context.Context, run string, seat, buyer int, mode string) (bool, error) {
	if mode == "redis" {
		key := "yk-lab:" + run + ":" + strconv.Itoa(seat)
		ok, err := cache.SetNX(ctx, key, buyer, 15*time.Second).Result()
		if err != nil || !ok {
			return false, err
		}
		defer func() {
			cache.Eval(ctx, "if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) end return 0", []string{key}, buyer)
		}()
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer tx.Rollback()
	query := "SELECT owner,rev FROM yk_lab_seats WHERE run_id=? AND seat=?"
	if mode == "row" {
		query += " FOR UPDATE"
	}
	var owner, rev int
	if err = tx.QueryRowContext(ctx, query, run, seat).Scan(&owner, &rev); err != nil || owner != 0 {
		return false, err
	}
	res, err := tx.ExecContext(ctx, "UPDATE yk_lab_seats SET owner=?, rev=rev+1 WHERE run_id=? AND seat=? AND rev=? AND owner=0", buyer, run, seat, rev)
	if err != nil {
		return false, err
	}
	count, err := res.RowsAffected()
	if err != nil || count != 1 {
		return false, err
	}
	err = tx.Commit()
	return err == nil, err
}
func race(c *gin.Context) {
	n, _ := strconv.Atoi(c.Query("buyers"))
	s, _ := strconv.Atoi(c.Query("seats"))
	mode := c.Query("mode")
	if n < 1 || n > 100 || s < 1 || s > 20 || (mode != "row" && mode != "version" && mode != "redis") {
		c.Status(400)
		return
	}
	ctx := c.Request.Context()
	run := id()
	if _, err := db.ExecContext(ctx, "DELETE FROM yk_lab_seats WHERE created < NOW()-INTERVAL 1 HOUR"); err != nil {
		c.Status(503)
		return
	}
	defer func() {
		cleanup, done := context.WithTimeout(context.Background(), 3*time.Second)
		defer done()
		db.ExecContext(cleanup, "DELETE FROM yk_lab_seats WHERE run_id=?", run)
	}()
	for i := 1; i <= s; i++ {
		if _, err := db.ExecContext(ctx, "INSERT INTO yk_lab_seats(run_id,seat) VALUES (?,?)", run, i); err != nil {
			c.Status(503)
			return
		}
	}
	c.Header("Content-Type", "text/event-stream")
	c.Header("X-Accel-Buffering", "no")
	start := make(chan struct{})
	events := make(chan event, n)
	for i := 1; i <= n; i++ {
		go func(buyer int) {
			<-start
			began := time.Now()
			seat := (buyer-1)%s + 1
			ok, err := acquire(ctx, run, seat, buyer, mode)
			result := "conflict"
			if err != nil {
				result = "error"
			} else if ok {
				result = "held"
			}
			events <- event{buyer, seat, result, time.Since(began).Microseconds()}
		}(i)
	}
	close(start)
	for i := 0; i < n; i++ {
		select {
		case e := <-events:
			c.SSEvent("request", e)
			c.Writer.Flush()
		case <-ctx.Done():
			return
		}
	}
	var occupied int
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM yk_lab_seats WHERE run_id=? AND owner<>0", run).Scan(&occupied); err != nil {
		c.SSEvent("failed", "read")
		return
	}
	c.SSEvent("done", gin.H{"occupied": occupied})
}
func match(c *gin.Context) {
	prices := strings.Split(c.Query("prices"), ",")
	if len(prices) < 1 || len(prices) > 12 {
		c.Status(400)
		return
	}
	ctx := c.Request.Context()
	key := "yk-lab:book:" + id()
	items := make([]redis.Z, len(prices))
	for i, v := range prices {
		cents, err := strconv.Atoi(v)
		if err != nil || cents < 1 || cents > 9999999 {
			c.Status(400)
			return
		}
		items[i] = redis.Z{Score: float64(cents), Member: fmt.Sprintf("%03d", i+1)}
	}
	_, err := cache.TxPipelined(ctx, func(p redis.Pipeliner) error {
		p.ZAdd(ctx, key, items...)
		p.Expire(ctx, key, 15*time.Second)
		return nil
	})
	if err != nil {
		c.Status(503)
		return
	}
	defer func() { cache.Del(ctx, key) }()
	result, err := cache.Eval(ctx, "local a=redis.call('zrange', KEYS[1],0,0); if #a==1 and redis.call('zrem',KEYS[1],a[1])==1 then return a[1] end", []string{key}).Text()
	if err != nil {
		c.Status(503)
		return
	}
	winner, _ := strconv.Atoi(result)
	c.JSON(200, gin.H{"winner": winner})
}
func settle(c *gin.Context) {
	ctx := c.Request.Context()
	conn, err := db.Conn(ctx)
	if err != nil {
		c.Status(503)
		return
	}
	defer conn.Close()
	if _, err = conn.ExecContext(ctx, "CREATE TEMPORARY TABLE yk_lab_ledger(id INT PRIMARY KEY,held INT,buyer INT,seller INT) ENGINE=InnoDB"); err != nil {
		c.Status(503)
		return
	}
	defer conn.ExecContext(context.Background(), "DROP TEMPORARY TABLE IF EXISTS yk_lab_ledger")
	if _, err = conn.ExecContext(ctx, "INSERT INTO yk_lab_ledger VALUES(1,200,0,0)"); err != nil {
		c.Status(503)
		return
	}
	apply := func(fail bool) (int64, error) {
		tx, err := conn.BeginTx(ctx, nil)
		if err != nil {
			return 0, err
		}
		defer tx.Rollback()
		res, err := tx.ExecContext(ctx, "UPDATE yk_lab_ledger SET held=0,buyer=buyer+120 WHERE id=1 AND held=200")
		if err != nil {
			return 0, err
		}
		n, err := res.RowsAffected()
		if err != nil || n == 0 {
			return 0, err
		}
		if fail {
			return 0, tx.Rollback()
		}
		if _, err = tx.ExecContext(ctx, "UPDATE yk_lab_ledger SET seller=seller+80 WHERE id=1"); err != nil {
			return 0, err
		}
		return 1, tx.Commit()
	}
	mode := c.Query("mode")
	if mode != "rollback" && mode != "repeat" && mode != "normal" {
		c.Status(400)
		return
	}
	count, err := apply(mode == "rollback")
	if err == nil && mode == "repeat" {
		var n int64
		n, err = apply(false)
		count += n
	}
	var h, b, s int
	if err != nil || conn.QueryRowContext(ctx, "SELECT held,buyer,seller FROM yk_lab_ledger").Scan(&h, &b, &s) != nil {
		c.Status(503)
		return
	}
	c.JSON(200, gin.H{"held": h, "buyer": b, "seller": s, "credits": count})
}

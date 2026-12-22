const ticket=here==='seatlock';
let selected=0, metric=0, flowTimer;
const paths=()=>ticket?[
 ['Gin API',t('提交选座','Request a seat'),t('请求带上座位编号与幂等键。相同用户重复提交同一笔锁座请求时，可按键和请求内容查找原订单。','Requests include seat IDs and an idempotency key. The service can replay the original order when the same user resubmits an identical request.')],
 ['MySQL / Redis',t('争抢座位','Compete for seats'),t('选择一种锁座策略。按编号排序读取座位，检查场次和可售状态。批量锁座中有一个座位冲突就回滚整笔订单。','Select one strategy. Read seats in ID order and check availability and event. A conflict on any seat rolls back the group.')],
 ['MySQL',t('创建订单','Create a hold'),t('在事务中更新 seats 和 booking_seats。只有状态仍为 AVAILABLE 且版本号一致的座位才能更新。有效占用唯一索引提供最后一层保护。','Within a transaction, update seats and booking_seats. The seat must still be AVAILABLE at the expected version. A unique active-seat index enforces exclusivity.')],
 ['Outbox',t('请求支付','Request payment'),t('用户发起支付后，另一个事务写入 PAYMENT_PENDING 和 outbox_events 记录。此时还没有出票。','When the buyer pays, another transaction records PAYMENT_PENDING and an outbox event together. No ticket has been issued yet.')],
 ['Worker',t('出票或释放','Issue or release'),t('后台读取事件。模拟扣款成功时确认订单并出票，拒付时取消并释放座位。未提交支付的锁座另由超时任务处理。','A worker confirms and issues on simulated success or cancels and releases on decline. A separate expiry task handles unpaid holds.')]
]:[
 ['go-zero',t('资产上架','List asset'),t('上架时对物品加有期限的资产锁，释放时用 Lua 校验令牌，避免旧请求解除新锁。','An expiring lock protects a listing. Lua checks the token so a stale request cannot unlock a newer one.')],
 ['Redis ZSet',t('按价撮合','Match by price'),t('同类物品组成有序集合。读取最低价后，只有 ZREM 成功移除挂单的请求才能继续建单。','A sorted set ranks listings by price. Only a request that removes the selected listing via ZREM can continue.')],
 ['Order',t('下单与支付','Order and pay'),t('支付和超时取消先锁同一条订单，确认状态仍为待支付后才能执行更新。','Payment and timeout cancellation both lock the order and verify its pending status before updates.')],
 ['Delivery',t('确认收货','Confirm receipt'),t('买家确认收货时检查交易状态。重复确认已完成的订单可以返回成功，但不能再次给卖家打款。','Check trade state on confirmation. An already completed order can return success without a second payout.')],
 ['MySQL',t('结算入账','Settle funds'),t('卖家入账、结算流水和订单状态一起提交。租赁归还与买断走独立的结算流程，另需更新资产归属。','Commit seller credit, ledger entry and order status together. Rental returns and buyouts use a separate transaction with ownership changes.')]
];
function diagram(){
  const nodes=paths();
  return '<section class="panel"><div class="sectionhead"><h2>'+t('请求如何流转','Request flow')+'</h2><button id="play" class="mini">'+t('播放流程','Play flow')+'</button></div><div class="flow">'+nodes.map(([tag,name],i)=>'<button data-stage="'+i+'"><small>'+tag+'</small>'+name+'</button>').join('')+'</div><div class="explain" aria-live="polite"></div></section>';
}
function stage(i){
  selected=i;
  document.querySelectorAll('[data-stage]').forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
  const [tag,name,info]=paths()[i];
  $('.explain').innerHTML='<b>'+name+' · '+tag+'</b><p>'+info+'</p>';
}
function stop(){
  clearInterval(flowTimer);flowTimer=null;
  if($('#play'))$('#play').textContent=t('播放流程','Play flow');
}
function benchmark(){
  return '<section class="panel" id="benchmark"><h2>'+t('k6 本地压测报告','Local k6 results')+'</h2><p>'+t('2026 年 12 月 14 日，在 Docker Compose 内网使用 MySQL 行锁。两轮各运行 10 秒，均为 50 个虚拟用户持续请求。','December 14, 2026 · Docker Compose network · MySQL row locks. Both runs used 50 virtual users issuing requests for 10 seconds.')+'</p><div class="switches" id="metrics">'+['P95',t('有效订单','Orders'),'HTTP 409'].map((v,i)=>'<button data-metric="'+i+'">'+v+'</button>').join('')+'</div><div id="chart" aria-live="polite"></div><p class="muted">'+t('两轮重复锁座、429 和 5xx 均为 0。一个订单能锁 1 或 2 座，20 座场次的 16 笔订单锁满全部座位。P95 包含冲突请求，不能据此推算成功出票吞吐量。','Both runs showed zero duplicate holds, 429s and 5xx errors. One order can hold one or two seats, so 16 orders filled 20 seats. P95 covers conflicts too and does not measure ticket throughput.')+'</p><div class="links">'+external(source('load-test/booking-rush.js'),t('压测脚本','k6 script'))+external(source('docs/roadmap/v1.0.md'),t('原始验收记录','Original results'))+link('conflict.html',t('如何解读 409','Interpreting 409'))+'</div></section>';
}
function chart(){
  const values=[[23.58,17.83],[1,16],[32659,56691]][metric];
  document.querySelectorAll('[data-metric]').forEach((btn,i)=>btn.setAttribute('aria-pressed',i===metric));
  $('#chart').innerHTML=values.map((v,i)=>'<div class="measure"><span>'+[1,20][i]+t(' 座',i?' seats':' seat')+'</span><div><i style="width:'+v/Math.max(...values)*100+'%"></i></div><b>'+v.toLocaleString('en-US')+(metric?'':' ms')+'</b></div>').join('');
}
function tests(){
  const passed=['TestPickBestPriceThenTime','TestMemoryQueue','TestConfirmIdempotent','TestSettleIdempotent','TestCreateThenNormalReturn','TestStateMachine','TestMemoryStoreLifecycle'];
  return '<section class="panel" id="tests"><h2>'+t('Go 单元测试实录','Go unit test results')+'</h2><p>'+t('2026 年 12 月 19 日，本地运行 7 项内存测试，全部通过。下方为测试输出摘录。此轮未连接真实 MySQL 或 Redis。','December 19, 2026. All seven local in-memory tests passed. Output excerpts below. This run did not use live MySQL or Redis.')+'</p><pre class="console"><code>'+passed.map(n=>'✓ PASS  '+n).join('\n')+'\n\ntrade 77 settled 700.00\ntrade 77 already settled, skip</code></pre><p>'+t('TestSettleIdempotent 对订单 77 连续结算两次，断言卖家余额为 700，且仅有一条对应的入账流水。下面的租赁分账是另一个验收场景。','TestSettleIdempotent settles trade 77 twice and verifies a balance of 700 with one seller credit. The rental split below is a separate case.')+'</p></section>';
}
function proof(){
  return '<section class="panel"><h2>'+t('项目运行界面','Application screenshots')+'</h2><p>'+t('图片来自 SeatLock 仓库自带的前端示例。我的工作集中在 Go 后端改造与验收。截图中的单轮抢座与下方 k6 压测是不同场景。','These are the original UI examples included in the SeatLock repository. My work focused on the Go backend and verification. The one-shot demo differs from the k6 runs below.')+'</p><div class="captures">'+['seatmap','seat-race'].map((f,i)=>'<button data-photo="'+f+'"><img loading="lazy" width="1200" height="750" src="'+f+'.png" alt=""><span>'+[t('选座与订单预览','Seat selection'),t('50 人单轮抢座','One round with 50 buyers')][i]+'</span></button>').join('')+'</div></section>';
}
function implementation(){
 if(ticket)return erModel(true)+'<section class="panel" id="reader"></section>';
 const a=ticket?t('同一座位只允许一条有效占用记录。取消时 active 变为 0，生成列 active_seat_id 变为 NULL，历史记录可以保留。','Only one active booking may hold a seat. On release, active becomes zero and active_seat_id becomes NULL, retaining history.'):t('租赁归还与买断先锁定 rental_orders。仅允许从租赁中进入合法终态。资产状态、资金和租赁单在一个事务中更新。','Returns and buyouts lock rental_orders first. Only valid transitions from renting may proceed. Assets, funds and the rental order update in one transaction.');
 const code=ticket?`result, err := tx.ExecContext(ctx, "UPDATE seats SET status='HELD',booking_id=?,hold_expires_at=?,version=version+1 WHERE id=? AND status='AVAILABLE' AND version=?", id, expires, s.id, s.version)
if err != nil {
    return err
}
updated, err := result.RowsAffected()
if err != nil {
    return err
}
if updated != 1 {
    return seatConflict{[]int64{s.id}}
}`:`if status != StatusRenting || !CanTransition(status, order.Status) {
    return ErrStatusConflict
}`;
 const tables=ticket?[['bookings','id · status'],['booking_seats','booking_id · seat_id · active'],['seats','id · status · version']]:[['assets','asset_id · owner_id'],['rental_orders','asset_id · deposit · status'],['asset_logs','asset_id · from_status · to_status']];
 return '<section class="panel"><h2>'+t('数据关系与关键代码','Data model and code')+'</h2><p>'+a+'</p><small>'+ (ticket?'internal/seatlock/booking.go · reserve':'internal/rental/app/model/finish.go · Finish')+'</small><pre><code>'+code+'</code></pre>'+(ticket?'<div class="links">'+external(source('internal/seatlock/booking.go#L240-L250'),'booking.go')+external(source('internal/seatlock/schema.sql'),'schema.sql')+external(source('internal/seatlock/payment.go#L89'),'payment.go')+'</div>':'')+'</section>';
}
mount(()=>{
  stop();
  const [tag,title,intro,...sections]=ticket?content().seat:content().trade;
  const name=ticket?'SeatLock':t('饰界 CS2','Shijie CS2');
  document.title=name+' · '+title;
  main.innerHTML='<div class="feature '+(ticket?'':'mint')+'"><div><strong>'+name+'</strong><h1>'+title+'</h1><p>'+ (ticket?t('2026.12 · 购票后端改造','Dec 2026 · Booking backend'):t('2026.12.01 – 12.10 · 个人项目','Dec 1–10, 2026 · Personal project'))+'</p></div></div><p class="lead">'+intro+'</p><div class="links">'+link('lab.html#'+(ticket?'race':'funds'),t('进入交互实验','Try the simulation'))+link(ticket?'#benchmark':'#tests',t('查看测试结果','Test results'))+(ticket?link('#reader',t('阅读源码','Code'))+external(repo,t('GitHub 源码','Source on GitHub')):link('matching.html',t('撮合笔记','Matching notes')))+'</div>'+diagram()+(ticket?proof()+benchmark():tests())+
  '<section class="writing"><h2>'+t('实现与验收','Implementation and verification')+'</h2>'+sections.slice(0,ticket?2:3).map(([h,p])=>'<h3>'+h+'</h3><p>'+p+'</p>').join('')+'</section>'+(ticket?'':erModel(false))+implementation()+
  '<div class="links">'+link('index.html#projects',t('全部项目','All projects'))+link(ticket?'trade.html':'seatlock.html',ticket?t('饰界 CS2','Shijie CS2'):'SeatLock')+link('resume.html',t('在线简历','Résumé'))+'</div>';
  stage(selected);
  setupGraph();if(ticket){chart();readCode()}
  main.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.dataset.stage){stop();stage(+btn.dataset.stage)}
    if(btn.dataset.metric){metric=+btn.dataset.metric;chart()}
    if(btn.dataset.photo){
      openPanel('<h2 id="title">'+btn.textContent+'</h2><a href="'+btn.dataset.photo+'.png" target="_blank" rel="noopener"><img src="'+btn.dataset.photo+'.png" alt="'+btn.textContent+'"></a>');
    }
    if(btn.id==='play'){
      if(flowTimer){stop();return}
      stage(0);btn.textContent=t('暂停','Pause');
      flowTimer=setInterval(()=>{stage(selected+1);if(selected===4)stop()},2600);
    }
  };
});

const samples=[{"file":"booking.go","lines":["\t\tfor _, s := range seats {","\t\t\tresult, err := tx.ExecContext(ctx, \"UPDATE seats SET status='HELD',booking_id=?,hold_expires_at=?,version=version+1 WHERE id=? AND status='AVAILABLE' AND version=?\", id, expires, s.id, s.version)","\t\t\tif err != nil {","\t\t\t\treturn err","\t\t\t}","\t\t\tupdated, err := result.RowsAffected()","\t\t\tif err != nil {","\t\t\t\treturn err","\t\t\t}","\t\t\tif updated != 1 {","\t\t\t\treturn seatConflict{[]int64{s.id}}","\t\t\t}","\t\t\tif _, err := tx.ExecContext(ctx, \"INSERT INTO booking_seats(booking_id,seat_id) VALUES(?,?)\", id, s.id); err != nil {","\t\t\t\treturn err","\t\t\t}","\t\t}"],"start":239},{"file":"booking.go","lines":["\tfor _, id := range ids {","\t\tkey := fmt.Sprintf(\"seatlock:go:seat-lock:%d\", id)","\t\tacquired, err := a.redis.SetNX(ctx, key, token, 5*time.Second).Result()","\t\tif err != nil {","\t\t\tunlock()","\t\t\treturn nil, err","\t\t}","\t\tif !acquired {","\t\t\tunlock()","\t\t\treturn nil, seatConflict{[]int64{id}}","\t\t}","\t\tkeys = append(keys, key)","\t}"],"start":292},{"file":"payment.go","lines":["\t\tif _, err := tx.ExecContext(ctx, \"UPDATE bookings SET status='PAYMENT_PENDING',updated_at=?,version=version+1 WHERE id=?\", now, id); err != nil {","\t\t\treturn err","\t\t}","\t\tchannel := \"mock\"","\t\tif token == stripePaymentToken {","\t\t\tif err := a.insertStripeCheckout(ctx, tx, pid, b.ID, now); err != nil {","\t\t\t\treturn err","\t\t\t}","\t\t\tchannel = \"stripe\"","\t\t}","\t\tp = paymentView{ID: pid, BookingID: id, Status: \"PENDING\", Amount: b.Total, CreatedAt: now, Channel: channel}","\t\treturn enqueuePayment(ctx, tx, paymentRequest{id, pid})","\t})"],"start":120},{"file":"tickets.go","lines":["\t\tif t.Status == \"USED\" {","\t\t\tstate, message = \"ALREADY_USED\", \"This ticket has already been checked in\"","\t\t\treturn nil","\t\t}","\t\tnow := time.Now().UTC().Truncate(time.Microsecond)","\t\tstaff := caller(c).Name","\t\tif _, err := tx.ExecContext(ctx, \"UPDATE tickets SET status='USED',checked_in_at=?,checked_in_by=? WHERE id=?\", now, staff, t.ID); err != nil {","\t\t\treturn err","\t\t}","\t\tticket.Status, ticket.CheckedInAt = \"USED\", &now","\t\tstate, message = \"ADMITTED\", \"Ticket accepted\"","\t\treturn nil"],"start":176}];
let snippet=0;
function erModel(ticket){
 const tables=ticket?[
 ['bookings','PK id','status','expires_at'],['booking_seats','FK booking_id','FK seat_id','UQ active_seat_id'],['seats','PK id','status','version']]:
 [['assets','PK asset_id','owner_id','status'],['rental_orders','PK id','asset_id','renter_id','owner_id'],['asset_logs','asset_id','from_status','to_status']];
 return '<section class="panel" id="model"><div class="sectionhead"><h2>'+t('数据关系图','Entity relationships')+'</h2><div class="zoom"><button class="mini" data-zoom="-1" aria-label="Zoom out">−</button> <button class="mini" data-zoom="0">100%</button> <button class="mini" data-zoom="1" aria-label="Zoom in">+</button></div></div><p>'+ (ticket?t('一笔订单可以对应多个座位。历史关联保留，生成列 active_seat_id 的唯一索引限制每个座位最多有一条有效占用。','One order may include multiple seats. Unique active_seat_id limits each seat to one active hold without losing history.'):t('同一物品可有多笔历史租赁单和多条状态日志，两者都通过 asset_id 关联物品。','One asset may have many rental orders and log entries. Both refer to the asset through asset_id.'))+'</p><div class="erScroll" tabindex="0"><div class="erCanvas">'+(ticket?tables:[tables[1],tables[0],tables[2]]).map(([name,...fields],i)=>(i?'<span>'+(ticket?(i===1?'1 ── N':'N ── 1'):(i===1?'N ── 1':'1 ── N'))+'</span>':'')+'<div><b>'+name+'</b>'+fields.map(f=>'<code>'+f+'</code>').join('')+'</div>').join('')+'</div></div><small>'+t('核心字段与逻辑关系 · 拖动查看，使用加减按钮缩放','Selected fields and logical relationships · Drag to pan, use plus and minus to zoom')+'</small></section>';
}
function setupGraph(){
 const frame=$('.erScroll'), canvas=$('.erCanvas');
 let scale=1,x,y;
 $('.zoom').onclick=e=>{
   const n=+e.target.dataset.zoom;if(!Number.isFinite(n))return;
   scale=n?Math.min(1.8,Math.max(.4,scale+n*.2)):1;
   canvas.style.zoom=scale;
   $('[data-zoom="0"]').textContent=Math.round(scale*100)+'%';
 };
 frame.onpointerdown=e=>{x=e.clientX+frame.scrollLeft;y=e.clientY+frame.scrollTop;frame.setPointerCapture(e.pointerId)};
 frame.onpointermove=e=>{if(frame.hasPointerCapture(e.pointerId)){frame.scrollLeft=x-e.clientX;frame.scrollTop=y-e.clientY}};
}
function highlightGo(line){
 return line.replaceAll('&','&amp;').replaceAll('<','&lt;').replace(/("[^"]*"|\b(?:if|for|return|range|nil|var)\b|\b[A-Za-z]+(?=\())/g,word=>'<span class="'+(word.startsWith('"')?'string':/^(if|for|return|range|nil|var)$/.test(word)?'keyword':'method')+'">'+word+'</span>');
}
function readCode(){
 const cases=[
 [t('锁座','Hold'),[240,244,248,249],t('状态与版本同时匹配才能占座。RowsAffected 为零表示其他请求已经改变座位，当前事务应返回冲突。','Both status and version must match. If no row changes, report a conflict and abort the transaction.')],
 [t('抢锁','Lock'),[294,299,300],t('SET NX 尝试获取 5 秒锁。无法抢占另一座位时，先释放已取得的锁，随后返回冲突。','SET NX takes a five-second lock. A conflict on another seat releases previously acquired locks.')],
 [t('支付','Pay'),[120,131],t('同一事务内先更新订单状态，再把任务写到发件箱。入队失败会让本次事务回滚。','Set the pending status and enqueue payment in one transaction. A failed enqueue rolls back both operations.')],
 [t('核销','Check-in'),[176,177,182],t('核销前先读取票据状态。已使用的票直接返回 ALREADY_USED，不会再次放行。','A used ticket returns ALREADY_USED before another check-in can be recorded.')]];
 const {file,start,lines}=samples[snippet];
 const [name,marks,explain]=cases[snippet];
 const url=repo+'/blob/5681d17150f06e706a365af0e604613d46591294/internal/seatlock/'+file+'#L'+start+'-L'+(start+lines.length-1);
 const host=$('#reader');
 host.innerHTML='<div class="sectionhead"><h2>'+t('阅读 Go 源码','Go source reader')+'</h2><button class="mini" id="copyCode">'+t('复制代码','Copy code')+'</button></div><div class="switches">'+cases.map(([label],i)=>'<button data-sample="'+i+'" aria-pressed="'+(snippet===i)+'">'+label+'</button>').join('')+'</div><div class="editor"><div>'+file+' · L'+start+'–'+(start+lines.length-1)+' · 5681d17</div><pre tabindex="0">'+lines.map((line,i)=>'<code class="'+(marks.includes(start+i)?'focusLine':'')+'"><i>'+ (start+i)+'</i>'+highlightGo(line.replace(/^\t{2}/,''))+'</code>').join('')+'</pre></div><p>'+explain+'</p><div class="links">'+external(url,t('在 GitHub 查看上下文','Open on GitHub'))+'</div>';
 host.querySelectorAll('[data-sample]').forEach(btn=>btn.onclick=()=>{snippet=+btn.dataset.sample;readCode();$('[data-sample="'+snippet+'"]').focus({preventScroll:true})});
 $('#copyCode').onclick=async e=>{
   const b=e.currentTarget;
   try{await navigator.clipboard.writeText(lines.join('\n'));b.textContent=t('已复制','Copied')}
   catch{const a=document.createElement('textarea');a.value=lines.join('\n');host.append(a);a.select();b.textContent=t('请按 Ctrl+C','Press Ctrl+C')}
 };
}

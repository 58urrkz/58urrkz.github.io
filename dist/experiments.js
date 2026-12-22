let currentStream;
let session=0;
const live=location.hostname==='127.0.0.1'||location.hostname==='localhost';
const service=live?fetch('/api/ready').then(r=>r.json()).then(x=>x.engine==='yk-go').catch(()=>false):Promise.resolve(false);
function disposeExperiment(){
  session++;
  if(currentStream)currentStream.close();
}
function traces(box){
  const epoch=session;
  box.innerHTML='<h2>'+t('50 个 Go 任务，争抢 1 个座位','50 Go routines, one seat')+'</h2><p>'+t('独立实验服务 · 2026.12.19 本机实测。Gin 收到一次请求后同时启动 50 个 goroutine。计时包括等待数据库连接和锁的时间，不含浏览器网络耗时。每种策略各采样一轮。','Standalone Gin lab · Local run on Dec 19, 2026. A single request launches 50 goroutines. Each timing includes connection and lock waits, excluding browser network time. One sample run per strategy.')+'</p><p class="muted">Go 1.27.4 · MySQL 9.0.1 · Redis 3.0.504 · SSE</p><div class="switches" id="strategyTabs">'+['MySQL','Version','Redis'].map((v,i)=>'<button data-mode="'+['row','version','redis'][i]+'">'+[t('行锁','Row lock'),t('版本号','Version'),t('Redis 锁','Redis')][i]+'</button>').join('')+'</div><div id="traceChart"></div><div id="traceStats"></div><div class="actions" id="ops"></div><p class="muted" id="traceLabel" role="status"></p><pre id="log" class="console"></pre><p class="muted">'+t('每根柱表示一条任务的耗时，按完成顺序排列，绿色表示锁座成功。此处负载与 SeatLock 持续 10 秒的 k6 压测不同。','Each bar is one task in completion order. Green indicates a winning hold. This workload differs from the 10-second SeatLock k6 run.')+'</p>';
  let rows=[],mode='row',runLive=false,maximum;
  function render(){
    const latencies=rows.map(r=>r.Micros).sort((a,b)=>a-b);
    const peak=Math.max(maximum||0,...latencies,1);
    const ms=v=>(v/1000).toFixed(2)+' ms';
    const p=q=>!rows.length?'—':ms(latencies[Math.ceil(q*rows.length)-1]);
    $('#traceChart').innerHTML=rows.map(r=>'<i title="U'+r.Buyer+' · '+ms(r.Micros)+'" class="'+r.Outcome+'" style="height:'+Math.max(1,r.Micros/peak*100)+'%"></i>').join('');
    $('#traceStats').innerHTML=numbers([t('成功 / 已完成','Holds / done'),'P50','P95','P99'],[rows.filter(x=>x.Outcome==='held').length+' / '+rows.length,p(.5),p(.95),p(.99)]);
    $('#log').textContent=rows.map((r,i)=>String(i+1).padStart(2,'0')+'  U'+r.Buyer+'  '+r.Outcome+'  '+ms(r.Micros)).join('\n');
    $('#log').scrollTop=$('#log').scrollHeight;
  }
  function reset(){
    clearInterval(timer);currentStream?.close();
    for(const b of box.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
    const saved=recordedRuns[mode];
    rows=saved.slice();maximum=Math.max(...saved.map(e=>e.Micros));
    $('#traceLabel').textContent=t('本地采样记录 · 1 次成功，49 次冲突','Local recording · 1 hold, 49 conflicts');
    render();buttons();
  }
  function buttons(){
    const actions=[[t('回放请求','Replay'),()=>{
      rows=[];maximum=Math.max(...recordedRuns[mode].map(x=>x.Micros));render();
      $('#traceLabel').textContent=t('按完成顺序放慢回放','Slowed replay in completion order');
      controls([[t('停止','Stop'),reset]]);
      timer=setInterval(()=>{
        rows.push(recordedRuns[mode][rows.length]);render();
        if(rows.length===50){clearInterval(timer);buttons();$('#traceLabel').textContent=t('回放结束','Replay complete')}
      },65)
    }]];
    if(runLive)actions.push([t('实时运行 Go','Run Go now'),()=>{
      rows=[];maximum=0;render();
      controls([[t('停止','Stop'),reset]]);
      $('#traceLabel').textContent=t('本机服务运行中','Local service running');
      const stream=currentStream=new EventSource('/api/race?buyers=50&seats=1&mode='+mode);
      stream.addEventListener('request',e=>{if(epoch===session&&stream===currentStream){rows.push(JSON.parse(e.data));render()}});
      function finish(ok){stream.close();if(epoch!==session||stream!==currentStream)return;
        $('#traceLabel').textContent=ok?t('实测完成，数据库中仅有 1 个座位被占用。','Complete. The database contains one held seat.'):t('未通过校验或请求受限，请稍后再试。','Check failed or throttled. Please retry.');buttons()}
      stream.addEventListener('done',e=>finish(JSON.parse(e.data).occupied===1&&rows.length===50&&rows.filter(x=>x.Outcome==='held').length===1&&rows.every(x=>x.Outcome!=='error')));
      stream.addEventListener('failed',()=>finish(false));stream.onerror=()=>finish(false)
    }]);
    controls(actions)
  }
  box.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;reset()});
  reset();service.then(yes=>{if(yes&&epoch===session){runLive=true;buttons()}});
}
function market(box){
  let entries=[],counter=0,real=false;
  const epoch=session;
  box.innerHTML='<h2>'+t('价格优先，同价先上架先成交','Best price, then earliest listing')+'</h2><p id="kind"></p><form id="offer"><label>'+t('挂单金额（元）','Price (CNY)')+'<input type="number" min="0.01" max="99999.99" step=".01" value="99" required></label><button class="btn">'+t('添加挂单','Add listing')+'</button></form><div id="listings"></div><div class="actions" id="ops"></div><p role="status" id="response"></p>';
  function draw(){
    const sorted=entries.slice().sort((a,b)=>a.price-b.price||a.id-b.id);
    $('#listings').innerHTML=sorted.map(({id,price},i)=>'<div><code>#'+String(id).padStart(3,'0')+'</code><b>¥ '+(price/100).toFixed(2)+'</b><span>'+(i?'':t('最优价','Best price'))+'</span></div>').join('');
    $('#offer button').disabled=entries.length>=12;
    controls([[t('买入最低价','Buy lowest'),async()=>{
      if(!entries.length)return;
      let selected=sorted[0];
      if(real){
        const buttons=[...box.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
        try{
          const res=await fetch('/api/match?prices='+entries.map(x=>x.price).join(','));
          if(!res.ok)throw Error();
          selected=entries[(await res.json()).winner-1]
        }catch{if(epoch===session)$('#response').textContent=t('服务暂不可用，请稍后重试。','Retry shortly.');return}
        finally{buttons.forEach(b=>b.disabled=false)}
      }
      if(epoch!==session)return;
      entries=entries.filter(x=>x.id!==selected.id);
      $('#response').textContent=t('已成交','Matched')+' #'+selected.id+' · ¥ '+(selected.price/100).toFixed(2);draw();
    }],[t('重置','Reset'),reset]]);
    $('#ops button').disabled=!entries.length;
  }
  function reset(){counter=0;entries=[10800,10200,10000,10000].map(price=>({id:++counter,price}));$('#response').textContent='';draw()}
  $('#offer').onsubmit=e=>{e.preventDefault();if(entries.length>=12||$('#offer button').disabled)return;entries.push({id:++counter,price:Math.round(+$('#offer input').value*100)});draw()};
  reset();service.then(yes=>{if(epoch!==session)return;real=yes;$('#kind').textContent=(real?t('本机 Redis 实测。','Local Redis. '):t('浏览器模拟。','Browser simulation. '))+t('按价格和挂单序号排序，成交后移除挂单。最多保留 12 条。','Sort by price then ID. Matching removes a listing. Limit 12.')});
}
function ledger(box){
  let real=false;const epoch=session;
  box.innerHTML='<h2>'+t('中途失败，钱去哪了？','What happens after a failed write?')+'</h2><p id="kind"></p><div id="ledgerStats"></div><div class="actions" id="ops"></div><pre class="console" id="log" aria-live="polite"></pre>';
  const normal={held:0,buyer:120,seller:80,credits:1},initial={held:200,buyer:0,seller:0,credits:0};
  const report=r=>$('#ledgerStats').innerHTML=numbers([t('冻结','Held'),t('买家','Buyer'),t('卖家','Seller'),t('入账次数','Credits')],[r.held,r.buyer,r.seller,r.credits]);
  report(initial);
  $('#log').textContent=t('每次从冻结 200 开始。试试在退还 120 后触发异常。','Each run starts with 200 held. Try failing after refunding 120.');
  controls(['rollback','repeat','normal'].map((mode,i)=>[[t('模拟写入失败','Fail mid-write'),t('重复结算','Retry'),t('正常提交','Commit')][i],async()=>{
    const buttons=[...box.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
    try{
      let result=mode==='rollback'?initial:normal;
      if(real){const res=await fetch('/api/settle?mode='+mode);if(!res.ok)throw Error();result=await res.json()}
      if(epoch!==session)return;
      report(result);
      $('#log').textContent='BEGIN\nUPDATE buyer +120\n'+(mode==='rollback'?'ERROR · ROLLBACK':'UPDATE seller +80\nCOMMIT'+(mode==='repeat'?'\nRETRY · 0 rows changed':''))+'\n'+t('总额','Total')+' = '+(result.buyer+result.seller+result.held)
    }catch{if(epoch===session)$('#log').textContent=t('请稍后再试','Please retry shortly')}
    finally{buttons.forEach(b=>b.disabled=false)}
  }]));
  service.then(yes=>{if(epoch===session){real=yes;$('#kind').textContent=real?t('本机 MySQL 临时表 · 每次独立事务','Local MySQL temporary table'):t('浏览器模拟事务 · 不连接银行或支付系统','In-browser transaction simulation')}})
}

const tabs=['race','orders','funds','trace','market','ledger'];
let timer;
function lab(){
  clearInterval(timer); disposeExperiment();
  const active=Math.max(0,tabs.indexOf(location.hash.slice(1)));
  document.title=t('后端实验室 · 尹康','Backend Lab · Yin Kang');
  main.innerHTML='<small class="kicker">YK / LAB</small><h1>'+t('后端实验室','Backend Lab')+'</h1><p class="lead">'+t('选择浏览器模拟，或查看独立 Go 服务的本地实测。实验均使用测试数据。','Explore browser simulations and measured Go service runs. All experiments use test data.')+'</p><div class="switches">'+tabs.map((v,i)=>'<a href="#'+v+'" aria-current="'+(i===active?'page':'false')+'">'+[t('并发抢座','Seat race'),t('订单状态','Order lifecycle'),t('租赁结算','Settlement'),t('Go 实测','Go traces'),t('挂单撮合','Matching'),t('事务回滚','Rollback')][i]+'</a>').join('')+'</div><section class="panel" id="experiment"></section><div class="links">'+link([2,4,5].includes(active)?'trade.html#tests':'seatlock.html#benchmark',t('查看真实测试记录','Actual test results'))+link([2,4,5].includes(active)?'trade.html':'seatlock.html',t('查看项目实现','Project details'))+'</div>';
  if(active<3)$('#experiment').classList.add('simulation');
  [race,orders,funds,traces,market,ledger][active]($('#experiment'));
}
function numbers(names,vals){
  return '<div class="numbers">'+names.map((n,i)=>'<div><small>'+n+'</small><b>'+vals[i]+'</b></div>').join('')+'</div>';
}
function controls(actions){
  const row=$('#ops');
  row.replaceChildren();
  actions.forEach(([name,run],i)=>{
    const b=document.createElement('button');b.textContent=name;b.className=i?'btn':'btn primary';
    b.onclick=()=>{run();row.firstElementChild?.focus({preventScroll:true})};row.append(b);
  });
}
function race(box){
  const strategies=[
    [t('MySQL 行锁','Row lock'),t('先用 FOR UPDATE 锁行。后到的请求排队，读到已占用状态后返回冲突。','FOR UPDATE serializes access. Later requests read an occupied seat and report a conflict.')],
    [t('乐观锁','Optimistic'),t('请求先读同一版本号，写入时检查 version 和可售状态。只有首个更新能修改一行。','Requests read the same version. Only the first conditional update matches both availability and version.')],
    [t('Redis 锁','Redis lock'),t('用 SET NX 占用短期锁，再写数据库。解锁时 Lua 核对令牌，数据库仍有唯一约束。','SET NX claims a short lock before the write. Lua verifies ownership on release. A database uniqueness check still applies.')]
  ];
  box.innerHTML='<h2>'+t('谁能锁到座位？','Who gets a seat?')+'</h2><div class="settings">'+
    [[t('请求人数','Buyers'),[10,20,50,100],2],[t('可售座位','Seats'),[1,5,10,20],0],[t('锁座策略','Strategy'),strategies.map(x=>x[0]),0]].map(([label,opts,def],i)=>'<label>'+label+'<select id="param'+i+'">'+opts.map((v,j)=>'<option '+(j===def?'selected':'')+'>'+v+'</option>').join('')+'</select></label>').join('')+'</div><p id="strategy"></p><p class="muted">'+t('每人只提交一次，轮流选择座位，随机打乱请求顺序。三种策略都保护同一个约束，日志展示各自的冲突原因。','Each buyer targets one seat in round-robin order. Requests are shuffled. All strategies enforce exclusivity with different conflict reasons.')+'</p><div id="raceCounts" aria-live="polite"></div><div id="grid"></div><div class="legend">'+t('每格代表一个请求。绿色为成功，橙色为冲突。','One cell per request. Green indicates success, orange indicates conflict.')+'</div><div class="actions" id="ops"></div><pre class="console" id="log"></pre>';
  const report=(n,w,l,d)=>$('#raceCounts').innerHTML=numbers([t('请求数','Requests'),t('锁座成功','Holds'),t('冲突','Conflicts'),t('重复锁座','Duplicates')],[n,w,l,d]);
  function reset(){
    clearInterval(timer);
    const n=+$('#param0').value, seats=+$('#param1').value,strategy=$('#param2').selectedIndex;
    $('#strategy').textContent=strategies[strategy][1];
    report(n,0,0,0);
    $('#grid').innerHTML='<i></i>'.repeat(n);
    $('#log').textContent=t('等待模拟请求…','Ready for requests…');
    controls([[t('开始模拟','Start simulation'),()=>{
      let jobs=Array.from({length:n},(_,i)=>({id:i,seat:i%seats}));
      for(let i=jobs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[jobs[i],jobs[j]]=[jobs[j],jobs[i]]}
      const owners=new Map(),versions=Array(seats).fill(0),locks=new Set(),logs=[];
      let processed=0,wins=0;
      controls([[t('停止并重置','Stop and reset'),reset]]);
      timer=setInterval(()=>{
        const {id,seat}=jobs[processed++];
        let reason='';
        if(strategy===0&&owners.has(seat))reason='HELD';
        if(strategy===1&&versions[seat]!==0)reason='VERSION_MISMATCH';
        if(strategy===2&&locks.has(seat))reason='SET_NX_BUSY';
        if(!reason){
          if(strategy===2)locks.add(seat);
          owners.set(seat,id);versions[seat]++;wins++;
        }
        const cell=$('#grid').children[id];
        cell.className=reason?'lost':'won';
        cell.title='U'+(id+1)+' · S'+(seat+1)+' · '+(reason||'LOCK_SUCCESS');
        logs.push(cell.title);
        $('#log').textContent=logs.join('\n');
        $('#log').scrollTop=$('#log').scrollHeight;
        report(n,wins,processed-wins,wins-owners.size);
        if(processed===n){ clearInterval(timer);controls([[t('再次模拟','Run again'),()=>{reset();$('#ops button').click()}],[t('重置','Reset'),reset]]) }
      },matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.max(12,1300/n));
    }]]);
  }
  box.querySelectorAll('select').forEach(el=>el.onchange=reset);
  reset();
}
function orders(box){
  const states={
    open:[t('座位可售','Available'),'AVAILABLE',0,0],
    held:[t('已锁座，等待支付','Seat held'),'HELD',1,0],
    pending:[t('支付事件已写入发件箱','Payment event queued'),'PAYMENT_PENDING',1,0],
    issued:[t('已确认并出票','Confirmed and issued'),'CONFIRMED',1,1],
    used:[t('已核销','Checked in'),'USED',1,1],
    expired:[t('超时，座位已释放','Hold expired'),'EXPIRED',0,0],
    declined:[t('拒付，座位已释放','Declined and released'),'CANCELED',0,0]
  };
  box.innerHTML='<h2>'+t('座位 A01 的订单状态','Seat A01 lifecycle')+'</h2><p>'+t('选择一个操作，观察座位和票据的变化。','Choose an action to update the seat and ticket.')+'</p><div id="track"></div><div id="stats" aria-live="polite"></div><div class="actions" id="ops"></div><pre class="console" id="log"></pre>';
  const steps=[],logs=[];
  function move(key){
    if(key==='open'){steps.length=0;logs.length=0}
    const [label,status,taken,tickets]=states[key];
    steps.push(status);logs.unshift('A01 · '+label);
    $('#track').innerHTML=steps.map(x=>'<span>'+x+'</span>').join('');
    $('#stats').innerHTML=numbers([t('可售座位','Available'),t('占用座位','Occupied'),t('已出票','Issued')],[1-taken,taken,tickets]);
    const next=(name,target)=>[name,()=>move(target)];
    const actions={
      open:[next(t('锁定座位','Hold seat'),'held')],
      held:[next(t('提交支付','Pay'),'pending'),next(t('模拟超时','Expire'),'expired')],
      pending:[next(t('支付成功','Approve'),'issued'),next(t('模拟拒付','Decline'),'declined')],
      issued:[next(t('核销票据','Check in'),'used')],
      used:[[t('重复核销','Check in again'),()=>{ $('#log').textContent=t('票据已使用，拒绝重复核销。','Already used. Duplicate rejected.')+'\n'+logs.join('\n') }]],
      declined:[next(t('重新抢座','Rebook'),'held')],expired:[next(t('重新抢座','Rebook'),'held')]
    };
    if(key!=='open')actions[key].push(next(t('重置','Reset'),'open'));
    controls(actions[key]);$('#log').textContent=logs.join('\n');
  }
  move('open');
}
function funds(box){
  box.innerHTML='<h2>'+t('一笔押金，重复结算会怎样？','What if settlement runs twice?')+'</h2><p>'+t('按归还验收场景，冻结金额 200 包含押金 120 和租金 80。尝试多次提交同一张租赁单。','Of the 200 held, 120 is a deposit and 80 is rent. Submit the same return more than once.')+'</p><div id="stats" aria-live="polite"></div><div id="split"></div><p id="sum"></p><div id="ops" class="actions"></div><pre class="console" id="log"></pre>';
  let held,buyer,seller,attempts,history;
  function drawMoney(){
    $('#stats').innerHTML=numbers([t('冻结','Held'),t('退回买家','Refund'),t('卖家入账','Credit')],[held,buyer,seller]);
    $('#sum').textContent=t('余额合计','Total')+'  '+held+' + '+buyer+' + '+seller+' = '+(held+buyer+seller);
    $('#split').classList.toggle('done',!held);
    $('#log').textContent=history.slice(0,10).join('\n');
    controls([[held?t('确认归还','Return item'):t('重复提交结算','Resubmit'),settle],[t('连续提交两次','Submit twice'),()=>{settle();settle()}],[t('重置','Reset'),reset]]);
  }
  function settle(){
    const done=held===0;
    if(!done){buyer+=120;seller+=80;held=0}
    history.unshift('#'+(++attempts)+' · '+(done?t('订单已完成，跳过结算','Already settled. Skipped.'):t('归还完成，卖家入账 80','Returned. Seller credited 80.')));
    drawMoney();
  }
  function reset(){held=200;buyer=seller=attempts=0;history=['RENTING · 200'];drawMoney()}
  reset();
}
mount(lab);
addEventListener('hashchange',lab);

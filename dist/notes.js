const extensions=()=>[
 [t('把延迟和成功量分开','Separate latency from throughput'),t('同样是 50 个虚拟用户，20 座测试产生了 16 笔有效订单和 56,691 次冲突。脚本允许一单锁两座，因此 16 笔就可能锁满 20 座。17.83 ms 的 P95 描述全部锁座请求的耗时，不能用来推算每秒成功卖出的票数。','The 20-seat run, also with 50 virtual users, produced 16 valid orders and 56,691 conflicts. A request can hold two seats, so 16 orders can fill all 20. The 17.83 ms P95 describes hold requests, not tickets sold per second.'),'seatlock.html#benchmark',t('对照两轮压测','Compare both tests')],
 [t('把验收条件落到数据库','Check the database'),t('对一笔成功订单，我会先看 bookings 的状态，再核对票据数量。对于同一笔订单中的同一座位，tickets 上的唯一键会阻止第二张票写入。对于拒付订单，则要检查座位恢复可售且未出票。','Check booking state and ticket count together. A unique key on the booking and seat IDs prevents duplicate tickets. For a decline, verify that the seat is available and no ticket exists.'),'lab.html#orders',t('模拟订单状态变化','Explore order states')],
 [t('交易与租赁的边界','Where settlement begins'),t('拿到挂单只解决了谁可以建单。之后如果订单被重复确认，仍然要锁定订单并检查状态。饰界的资金测试对同一笔交易结算两次，再检查余额和流水条数。','Winning a listing only determines who can create an order. A repeated confirmation still requires checking the locked order. The funds test repeats settlement and checks both the balance and number of ledger entries.'),'trade.html#tests',t('查看结算测试','See the settlement test')],
 [t('保留复验材料','Keep the evidence'),t('我把操作步骤、预期结果和测试环境放在同一份记录里。下一次调整锁座逻辑时，可以按相同条件重新执行，对比订单数量和重复占用情况。','The acceptance record keeps steps, expected outcomes and test conditions together. Future changes can be checked against the same order counts and duplicate-hold constraints.'),'seatlock.html#benchmark',t('查看验收环境','See test conditions')]
];
mount(()=>{
  const notes=noteData(),i=notePages.indexOf(here);
  let title=t('技术笔记','Engineering notes');
  if(i<0){
    main.innerHTML='<small class="kicker">YK / NOTES</small><h1>'+title+'</h1><p class="lead">'+t('从票务和交易项目里，记录一次请求背后的工程选择。','Design choices behind ticketing and trading requests.')+'</p><div class="notes">'+notes.map(([tag,name],n)=>'<a href="'+notePages[n]+'.html">'+icon('book')+'<span>'+name+'</span><small>'+tag+'</small></a>').join('')+'</div>';
  }else{
    const [tag,name,intro,...blocks]=notes[i];
    const [sub,copy,url,cta]=extensions()[i];
    blocks.push([sub,copy]);title=name;
    main.innerHTML='<div class="reading"><div class="links">'+link('notes.html',t('技术笔记','Notes'))+'<small>'+tag+'</small></div><h1>'+name+'</h1><p class="lead">'+intro+'</p><div class="writing">'+blocks.map(([h,p])=>'<h2>'+h+'</h2><p>'+p+'</p>').join('')+'</div><div class="links">'+link(url,cta)+link(notePages[(i+1)%notes.length]+'.html',t('下一篇','Next note'))+'</div></div>';
  }
  document.title=title+t(' · 尹康',' · Yin Kang');
});

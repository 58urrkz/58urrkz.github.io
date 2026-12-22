mount(()=>{
  const art=(href,title,body)=>'<a class="summary-item" href="'+href+'"><h3>'+title+'</h3><p>'+body+'</p></a>';
  document.title=t('尹康 · 求职速览','Yin Kang · Quick view');
  main.innerHTML='<div class="brief"><div class="brief-top"><div><div class="status">'+t('2027 届 · 寻找实习','Class of 2027 · Open for internships')+'</div><h1>'+t('尹康','Yin Kang')+'</h1><h2>'+t('Go 后端开发','Go Backend Developer')+'</h2></div><div class="actions"><a class="btn primary" href="'+pdf()+'" download>'+icon('download')+t('下载简历','Résumé')+'</a><a class="btn" href="mailto:yinkang.mail@gmail.com">'+icon('mail')+t('联系我','Email')+'</a></div></div>'+
  '<p>'+t('湖南三一工业职业技术学院 · 软件技术专业 · 预计 2027 年 6 月毕业','Hunan Sany Polytechnic College · Software Technology · Expected June 2027')+'</p>'+
  '<div class="tags">'+['Go','Gin','go-zero','MySQL','Redis','Docker','k6'].map(x=>'<span>'+x+'</span>').join('')+'</div>'+
  art('seatlock.html',t('SeatLock · 演出购票系统','SeatLock · Ticketing'),t('改造购票后端，串联锁座、异步模拟支付与出票。本地单座场次以 50 个虚拟用户压测 10 秒，只有 1 笔有效锁座订单，锁座请求 P95 为 23.58 ms。','Reworked seat holds, simulated payments and ticket issuance. A 10-second local test with 50 virtual users for one seat produced one valid order and 23.58 ms request P95.'))+
  art('trade.html',t('饰界 CS2 · 饰品交易与租赁','Shijie CS2 · Trading & rentals'),t('开发交易接口，用 Redis 有序集合撮合挂单，在 MySQL 事务中处理结算。两个并发租赁结算请求仅一笔成功，双方总额不变。','Built trade APIs with Redis matching and MySQL settlement. Only one of two competing rental settlements succeeded and total funds stayed constant.'))+
  '<div class="links">'+link('mailto:yinkang.mail@gmail.com','yinkang.mail@gmail.com')+external('https://github.com/58urrkz','GitHub')+link('lab.html#trace',t('查看实测记录','View recordings'))+'</div></div>';
});

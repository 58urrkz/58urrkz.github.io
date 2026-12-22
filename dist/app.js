const $ = s => document.querySelector(s);
const root = document.documentElement;
const dialog = $('dialog');
const nav = $('#nav');
const toggle = $('#toggle');
let en = false;
const t = (zh, english) => en ? english : zh;
const here = document.body.dataset.page;
const main = $('#page');
const repo = 'https://github.com/58urrkz/Ticketing-System';
const source = file => repo+'/blob/main/'+file;
const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const pdf = ()=> 'Yin-Kang-'+t('zh','en')+'.pdf';
const external = (url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
const link = (url,label)=>'<a href="'+url+'">'+label+'</a>';
const lines = (...items)=>items.join('');
let draw=()=>{};
try { en=localStorage.getItem('yk-lang')==='en' } catch {}
const bilingual=[...document.querySelectorAll('[data-en]')];
bilingual.forEach(node=>node.dataset.zh=node.textContent);
const bilingualImages=[...document.querySelectorAll('[data-alt-en]')];
bilingualImages.forEach(node=>node.dataset.altZh=node.alt);
function translate(){
  root.lang=t('zh-CN','en');
  bilingual.forEach(node=>node.textContent=t(node.dataset.zh,node.dataset.en));
  bilingualImages.forEach(node=>node.alt=t(node.dataset.altZh,node.dataset.altEn));
  $('#lang').textContent=t('EN','中文');
  $('#lang').ariaLabel=t('Switch to English','切换至中文');
  if($('.resume')) $('.resume').href=pdf();
  toggle.ariaLabel=t('导航','Navigation');
  nav.ariaLabel=t('主导航','Primary navigation');
  $('.close').ariaLabel=t('关闭','Close');
  $('#theme').ariaLabel=t('切换深浅模式','Toggle color theme');
  $('#command').ariaLabel=t('快捷命令 Ctrl+K','Commands Ctrl+K');
  if($('.scene')) $('.scene').ariaLabel=t('展开或收起服务器架构','Expand or collapse the server');
  if(!main) document.title=t('尹康 · Go 后端开发者','Yin Kang · Go Backend Developer');
  draw();
  document.dispatchEvent(new Event("translated"));
}
$('#lang').onclick=()=>{
  en=!en;
  try { localStorage.setItem('yk-lang',t('zh','en')) } catch {}
  translate();
};
function theme(dark){
  root.classList.toggle('dark',dark);
  $('#theme use').setAttribute('href',dark ? '#sun':'#moon');
  try { localStorage.setItem('yk-dark',dark) } catch {}
}
$('#theme').onclick = () => theme(!root.classList.contains('dark'));
try { if(localStorage.getItem('yk-dark')==='true') theme(true) } catch {}
function menu(open){
  nav.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',open);
  $('#toggle use').setAttribute('href',open ? '#close':'#menu');
}
toggle.onclick = () => menu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(!toggle.contains(e.target)) menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape') menu(false)});

const links = [...document.querySelectorAll('.site-header a[data-nav]')];
const sections = main ? [] : ['#projects','#about'].map(hash=>$(hash));
function highlight(){
  let active;
  if(main){
    active={seatlock:'projects',trade:'projects',lab:'lab',brief:'brief',resume:'brief'}[here]||'notes';
  }else{
    active=sections.filter(section=>section.getBoundingClientRect().top<=150).at(-1)?.id;
  }
  for (const a of links){
    const selected=a.dataset.nav===active;
    a.classList.toggle('current',selected);
    if(selected) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
}
addEventListener('scroll',highlight,{passive:true});
addEventListener('resize',highlight);
highlight();
function content(){
  return {
    seat:['SeatLock · Go / Gin', t('并发抢座与异步支付','Concurrent booking and payment'),
      t('买家同时选中同一座位时，系统只允许一个有效订单占用它。支付成功后出票，拒付或超时后释放座位。','Only one active order can hold a seat. Payment issues a ticket. A declined payment or timeout releases the seat.'),
      [t('锁座策略','Seat allocation'),t('项目实现了 MySQL 行锁、版本号校验和 Redis 锁三种策略。数据库中的有效座位唯一索引限制同一座位只能有一条有效占用记录。','The project implements three strategies: MySQL row locks, optimistic version checks and Redis locks. A unique index enforces one active reservation per seat.')],
      [t('支付与核销','Payment and check-in'),t('借助 Codex 对照代码整理验收检查点，从空库验证支付与出票。系统在同一事务内写入待支付状态和支付事件。后台任务读取事件并模拟扣款。拒付用例中座位恢复可售，成功用例中仅出票一张，核销后状态变为已使用。','I used Codex to review test cases against the code, then tested payment and ticket issuance from an empty database. One transaction writes the pending state and a payment event. A worker simulates payment. A decline restored availability in testing. A successful payment issued a single ticket which became used at check-in.')],
      [t('本地压测记录','Local load test'),t('在 Docker Compose 内用 k6 和 MySQL 行锁测试单座场次。50 个虚拟用户持续请求 10 秒，产生 1 笔有效锁座订单，重复锁座 0 次。锁座请求 P95 为 23.58 ms。该结果仅代表这次本地测试。','Using k6 and MySQL row locks in Docker Compose, 50 virtual users competed for one seat for 10 seconds. The test recorded one active hold, no duplicates and a P95 of 23.58 ms. These figures apply only to this local run.')]],
    trade:[t('饰界 CS2 · Go / go-zero','Shijie CS2 · Go / go-zero'),t('从挂单撮合到租赁结算','From listings to settlement'),
      t('平台支持上架、下单、余额支付、确认收货和租赁买断，用 JWT 校验用户身份。我借助 Codex 梳理结算调用链，对照接口返回和 MySQL 流水核对卖家入账。','The service supports listings, balance payments, delivery confirmation and rental buyouts. JWT verifies identity. I used Codex to trace the settlement flow and checked API responses against MySQL ledger entries.'),
      [t('并发撮合','Matching'),t('用 Redis 有序集合按价格维护挂单。只有成功移除挂单的请求才能建单。上架时为资产设置有期限的锁，解锁时用 Lua 校验令牌。','Redis sorted sets rank listings by price. Only a request that removes a listing may create an order. Expiring asset locks use a Lua token check on release.')],
      [t('避免重复入账','Settlement once per order'),t('支付与超时取消先锁定同一条订单，再检查订单是否待支付。卖家入账、结算流水和订单状态在同一个 MySQL 事务内更新。重复确认已完成订单时，系统跳过结算。','Payment and timeout cancellation lock the same order before checking its pending state. One MySQL transaction credits the seller, records the transfer and updates the order. Completed orders skip settlement.')],
      [t('租赁归还验收','Rental return test'),t('模拟归还时冻结金额为 200，退回买家 120，卖家入账 80。并发提交两个结算请求，测试断言仅一个成功，双方余额总额保持不变。','Of 200 held, 120 went back to the buyer and 80 went to the seller. The test checks that only one of two competing requests succeeds and total funds remain unchanged.')]],
    note1:['k6 / HTTP',t('抢票压测中，为什么 409 也可能是预期结果？','Why a 409 response can be a successful test'),
      t('如果一个场次只有一个座位，我会先问数据库里最后有几笔有效订单，再去看 HTTP 成功率。','When there is one seat, I check how many active orders remain in the database before looking at HTTP success rates.'),
      [t('先看业务结果','Check the outcome'),t('SeatLock 的单座测试里，首个成功请求锁定座位。后续请求发现座位已被占用，接口返回 409。这里的冲突响应说明请求与座位当前状态不兼容。','In the SeatLock test the first successful request holds the seat. A later attempt returns 409 because the requested change conflicts with the current seat state.')],
      [t('把响应拆开看','Separate response categories'),t('该轮测试记录了 32,659 个 409，429 和 5xx 均为零。结合最终只有一笔有效占用的记录，才能判断抢占约束是否生效。换成还有空座的场景，就要重新定义期望结果。','This run logged 32,659 conflicts, no rate-limit responses and no server errors. The final single hold is crucial evidence. A test with seats still available needs different expectations.')]],
    note2:['MySQL / Outbox',t('订单写入成功，支付事件却丢了怎么办？','Keeping orders and payment events in sync'),
      t('假设买家已经锁座。服务提交订单之后、发送支付事件之前突然退出，数据库里就会留下一笔没有后续任务的待支付订单。','Imagine a service stopping after the order commits but before it sends a payment event. The order is pending with no task to process it.'),
      [t('让事件和订单一起提交','Commit both writes together'),t('我在 SeatLock 中把支付事件先写到发件箱表。订单更新和这条记录在同一个 MySQL 事务中提交，后台任务再读取事件并处理模拟扣款。','In SeatLock I save the event in an outbox table in the same MySQL transaction as the order update. A worker reads that record to simulate payment.')],
      [t('还有一个边界','A remaining edge case'),t('如果后台已完成扣款，却没有及时标记事件已处理，重试仍可能发生。接入真实支付时，还需要用稳定的业务编号识别重复扣款请求。','A worker could finish charging and stop before marking an event as processed. A real payment integration also needs a stable business identifier to detect duplicate requests.')]],
    note3:['Redis / ZSet',t('两个买家同时选中一条挂单，谁能下单？','What happens when two buyers claim one listing?'),
      t('在饰界 CS2 中，Redis 有序集合用价格作分数，挂单编号作成员。两个请求可能读到同一条最低价挂单。','Shijie CS2 stores listing IDs in a Redis sorted set with prices as scores. Two requests can read the same cheapest listing.'),
      [t('用移除结果判断归属','Use the removal count'),t('对单个挂单执行 ZREM，返回 1 表示本次请求移除了它，可以继续建单。返回 0 表示挂单已经不在集合里，当前请求不能继续使用它。','For a single listing, a ZREM result of 1 lets this request proceed. A result of 0 means the listing is no longer available to this buyer.')],
      [t('还要考虑建单失败','Plan for failed writes'),t('Redis 移除挂单与 MySQL 建单是两个操作。如果中途失败，恢复前必须核对订单和资产归属，避免把已经成交的物品重新上架。','Redis removal and MySQL order creation are separate operations. Recovery must check the order and asset ownership before relisting to avoid selling a completed trade again.')]],
    contact:[t('Go 后端开发实习 / 2027 届校招','Go internships · 2027 graduate roles'),t('联系尹康','Contact Yin Kang'),
      t('欢迎通过邮件联系我，交流后端开发岗位或项目实现。','Feel free to email me about backend roles or the projects featured here.')]
  }
}


const notePages=['conflict','outbox','matching','review'];
function noteData(){
  const d=content();
  return [d.note1,d.note2,d.note3,
    ['AI / Testing',t('用 Codex 梳理支付流程后，我怎样验证结果？','How I verify AI-assisted changes'),
    t('读购票代码时，我先让 Codex 帮我找到支付和出票相关的状态变化。验收时，我需要能在数据库和界面中观察到的结果。','I used Codex to trace payment and ticket state changes in the booking code. For acceptance, I needed results observable in the database and UI.'),
    [t('先从一笔失败订单开始','Start with a decline'),t('在空库中创建场次，选座后模拟拒付。我核对了四件事。支付失败、订单取消、座位恢复可售、没有票据。只看到页面上的失败提示还不足以判断座位是否释放。','I started with an empty database, booked a seat and simulated a decline. I checked the failed payment, canceled order, available seat and absence of tickets. An error message alone cannot prove the seat was released.')],
    [t('再检查成功后的重复操作','Check repeated actions'),t('重新选座并模拟支付成功，检查订单已确认且只生成一张票。主办方核销后，重复提交同一票码应显示已使用。','I booked again and simulated payment. The confirmed order had exactly one ticket. After check-in, scanning the same code again should show that it has already been used.')],
    [t('换到交易系统','Apply the same idea to trades'),t('在饰界 CS2 中，我用 Codex 梳理结算调用链，再对照接口返回与 MySQL 流水核实入账。重复请求即使再次返回成功，卖家也只能收到一笔钱。','In Shijie CS2, I traced the settlement flow with Codex and checked the API response against the MySQL ledger. A repeated confirmation may return success while the seller is credited only once.')]]];
}
function openPanel(html){
  $('#body').innerHTML=html;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function contact(){
  const [tag,name]=content().contact;
  openPanel('<small>'+tag+'</small><h2 id="title">'+name+'</h2><p>'+t('欢迎通过邮件联系我，交流后端开发岗位或项目实现。','Email me about backend roles or the projects featured here.')+'</p><div class="links">'+link('mailto:yinkang.mail@gmail.com','yinkang.mail@gmail.com')+external('https://github.com/58urrkz','GitHub')+'</div><a class="btn primary" href="'+pdf()+'" download>'+icon('download')+t('下载简历','Download résumé')+'</a>');
}
document.querySelectorAll('[data-open="contact"]').forEach(btn=>btn.onclick=contact);
$('.close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
function commands(){
  menu(false);
  const items=[
    ['ask',t('作品问答','Portfolio Q&A'),assistant,'问题 提问'],
    ['brief',t('求职速览','Recruiter overview'),'brief.html','hr 求职'],
    ['source',t('Go 源码阅读器','Go source reader'),'seatlock.html#reader','code 代码'],
    ['whoami',t('关于尹康','About Yin Kang'),'index.html#about','education 学校 专业 毕业 时间 学历'],
    ['projects',t('精选项目','Projects'),'index.html#projects','作品'],
    ['seatlock',t('SeatLock 演出购票系统','Ticket booking'),'seatlock.html','gin 票务 抢票 座位 并发 lock'],
    ['k6',t('压测报告','Load test results'),'seatlock.html#benchmark','p95 延迟 压测'],
    ['trade',t('饰界 CS2 交易与租赁','Shijie CS2'),'trade.html','go-zero 租赁 redis 交易'],
    ['lab',t('后端实验室','Backend lab'),'lab.html','模拟 抢座 结算 状态'],
    ['skills',t('技术能力','Skills'),'index.html#about','技术栈 go mysql'],
    ['resume',t('在线简历','Résumé'),'resume.html','cv'],
    ['download',t('下载简历','Download résumé'),pdf(),'pdf'],
    ['contact',t('联系我','Contact'),contact,'邮箱 email 联系方式'],
    ['theme',t('切换深浅模式','Toggle theme'),()=>theme(!root.classList.contains('dark')),'主题 dark'],
    ...noteData().map(([tag,title],i)=>['blog',title,notePages[i]+'.html',tag+' 技术笔记'])
  ];
  openPanel('<small>YK / Terminal</small><h2 id="title">'+t('搜索与快捷命令','Search and commands')+'</h2><input id="query" autocomplete="off"><div id="choices"></div>');
  const q=$('#query'),list=$('#choices');
  q.placeholder=t('输入项目、技术、whoami 或 skills','Search projects, skills or whoami');
  q.ariaLabel=q.placeholder;
  q.oninput=()=>{
    list.replaceChildren();
    const terms=q.value.trim().toLowerCase().split(/\s+/);
    for (const [key,name,url,tags] of items){
      const haystack=[key,name,tags].join(' ').toLowerCase();
      if(!terms.every(x=>haystack.includes(x)))continue;
      const node=document.createElement(typeof url==='string'?'a':'button');
      if(typeof url==='string'){node.href=url;if(key==='download') node.download=''}
      node.onclick=()=>{dialog.close();if(typeof url==='function')url()};
      node.innerHTML='<code>'+key+'</code><span>'+name+'</span>';
      list.append(node);
    }
    if(!list.childElementCount)list.textContent=t('没有匹配的内容','No matches');
  };
  q.oninput();q.focus();
  q.onkeydown=e=>{if(e.key==='Enter')list.firstElementChild?.click()};
  $('#body').onkeydown=e=>{
    if(!dialog.contains(q))return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      const nodes=[q,...list.children],idx=nodes.indexOf(document.activeElement);
      nodes[(idx+(e.key==='ArrowDown'?1:-1)+nodes.length)%nodes.length].focus();
    }
  };
}
$('#command').onclick=commands;
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();commands()}
});
function mount(render){
  draw=render;
  render();
  if(location.hash) requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}));
}
translate();
if(here==='resume')mount(()=>{
  document.title=t('尹康 · 在线简历','Yin Kang · Résumé');
  main.innerHTML='<div class="sectionhead"><h1>'+t('尹康的简历','Yin Kang’s résumé')+'</h1><a class="btn primary" download href="'+pdf()+'">'+icon('download')+t('下载 PDF','Download PDF')+'</a></div><p>'+link(pdf(),t('用浏览器打开 PDF','Open PDF in browser'))+'</p><object class="pdf" data="'+pdf()+'" type="application/pdf">'+link(pdf(),t('查看完整简历','Open résumé'))+'</object>';
});
function assistant(){
  const d=content();
  // Local extractive search. Rank words and Chinese bigrams across the approved portfolio only.
  const docs=[
    [t('你擅长哪些技术？','Which technologies do you use?'),'技术栈 skills backend 开发语言',t('我用 Go、Gin 和 go-zero 开发 REST API，用 MySQL 和 Redis 处理并发写入与挂单撮合，用 k6 和 PowerShell 验证结果。','I use Go, Gin and go-zero for REST APIs, MySQL and Redis for transactions and matching, and k6 and PowerShell for verification.'),'index.html#about'],
    [t('如何防止重复锁座？','How do you prevent double booking?'),'超卖 抢座 seatlock 乐观锁 行锁 concurrency',d.seat[3][1],'seatlock.html'],
    [t('怎么避免重复入账？','How do you avoid duplicate credits?'),'饰界 cs2 确认收货 交易 幂等 结算 idempotent',d.trade[4][1],'trade.html#tests'],
    [t('压测结果如何？','What did the load test show?'),'并发量 p95 延迟 k6 测试 50 performance',d.seat[5][1],'seatlock.html#benchmark'],
    [t('你什么时候毕业？','When do you graduate?'),'学历 学校 教育 大学 专业 实习 求职 岗位 education school internship',t('就读于湖南三一工业职业技术学院软件技术专业，预计 2027 年 6 月毕业，求职方向为 Go 后端开发实习和 2027 届校招。','I study Software Technology at Hunan Sany Polytechnic College and expect to graduate in June 2027. I am looking for Go backend internships and graduate roles.'),'index.html#about'],
    [t('有哪些项目？','Which projects have you built?'),'项目经历 介绍 项目经验 代表作 projects',t('我改造了 SeatLock 购票后端，处理并发锁座与异步支付。个人项目饰界 CS2 涉及饰品挂单撮合、交易与租赁结算。','I reworked the SeatLock booking backend and built Shijie CS2, a trading and rental backend with matching and settlement.'),'index.html#projects'],
    [t('如何联系尹康？','How can I contact you?'),'邮箱 联系方式 email github contact', 'yinkang.mail@gmail.com · GitHub @58urrkz','index.html#about'],
    [t('支付被拒绝怎么办？','What happens after a payment is declined?'),'异步支付 outbox 失败 拒付 出票 票据',d.seat[4][1],'seatlock.html'],
    [t('租赁结算如何验收？','How is a rental refund checked?'),'租赁 退还 租金 押金 余额 rental',d.trade[5][1],'trade.html'],
    ...noteData().map(([tag,title,intro,part],i)=>[title,tag,part[1],notePages[i]+'.html'])
  ];
  openPanel('<small>YK / Q&amp;A</small><h2 id="title">'+t('作品问答','Portfolio Q&A')+'</h2><p class="muted">'+t('仅在浏览器内检索简历和项目笔记。','Search the résumé and project notes locally in this browser.')+'</p><form id="askForm"><input id="query" maxlength="180" autocomplete="off"><button class="btn primary">'+t('提问','Ask')+'</button></form><div id="suggest"></div><div id="answer" aria-live="polite"></div>');
  const input=$('#query'),answer=$('#answer');
  input.placeholder=t('例如，抢票时如何防止超卖？','How does seat locking work?');
  input.ariaLabel=input.placeholder;
  function terms(str){
    const words=str.toLowerCase().match(/[a-z0-9]+|[\u3400-\u9fff]+/g)||[];
    const stop=['do','the','is','you','a','how','what','are','to','it','and','of','when','哪些','如何','什么','怎么','你的','可以','一个','介绍'];
    return new Set(words.flatMap(w=>/^[a-z0-9]/.test(w)?[w]:Array.from({length:w.length-1},(_,i)=>w.slice(i,i+2))).filter(w=>!stop.includes(w)));
  }
  function ask(){
    const keys=terms(input.value);
    const ranked=docs.map(([q,tags,body,url])=>{
      const head=terms(q+' '+tags), detail=terms(body);
      let score=0;
      for(const key of keys)score+=head.has(key)?4:detail.has(key)?1:0;
      return {score,q,body,url};
    }).sort((a,b)=>b.score-a.score);
    const top=ranked[0];
    answer.innerHTML=top.score?'<h3>'+top.q+'</h3><p>'+top.body+'</p><div class="links">'+link(top.url,t('查看相关内容','Read the source'))+'</div>':'<p>'+t('目前没有找到相关记录。可以试试“锁座”“结算”“技术栈”或直接联系我。','No matching record. Try “booking”, “settlement” or “skills”, or contact me.')+'</p>';
  }
  for(const [q] of docs.slice(0,4)){
    const b=document.createElement('button');
    b.textContent=q;b.onclick=()=>{input.value=q;ask()};$('#suggest').append(b);
  }
  $('#askForm').onsubmit=e=>{e.preventDefault();ask()};
  input.focus();
}
document.querySelectorAll('.ask').forEach(b=>b.onclick=assistant);

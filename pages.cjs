// Regenerate the standalone page shells after editing the shared header and footer.
const fs=require('node:fs');
const base=__dirname+'/dist/';
const home=fs.readFileSync(base+'index.html','utf8');
const pages={brief:"求职速览",seatlock:'SeatLock 演出购票系统',trade:'饰界 CS2 交易与租赁',lab:'后端实验室',notes:'技术笔记',conflict:'如何解读抢票压测的 409',outbox:'事务发件箱与支付',matching:'Redis 挂单撮合',review:'AI 辅助开发与验收',resume:'在线简历'};
const labArchitecture=`
<details class="wrap lab-architecture" id="architecture">
  <summary data-en="Explore the SeatLock architecture in 3D">查看 SeatLock 三维架构</summary>
  <div class="hero architecture-stage">
    <button class="scene" aria-pressed="false" aria-label="展开服务器架构">
      <img class="poster" src="server.svg" alt="">
      <span class="space" aria-hidden="true"></span>
      <span class="hint" data-en="Explore layers">点击展开架构</span>
    </button>
    <div id="layers" hidden>
      <button data-layer="0">Go</button>
      <button data-layer="1">Redis</button>
      <button data-layer="2">MySQL</button>
      <button data-layer="3" data-en="Trace a request">模拟请求</button>
      <p id="layerInfo" aria-live="polite"></p>
    </div>
  </div>
</details>`;
for (const [id,title] of Object.entries(pages)){
  const script=id==='brief'?'brief':['seatlock','trade'].includes(id)?'projects':id==='lab'?'lab':id==='resume'?'':'notes';
  const page=home.replace(/<main>[\s\S]*?<\/main>/,'<main id="page" class="wrap"></main>'+(id==='lab'?labArchitecture:''))
    .replace(/<title>.*?<\/title>/,'<title>'+title+' · 尹康</title>')
    .replace('data-page="home"','data-page="'+id+'"')
    .replaceAll('href="#home"','href="index.html#home"').replaceAll('href="#projects"','href="index.html#projects"').replaceAll('href="#about"','href="index.html#about"')
    .replace('</head>',(id==='lab'?'<script defer src="runs.js"></script><script defer src="experiments.js"></script><script defer src="server.js"></script>':id==='seatlock'||id==='trade'?'<script defer src="reader.js"></script>':'')+(script?'<script defer src="'+script+'.js"></script>':'')+'</head>');
  fs.writeFileSync(base+id+'.html',page);
}

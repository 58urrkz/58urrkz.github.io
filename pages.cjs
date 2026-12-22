// Regenerate the standalone page shells after editing the shared header and footer.
const fs=require('node:fs');
const base=__dirname+'/dist/';
const home=fs.readFileSync(base+'index.html','utf8');
const pages={brief:"求职速览",seatlock:'SeatLock 演出购票系统',trade:'饰界 CS2 交易与租赁',lab:'后端实验室',notes:'技术笔记',conflict:'如何解读抢票压测的 409',outbox:'事务发件箱与支付',matching:'Redis 挂单撮合',review:'AI 辅助开发与验收',resume:'在线简历'};
for (const [id,title] of Object.entries(pages)){
  const script=id==='brief'?'brief':['seatlock','trade'].includes(id)?'projects':id==='lab'?'lab':id==='resume'?'':'notes';
  const page=home.replace(/<main>[\s\S]*?<\/main>/,'<main id="page" class="wrap"></main>')
    .replace(/<title>.*?<\/title>/,'<title>'+title+' · 尹康</title>')
    .replace('data-page="home"','data-page="'+id+'"')
    .replaceAll('href="#home"','href="index.html#home"').replaceAll('href="#projects"','href="index.html#projects"').replaceAll('href="#about"','href="index.html#about"')
    .replace(' class="current"','').replace('</head>',(id==='lab'?'<script defer src="runs.js"></script><script defer src="experiments.js"></script>':id==='seatlock'||id==='trade'?'<script defer src="reader.js"></script>':'')+(script?'<script defer src="'+script+'.js"></script>':'')+'</head>');
  fs.writeFileSync(base+id+'.html',page);
}

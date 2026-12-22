// Orthographic projection of three rounded slabs. A static illustration covers small displays.
const scene = document.querySelector('.scene');
if (scene) {
  const space=scene.querySelector('.space');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=matchMedia('(max-width: 740px)');
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const svg=`<svg viewBox="0 0 660 510" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
  <linearGradient id="glass" x2=".6" y2="1"><stop stop-color="#92caff"/><stop offset=".45" stop-color="#daeaff"/><stop offset="1" stop-color="#f4ffff"/></linearGradient>
  <linearGradient id="sky" x2=".55" y2="1"><stop stop-color="#70d4ff"/><stop offset=".4" stop-color="#386fff"/><stop offset="1" stop-color="#1537fb"/></linearGradient>
  ${['#1c54ff','#a4cfff'].map((color,i)=>'<linearGradient id="wall'+i+'"><stop stop-color="'+color+'"/><stop offset=".05" stop-color="#ffffff" stop-opacity=".35"/><stop offset=".42" stop-color="'+color+'"/><stop offset=".50" stop-color="#ffffff" stop-opacity=".47"/><stop offset=".57" stop-color="'+color+'"/><stop offset="1" stop-color="'+(i?'#6097ff':'#0010a5')+'"/></linearGradient>').join('')}
  <filter id="shade" x="-75%" y="-100%" width="250%" height="300%"><feGaussianBlur stdDeviation="12"/></filter>
  </defs>
  ${[2,1,0].map(i=>`<g class="tier">
    <rect x="-142" y="-142" width="284" height="284" rx="23" fill="#2055f7" filter="url(#shade)" opacity=".45"/>
    <path fill="${i?'#9bcaff':'#1641f0'}" stroke="#6cabff"/>
    <path fill="url(#wall${i?1:0})" stroke="white" stroke-opacity=".85"/>
    <g>${repeat(3,k=>'<circle r="3.8" fill="#efffff" cx="'+(k*15+32)+'" cy="18"/>')}<rect x="105" y="15" width="66" height="6" rx="3" fill="#356cde"/><rect x="105" y="15" width="39" height="6" rx="3" fill="white"/></g>
    <g>${repeat(19,k=>'<rect x="'+(k*6+68)+'" y="10" width="2.8" height="16" rx="1" fill="'+(i?'#4786f7':'#081ebf')+'"/>')}</g>
    <g><rect x="-146" y="-146" width="292" height="292" rx="24" fill="url(#${i?'glass':'sky'})" stroke="white" stroke-width="3"/>
    <rect x="-138" y="-138" width="276" height="276" rx="18" fill="none" stroke="white" opacity=".75" stroke-width="2"/>
    <path d="M-130 -115Q-130 -130 -115 -130H104Q-78 -95 -130 85Z" fill="white" opacity=".13"/>
    <text x="0" y="30" text-anchor="middle" font-family="Arial" font-weight="1000" font-style="italic" font-size="106" fill="white" letter-spacing="-8">${i?'':'GO'}</text>
    ${!i?'<path d="M-103 -23h22m-36 13h26m-16 13h17" stroke="white" stroke-width="5"/>':''}</g>
  </g>`).join('')}
  </svg>`;
  space.innerHTML=svg+['Go · API','Redis · Cache','MySQL · DB'].map((name,i)=>'<span style="top:'+(22+i*22)+'%">'+name+'</span>').join('');
  const layers=[...space.querySelectorAll('.tier')].reverse();
  let a=0,b=0,gap=0,tx=0,ty=0,expanded=false,frame;
  function drawRig(){
    const radians=(45+a*13)*Math.PI/180, h=.49+b*.09;
    const cos=Math.cos(radians),sin=Math.sin(radians);
    const thickness=42*Math.sqrt(1-h*h);
    layers.forEach((layer,i)=>{
      const [shadow,back,front,lights,vents,top]=layer.children;
      const y=228+(i-1)*(79+32*gap);
      const point=(x,z,d=0)=>[330+x*cos+z*sin,y+h*(z*cos-x*sin)+d].join(',');
      const left=[330-122*cos-122*sin-24, y+h*(122*sin-122*cos)];
      const right=[330+122*cos+122*sin+24, y+h*(122*cos-122*sin)];
      // Close the visible sides along the vertical silhouette tangents.
      const at=(p,d)=>[p[0],p[1]+d].join(',');
      const wall='M'+at(left,0)+' L'+point(-122,146)+' L'+point(122,146)+' Q'+point(146,146)+' '+point(146,122)+' L'+at(right,0)+' v'+thickness+' L'+point(146,122,thickness)+' Q'+point(146,146,thickness)+' '+point(122,146,thickness)+' L'+point(-122,146,thickness)+' L'+at(left,thickness)+' Z';
      back.setAttribute('d',wall);front.setAttribute('d',wall);
      const matrix='matrix('+[cos,-sin*h,sin,cos*h,330].join(' ')+' ';
      top.setAttribute('transform',matrix+y+')');
      shadow.setAttribute('transform',matrix+(y+thickness+19)+')');
      lights.setAttribute('transform','matrix('+[sin,cos*h,0,1,point(-146,-122)].join(' ')+')');
      vents.setAttribute('transform','matrix('+[cos,-sin*h,0,1,point(-122,146)].join(' ')+')');
    });
  }
  function update(){
    cancelAnimationFrame(frame);
    const k=reduce.matches?1:.16;
    a+=(tx-a)*k;b+=(ty-b)*k;gap+=(Number(expanded)-gap)*k;
    drawRig();
    if(Math.abs(tx-a)+Math.abs(ty-b)+Math.abs(Number(expanded)-gap)>.003)frame=requestAnimationFrame(update);
  }
  scene.onpointermove=e=>{
    if(reduce.matches||mobile.matches)return;
    const r=scene.getBoundingClientRect();
    tx=(e.clientX-r.left)/r.width*2-1;ty=(e.clientY-r.top)/r.height*2-1;
    update();
  };
  scene.onpointerleave=()=>{tx=ty=0;update()};
  scene.onclick=()=>{
    expanded=!expanded;
    scene.setAttribute('aria-pressed',expanded);
    const hint=scene.querySelector('.hint');
    hint.dataset.en=expanded?'Collapse layers':'Explore layers';
    hint.dataset.zh=expanded?'收起架构':'点击展开架构';
    hint.textContent=t(hint.dataset.zh,hint.dataset.en);
    update();
  };
  drawRig();
  const panel=$('#layers');
  let timer,step=0;
  function focusLayer(index){
    step=index;
    $('#layerInfo').textContent=[
      t('Gin 接收选座请求，校验参数和用户身份。','Gin validates the seat request and caller.'),
      t('使用 Redis 策略时，先尝试 SET NX 获取短期锁。','In Redis mode, SET NX attempts a short lock.'),
      t('MySQL 校验版本并写入订单，唯一索引限制有效占用。','MySQL checks the version and commits the order with a unique active-seat constraint.')
    ][index];
    panel.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',index===i));
    scene.dataset.layer=index;
  }
  panel.onclick=e=>{
    if(!e.target.matches('button'))return;
    clearInterval(timer);
    const n=+e.target.dataset.layer;
    if(n!==3){focusLayer(n);return}
    focusLayer(0);
    timer=setInterval(()=>{focusLayer(step+1);if(step===2)clearInterval(timer)},1550)
  };
  document.addEventListener('translated',()=>focusLayer(step));
  scene.addEventListener('click',()=>{
    panel.hidden=!expanded;
    scene.closest('.hero').classList.toggle('exploded',expanded);
    clearInterval(timer);
    if(expanded)focusLayer(0);
  });
  const architecture=scene.closest('details');
  let webglRequested=false;
  function loadWebGL(){
    if(webglRequested||mobile.matches||reduce.matches||location.protocol==='file:'||!window.WebGL2RenderingContext)return;
    if(architecture&&!architecture.open)return;
    webglRequested=true;
    const script=document.createElement('script');script.src='rig.bundle.js';script.async=true;
    document.head.append(script);
  }
  architecture?.addEventListener('toggle',loadWebGL);
  loadWebGL();
}

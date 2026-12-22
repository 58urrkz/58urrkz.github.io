import {Scene,WebGLRenderer,OrthographicCamera,Group,Color,Mesh,CanvasTexture,SRGBColorSpace,MeshStandardMaterial,MeshBasicMaterial,PlaneGeometry,HemisphereLight,DirectionalLight,SphereGeometry,BoxGeometry} from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
function build(el){
 const renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
 const world=new Scene(),cam=new OrthographicCamera(-4.65,4.65,3.59,-3.59,.1,90)
 cam.position.set(0,6.15,11);cam.lookAt(0,0,0)
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
 const rig=new Group();world.add(rig)
 const light=(x,y,z,color,intensity)=>{
   const sun=new DirectionalLight(color,intensity)
   sun.position.set(x,y,z); world.add(sun)
 }
 world.add(new HemisphereLight(0xe8f6ff,0x6375df,1.55))
 light(-4,9,2,0xffffff,1.85);light(6,3,-3,0x96d3ff,1.55);light(-4,2,6,0xbde2ff,.74)
 function part(parent,geometry,material,x,y,z){
   const m=new Mesh(geometry,material)
   m.position.set(x,y,z);parent.add(m);return m
 }
 const finish=(color,metalness=.25,roughness=.23)=>new MeshStandardMaterial({color,metalness,roughness})
 const ink=color=>new MeshBasicMaterial({color})
 const plate=new RoundedBoxGeometry(3.88,.48,3.88,5,.17)
 const trim=new RoundedBoxGeometry(3.79,.062,3.79,4,.03)
 const glass=new RoundedBoxGeometry(3.82,.23,3.82,5,.1)
 const cell=new SphereGeometry(.036,12,10)
 const slit=new BoxGeometry(.036,.17,.018)
 const stack=[],beams=[]
 const cyan=ink(0x65efff),snow=ink(0xf1ffff),navy=finish(0x123692)
 const labels=['MYSQL','REDIS','GO']
 for(let i=0;i<3;i++){
   const level=new Group();stack.push(level);rig.add(level)
   const top=i===2
   part(level,plate,finish(top?0x143ce0:0x91bbfa,.3),0,0,0)
   part(level,glass,finish(top?0x356dff:0xd8edff,.19),0,.18,0)
   part(level,trim,top?cyan:snow,0,-.186,0)
   part(level,trim,finish(top?0x09279e:0x496ad0),0,-.251,0)
   const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024
   const ctx=canvas.getContext('2d')
   const gradient=ctx.createLinearGradient(0,0,980,1024)
   gradient.addColorStop(0,top?'#76d6ff':'#e1f4ff');gradient.addColorStop(.45,top?'#306aff':'#b8d2ff');gradient.addColorStop(1,top?'#1729e9':'#ffffff')
   ctx.fillStyle=gradient;ctx.beginPath();ctx.roundRect(0,0,1024,1024,49);ctx.fill()
   ctx.strokeStyle='#e8f8ffba';ctx.lineWidth=4;ctx.stroke()
   ctx.beginPath();ctx.roundRect(26,26,972,972,34);ctx.lineWidth=2;ctx.stroke()
   ctx.fillStyle=top?'white':'#2a5afb';ctx.font=top?'italic 1000 365px Arial':'bold 108px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.fillText(labels[i],top?560:512,535)
   if(top){for(let j=0;j<3;j++)ctx.fillRect(147-j*17,444+45*j,94,16)}
   const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=4
   part(level,new PlaneGeometry(3.686,3.686),new MeshBasicMaterial({map,transparent:true}),0,.299,0).rotation.x=-Math.PI/2
   for(let k=0;k<3;k++)part(level,cell,k===1?cyan:snow,-1.42+.16*k,-.02,1.944)
   for(let k=0;k<20;k++)part(level,slit,navy,1.94,0,1.5-k*.111).rotation.y=Math.PI/2
   part(level,new BoxGeometry(.88,.063,.016),navy,.04,-.014,1.945)
   part(level,new BoxGeometry(.54,.04,.017),snow,-.12,-.014,1.953)
 }
 const glow=ink(0x25bcff)
 for(const [x,z] of [[1.78,1.78],[-1.78,1.77],[1.78,-1.78]]){
    const n=part(rig,new SphereGeometry(.068,12,10),glow,x,0,z);beams.push(n)
 }
 const surface=renderer.domElement
 function resize(){renderer.setSize(Math.round(el.clientWidth),Math.round(el.clientWidth*510/660),false)}
 let visible=true,angle=0,pitch=0,wantX=0,wantY=0,spread=0,frame=0,prev=0
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 function draw(time){
   if(!visible)return
   if(time-prev>32 || !prev){
     prev=time
     const k=reduced.matches?1:.18
     angle+=k*(wantX-angle);pitch+=k*(wantY-pitch)
     const opening=el.getAttribute('aria-pressed')==='true'
     spread+=k*(Number(opening)-spread)
     rig.rotation.y=-.72+angle
     rig.rotation.x=pitch
     rig.position.y=reduced.matches?0:Math.sin(time*.001)*.046
     stack.forEach((layer,i)=>layer.position.y=(i-1)*(1.18+spread*.48))
     beams.forEach((dot,i)=>{dot.position.y=(1-((time*.0013+i*.61)%2))*(1.18+spread*.48);dot.visible=!reduced.matches})
     renderer.render(world,cam)
   }
   if(!reduced.matches)frame=requestAnimationFrame(draw)
 }
 el.addEventListener('pointermove',ev=>{
   if(reduced.matches)return
   const box=el.getBoundingClientRect()
   wantX=((ev.clientX-box.left)/box.width-.5)*.82
   wantY=((ev.clientY-box.top)/box.height-.5)*.25
 })
 el.addEventListener('pointerleave',()=>{wantX=wantY=0})
 el.addEventListener('click',()=>{if(reduced.matches){prev=0;draw(performance.now())}})
 resize();draw(performance.now())
 surface.setAttribute('aria-hidden','true');el.append(surface);el.classList.add('hardware')
 new ResizeObserver(()=>{resize();prev=0;renderer.render(world,cam)}).observe(el)
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;cancelAnimationFrame(frame);if(visible)draw(performance.now())}).observe(el)
 surface.addEventListener('webglcontextlost',()=>{visible=false;el.classList.remove('hardware')})
}
try{build(document.querySelector('.scene'))}catch(e){console.info('SVG fallback',e.message)}

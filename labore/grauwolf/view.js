import {forest} from './wood.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
let canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.08,180)
const {PI,sin,cos,abs,min,max}=Math,C=c=>new T.Color(c),V=(...v)=>new T.Vector3(...v)
renderer.setPixelRatio(1)
let sky=new T.HemisphereLight(0xe5edff,0xe0c2aa,1.57);scene.add(sky)
function sunlight(c,i,x,y,z){let l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);return l}
let sun=sunlight(0xffeddb,2.42,-8,10,7),rim=sunlight(0xffebce,6.12,3,5,-7),fill=sunlight(0xb7d2ef,.68,6,3,3)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
forest(scene,sun)
let raster=0
function size(){
 renderer.setPixelRatio(raster?raster/innerHeight:min(devicePixelRatio,1.8,Math.sqrt(2190000/(innerHeight*innerWidth))));renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
size();addEventListener('resize',size)
async function init(){
 let variant=0,hold=false
 const loader=new GLTFLoader()
 const load=x=>loader.parseAsync(Uint8Array.from(atob(x),c=>c.charCodeAt(0)).buffer,'')
 const models=(await Promise.all([load('DATA_PS2'),load('DATA_ORIGINAL'),load('DATA_PS1')])).map(({scene:wolf,animations},index)=>{
 wolf.visible=index===0
 scene.add(wolf)
 let mixer=new T.AnimationMixer(wolf),acts=animations.map(a=>mixer.clipAction(a));acts[0].play()

 wolf.traverse(o=>{if(o.isMesh){o.castShadow=!o.name.startsWith('Fur');o.receiveShadow=true;o.frustumCulled=false;if(o.material.map)o.material.map.anisotropy=index===2?1:4;if(o.name.startsWith('Fur')){o.material.alphaToCoverage=true;o.material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;')}}}})
 return {wolf,animations,mixer,acts}
 })
 let by=id=>document.getElementById(id)
 function choose(index){
 variant=index
 models.forEach(({wolf},i)=>{
 wolf.visible=i===index
 by(['ps2','orig','ps1'][i]).setAttribute('aria-pressed',String(i===index))
 })
 }
 function pause(value){
 hold=value
 by('hold').setAttribute('aria-pressed',String(hold))
 by('hold').setAttribute('aria-label',hold?'Abspielen':'Pause')
 by('hold').title=hold?'Abspielen':'Pause'
 }
 by('ps2').onclick=()=>choose(0)
 by('ps1').onclick=()=>choose(2)
 by('orig').onclick=()=>choose(1)
 by('hold').onclick=()=>pause(!hold)
 let resButton=by('resolution')
 resButton.onclick=()=>{
 raster=raster===0?480:raster===480?240:0
 resButton.querySelector('span').textContent=raster?raster+'p':'HD'
 resButton.classList.toggle('on',raster!==0)
 canvas.style.imageRendering=raster?'pixelated':'auto'
 size()
 }
 const ort=new URLSearchParams(location.search).get('ort')
 choose(({original:1,ps1:2,ps2:0})[ort] ?? 0);pause(false)
 if(matchMedia('(pointer:fine)').matches)by('hint').textContent='Ziehen zum Drehen · Mausrad zum Zoomen'
 let sim=0,start=-10,act=0,mode=false,angle=.405,tilt=-.042,zoom=1,dest=angle,dtlt=tilt,dz=1
 let clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep
 let preset=()=>max(innerHeight<=560?17.42:19.35,9.42/camera.aspect)
 function paint(t,cmd,age,yaw,pitch,z){
 let {wolf,mixer,acts,animations}=models[variant]
 let dur=cmd==1?4:5,howl=cmd==2?smooth(age,.1,1.51)*(1-smooth(age,3.8,5)):0
 let blend=cmd?smooth(age,0,.39)*(1-smooth(age,dur-.41,dur)):0
 acts.forEach((v,i)=>{v.play();v.time=i?age%animations[i].duration:t%8;v.weight=i?(i==cmd?blend:0):1-blend})
 mixer.update(0)
 let head=wolf.getObjectByName('Head')
 let save=head.quaternion.clone()
 head.rotation.y+=clamp(Math.sin(yaw)*.16,-.16,.16)*(1-blend)
 let dist=preset()*z
 let close=1-smooth(dist,5.2,preset()),target=V(0,(innerHeight<=560?4.74:4.31)+close*3.61+(.24+.14*close)*howl,.85*close)
 pitch=max(pitch,Math.asin((1.45-target.y)/max(dist,abs(1.45-target.y)+.001)))
 camera.position.set(sin(yaw)*dist*cos(pitch),sin(pitch)*dist,cos(yaw)*dist*cos(pitch)).add(target)
 camera.lookAt(target)
 renderer.render(scene,camera)
 head.quaternion.copy(save)
 }
 function updateButtons(){
 by('pet').classList.toggle('on',act==1);by('bless').classList.toggle('on',act==2)
 by('focus').classList.toggle('on',mode);by('focus').querySelector('span').textContent=mode?'Ganzkörper':'Porträt'
 }
 function animate(k){pause(false);act=k;start=sim;updateButtons()}
 const face=()=>{mode=!mode;dz=mode?max(6.03,4.37/camera.aspect)/preset():1;dest=mode?-.226:.405;dtlt=mode?.018:-.042;updateButtons()}
 by('pet').onclick=()=>animate(1)
 by('bless').onclick=()=>animate(2)
 by('focus').onclick=face
 by('reset').onclick=()=>{mode=false;dest=.405;dtlt=-.042;dz=1;animate(0)}
 const adjust=k=>{dz=clamp(dz*k,4.5/preset(),1.28);mode=dz<.72;updateButtons()}
 let pts=new Map,travel=0,span=()=>{let [a,b]=[...pts.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 window.addEventListener('pointerdown',()=>by('hint').style.opacity=0,{once:true})
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,e);travel=pts.size==1?0:100}
 canvas.onpointermove=e=>{
 if(!pts.has(e.pointerId))return
 let old=pts.get(e.pointerId),dx=e.x-old.x,dy=e.y-old.y,prev=pts.size==2?span():0
 pts.set(e.pointerId,e);travel+=abs(dx)+abs(dy)
 if(pts.size==2)adjust((prev+1)/(span()+1))
 else{dest-=dx*.009;dtlt=clamp(dtlt+dy*.004,-.18,.71)}
 }
 canvas.onpointerup=e=>{if(pts.size==1&&travel<8)animate(1);pts.delete(e.pointerId)}
 canvas.onpointercancel=canvas.onlostpointercapture=e=>pts.delete(e.pointerId)
 canvas.onwheel=e=>{e.preventDefault();adjust(Math.exp(clamp(e.deltaY,-150,150)*.0015))}
 window.onkeydown=e=>{
 if(e.key.toLowerCase()==='a')choose(1)
 if(e.key.toLowerCase()==='c')choose(2)
 if(e.key.toLowerCase()==='b')choose(0)
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)pause(!hold)}
 if(e.key==='ArrowLeft')dest+=.24;if(e.key=='ArrowRight')dest-=.24
 if(e.key=='+')adjust(.88);if(e.key=='-')adjust(1.13)
 if(e.key=='1')animate(1);if(e.key=='2')animate(2);if(e.key=='3')face();if(e.key=='Escape')by('reset').click()}
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 let last=performance.now(),paused=false
 function frame(now){
 if(paused)return
 let dt=min(.085,(now-last)/1000);last=now;if(!hold)sim+=dt
 if(act&&sim-start>models[0].animations[act].duration)animate(0)
 let w=1-Math.exp(-dt*11)
 angle+=(dest-angle)*w;tilt+=(dtlt-tilt)*w;zoom+=(dz-zoom)*w
 paint(sim,act,sim-start,angle,tilt,zoom)
 requestAnimationFrame(frame)}
 if(location.hash==='#film')window.snap=(...args)=>{paused=true;paint(...args)}
 window.ready=true
 if(location.hash!=='#film')frame(last)
 else paint(0,0,0,.405,-.042,1)
}
init().catch(err=>{document.getElementById('hint').textContent='Fehler beim Laden des Wolfs. Bitte die Datei in Chrome öffnen.';console.error(err)})

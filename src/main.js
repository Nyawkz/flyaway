import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {createFly} from './fly/model.js';
import {LIFNetwork} from './brain/lif.js';

const canvas=document.querySelector('#scene');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(); scene.fog=new THREE.Fog('#0a131a',8,24);
const camera=new THREE.PerspectiveCamera(42,1,.05,100);
const hemi=new THREE.HemisphereLight('#b7e9e2','#20252a',2.1);scene.add(hemi);
const key=new THREE.DirectionalLight('#fff0d6',3);key.position.set(4,7,5);key.castShadow=true;scene.add(key);
const rim=new THREE.DirectionalLight('#4ab5b1',1.8);rim.position.set(-5,2,-4);scene.add(rim);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:'#101d24',roughness:.92}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.05;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(40,80,'#29414a','#182b34');grid.position.y=-1.04;scene.add(grid);
const fly=createFly(scene);fly.root.position.set(0,0,0);
const brain=new LIFNetwork(96);
let running=true,mode='side',elapsed=0,last=performance.now(),frames=0,fpsTime=last,frameFps=0;
let yaw=.45,pitch=.12,distance=4.2,drag=null,moveX=0,moveY=0;
const target=new THREE.Vector3(0,0,0);
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(canvas);resize();
function setMode(m){mode=m;document.querySelectorAll('[data-camera]').forEach(b=>b.classList.toggle('active',b.dataset.camera===m));}
document.querySelectorAll('[data-camera]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.camera)));
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;yaw-=dx*.006;pitch=Math.max(-1.1,Math.min(1.1,pitch+dy*.005));});
canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('wheel',e=>{distance=Math.max(1.1,Math.min(12,distance+e.deltaY*.006));},{passive:true});
const joy=document.querySelector('#joystick'),stick=document.querySelector('#stick');let joyPointer=null;
function joyMove(e){const r=joy.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),max=25,len=Math.hypot(dx,dy),k=len>max?max/len:1;moveX=dx*k/max;moveY=-dy*k/max;stick.style.transform=`translate(${dx*k}px,${dy*k}px)`;}
joy.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);joyMove(e);});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)joyMove(e);});
function joyEnd(){joyPointer=null;moveX=moveY=0;stick.style.transform='translate(0,0)';}
joy.addEventListener('pointerup',joyEnd);joy.addEventListener('pointercancel',joyEnd);
document.querySelector('#pause').addEventListener('click',e=>{running=!running;e.currentTarget.textContent=running?'Ⅱ':'▶';document.querySelector('#sim-status').textContent=running?'SIMULATING':'PAUSED';});
function panel(name){
 const title=document.querySelector('#panel-title'),content=document.querySelector('#panel-content');
 const snap=brain.snapshot();const groups=brain.groups;
 const rows=(a,b)=>Array.from({length:b-a},(_,k)=>{const i=a+k,v=snap.rates[i];return `<div class="neuron-row"><span>Neuron ${String(i).padStart(3,'0')}</span><b>${(v*100).toFixed(1)}%</b></div><div class="bar"><i style="width:${Math.min(100,v*500)}%"></i></div>`;}).join('');
 if(name==='brain'){title.textContent='Brain overview';content.innerHTML=`<div class="metric-grid"><div class="metric"><label>MODEL NEURONS</label><strong>96</strong></div><div class="metric"><label>TOTAL SPIKES</label><strong>${snap.spikes.toLocaleString()}</strong></div><div class="metric"><label>ACTIVE NOW</label><strong>${snap.active}</strong></div><div class="metric"><label>SIM TICKS</label><strong>${snap.tick.toLocaleString()}</strong></div></div><div class="section-title">NETWORK REGIONS</div><div class="region"><span>Visual input layer</span><span>24 neurons</span></div><div class="region"><span>Sensory layer</span><span>18 neurons</span></div><div class="region"><span>Local interneurons</span><span>36 neurons</span></div><div class="region"><span>Motor output layer</span><span>18 neurons</span></div><p class="note">Prototype network only. This is not yet a FlyWire-derived connectome. Neural spikes are calculated every simulation step.</p>`;}
 if(name==='activity'){title.textContent='Neural activity';content.innerHTML=`<div class="metric-grid"><div class="metric"><label>ACTIVE NEURONS</label><strong>${snap.active} / 96</strong></div><div class="metric"><label>SPIKE COUNT</label><strong>${snap.spikes}</strong></div></div><div class="section-title">LIVE NEURON FIRING · 0–23</div><div class="neuron-list">${rows(0,24)}</div>`;}
 if(name==='anatomy'){title.textContent='Anatomy';content.innerHTML=`<div class="section-title">BODY COMPONENTS</div><div class="region"><span>Compound eyes</span><span>2</span></div><div class="region"><span>Legs / articulated</span><span>6</span></div><div class="region"><span>Wings</span><span>2</span></div><div class="region"><span>Abdominal segments</span><span>6</span></div><div class="region"><span>Halteres</span><span>2</span></div><p class="note">Procedural anatomical mesh. Joint and muscle mechanics are currently illustrative, not yet calibrated to measured Drosophila biomechanics.</p>`;}
 if(name==='environment'){title.textContent='World';content.innerHTML=`<div class="section-title">SENSORY INPUTS</div><div class="region"><span>Light intensity</span><span>0.25</span></div><div class="region"><span>Touch stimulus</span><span>0.00</span></div><div class="region"><span>Odor signal</span><span>0.10</span></div><div class="region"><span>Visual motion</span><span>0.20</span></div><p class="note">The current world is a minimal test scene. Sensory inputs are passed into the LIF network; richer ray-based vision and contact sensing are next.</p>`;}
}
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-panel]').forEach(x=>x.classList.toggle('active',x===b));panel(b.dataset.panel);}));
panel('brain');
function animate(now){
 requestAnimationFrame(animate);const dt=Math.min(.05,(now-last)/1000);last=now;
 if(running){elapsed+=dt;
  const motor=brain.step({light:.25+Math.max(0,Math.sin(elapsed*.7))*.3,touch:Math.max(0,moveY)*.18,odor:.1,motion:Math.abs(moveX)*.3});
  const forward=moveY*.7+motor.forward*.9,turn=moveX*.9+motor.turn*.4;
  fly.root.position.x+=Math.sin(yaw)*forward*dt*1.6+Math.cos(yaw)*turn*dt*.65;
  fly.root.position.z+=Math.cos(yaw)*forward*dt*1.6-Math.sin(yaw)*turn*dt*.65;
  fly.root.position.y=Math.max(-.1,fly.root.position.y+Math.max(0,-moveY)*dt*.6-mathGravity(dt));
  fly.root.rotation.y=Math.atan2(Math.sin(yaw)*forward+Math.cos(yaw)*turn,Math.cos(yaw)*forward-Math.sin(yaw)*turn);
  fly.update(motor,elapsed);
 }
 const p=fly.root.position;target.set(p.x,p.y,p.z);
 if(mode==='first'){
   const eye=new THREE.Vector3(p.x,p.y+.13,p.z+.62);camera.position.copy(eye);
   camera.lookAt(eye.x+Math.sin(fly.root.rotation.y),eye.y,eye.z+Math.cos(fly.root.rotation.y));
 }else{
   const d=mode==='side'?distance:distance*1.25;
   const sideOffset=mode==='side'?new THREE.Vector3(d*.15,d*.2,d):new THREE.Vector3(Math.sin(yaw)*d*.55,d*.38,Math.cos(yaw)*d);
   camera.position.copy(target).add(new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch)*d+sideOffset.x,Math.sin(pitch)*d+sideOffset.y,Math.cos(yaw)*Math.cos(pitch)*d+sideOffset.z));
   camera.lookAt(target);
 }
 renderer.render(scene,camera);
 frames++;if(now-fpsTime>500){frameFps=Math.round(frames*1000/(now-fpsTime));frames=0;fpsTime=now;document.querySelector('#fps').textContent=frameFps+' FPS';}
 document.querySelector('#position').textContent=`${p.x.toFixed(2)} · ${p.y.toFixed(2)} · ${p.z.toFixed(2)}`;
 const snap=brain.snapshot();document.querySelector('#spikes').textContent=snap.spikes.toLocaleString();document.querySelector('#active-neurons').textContent=snap.active;
 if(now%250<20 && document.querySelector('#panel-title').textContent!=='') {const active=document.querySelector('.dock-tab.active');if(active)panel(active.dataset.panel);}
}
function mathGravity(dt){return dt*.025;}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
document.querySelector('#sim-status').textContent='SIMULATING';
requestAnimationFrame(animate);
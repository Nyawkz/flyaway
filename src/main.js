import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {createFly} from './fly/model.js';
import {LIFNetwork} from './brain/lif.js';

const canvas=document.querySelector('#scene');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.fog=new THREE.Fog('#0a131a',9,34);
const camera=new THREE.PerspectiveCamera(54,1,.04,120);
scene.add(new THREE.HemisphereLight('#b7e9e2','#20252a',2.1));
const key=new THREE.DirectionalLight('#fff0d6',3);key.position.set(4,7,5);key.castShadow=true;scene.add(key);
const rim=new THREE.DirectionalLight('#4ab5b1',1.8);rim.position.set(-5,2,-4);scene.add(rim);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:'#101d24',roughness:.92}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.05;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(40,80,'#29414a','#182b34');grid.position.y=-1.04;scene.add(grid);

const fly=createFly(scene);fly.root.position.set(0,.35,0);
const brain=new LIFNetwork();
let running=true,mode='side',elapsed=0,last=performance.now(),accumulator=0,frames=0,fpsTime=last;
let yaw=.55,pitch=.15,drag=null,joyPointer=null,camX=0,camY=0;
const cameraPosition=new THREE.Vector3(3.2,2.1,5.2),cameraTarget=new THREE.Vector3();
const cameraForward=new THREE.Vector3(),cameraRight=new THREE.Vector3(),worldUp=new THREE.Vector3(0,1,0);
const velocity=new THREE.Vector3();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(canvas);resize();

function setMode(m){
  mode=m;document.querySelectorAll('[data-camera]').forEach(b=>b.classList.toggle('active',b.dataset.camera===m));
  const p=fly.root.position;
  if(m==='side'){cameraPosition.set(p.x+3.2,p.y+1.4,p.z+5.4);yaw=Math.atan2(p.x-cameraPosition.x,p.z-cameraPosition.z);pitch=.12;}
  if(m==='third'){cameraPosition.set(p.x+2.2,p.y+2.1,p.z+4.4);yaw=Math.atan2(p.x-cameraPosition.x,p.z-cameraPosition.z);pitch=.22;}
  if(m==='first'){cameraPosition.set(p.x,p.y+.13,p.z+.05);yaw=fly.root.rotation.y;pitch=0;}
}
document.querySelectorAll('[data-camera]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.camera)));
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;yaw-=dx*.005;pitch=clamp(pitch+dy*.004,-1.48,1.48);});
canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('wheel',e=>{const f=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));cameraPosition.addScaledVector(f,e.deltaY*.004);},{passive:true});

// The virtual stick moves the observer camera, never the fly.
const joy=document.querySelector('#joystick'),stick=document.querySelector('#stick');let moveX=0,moveY=0;
function joyMove(e){const r=joy.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),max=25,len=Math.hypot(dx,dy),k=len>max?max/len:1;moveX=dx*k/max;moveY=-dy*k/max;stick.style.transform=`translate(${dx*k}px,${dy*k}px)`;}
joy.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);joyMove(e);});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)joyMove(e);});
function joyEnd(){joyPointer=null;moveX=moveY=0;stick.style.transform='translate(0,0)';}
joy.addEventListener('pointerup',joyEnd);joy.addEventListener('pointercancel',joyEnd);
document.querySelector('#pause').addEventListener('click',e=>{running=!running;e.currentTarget.textContent=running?'Ⅱ':'▶';document.querySelector('#sim-status').textContent=running?'SIMULATING':'PAUSED';});

function panel(name){
 const title=document.querySelector('#panel-title'),content=document.querySelector('#panel-content'),snap=brain.snapshot();
 const rows=(a,b)=>Array.from({length:b-a},(_,k)=>{const i=a+k,v=snap.rates[i];return `<div class="neuron-cell"><div class="neuron-row"><span>N${String(i).padStart(3,'0')}</span><b>${(v*100).toFixed(1)}%</b></div><div class="bar"><i style="width:${Math.min(100,v*500)}%"></i></div></div>`;}).join('');
 if(name==='brain'){title.textContent='Brain overview';content.innerHTML=`<div class="metric-grid"><div class="metric"><label>MODEL NEURONS</label><strong>128</strong></div><div class="metric"><label>TOTAL SPIKES</label><strong>${snap.spikes.toLocaleString()}</strong></div><div class="metric"><label>ACTIVE NOW</label><strong>${snap.active}</strong></div><div class="metric"><label>SIM TICKS</label><strong>${snap.tick.toLocaleString()}</strong></div></div><div class="section-title">NETWORK REGIONS</div><div class="region"><span>Left / right visual pathways</span><span>32</span></div><div class="region"><span>Sensory inputs</span><span>24</span></div><div class="region"><span>Interneurons + recurrent CPG</span><span>48</span></div><div class="region"><span>Motor output neurons</span><span>24</span></div><p class="note">Autonomous synthetic LIF controller. The fly's motor output is generated by neural activity; this is not a FlyWire connectome or a validated biological brain.</p>`;}
 if(name==='activity'){title.textContent='Neural activity';content.innerHTML=`<div class="metric-grid"><div class="metric"><label>ACTIVE NEURONS</label><strong>${snap.active} / 128</strong></div><div class="metric"><label>SPIKE COUNT</label><strong>${snap.spikes.toLocaleString()}</strong></div></div><div class="section-title">VISUAL NEURONS · 0–31</div><div class="neuron-list">${rows(0,32)}</div>`;}
 if(name==='anatomy'){title.textContent='Anatomy';content.innerHTML=`<div class="section-title">BODY COMPONENTS</div><div class="region"><span>Compound eyes</span><span>2</span></div><div class="region"><span>Legs / articulated</span><span>6</span></div><div class="region"><span>Wings</span><span>2</span></div><div class="region"><span>Abdominal segments</span><span>6</span></div><div class="region"><span>Halteres</span><span>2</span></div><p class="note">Procedural anatomy. Neural motor outputs animate the body; detailed muscle and joint biomechanics remain approximate.</p>`;}
 if(name==='environment'){title.textContent='World';content.innerHTML=`<div class="section-title">LIVE SENSORY INPUTS</div><div class="region"><span>Left visual field</span><span id="sense-left">—</span></div><div class="region"><span>Right visual field</span><span id="sense-right">—</span></div><div class="region"><span>Obstacle looming</span><span id="sense-loom">—</span></div><div class="region"><span>Ground proximity</span><span id="sense-ground">—</span></div><p class="note">The fly receives its own sensory signals from the simulated world. The observer camera and its joystick are not connected to the fly's nervous system.</p>`;}
}
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-panel]').forEach(x=>x.classList.toggle('active',x===b));panel(b.dataset.panel);}));
panel('brain');

function updateFly(dt){
 const p=fly.root.position;
 const heading=fly.root.rotation.y;
 const forward=new THREE.Vector3(Math.sin(heading),0,Math.cos(heading));
 const rightAxis=new THREE.Vector3(Math.cos(heading),0,-Math.sin(heading));
 // Cast three short virtual visual rays into the bounded environment.
 const rayDistance=(direction)=>{
   const limits=[];
   if(direction.x>1e-5) limits.push((7-p.x)/direction.x);
   if(direction.x< -1e-5) limits.push((-7-p.x)/direction.x);
   if(direction.z>1e-5) limits.push((7-p.z)/direction.z);
   if(direction.z< -1e-5) limits.push((-7-p.z)/direction.z);
   return Math.max(0,Math.min(...limits.filter(v=>v>=0)));
 };
 const leftDir=forward.clone().addScaledVector(rightAxis,-.62).normalize();
 const centerDir=forward;
 const rightDir=forward.clone().addScaledVector(rightAxis,.62).normalize();
 const left=clamp(1-rayDistance(leftDir)/5,0,1);
 const right=clamp(1-rayDistance(rightDir)/5,0,1);
 const looming=clamp(1-rayDistance(centerDir)/5,0,1);
 const ground=clamp((.35-p.y)*1.2,0,1);
 const ceiling=clamp((p.y-3.25)*1.2,0,1);
 const motor=brain.step({left,right,looming,odor:.12,ground,ceiling},1/120);
 // The neural motor output controls turning; no constant circular steering term.
 fly.root.rotation.y+=motor.turn*dt*1.05;
 const nextForward=new THREE.Vector3(Math.sin(fly.root.rotation.y),0,Math.cos(fly.root.rotation.y));
 const cruise=.82+motor.forward*.78-looming*.18;
 const desired=nextForward.multiplyScalar(Math.max(.28,cruise));
 velocity.lerp(desired,1-Math.exp(-dt*1.35));
 p.addScaledVector(velocity,dt);
 p.y=clamp(p.y+motor.climb*dt*.28,-.35,3.65);
 // Hard safety recovery only if numerical drift carries the fly outside the world.
 if(Math.abs(p.x)>7.15 || Math.abs(p.z)>7.15){
   p.x=clamp(p.x,-7.15,7.15);p.z=clamp(p.z,-7.15,7.15);
   fly.root.rotation.y+=Math.PI*.65;
   velocity.multiplyScalar(.35);
 }
 fly.update(motor,elapsed);
 return {left,right,looming,ground,ceiling};
}
let sensory={};
function updateCamera(dt){
 const p=fly.root.position;
 if(mode==='first'){yaw=fly.root.rotation.y;pitch=0;cameraPosition.set(p.x,p.y+.13,p.z);}
 cameraForward.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).normalize();
 cameraRight.crossVectors(cameraForward,worldUp).normalize();
 // In observer mode the stick flies the camera independently through 3D space.
 if(mode==='side'){
   cameraPosition.addScaledVector(cameraForward,moveY*dt*5.2);
   cameraPosition.addScaledVector(cameraRight,moveX*dt*5.2);
 }
 if(mode==='third'){
   const desired=p.clone().addScaledVector(cameraForward,-4.4).add(new THREE.Vector3(0,.35,0));
   cameraPosition.lerp(desired,1-Math.exp(-dt*5));
   cameraTarget.copy(p).add(new THREE.Vector3(0,.12,0));
 }else cameraTarget.copy(cameraPosition).add(cameraForward);
 camera.lookAt(cameraTarget);
}
function animate(now){
 requestAnimationFrame(animate);const dt=Math.min(.05,(now-last)/1000);last=now;
 if(running){elapsed+=dt;accumulator+=dt;while(accumulator>=1/120){sensory=updateFly(1/120);accumulator-=1/120;}}
 updateCamera(dt);renderer.render(scene,camera);
 frames++;if(now-fpsTime>500){document.querySelector('#fps').textContent=Math.round(frames*1000/(now-fpsTime))+' FPS';frames=0;fpsTime=now;}
 const p=fly.root.position;document.querySelector('#position').textContent=`${p.x.toFixed(2)} · ${p.y.toFixed(2)} · ${p.z.toFixed(2)}`;
 const snap=brain.snapshot();document.querySelector('#spikes').textContent=snap.spikes.toLocaleString();document.querySelector('#active-neurons').textContent=snap.active;
 const l=document.querySelector('#sense-left');if(l){l.textContent=sensory.left.toFixed(2);document.querySelector('#sense-right').textContent=sensory.right.toFixed(2);document.querySelector('#sense-loom').textContent=sensory.looming.toFixed(2);document.querySelector('#sense-ground').textContent=sensory.ground.toFixed(2);}
 if(now%250<20){const active=document.querySelector('.dock-tab.active');if(active)panel(active.dataset.panel);}
}

const APP_VERSION=2;
document.querySelector('#app-version').textContent=String(APP_VERSION);
async function checkForUpdates(){
  if(!('serviceWorker' in navigator))return;
  try{
    const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
    await navigator.serviceWorker.ready;
    const worker=navigator.serviceWorker.controller||registration.active;
    if(!worker)return;
    const localVersion=await new Promise(resolve=>{
      const channel=new MessageChannel();
      const timeout=setTimeout(()=>resolve(APP_VERSION),1200);
      channel.port1.onmessage=e=>{clearTimeout(timeout);resolve(Number(e.data?.version)||APP_VERSION);};
      worker.postMessage({type:'GET_APP_VERSION'},[channel.port2]);
    });
    const response=await fetch('./version.json',{cache:'no-store'});
    if(!response.ok)return;
    const remote=await response.json();
    if(Number(remote.version)>localVersion){
      document.querySelector('#update-banner').hidden=false;
      document.querySelector('#update-now').onclick=async()=>{
        const reload=()=>location.reload();
        navigator.serviceWorker.addEventListener('controllerchange',reload,{once:true});
        await registration.update();
        if(registration.waiting)registration.waiting.postMessage({type:'SKIP_WAITING'});
        if(!registration.installing&&!registration.waiting&&registration.active?.state==='activated')location.reload();
      };
      document.querySelector('#update-later').onclick=()=>document.querySelector('#update-banner').hidden=true;
    }
  }catch(error){console.warn('Version check unavailable:',error);}
}
checkForUpdates();

document.querySelector('#sim-status').textContent='SIMULATING';
setMode('side');
requestAnimationFrame(animate);
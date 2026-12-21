import * as T from 'three';
import {pipeline,lighting,streets,weather} from './render.js';
import {batches} from './batches.js';
import {createTowers} from './towers.js';
import {createShops} from './shops.js';
import {createSpans} from './structure.js';
import {createChinatown} from './chinatown.js';
import {createTraffic} from './traffic.js';
import {media} from './media.js';
import {createAudio} from './audio.js';
import {terraces} from './terraces.js';
import {observatory} from './observatory.js';
import {bindDrags,focusDistance,orbitMotion} from './orbit.js';
import {parcel} from './massing.js';
import {loadMaps} from './materials.js';
import {openBackend} from '../../Engine/Render/web/backend.mjs';
import {AdaptiveQuality,platform,modes} from '../../Engine/Render/web/quality.mjs';
import {FramePacer} from '../../Engine/Render/web/frame-policy.mjs';
import {graphics} from './graphics.js';
import {studies} from './studies.js';
import {architecture} from './architecture.js';
import {concourse} from './concourse.js';
import {playhead,director} from './cinema.js';
import {tyreSpray} from './vfx.js';
import {liftState} from './circulation.js';
import {titleMenu} from './title.js';

const $=id=>document.getElementById(id),clamp=T.MathUtils.clamp;
const presets=[
  [[1.8,10.7,38.5],[-.6,19.8,-46],63],
  [[126.9,3.7,4],[128,10.8,-32],62],
  [[-70.5,154,-6],[-59,112,-84],62],
  [[7,331,207],[-89,252,-36],69],
  [[7.67,1.46,37.75],[7.12,11.45,-30],63],
  [[136.5,23,1],[111.5,21,-42],63],
  [[60,88,79],[64,124,32],67],
  [[-6,96,21],[4,41,-78],62],
  [[-9.44,37.21,-34.3],[-16,37.09,-36.02],52],
  [[10.43,64.95,-32.67],[16,65.1,-35.42],52],
  [[126.28,1.48,-12.38],[123.64,1.23,-16.58],41,true],
  [[3.32,1.39,26.66],[7.78,.93,31],46,true],
  [[60.86,107.5,47.6],[63.22,105.09,40],47,true],
  [[76.1,100.12,55.54],[76.68,99.26,47.8],35,true],
  [[-27.59,34.89,117.2],[-26.332,34.03,112.79],36,true],
  [[75.1,100.22,41.65],[76.68,99.19,47.53],42,true]
];
const visits=['stairs','lift','balcony','landing'];
const shortcuts=['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal','KeyJ','KeyK','KeyL','KeyI'];
const district=['DOWNTOWN CORE','CHINATOWN','SKYBRIDGE SECTOR','UPPER SKYLINE'];
// Explicit camera links and capture builds go directly to the requested shot.
const direct=()=>/^#(?:[1-9]|1[0-2]|ref(?:0[1-9]|1[0-5])|stairs|lift|balcony|landing)$/.test(location.hash);
const audio=createAudio(),home=titleMenu(audio,CITY_FILM||CITY_SCOUT||direct());
$('audio').onclick=()=>{
  const sound=$('audio').getAttribute('aria-pressed')!=='true';
  audio.mute(!sound);
  for(const id of ['audio','homeSound']){
    const button=$(id);
    button.setAttribute('aria-pressed',String(sound));
    button.setAttribute('aria-label',button.title=sound?'Mute sound':'Unmute sound');
  }
};
function locationFor({x,y,z}){
  return y>=215?3:y>=49?2:(x>75&&x<181&&z>-134&&z<15)?1:0;
}
function flight(camera,wasm,screen,audio,solids,eastLift){
  if(solids.length/6>2048)throw Error('Camera geometry capacity exceeded');
  new Float32Array(wasm.memory.buffer,wasm.bounds_pointer(),solids.length).set(solids);
  const eye=new Float32Array(wasm.memory.buffer,wasm.eye_pointer(),3);
  const addr=wasm.rig_pointer(),rig=new Float32Array(wasm.memory.buffer,addr,12);
  const keys=new Set(),forward=new T.Vector3(),pivot=new T.Vector3();
  const sights=Array.from(document.querySelectorAll('nav button:not(#more)'));
  let currentPage=0;
  function page(n){
    currentPage=n;
    sights.forEach((el,i)=>{el.hidden=Math.floor(i/4)!==n});
    $('more').textContent=(n+1)+' / 4  ›';
    $('more').title=['More views','Close-ups','City life','Main views'][n];
  }
  $('more').onclick=()=>page((currentPage+1)%4);
  let clock=1.2,follow=false,landingHeight=0;
  function release(){follow=false}
  screen.addEventListener('pointerdown',release);
  screen.addEventListener('wheel',release,{passive:true});
  let yaw,pitch,radius,baseFov,area=-1;
  const pan=new T.Vector3(),motion=orbitMotion(wasm,rig,eye,solids.length/6);
  const cancel=bindDrags(screen,camera,rig,pan,(dx,dy)=>{
    yaw+=dx;
    const limit=Math.asin(clamp((rig[1]-1.2005)/radius,-.992,1));
    pitch=clamp(pitch+dy,-1.45,Math.min(1.42,limit));
  },factor=>{radius=clamp(radius*factor,.35,105)});
  function jump(i){
    cancel();pan.set(0,0,0);
    page(i>=presets.length?0:Math.floor(i/4));
    const [from,to,fov,locked]=i>=presets.length?studies[i-presets.length]:presets[i];
    camera.position.fromArray(from);forward.fromArray(to).sub(camera.position).normalize();
    follow=i===13;
    if(follow||i===15){
      const state=liftState(clock,eastLift);
      const stop=state.seconds>3.8?state.next:state.floor;
      landingHeight=follow?state.y-eastLift.y:stop*eastLift.rise;
      camera.position.y+=landingHeight;
    }
    camera.position.toArray(eye);
    yaw=Math.atan2(-forward.x,-forward.z);pitch=Math.asin(forward.y);
    radius=locked?new T.Vector3(...from).distanceTo(new T.Vector3(...to)):focusDistance(camera.position,forward,solids);
    pivot.copy(camera.position).addScaledVector(forward,radius);
    rig.fill(0);pivot.toArray(rig);rig.set([yaw,pitch,radius],6);
    baseFov=fov;camera.fov=fov;camera.lookAt(pivot);camera.updateProjectionMatrix();keys.clear();
  }
  const fromUrl=()=>{
    const visit=visits.indexOf(location.hash.slice(1));
    if(visit>=0)return jump(12+visit);
    const m=location.hash.match(/^#ref(0[1-9]|1[0-5])$/);
    jump(m?presets.length+Number(m[1])-1:/^#([1-9]|1[0-2])$/.test(location.hash)?Number(location.hash.slice(1))-1:0);
  };
  fromUrl();
  window.addEventListener('hashchange',()=>{if(direct())home.leave();fromUrl()});
  sights.forEach((el,i)=>{el.onclick=()=>jump(i);el.title=el.getAttribute('aria-label')||el.textContent.slice(0,-1)});
  const toggle=()=>{$('hud').hidden=!$('hud').hidden;$('restore').hidden=!$('hud').hidden};
  $('hide').onclick=$('restore').onclick=toggle;
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey&&['KeyR','KeyW','KeyT','KeyN'].includes(e.code))return;
    if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
    if(['Space','ControlLeft','ControlRight','KeyQ','KeyE','KeyW','KeyA','KeyS','KeyD'].includes(e.code))e.preventDefault();
    if(!e.repeat){
      audio.start();
      if(e.code==='KeyH')toggle();
      const shortcut=shortcuts.indexOf(e.code);
      if(!e.ctrlKey&&shortcut>=0)jump(shortcut);
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  function releaseInputs(){keys.clear();cancel();pan.set(0,0,0);rig.fill(0,3,6)}
  window.addEventListener('blur',releaseInputs);
  window.addEventListener('pointerdown',()=>audio.start());
  window.addEventListener('click',e=>{if(e.detail&&!home.active&&e.target.closest('button'))document.activeElement.blur()});
  const held=(...codes)=>+codes.some(code=>keys.has(code));
  const map=mapDisplay();
  function update(dt,time){
    clock=time;
    const x=held('KeyD')-held('KeyA'),z=held('KeyW')-held('KeyS'),
      y=held('Space','KeyE')-held('ControlLeft','ControlRight','KeyQ');
    const boost=held('ShiftLeft','ShiftRight');
    const speed=(boost?54:15)/Math.max(1,Math.hypot(x,y,z));
    if(x||y||z)release();
    if(follow)rig[1]=presets[13][1][1]+liftState(clock,eastLift).y-eastLift.y;
    motion.before();
    rig[0]+=pan.x;rig[1]+=pan.y;rig[2]+=pan.z;
    pan.set(0,0,0);
    wasm.fly(addr,x,y,z,Math.sin(rig[6]),Math.cos(rig[6]),speed,yaw,pitch,radius,dt);
    if(motion.resolve(camera)){yaw=rig[6];pitch=rig[7];radius=rig[8]}
    camera.fov=T.MathUtils.damp(camera.fov,baseFov+boost*11,6,dt);camera.updateProjectionMatrix();
    const pos=camera.position,index=locationFor(pos);
    const focus=follow?13:presets.findIndex(([a],i)=>Math.hypot(pos.x-a[0],pos.y-a[1]-(i===15?landingHeight:0),pos.z-a[2])<1);
    if(index!==area){
      area=index;$('district').textContent=district[index];
    }
    for(let i=0;i<sights.length;i++){
      const current=String(i===index||(i>=4&&i===focus));
      if(sights[i].getAttribute('aria-current')!==current)sights[i].setAttribute('aria-current',current);
    }
    $('alt').textContent=Math.round(pos.y);
    $('speed').textContent=Math.round(Math.hypot(rig[3],rig[4],rig[5]));
    if(!$('hud').hidden)map(pos,rig[6]);
  }
  return {update,jump,releaseInputs};
}

function mapDisplay(){
  const c=$('map').getContext('2d');
  const footprints=[];
  for(let x=-480;x<512;x+=64)for(let z=-480;z<512;z+=64)
    footprints.push(parcel(x,z));
  function circle(r){c.beginPath();c.arc(0,0,r,0,Math.PI*2)}
  let last=-Infinity;
  return (pos,yaw)=>{
    if(performance.now()-last<75)return;last=performance.now();
    c.setTransform(2,0,0,2,190,190);c.clearRect(-95,-95,190,190);
    c.save();circle(78);c.fillStyle='#031020ce';c.fill();c.clip();
    const s=pos.y>200?.32:.66;
    c.save();c.scale(s,s);c.translate(-pos.x,-pos.z);
    for(const {x,z,w,d} of footprints){
      if(Math.abs(x-pos.x)>80/s+32||Math.abs(z-pos.z)>80/s+32)continue;
      const special=x>=64&&x<192&&z<0&&z>=-128;
      c.fillStyle=special?'#8c424f':'#254260';c.strokeStyle=special?'#ff827d':'#5889a1';
      c.fillRect(x-w/2,z-d/2,w,d);c.lineWidth=1.18;c.strokeRect(x-w/2,z-d/2,w,d);
      c.fillStyle='#091b30';c.fillRect(x-w/2+1,z-d/2+1,w*.4,d*.2);
    }
    c.strokeStyle='#5688a588';c.lineWidth=2.5;
    for(const z of [-64,128]){c.beginPath();c.moveTo(-512,z);c.lineTo(512,z);c.stroke()}
    for(const x of [-64,192]){c.beginPath();c.moveTo(x,-512);c.lineTo(x,512);c.stroke()}
    c.restore();c.rotate(-yaw);
    const f=c.createRadialGradient(0,0,2,0,0,80);f.addColorStop(0,'#68ffee75');f.addColorStop(1,'#3edfff00');
    c.fillStyle=f;c.beginPath();c.moveTo(0,0);c.lineTo(-62,-80);c.lineTo(62,-80);c.fill();
    c.fillStyle='#76fff6';c.shadowColor='#00f5ff';c.shadowBlur=12;
    c.fill(new Path2D('M0-12L8 9L0 5L-8 9Z'));c.restore();
    circle(79);c.strokeStyle='#aadbf699';c.lineWidth=1.2;c.stroke();
    for(let i=0;i<60;i++){c.beginPath();c.moveTo(0,82);c.lineTo(0,i%5?84:87);c.stroke();c.rotate(Math.PI/30)}
    c.font='bold 12px Arial';c.textAlign='center';c.fillStyle='#78fff7';c.fillText('N',0,-84);
  };
}

async function run(){
  const wasm=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(CITY_WASM),s=>s.charCodeAt(0)))).exports;
  // Stay inside the flight rig's .68 m wall clearance while retaining
  // more precision for distant trim, crosswalks and wet bridge decks.
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,innerWidth/Math.max(1,innerHeight),.32,2100),screen=$('city');
  const params=new URLSearchParams(location.search);
  const backend=scene.userData.backend=await openBackend(screen,platform(navigator),{preferGPU:params.get('gpu')!=='off'});
  const mode=params.get('quality')?.toUpperCase();
  const quality=new AdaptiveQuality(backend.info,CITY_FILM?'ULTRA':modes.includes(mode)?mode:'AUTO');
  scene.userData.quality=quality.current;
  scene.userData.occluders=[];
  let textureLimit=quality.current.texture;
  scene.userData.mapBytes=await loadMaps(textureLimit);
  const app=pipeline(screen,scene,camera,wasm,quality),ctx=batches(scene),lights=lighting(scene,app.renderer,camera);
  const solids=[],transportBoxes=[];
  ctx.obstacle=(x,z,lo,hi,w,d)=>{
    if(Math.abs(x)<192+w/2&&Math.abs(z)<192+d/2&&lo<158&&w*d>=16)
      transportBoxes.push(x-w*.5,lo,z-d*.5,x+w*.5,hi,z+d*.5);
    if(Math.abs(x)<556&&Math.abs(z)<556)solids.push(x-w*.5-.68,lo-.5,z-d*.5-.68,x+w*.5+.68,hi+.5,z+d*.5+.68);
  };
  for(const x of [96,160])for(const z of [-32,-96]){
    ctx.obstacle(x,z,0,22,31,32);
    ctx.obstacle(x<128?111:145,z,0,10,9.5,34);
  }
  const reflections=streets(scene,wasm);
  const spans=createSpans(ctx);
  ctx.walkAnchors=spans.walk;
  ctx.facade=architecture(ctx,spans.balconies);
  const towers=createTowers(ctx);createShops(ctx);
  const districtTick=createChinatown(ctx),ads=media(ctx);
  observatory(ctx);
  terraces(ctx,spans);
  for(const [y,z] of [[8.6,-43],[12.77,-82],[8.6,-98]])
    spans.walk.push({x1:117,z1:z,x2:139,z2:z,y,width:3});
  concourse(ctx,spans);
  ctx.facade.clearBalconies();
  const traffic=createTraffic(ctx,spans);
  const details=ctx.facade.finish();
  const batchesTick=ctx.finish(transportBoxes),fx=weather(scene),move=flight(camera,wasm,screen,audio,solids,spans.lifts[1]);
  await scene.userData.baked;
  scene.traverse(o=>{
    if(o.material?.isMeshStandardMaterial&&!o.material.transparent){
      o.receiveShadow=true;o.castShadow=!o.isReflector;
    }
  });
  const pacer=new FramePacer();
  let last=0,time=1.2,stamp=0,frames=0;
  const control=(id,cb)=>{$(id).onclick=()=>{
    const value=$(id).getAttribute('aria-pressed')!=='true';
    $(id).setAttribute('aria-pressed',String(value));cb(value);
  }};
  control('rain',v=>fx.rain.visible=v);control('bloom',v=>app.bloom.enabled=v);
  function showMixer(open){
    $('mixer').hidden=!open;$('mix').setAttribute('aria-expanded',String(open));
  }
  $('mix').onclick=()=>showMixer($('mixer').hidden);
  $('mixclose').onclick=()=>showMixer(false);
  window.addEventListener('pointerdown',e=>{if(!e.target.closest('#mix,#mixer'))showMixer(false)});
  window.addEventListener('keydown',e=>{if(e.code==='Escape'||shortcuts.includes(e.code)||e.code==='KeyH')showMixer(false)});
  for(const knob of document.querySelectorAll('[data-bus]')){
    const name=knob.dataset.bus;
    const apply=()=>{
      knob.nextElementSibling.value=knob.value;
      audio.volume(name,Number(knob.value)/100);
    };
    try{const saved=localStorage.getItem('futurecity.mix.'+name);if(saved!==null)knob.value=saved}catch{}
    apply();
    knob.oninput=apply;
    knob.onchange=()=>{try{localStorage.setItem('futurecity.mix.'+name,knob.value)}catch{}};
  }
  const stats=graphics(scene,app,quality);
  quality.onChange=q=>{
    scene.userData.quality=q;
    if(textureLimit!==q.texture){
      textureLimit=q.texture;
      loadMaps(q.texture).then(n=>{scene.userData.mapBytes=n}).catch(console.warn);
    }
    app.resize();stats();
  };
  quality.onChange(quality.current);
  function resetClock(){last=frames=stamp=0;quality.reset();pacer.reset();app.invalidate()}
  document.addEventListener('visibilitychange',resetClock);
  backend.watch(()=>{
    app.restore();
    resetClock();
  },()=>app.release());
  backend.onDeviceLost=()=>{scene.userData.bake='Cached';stats()};
  home.attach(camera,move,resetClock);
  const roll=director(screen,camera,audio,home.afterFilm),spray=tyreSpray(scene);
  function photograph(time,dt,shot){
    details(camera);lights(time,camera);towers(time,camera);districtTick(time,camera);ads(time);batchesTick(time,camera);fx.update(time);
    const passer=traffic(time,camera,shot);audio.update(dt,fx.rain.visible,passer);
    scene.userData.trafficLight(passer.vehicles);
    spray(time,fx.rain.visible,passer.vehicles);
    reflections.update(time,fx.rain.visible);
    app.render(time,dt,fx.rain.visible,shot);
  }
  function draw(now){
    if(document.hidden||backend.lost||!innerWidth||!innerHeight){
      resetClock();requestAnimationFrame(draw);return;
    }
    if(!pacer.accepts(now,home.active?30:scene.userData.renderPlan.hz)){requestAnimationFrame(draw);return}
    home.pollPad();
    const elapsed=last?now-last:0;
    const dt=clamp(elapsed?elapsed/1000:1/60,0,.075);
    time+=dt;last=now;
    const shot=roll();
    if(home.active)home.preview(dt);
    else if(!shot)move.update(dt,time);
    backend.timer.begin();
    try{photograph(shot?shot.time:time,dt,shot)}finally{backend.timer.end()}
    if(elapsed>0&&!home.active)quality.sample(elapsed,backend.timer.ms);
    if(!stamp){stamp=performance.now();last=stamp;$('boot').hidden=true;screen.dataset.ready='true';home.ready()}
    else if(++frames&&now-stamp>930){
      const fps=frames*1000/(now-stamp);$('fps').textContent=Math.round(fps);
      scene.userData.frameMs=1000/fps;
      stats();
      frames=0;stamp=now;
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
function showError(error){
  home.fail();
  $('boot').textContent='Could not start the city. '+error.message;
}
window.addEventListener('error',event=>{if(!$('boot').hidden)showError(event)});
requestAnimationFrame(()=>run().catch(error=>{showError(error);console.error(error)}));

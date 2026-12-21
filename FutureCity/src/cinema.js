import * as T from 'three';

// Two bars per shot at 100 beats/minute. Each dolly has independent start/end
// lens, camera position, control point, subject and entrance cue for traffic.
const cuts=[
  [[8,338,211],[1.9,324,193],[-6,308,171],[-36,277,112],[-32,278,102],60,53,1.04,-.022],
  [[-6.5,115,29],[-4.7,107,22],[1.5,98.3,13.7],[5,61,-25],[3,59,-23],64,56,.04,.026],
  [[7.43,1.31,40.21],[7.61,1.33,38.73],[7.89,1.41,37.01],[7.22,4.1,23],[7.73,2.65,23],54,55,3.92,0],
  [[3.09,1.24,27.34],[3.62,1.03,26.09],[6.58,.91,25.92],[7.82,.96,31.1],[7.74,.85,30.4],41,36,8.72,0],
  [[124.9,1.49,4.79],[126.78,1.6,.58],[128.9,2.22,-4.28],[128.7,8.57,-28],[127.9,7.95,-25],57,61,1.53,-.006],
  [[126.33,1.41,-12.04],[126.36,1.48,-13.78],[126.48,1.44,-16.1],[123.8,1.29,-16.33],[124.03,1.31,-20.22],32,36,5.25,0],
  [[136.4,10.27,-43.47],[132.29,10.46,-43.12],[127.86,10.46,-42.88],[117,11,-42.28],[113.93,13.74,-43.68],61,63,.31,.01],
  [[141.73,24.33,2.91],[132.71,31.04,-2.65],[120.53,39.94,-6.89],[110,19.12,-45],[108,30.4,-39.18],58,58,4.31,-.018]
];
export const duration=38.4;
export function playhead(camera,seconds){
  const index=T.MathUtils.clamp(Math.floor(seconds/4.8),0,7),u=T.MathUtils.clamp(seconds/4.8-index,0,1);
  const [a,b,c,d,e,fa,fb,cue,bank]=cuts[index];
  const t=.66*u+.34*(u*u*(3-2*u)),v=1-t;
  const pos=camera.position;
  for(let k=0;k<3;k++)pos.setComponent(k,a[k]*v*v+2*b[k]*v*t+c[k]*t*t);
  camera.lookAt(...d.map((x,k)=>x+(e[k]-x)*t));
  camera.rotateZ(bank*(1.-.65*t));
  camera.fov=T.MathUtils.lerp(fa,fb,t);camera.updateProjectionMatrix();
  const focus=[100,48,pos.z-32.6,Math.hypot(pos.x-7.21,pos.z-30.32),19,3.6,8.56,35][index];
  const iris=[.15,.42,.72,.69,.52,.94,.43,.32][index];
  return {index,time:cue+u*4.8,focus,iris,seconds,cue};
}
export function director(screen,cam,audio,onStop){
  const get=k=>document.getElementById(k);
  let run=false,elapsed=0,hidden=false,fov,stamp;
  const previous=cam.clone();
  function stop(event){
    if(!run)return;
    run=false;
    cam.position.copy(previous.position);cam.quaternion.copy(previous.quaternion);
    cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    get('hud').hidden=hidden;get('restore').hidden=!hidden;
    delete screen.dataset.cinema;
    screen.style.cursor='';
    screen.style.opacity='';
    if(onStop?.())event?.stopImmediatePropagation();
  }
  function start(){
    if(run)return;
    previous.position.copy(cam.position);previous.quaternion.copy(cam.quaternion);fov=cam.fov;
    audio.cue();stamp=performance.now();
    hidden=get('hud').hidden;get('hud').hidden=true;get('restore').hidden=true;
    screen.dataset.cinema='on';screen.style.cursor='none';elapsed=0;run=true;
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.code==='KeyC'){run?stop(e):start();return}
    if(run)stop(e);
  },true);
  screen.addEventListener('endcinema',stop);
  screen.addEventListener('pointerdown',stop,true);
  screen.addEventListener('wheel',stop,{passive:true,capture:true});
  get('cinema').onclick=start;
  document.addEventListener('visibilitychange',()=>{stamp=performance.now()});
  return ()=>{
    if(!run)return null;
    const now=performance.now();
    if(!document.hidden)elapsed+=(now-stamp)*.001;
    stamp=now;
    if(elapsed>=duration){stop();return null}
    screen.style.opacity=String(Math.min(1,elapsed/.56,(duration-elapsed)/.8));
    return playhead(cam,elapsed);
  };
}

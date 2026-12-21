import * as T from 'three';

const clamp=T.MathUtils.clamp;
// The pivot starts along the optical axis at the nearest façade, deck or
// ground plane. In open sky use a finite, altitude-dependent working distance.
export function focusDistance(eye,forward,solids){
  let nearest=clamp(10+eye.y*.18,8,44);
  if(forward.y<-.001)nearest=Math.min(nearest,(eye.y-.05)/-forward.y);
  const ray=new T.Ray(eye,forward),box=new T.Box3(),hit=new T.Vector3();
  for(let i=0;i<solids.length;i+=6){
    box.min.fromArray(solids,i);box.max.fromArray(solids,i+3);
    if(ray.intersectBox(box,hit))nearest=Math.min(nearest,eye.distanceTo(hit));
  }
  return clamp(nearest,.7,44);
}

// Pointer deltas are in CSS pixels. The screen-space transform holds the
// grabbed point in the focal plane under the cursor even on high-DPI displays.
export function bindDrags(screen,camera,rig,pan,orbit,zoom){
  const lateral=new T.Vector3(),vertical=new T.Vector3();
  let drag;
  const cancel=e=>{
    if(!drag||e?.pointerId!=null&&e.pointerId!==drag.id)return;
    const id=drag.id;drag=null;
    if(screen.hasPointerCapture(id))screen.releasePointerCapture(id);
    delete screen.dataset.drag;
  };
  screen.oncontextmenu=e=>e.preventDefault();
  screen.onpointerdown=e=>{
    if(drag||!e.isPrimary||(e.button!==0&&e.button!==2))return;
    e.preventDefault();
    const turn=e.button===2||e.pointerType==='touch';
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,turn};
    screen.setPointerCapture(drag.id);
    screen.dataset.drag=turn?'orbit':'pan';
    rig.fill(0,3,6);
  };
  screen.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!e.buttons){cancel(e);return}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;
    const height=Math.max(1,screen.clientHeight);
    if(drag.turn){
      const angular=3.35/height;
      orbit(-dx*angular,-dy*angular);
    }else{
      const m=2*rig[8]*Math.tan(camera.fov*Math.PI/360)/height;
      lateral.set(1,0,0).applyQuaternion(camera.quaternion);
      vertical.set(0,1,0).applyQuaternion(camera.quaternion);
      pan.addScaledVector(lateral,-dx*m).addScaledVector(vertical,dy*m);
    }
  };
  screen.onlostpointercapture=screen.onpointerup=screen.onpointercancel=cancel;
  screen.addEventListener('wheel',e=>{
    e.preventDefault();
    const units=e.deltaMode===1?16:e.deltaMode===2?screen.clientHeight:1;
    zoom(Math.exp(clamp(e.deltaY*units*.0018,-.64,.64)));
  },{passive:false});
  return cancel;
}

// Limit blocked orbit arcs instead of pushing the focal point sideways at a wall.
// Keyboard flight and panning use the same swept contact solver and can slide.
export function orbitMotion(wasm,rig,eye,count){
  const prior=new T.Vector3(),target=new T.Vector3(),candidate=new T.Vector3();
  const p=new T.Vector3(),pivot=new T.Vector3(),last=new T.Vector3();
  const addr=wasm.eye_pointer();
  function position(angles){
    const {x:a,y:b,z:r}=angles;
    const arm=r*Math.cos(b);
    p.set(Math.sin(a)*arm,-r*Math.sin(b),Math.cos(a)*arm).add(pivot);
  }
  function clear(f){
    candidate.lerpVectors(prior,target,f);
    position(candidate);
    if(p.y<1.19999)return false;
    last.toArray(eye);
    wasm.slide(addr,p.x,p.y,p.z,count);
    return Math.abs(eye[0]-p.x)+Math.abs(eye[1]-p.y)+Math.abs(eye[2]-p.z)<.00012;
  }
  return {
    before(){prior.fromArray(rig,6);pivot.fromArray(rig)},
    resolve(camera){
      target.fromArray(rig,6);
      const stationary=rig[0]===pivot.x&&rig[1]===pivot.y&&rig[2]===pivot.z;
      pivot.fromArray(rig);
      let limited=false;
      if(stationary&&!prior.equals(target)){
        last.fromArray(eye);
        const n=Math.min(32,1+Math.floor(Math.max(Math.abs(target.x-prior.x),Math.abs(target.y-prior.y))/.09));
        for(let i=1;i<=n;i++){
          if(clear(i/n)){last.fromArray(eye);continue}
          let lo=(i-1)/n,hi=i/n;
          for(let k=0;k<12;k++){
            const m=(lo+hi)/2;if(clear(m))lo=m;else hi=m;
          }
          clear(lo);candidate.toArray(rig,6);rig.fill(0,9,12);
          p.toArray(eye);limited=true;break;
        }
      }else{
        position(target);
        if(p.y<1.2){rig[1]+=1.2-p.y;p.y=1.2}
        wasm.slide(addr,p.x,p.y,p.z,count);
        for(let j=0;j<3;j++){
          const delta=eye[j]-p.getComponent(j);
          if(Math.abs(delta)>.0001){
            rig[j]+=delta;
            if(delta*rig[3+j]<0)rig[3+j]=0;
          }
        }
      }
      camera.position.fromArray(eye);
      camera.rotation.set(rig[7],rig[6],0,'YXZ');
      return limited;
    }
  };
}

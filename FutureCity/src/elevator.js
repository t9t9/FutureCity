import * as T from 'three';
import {liftState,stopSeconds} from './circulation.js';

// The shaft is outside the slab. Local z = 0 is the edge of the landing,
// +z points out over the street. Only the car and the two sets of sliding
// doors move. Their three instanced batches share the ordinary city lighting.
export function passengerLift(ctx,x,front,y,rise,east){
  const {box,glow,paint,sign,scene}=ctx;
  const lift={x,front,y,rise,offset:east?stopSeconds:4*stopSeconds+3.3};
  const steel=0x42556b,ink=0x142432,rim=0xaabaca,blue=0x6fbaff,amber=0xffbb69;
  const bottom=y-3.9,height=4*rise+10.8,mid=bottom+height/2;
  const sides=[-1,1];
  for(const s of sides){
    for(const z of [.12,2.94]){
      box(x+s*1.56,mid,front+z,.21,height,.24,steel);
      box(x+s*1.568,mid,front+z+.163,.13,height-.19,.093,rim);
    }
    glow(x+s*1.554,mid,front+3.175,.043,height-.07,.037,blue,1.94);
    box(x+s*1.49,mid,front+1.42,.14,height,.22,ink);
    for(const q of [-1,1])box(x+s*1.431,mid,front+1.42+q*.16,.048,height,.047,rim);
    for(let i=0;i<=8;i++){
      const h=y+i*rise/2-.39;
      box(x+s*1.55,h,front+1.51,.258,.224,3.12,steel);
      if(i%2===0)glow(x+s*1.684,h,front+1.53,.034,.052,2.64,blue,1.25);
    }
  }
  for(let k=0;k<5;k++){
    const h=y+k*rise;
    box(x,h-.17,front+.0665,2.87,.34,.133,rim);
    box(x,h-.46,front+2.96,3.18,.23,.23,ink);
    glow(x,h-.42,front+3.092,2.43,.046,.042,blue,1.55);
    for(const s of sides){
      box(x+s*1.22,h+1.4,front-.055,.56,2.8,.21,steel);
      box(x+s*.981,h+1.351,front-.193,.106,2.638,.09,rim);
      glow(x+s*.958,h+1.325,front-.254,.041,2.48,.041,blue,1.32);
      box(x+s*1.233,h+1.14,front-.18,.189,.47,.08,ink);
      for(const d of sides)glow(x+s*1.233,h+1.14+d*.084,front-.233,.079,.063,.027,amber,1.61);
    }
    box(x,h+2.82,front-.049,3.08,.391,.36,ink);
    sign(x,h+2.832,front-.267,2.51,.339,Math.PI,(east?'EAST':'WEST')+'    /    0'+(k+1),blue);
    // Put the public floor signs on the outboard face, clear of the car.
    sign(x,h-1.045,front+3.092,3.14,.773,0,(east?'E  ':'W  ')+(k+1)+'  /  14',0xb3dfff);
    for(const s of sides)box(x+s*1.226,h-.91,front+2.94,.093,.89,.101,ink);
    paint(x,h+2.19,front+.63,amber,4.5,.58);
    paint(x,h+1.82,front-1.31,blue,5,.59);
  }
  for(const h of [bottom,bottom+height]){
    box(x,h,front+1.54,3.68,.58,3.62,steel);
    box(x,h+.44,front+1.54,3.2,.32,3.23,ink);
  }
  glow(x,bottom+height+.71,front+1.54,.19,.177,.193,0xff4231,3.46);
  ctx.obstacle(x,front+1.53,bottom-.31,bottom+height+.78,3.4,3.29);

  const metal=new T.MeshStandardMaterial({metalness:.52,roughness:.26,envMapIntensity:1.21});
  const led=new T.MeshBasicMaterial();
  const glass=new T.MeshStandardMaterial({color:0x80cbec,metalness:.37,roughness:.14,
    transparent:true,depthWrite:false,opacity:.115,envMapIntensity:1.36});
  const parts=[[],[],[]];
  function add(type,group,dx,dy,dz,w,h,d,color,lum=1){
    parts[type].push({group,dx,dy,dz,w,h,d,color:new T.Color(color).multiplyScalar(lum)});
  }
  // -1 follows the cabin. A nonnegative group stays on its landing.
  add(0,-1,0,-.146,1.466,2.67,.292,2.66,steel);
  add(0,-1,0,-.347,1.477,2.34,.146,2.38,ink);
  add(0,-1,0,2.708,1.475,2.68,.208,2.64,steel);
  add(0,-1,0,2.902,1.395,2.29,.196,1.79,ink);
  add(0,-1,0,2.574,1.535,1.987,.054,1.64,ink);
  for(const s of sides)add(1,-1,s*.545,2.532,1.535,.69,.03,1.419,0xffe7c2,1.52);
  add(2,-1,0,1.297,2.722,2.48,2.57,.032,0xb5e1ec);
  add(0,-1,0,.162,2.73,2.56,.29,.079,ink);
  add(0,-1,0,.936,2.58,2.46,.059,.061,rim);
  for(const s of sides){
    add(2,-1,s*1.252,1.307,1.5,.034,2.59,2.43,0x89c4df);
    add(0,-1,s*1.204,.942,1.46,.066,.064,2.23,rim);
    for(const dz of [.288,2.714])add(0,-1,s*1.244,1.303,dz,.109,2.632,.126,rim);
    add(0,-1,s*1.13,1.303,.297,.35,2.601,.094,steel);
    add(1,-1,s*1.162,1.359,.365,.042,2.21,.032,amber,2.9);
    add(0,-1,s*1.293,1.314,1.413,.12,2.74,.267,ink);
    add(1,-1,s*1.371,1.314,1.413,.03,2.54,.103,amber,2.69);
    add(1,-1,0,1.289+1.417*s,2.818,2.42,.068,.05,amber,3.1);
    // Door pockets overlap only in X. Landing and cabin leaves have
    // independent tracks and the frame is set back from the sliding glass.
    for(let k=-1;k<5;k++){
      const z=k===-1?.214:.077;
      const first=parts.map(a=>a.length);
      add(2,k,s*.47,1.293,z,.899,2.506,.023,0x8abeda);
      add(0,k,s*.029,1.304,z,.049,2.601,.064,rim);
      add(0,k,s*.466,.166,z,.929,.247,.051,steel);
      add(0,k,s*.466,2.466,z,.929,.243,.051,steel);
      add(1,k,s*.462,1.036,z+.025,.828,.028,.024,blue,.96);
      parts.forEach((batch,j)=>{for(let n=first[j];n<batch.length;n++)batch[n].slide=s});
    }
  }
  const matrix=new T.Matrix4(),cube=new T.BoxGeometry();
  const batches=parts.map((list,i)=>{
    const mesh=new T.InstancedMesh(cube,[metal,led,glass][i],list.length);
    mesh.name=(east?'East':'West')+' lift / '+['car','illumination','glazing'][i];
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.boundingSphere=new T.Sphere(new T.Vector3(x,mid,front+1.5),height/2+3);
    list.forEach((part,j)=>mesh.setColorAt(j,part.color));
    scene.add(mesh);
    return mesh;
  });
  lift.update=state=>{
    parts.forEach((list,i)=>{
      const mesh=batches[i];
      for(let j=0;j<list.length;j++){
        const p=list[j],car=p.group<0;
        const shift=p.slide&&(car||p.group===state.floor)?p.slide*state.openness*.806:0;
        matrix.makeScale(p.w,p.h,p.d).setPosition(x+p.dx+shift,(car?state.y:y+p.group*rise)+p.dy,front+p.dz);
        mesh.setMatrixAt(j,matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    });
  };
  lift.update(liftState(0,lift));
  return lift;
}

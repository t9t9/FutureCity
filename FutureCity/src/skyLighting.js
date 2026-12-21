import * as T from 'three';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {CSM} from 'three/addons/csm/CSM.js';
import {sunFilter} from './sunShadow.js';
import cloudBytes from '../Materials/clouds.bin';
import {canvas,rng} from './batches.js';

// Construct a linear radiance probe. Cloud Layers is half floating point.
// The lower hemisphere contains luminaires above the shop line, advertising
// boxes and reflections in the street. Pre-filter only once, after composition.
export function cityProbe(renderer,hdr){
  const w=1024,h=512;
  const g=canvas(w,h),r=rng(99375);
  const dark=['#10192d','#142437','#0b182b','#232938'];
  const lights=['#ffb96d','#bcd9ff','#50f4fe','#ff4c41','#ffdba2','#ff2368'];
  const rect=(t,x,y,a,b)=>{g.fillStyle=t;g.fillRect(x,y,a,b)};
  rect('#0a121b',0,256,w,256);
  for(let x=-2;x<w;){
    const bw=13+(r()*46|0),y=66+Math.floor(r()*113);
    rect(dark[r()*4|0],x,y,bw,332-y);
    for(let b=y+2;b<318;b+=6){
      rect('#0a111c',x,b-1,bw,.8);
      let col=lights[r()*3|0];
      for(let a=x+2;a<x+bw-2;a+=4){
        if(r()<.3)col=r()<.64?'#6d7f91':lights[r()*3|0];
        if(r()<.43)rect(col,a,b,2.2,2);
      }
    }
    const tall=r()>.33,ink=lights[r()*6|0],dx=x+bw*.3;
    if(tall){
      rect('#0a121d',dx-1,155,bw*.27+2,77);
      for(let k=0;k<6;k++)rect(ink,dx,158+k*12,bw*.24,8.9);
    }else rect(ink,x,211,bw,11);
    rect('#ffc89b',x,240,bw-2,2);
    rect('#061013',x,245,bw,10);
    const glow=g.createLinearGradient(0,258,0,394);glow.addColorStop(0,ink+'88');glow.addColorStop(1,ink+'00');
    rect(glow,x+1,258,bw-5,136);x+=bw;
  }
  const c=g.getImageData(0,0,w,h).data,cloud=new Uint16Array(cloudBytes.buffer,cloudBytes.byteOffset,cloudBytes.length/2);
  const a=hdr?new Uint16Array(w*h*4):new Uint8Array(w*h*4);
  const colors=[.216,.328,.46];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,j=((y>>1)*512+(x>>1))*3;
    for(let k=0;k<3;k++){
      const sky=T.DataUtils.fromHalfFloat(cloud[j+k])*colors[k];
      const f=(c[i+k]/255)**2.2;
      const result=c[i+3]?f*(.72+3.04*f*f):sky;
      a[i+k]=hdr?T.DataUtils.toHalfFloat(result):Math.min(255,255*result);
    }
    a[i+3]=hdr?15360:255;
  }
  const map=new T.DataTexture(a,w,h,T.RGBAFormat,hdr?T.HalfFloatType:T.UnsignedByteType);
  map.mapping=T.EquirectangularReflectionMapping;map.flipY=true;map.colorSpace=T.LinearSRGBColorSpace;
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  if(!hdr){map.dispose();return null}
  const gen=new T.PMREMGenerator(renderer);
  const probe=gen.fromEquirectangular(map);
  map.dispose();gen.dispose();
  return probe.texture;
}

export function rigs(scene,camera,renderer){
  const n=renderer.capabilities.maxTextures>=15?2:1;
  let area;
  if(renderer.capabilities.maxTextures>=16&&scene.userData.quality.os==='desktop'){
    RectAreaLightUniformsLib.init();
    area=new T.RectAreaLight(0xffb97c,2.6,7,2.4);
    area.position.set(120.6,5.9,-38.2);area.lookAt(128,2,-39);scene.add(area);
  }
  const eye=new T.Vector3(Infinity,0,0);
  let frame=0;
  renderer.shadowMap.autoUpdate=false;
  const csm=new CSM({camera,parent:scene,cascades:n,mode:'custom',maxFar:184,
    customSplitsCallback:(n,near,far,breaks)=>{if(n>1)breaks.push(30/far);breaks.push(1)},
    shadowBias:-.000041,shadowMapSize:Math.min(2048,renderer.capabilities.maxTextureSize),
    lightDirection:new T.Vector3(.418,-1,.284).normalize(),lightNear:1,lightFar:970,lightMargin:456});
  csm.fade=true;csm.updateFrustums();
  const filter=scene.userData.quality.os==='desktop'?sunFilter(csm):null;
  const lastRotation=new T.Quaternion();
  csm.lights.forEach((light,i)=>{
    light.color.set(0xcbdfff);
    light.shadow.normalBias=i===n-1?.095:.029;
    light.shadow.intensity=.86;
  });
  scene.userData.sun=csm.lights[n-1];
  scene.userData.cascades=n;
  const headlights=[0,1].map(()=>{
    const lamp=new T.SpotLight(0xe5edff,0,20,.545,.58,2);
    scene.add(lamp,lamp.target);
    return lamp;
  });
  const nearby=[];
  scene.userData.trafficLight=vehicles=>{
    nearby.length=0;
    for(const car of vehicles){
      if((car.kind==='drive'||car.kind==='bus')&&car.d2<900)nearby.push(car);
    }
    nearby.sort((a,b)=>a.d2-b.d2);
    headlights.forEach((spot,i)=>{
      const car=nearby[i];
      if(!car){spot.intensity=0;return}
      const vel=Math.max(.01,Math.hypot(car.vx,car.vz)),x=car.vx/vel,z=car.vz/vel;
      const bus=car.kind==='bus',d=bus?4.98:2.38;
      spot.position.set(car.x+d*x,car.y+(bus?.35:.056),car.z+d*z);
      spot.target.position.set(car.x+(d+8)*x,car.y-.81,car.z+(d+8)*z);
      spot.intensity=(bus?148:115)*(1.-T.MathUtils.smoothstep(car.d2,324,900));
    });
  };
  const local=[];
  for(const [col,intensity,range] of [[0xffbe87,32,16],[0x4ddcff,26,17],[0xff382e,14,11]]){
    const light=new T.PointLight(col,intensity,range,2);
    scene.add(light);local.push(light);
  }
  // Fixed emitters in each district. Cross-fade to the next group out of
  // range, without a view-space flashlight following the player.
  const districts=[
    [[11.5,4.42,28.7],[-10.8,6,19.8],[7.78,1.32,34.15]],
    [[122.2,5.6,-16.4],[131.87,4.4,-23],[126.3,4.5,-11.8]],
    [[120.6,5.9,-38.2],[130.55,11.3,-42],[135.5,3.8,-36.4]],
    [[12,5.6,-21],[-10.4,4.85,-11.7],[-10,5.16,-27.5]]
  ];
  let lastAspect=-1,lastAngle=-1,prepared=false;
  return (t)=>{
    const q=scene.userData.renderPlan;
    const size=Math.min(q.shadow,renderer.capabilities.maxTextureSize);
    if(area)area.intensity=q.tier==='HIGH'||q.tier==='ULTRA'?2.6:0;
    if(csm.shadowMapSize!==size){
      csm.shadowMapSize=size;
      for(const light of csm.lights){
        const shadow=light.shadow;
        shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(size,size);
      }
      frame=0;
    }
    renderer.shadowMap.needsUpdate=renderer.shadowMap.needsUpdate||frame++%q.shadowRate===0||
      eye.distanceToSquared(camera.position)>9||Math.abs(lastRotation.dot(camera.quaternion))<.999;
    if(!prepared){
      const seen=new Set();
      scene.traverse(o=>{
        const mat=o.material;
        if(!mat?.isMeshStandardMaterial||seen.has(mat))return;
        seen.add(mat);
        const apply=mat.onBeforeCompile,key=mat.customProgramCacheKey();
        csm.setupMaterial(mat);
        const shadow=mat.onBeforeCompile;
        mat.onBeforeCompile=(s,r)=>{apply.call(mat,s,r);shadow(s,r);filter?.install(s)};
        mat.customProgramCacheKey=()=>key+'-cascade'+n;
      });
      prepared=true;
    }
    if(camera.aspect!==lastAspect||Math.abs(camera.fov-lastAngle)>.12){
      csm.updateFrustums();lastAspect=camera.aspect;lastAngle=camera.fov;
      renderer.shadowMap.needsUpdate=true;
    }
    camera.updateMatrixWorld();
    if(renderer.shadowMap.needsUpdate){csm.update();eye.copy(camera.position);lastRotation.copy(camera.quaternion)}
    scene.userData.pcss=filter?.update(q.pcss)??false;
    const {x,y,z}=camera.position;
    const district=x>78?(z< -28?2:1):(z>0?0:3);
    for(let i=0;i<3;i++){
      const p=districts[district][i],l=local[i];
      l.position.set(...p);
      const d=Math.hypot(x-p[0],z-p[2],y-p[1]);
      l.intensity=[39,27,district?12:1.3][i]*(1.-T.MathUtils.smoothstep(d,18,44))*(.982+.018*Math.sin(t*3.15+i));
      if(i===2&&district)l.intensity*=1.72;
    }
    for(const l of csm.lights)l.intensity=2.44+T.MathUtils.smoothstep(y,35,310)*1.65;
  };
}

import * as T from 'three';
import {ChunkManager} from '../../Engine/Render/web/stream.mjs';
import {paintAtlas} from './signCards.js';

function labelTexture(image){
  const map=new T.CanvasTexture(image);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
function createPainter(){
  let worker;
  if(!CITY_FILM&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
    const url=URL.createObjectURL(new Blob([CITY_SIGNS],{type:'text/javascript'}));
    try{worker=new Worker(url)}catch{}finally{URL.revokeObjectURL(url)}
  }
  // This queue is intentionally serial. At most one atlas is transferred
  // or redrawn at a time, even during a long-distance camera cut.
  return async(labels,limit)=>{
    if(worker){
      const bitmap=await new Promise(resolve=>{
        worker.onmessage=e=>resolve(e.data);
        worker.onerror=e=>{e.preventDefault();resolve(null)};
        worker.postMessage({labels,limit});
      });
      if(bitmap)return bitmap;
      worker.terminate();worker=null;
    }
    await new Promise(resolve=>setTimeout(resolve,0));
    return paintAtlas(labels,limit);
  };
}
export function signPages(scene,signs,build){
  const pages=new Map(),paint=createPainter();
  const frustum=new T.Frustum(),vp=new T.Matrix4(),lastVP=new T.Matrix4();
  let lastProfile,skipped=0;
  for(const pair of signs){
    const m=pair[0].elements,key=Math.floor((m[12]+80)/160)+':'+Math.floor((m[14]+80)/160);
    if(!pages.has(key))pages.set(key,{signs:[],bounds:new T.Box3()});
    const page=pages.get(key);page.signs.push(pair);
    // Include the corners so a long projecting sign doesn't lose detail
    // while its centre falls just outside the frustum.
    for(const x of [-.5,.5])for(const y of [-.5,.5])
      page.bounds.expandByPoint(new T.Vector3(x,y,0).applyMatrix4(pair[0]));
  }
  for(const page of pages.values()){
    page.labels=new Set(page.signs.map(pair=>pair[1]));
    page.n=Math.ceil(Math.sqrt(page.labels.size));
    page.base=labelTexture(paintAtlas(page.labels,CITY_FILM?4096:384));
    page.material=build(page.signs,page.base);
    delete page.signs;
  }
  const cache=new ChunkManager(async({page,lod},signal)=>{
    const image=await paint(page.labels,lod);
    if(signal.aborted){image.close?.();signal.throwIfAborted()}
    const map=labelTexture(image);
    return {
      bytes:Math.ceil(image.width*image.height*16/3),
      show(visible){page.material.map=visible?map:page.base},
      dispose(){
        if(page.material.map===map)page.material.map=page.base;
        map.dispose();image.close?.();
      }
    };
  },{budget:0,concurrency:1});
  scene.userData.streaming.signs=cache;
  return camera=>{
    if(CITY_FILM)return;
    const q=scene.userData.quality,requests=[];
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(lastProfile===q&&lastVP.equals(vp)&&skipped++<5)return;
    lastVP.copy(vp);lastProfile=q;skipped=0;
    frustum.setFromProjectionMatrix(vp);
    cache.budget=q.streamMiB*1048576*.65;
    for(const [id,page] of pages){
      const distance=page.bounds.distanceToPoint(camera.position);
      if(distance>240*q.lod||distance>100&&!frustum.intersectsBox(page.bounds))continue;
      const last=cache.wanted.get(id)?.lod||0;
      const detail=distance<(last>1024?90:80)?3072:distance<(last>=1024?166:150)?1024:512;
      requests.push({id,lod:Math.min(q.texture,detail),distance,page});
    }
    let free=cache.budget;
    const planned=[];
    for(const req of requests.sort((a,b)=>a.distance-b.distance)){
      const n=req.page.n;
      // A smaller atlas can fill the remaining budget without evicting
      // a closer one. The 384px base stays valid while the worker runs.
      for(const limit of [3072,2048,1024,512]){
        if(limit>req.lod)continue;
        const side=Math.min(384*n,Math.floor(limit/n)*n);
        const estimate=Math.ceil(side*side*16/3);
        if(estimate>free||side<=req.page.base.image.width)continue;
        planned.push({...req,lod:limit,estimate});free-=estimate;break;
      }
    }
    cache.update(planned);
  };
}

import * as T from 'three';
import {ChunkManager,occluded} from '../../Engine/Render/web/stream.mjs';
import {parser,unpack,instanceLevel,sectorLOD} from '../../Engine/Render/web/instances.mjs';
import {SectorTree} from '../../Engine/Render/web/visibility.mjs';

export function sectors(scene,groups){
  const parents=new Map(),cube=new T.BoxGeometry(),decoder=parser(CITY_FILM?'':CITY_WORKER);
  const frustum=new T.Frustum(),vp=new T.Matrix4(),p=new T.Vector3(),ext=new T.Vector3();
  const {occluders}=scene.userData;
  const lastVP=new T.Matrix4();
  let lastProfile,skipped=0;
  for(const [map,material] of groups){
    for(const [key,instances] of map){
      let parent=parents.get(key);
      if(!parent){parent={box:new T.Box3(),cells:[]};parents.set(key,parent)}
      const blocks=new Map();
      for(const pair of instances){
        const m=pair[0].elements;
        const id=[Math.floor(m[12]/80),Math.floor(m[13]/96),Math.floor(m[14]/80)].join(':');
        if(!blocks.has(id))blocks.set(id,[]);
        blocks.get(id).push(pair);
      }
      for(const list of blocks.values()){
        const box=new T.Box3(),data=new Float32Array(list.length*19);
        const sizes=[data.byteLength,0,0];
        list.forEach(([matrix,color],i)=>{
          matrix.toArray(data,i*19);color.toArray(data,i*19+16);
          const detail=instanceLevel(data,i*19);
          if(detail>=1)sizes[1]+=76;
          if(detail>=2)sizes[2]+=76;
          const m=matrix.elements;
          for(let j=0;j<3;j++)ext.setComponent(j,.5*(Math.abs(m[j])+Math.abs(m[4+j])+Math.abs(m[8+j])));
          p.setFromMatrixPosition(matrix);box.expandByPoint(p.sub(ext));
          box.expandByPoint(p.addScaledVector(ext,2));
        });
        parent.box.union(box);
        parent.cells.push({id:key+':'+parent.cells.length,material,data,box,sizes});
      }
    }
    map.clear();
  }
  function instantiate(cell,{matrices,colors}){
    const mesh=new T.InstancedMesh(cube,cell.material,matrices.length/16);
    mesh.instanceMatrix.array=matrices;mesh.instanceColor=new T.InstancedBufferAttribute(colors,3);
    mesh.castShadow=mesh.receiveShadow=!!cell.material.isMeshStandardMaterial;
    mesh.boundingBox=cell.box;mesh.boundingSphere=cell.box.getBoundingSphere(new T.Sphere());
    scene.add(mesh);
    return {bytes:matrices.byteLength+colors.byteLength,show(v){mesh.visible=v&&mesh.count>0},
      dispose(){scene.remove(mesh);mesh.dispose()}};
  }
  const cache=new ChunkManager(async(req,signal)=>{
    const decoded=await decoder.parse(req.cell.data,req.lod,signal);
    signal.throwIfAborted();
    return instantiate(req.cell,decoded);
  },{budget:Infinity});
  const cells=Array.from(parents.values()).flatMap(parent=>parent.cells);
  const tree=new SectorTree(cells);
  const blocks=new SectorTree(occluders.map(box=>({box})));
  const streaming=scene.userData.streaming={cache,decoder,parents,total:cells.length};
  // Seed the near field. Shared material hooks are installed by the scene's
  // initial traverse and apply equally to instances arriving later.
  for(const parent of parents.values())for(const cell of parent.cells){
    if(CITY_FILM||cell.box.distanceToPoint(p.set(2,11,39))<125)
      cache.install({id:cell.id,lod:0},instantiate(cell,unpack(cell.data,0)));
  }
  return camera=>{
    const q=scene.userData.quality,eye=camera.position;
    const radius=(eye.y>140?625:395)*q.lod;
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    // A stationary camera can keep the submitted set. The queue continues
    // pumping in the background. Revisit periodically for expiry and retries.
    if(q===lastProfile&&lastVP.equals(vp)&&skipped++<5)return;
    lastVP.copy(vp);lastProfile=q;skipped=0;
    frustum.setFromProjectionMatrix(vp);
    const projection=scene.userData.renderHeight*.5*camera.projectionMatrix.elements[5]*q.lod;
    const nearOccluders=[];
    blocks.query(eye,90,()=>true,()=>false,({box})=>nearOccluders.push(box));
    const requests=[];
    // Keep near geometry behind the camera for reflections and sun shadows.
    const intersects=box=>box.distanceToPoint(eye)<=100||frustum.intersectsBox(box);
    const hidden=box=>box.distanceToPoint(eye)>100&&nearOccluders.some(b=>occluded(eye,box,b));
    function submit(cell,distance){
      const px=projection/Math.max(1,distance);
      const lod=CITY_FILM?0:sectorLOD(distance,px,cache.wanted.get(cell.id)?.lod);
      if(cell.sizes[lod])requests.push({cell,id:cell.id,distance,lod,estimate:cell.sizes[lod]});
    }
    if(CITY_FILM)for(const cell of cells)submit(cell,0);
    else streaming.cull=tree.query(eye,radius,intersects,hidden,submit);
    cache.budget=CITY_FILM?Infinity:q.streamMiB*1048576*.35;
    cache.concurrency=q.jobs;cache.update(requests);
  };
}

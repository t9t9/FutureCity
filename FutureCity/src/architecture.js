import * as T from 'three';
import stream from '../Models/Architecture/modules.bin';
import {concrete} from './materials.js';
import {rng} from './batches.js';

function readModules(){
  const input=new DataView(stream.buffer,stream.byteOffset,stream.length);
  let offset=0;
  function read(){
    const n=input.getUint32(offset,true),count=input.getUint32(offset+4,true);
    offset+=8;
    const p=new Float32Array(n*3),normal=new Int8Array(n*3),uv=new Float32Array(n*2);
    const color=new Uint8Array(n*3),properties=new Uint8Array(n*3);
    for(let i=0;i<n;i++,offset+=30){
      for(let k=0;k<3;k++){
        p[3*i+k]=input.getFloat32(offset+k*4,true);
        normal[3*i+k]=input.getInt8(offset+20+k);
        color[3*i+k]=input.getUint8(offset+23+k);
        properties[3*i+k]=input.getUint8(offset+26+k);
      }
      for(let k=0;k<2;k++)uv[2*i+k]=input.getFloat32(offset+12+4*k,true);
    }
    const ids=new Uint16Array(count);
    for(let i=0;i<count;i++)ids[i]=input.getUint16(offset+2*i,true);
    offset+=2*(count+(count&1));
    const g=new T.BufferGeometry();
    for(const [k,v,s] of [['position',p,3],['normal',normal,3],['uv',uv,2],['color',color,3],['finish',properties,3]])
      g.setAttribute(k,new T.BufferAttribute(v,s,v.BYTES_PER_ELEMENT===1));
    g.setIndex(new T.BufferAttribute(ids,1));g.computeBoundingSphere();
    return g;
  }
  return [read(),read(),read(),read()];
}
function surface(){
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:concrete.color,roughnessMap:concrete.arm,normalMap:concrete.normal,normalScale:new T.Vector2(.35,.35)});
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 finish;varying vec3 coating;\n'+s.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      coating=finish;vColor*=color;
    `);
    s.fragmentShader='varying vec3 coating;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 staining=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=mix(vec3(.59)+staining*1.5,vec3(.88)+staining*.31,coating.x);
    `).replace('#include <roughnessmap_fragment>',`
      vec3 weather=texture2D(roughnessMap,vRoughnessMapUv).rgb;
      float roughnessFactor=clamp(coating.y*(.6+.57*weather.g),.12,.93);
      diffuseColor.rgb*=.62+.38*weather.r;
    `).replace('#include <metalnessmap_fragment>','float metalnessFactor=coating.r;')
    .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=coating.b*7.97*vColor.rgb;');
  };
  return mat;
}
export function architecture(ctx,balconies){
  const groups=readModules().map(geo=>({geo,entries:[]}));
  const r=rng(8992),material=surface(),q=new T.Object3D();
  const residents=rng(49473);
  const belts=[];
  const batches=[],names=['Loggias','Compressor cabinets','Service shafts','Cedar posts'];
  function place(i,x,y,z,yaw,w=1,h=1,d=1,tint=0xffffff){
    q.position.set(x,y,z);q.rotation.y=yaw;q.scale.set(w,h,d);q.updateMatrix();
    const entry={p:q.position.clone(),m:q.matrix.clone(),tint:new T.Color(tint)};
    groups[i].entries.push(entry);
    if(i===0&&residents()<.136){
      // The Blender tray is .284 m thick. Leave the side planters,
      // handrail and rain channel clear even on the shallow modules.
      const p=new T.Vector3(0,.142,.934).applyMatrix4(q.matrix);
      balconies.push({x:p.x,y:p.y,z:p.z,yaw,entry});
    }
  }
  function floorBay(x,z,top,style,step,width,depth){
    const isGarden=x===96&&z===32||x===32&&z===32;
    const residential=style===1||isGarden;
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/2,s=Math.sin(angle),c=Math.cos(angle),a=(i%2?depth:width)*.5;
      const ext=(i%2?width:depth)*.5;
      const X=x+s*(ext-.06),Z=z+c*(ext-.06);
      const dir=r()<.5?-1:1;
      const room=(part,u,y,w=1,h=1,d=1,tint)=>place(part,X+c*u,y,Z-s*u,angle,w,h,d,tint);
      for(let row=1;row*step+10<Math.min(top,196);row++){
        const y=8+step*row;
        const ads=(Math.abs(x)===32&&Math.abs(z)===32&&y<76);
        const avoid=ads&&((z<0&&i===0)||(x<0&&i===1)||(x>0&&i===3));
        if(avoid||((x===32||x===96)&&z===32&&i===0&&y>92&&Math.abs(x+s*16-64)<25))continue;
        const tint=[0xabc1cc,0xe3daca,0x80929b,0x96a3af][(row>>2)%4];
        if(row%6!==0&&row%6!==1&&residential){
          const u=dir*(-a+4.3);
          room(0,u,y+.25,1,.96,.89,tint);
          if(r()<.71)room(0,u+dir*6.032,y+.25,1,.96,.91,tint);
        }
        if((row%3===0&&residential||r()<.071)&&!ads){
          const u=dir*(a-4);
          room(1,u,y+.03,1,1,.91);
          if(r()<.66)room(1,u-2.2*dir,y+.03,1,1,.91);
        }
        if((residential||style===2)&&!ads)room(2,dir*(a-1.8),y,.88,step/3,1,tint);
      }
    }
  }
  function finish(){
    for(const [y,z] of [[8.53,-43],[12.7,-82],[8.53,-98]])
      for(const s of [-1,1])for(let j=-6;j<=6;j++)place(3,128+1.92*j,y,z+s*1.68,0,1.15,1,1.15);
    for(const [id,{geo,entries}] of groups.entries()){
      if(!entries.length)continue;
      const m=new T.InstancedMesh(geo,material,entries.length);
      m.name='Blender · '+names[id];m.frustumCulled=false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      ctx.scene.add(m);
      batches.push({m,entries,limit:[102,63,119,70][id]});
    }
    const sphere=new T.Sphere(),frustum=new T.Frustum(),mul=new T.Matrix4();
    return camera=>{
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(mul.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const {m,entries,limit} of batches){
        let count=0;
        for(const e of entries){
          e.visible=false;
          const d=e.p.distanceToSquared(camera.position);
          if(d>(limit*ctx.scene.userData.quality.lod)**2)continue;
          sphere.center.copy(e.p);sphere.radius=4.24;
          if(!frustum.intersectsSphere(sphere))continue;
          e.visible=true;
          m.setMatrixAt(count,e.m);m.setColorAt(count,e.tint);count++;
        }
        m.visible=count>0;m.count=count;
        if(count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
      }
    };
  }
  function clearBalconies(){
    for(let i=balconies.length-1;i>=0;i--){
      const {entry,x,y,z,yaw}=balconies[i];
      if(!entry)continue;
      const across=Math.abs(Math.cos(yaw))>.5;
      const w=across?2.61:1.29,d=across?1.29:2.61;
      const blocked=ctx.occupied(x,y+1,z,w,1.88,d)||belts.some(b=>
        b.y<y+1.97&&b.y+b.h>y+.02&&Math.abs(b.x-x)*2<b.w+w&&Math.abs(b.z-z)*2<b.d+d);
      if(blocked)balconies.splice(i,1);
      else ctx.paint(x,y+1.98,z,0xffcc98,3.21,.53);
    }
  }
  return {floorBay,finish,clearBalconies,belts};
}

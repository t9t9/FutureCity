import {sectors} from './sectors.js';
import {signPages} from './signPages.js';
import * as T from 'three';
import {lightVolume} from './illumination.js';
import {alloy} from './patina.js';

export function rng(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
export function canvas(w,h=w){
  let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
}
export function texture(ctx){
  const tex=new T.CanvasTexture(ctx.canvas);
  tex.colorSpace=T.SRGBColorSpace; tex.anisotropy=4; return tex;
}
export function batches(scene){
  const spill=lightVolume(scene.userData.quality.os!=='desktop');
  const temp=new T.Object3D(),up=new T.Vector3(0,1,0),vec=new T.Vector3();
  const solids=new Map(), lights=new Map(), signs=[], labels=new Map(),flares=[];
  const colorOf=c=>c?.isColor?c.clone():new T.Color(c);
  function push(map,color){
    temp.updateMatrix();
    const {x,z}=temp.position,k=Math.floor((x+64)/160)+':'+Math.floor((z+64)/160);
    if(!map.has(k))map.set(k,[]);
    map.get(k).push([temp.matrix.clone(),color]);
  }
  function cube(x,y,z,w,h,d,ry,rx,rz){
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(rx,ry,rz,'YXZ');
  }
  function box(x,y,z,w,h,d,color,ry=0,rx=0,rz=0){
    cube(x,y,z,w,h,d,ry,rx,rz);push(solids,colorOf(color));
  }
  function glow(x,y,z,w,h,d,color,intensity=2,ry=0,rx=0,rz=0){
    cube(x,y,z,w,h,d,ry,rx,rz);push(lights,colorOf(color).multiplyScalar(intensity));
  }
  function beam(x,y,z,X,Y,Z,width,color,intensity=0){
    vec.set(X-x,Y-y,Z-z);const len=vec.length(); if(len<.001)return;
    temp.position.set((X+x)*.5,(Y+y)*.5,(Z+z)*.5);
    temp.scale.set(width,len,width);temp.quaternion.setFromUnitVectors(up,vec.normalize());
    push(intensity?lights:solids,colorOf(color).multiplyScalar(intensity||1));
  }
  function flare(x,y,z,size,color,opacity=.25){flares.push([x,y,z,size,...colorOf(color).toArray(),opacity])}
  function sign(x,y,z,w,h,yaw,text,hexColor,style=0,casing=true){
    spill.paint(x,y,z,hexColor,Math.min(19,5+Math.sqrt(w*h)),style===1?.86:.56);
    const vertical=h>w,key=[vertical,text,colorOf(hexColor).getHexString(),style].join('/');
    if(!labels.has(key))labels.set(key,{text,color:colorOf(hexColor).getHexString(),vertical,style});
    if(casing)box(x-Math.sin(yaw)*.112,y,z-Math.cos(yaw)*.112,w+.12,h+.12,.19,0x152339,yaw);
    cube(x,y,z,w,h,1,yaw,0,0);temp.updateMatrix();
    signs.push([temp.matrix.clone(),labels.get(key)]);
  }
  // Double-faced signs share one casing. Two back plates occupying
  // the same space would disagree about the patina on the edges.
  function blade(x,y,z,w,h,yaw,text,color,style,depth){
    box(x,y,z,w+.12,h+.12,depth-.034,0x152339,yaw);
    for(const s of [-1,1]){
      sign(x+s*depth*.5*Math.sin(yaw),y,z+s*depth*.5*Math.cos(yaw),
        w,h,yaw+(s<0?Math.PI:0),text,color,style,false);
    }
  }
  const time={value:0};
  // Check a standing volume against static signs, posts and deck fixtures
  // before their transforms are packed and discarded. This runs at build-up
  // only. Include neighbouring tiles at the batching boundaries.
  function occupied(x,y,z,w,h,d){
    for(let i=Math.floor((x+44)/160);i<=Math.floor((x+84)/160);i++)
      for(let j=Math.floor((z+44)/160);j<=Math.floor((z+84)/160);j++){
        const tile=solids.get(i+':'+j);
        if(!tile)continue;
        for(const [matrix] of tile){
          const a=matrix.elements;
          if(Math.abs(a[13]-y)*2>h+Math.abs(a[1])+Math.abs(a[5])+Math.abs(a[9]))continue;
          if(Math.abs(a[12]-x)*2>w+Math.abs(a[0])+Math.abs(a[4])+Math.abs(a[8]))continue;
          if(Math.abs(a[14]-z)*2<=d+Math.abs(a[2])+Math.abs(a[6])+Math.abs(a[10]))return true;
        }
      }
    return false;
  }
  function finish(boxes){
    const tick=sectors(scene,[[solids,alloy()],[lights,new T.MeshBasicMaterial()]]);
    const updateSigns=signPages(scene,signs,(signs,atlas)=>{
      const geo=new T.PlaneGeometry(), rects=new Float32Array(signs.length*4);
      geo.setAttribute('region',new T.InstancedBufferAttribute(rects,4));
      const mat=new T.MeshBasicMaterial({map:atlas,color:new T.Color().setRGB(2.06,2.06,2.06)});
      mat.onBeforeCompile=s=>{
        s.uniforms.clock=time;
        s.vertexShader='attribute vec4 region; varying float seed;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
          vMapUv=region.xy+uv*region.zw;
          seed=fract(float(gl_InstanceID)*.618034);`);
        s.fragmentShader='uniform float clock;varying float seed;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          if(seed<.24 && fract(clock*.19+seed*11.)<.048) diffuseColor.rgb*=.4+.5*abs(sin(clock*57.));`);
      };
      const mesh=new T.InstancedMesh(geo,mat,signs.length);
      mesh.userData.probeSource=true;
      signs.forEach(([matrix,l],i)=>{mesh.setMatrixAt(i,matrix);rects.set(l.uv,i*4)});
      scene.add(mesh);
      return mat;
    });
    if(flares.length){
      const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
      g.instanceCount=flares.length;
      const data=new T.InstancedInterleavedBuffer(new Float32Array(flares.flat()),8);
      g.setAttribute('centerSize',new T.InterleavedBufferAttribute(data,4,0));
      g.setAttribute('rgba',new T.InterleavedBufferAttribute(data,4,4));
      const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`attribute vec4 centerSize,rgba; varying vec4 vColor; varying vec2 coord;
        void main(){vec4 p=viewMatrix*vec4(centerSize.xyz,1.);
          coord=position.xy*2.; p.xy+=position.xy*centerSize.w;
          vColor=rgba; vColor.a*=exp(-.000026*p.z*p.z); gl_Position=projectionMatrix*p;}`,
        fragmentShader:`varying vec4 vColor; varying vec2 coord;
        void main(){ float r=length(coord); gl_FragColor=vec4(vColor.rgb,vColor.a*pow(max(1.-r,0.),3.6));}`});
      const f=new T.Mesh(g,m);f.frustumCulled=false;f.renderOrder=9;scene.add(f);
    }
    scene.userData.baked=spill.finish(scene,boxes);
    return (t,camera)=>{
      time.value=t;
      tick(camera);updateSigns(camera);
    };
  }
  // Stable market/traffic seed from the original city, independent of tower edits.
  return {scene,random:rng(4076555147),box,glow,beam,flare,sign,blade,finish,paint:spill.paint,occupied};
}

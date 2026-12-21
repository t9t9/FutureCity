import * as T from 'three';
import {rng} from './batches.js';

// Rolled sheet and service panels. RGB is reflectance and alpha is a height
// profile used to pick up the narrow specular edge of the panel seams.
function panelStock() {
  const image=document.createElement('canvas'),r=rng(765);
  image.width=image.height=768;
  const c=image.getContext('2d');
  function rect(t,x,y,w,h){c.fillStyle=t;c.fillRect(x,y,w,h)}
  rect('#303840',0,0,768,768);
  for(let j=0;j<12;j++) for(let i=0;i<6;i++) {
    const x=i*128,y=j*64,v=133+Math.floor(r()*81);
    rect('rgb('+v+','+(v+5)+','+(v+12)+')',x+1,y+1,126,62);
    rect('#c3c6be',x+1,y+1,126,1);
    rect('#30373e',x+2,y+61,124,2);
    for(const p of [6,120])for(const q of [5,57]){
      rect('#222c37',x+p,y+q,2,2);rect('#eef0f6',x+p,y+q+2,2,1);
    }
    if(r()<.35) {
      rect('#313944',x+9,y+7,72,47);
      for(let a=0;a<7;a++){
        rect('#676e73',x+10,y+8+a*6,70,3);
        rect('#e2e3e1',x+10,y+8+a*6,70,1);
      }
      rect('#848591',x+86,y+9,2,46);
    } else {
      rect('#606468',x+91,y+9,24,12);
      rect('#e5e4df',x+92,y+9,21,2);
      for(let a=0;a<3;a++)rect('#d1c8b4',x+91,y+14+a*2,7+r()*16,1);
      if(r()<.28){
        rect('#393931',x+19,y+44,72,9);
        for(let k=0;k<8;k++)for(let n=0;n<7;n++)
          rect('#edab47',x+20+k*8+n*.72,y+45+n,4,1);
      }
    }
    for(let a=0;a<36;a++)rect('rgba(48,32,19,.12)',x+2+r()*121,y+1,1+r()*4,5+r()*59);
  }
  const raw=c.getImageData(0,0,768,768),p=raw.data;
  for(let i=0;i<p.length;i+=4) {
    const noise=(r()-.5)*36;
    p[i+3]=p[i+1];
    for(let k=0;k<3;k++)p[i+k]+=noise;
  }
  c.putImageData(raw,0,0);
  const map=new T.CanvasTexture(image);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

// Strip the rigging down to instanced struts and round profiles. Rebuild the
// visible set only outside the current position, heading and zoom margins.
function serviceKit(scene) {
  const steel=new T.MeshStandardMaterial({
    map:panelStock(),metalness:.54,roughness:.38,envMapIntensity:1.38
  });
  steel.onBeforeCompile=s=>{
    const lighting='varying vec3 steelData; varying vec3 outward;\n';
    s.vertexShader=lighting+'attribute vec2 equipment;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 pos=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 n=normalize(mat3(instanceMatrix)*normal);
      vec3 absN=abs(n);
      vMapUv=(absN.y>.64?pos.xz:vec2(absN.x>absN.z?pos.z:pos.x,pos.y))/4.85;
      vMapUv+=vec2(equipment.y,.33*equipment.y);
      steelData=vec3(equipment.x,n.y,position.y);
      outward=pos;
    `);
    s.fragmentShader=lighting+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=.19+.28*sampledDiffuseColor.g;
      `)
      .replace('#include <emissivemap_fragment>',`
        totalEmissiveRadiance=vColor.rgb*steelData.x;
        diffuseColor.rgb*=.83+.23*steelData.y+.24*steelData.z;
      `)
      .replace('#include <normal_fragment_maps>',`
        vec3 dPdx=dFdx(outward),dPdy=dFdy(outward);
        float seam=sampledDiffuseColor.a;
        vec2 dn=vec2(dFdx(seam),dFdy(seam));
        normal=normalize(normal-.19*normalize(vViewPosition+vec3(.00001))*(dn.x+dn.y)
          + (mat3(viewMatrix)*(dPdx*dn.x+dPdy*dn.y))*.14);
        diffuseColor.a=1.;
      `);
  };
  const pieces=[new Map(),new Map()];
  const dummy=new T.Object3D(),delta=new T.Vector3(), up=new T.Vector3(0,1,0);
  const keyColor=new T.Color();
  function append(round,hex,power,lod){
    dummy.updateMatrix();
    const p=dummy.position;
    const ix=Math.floor(p.x/64),iy=Math.floor(p.y/64),iz=Math.floor(p.z/64);
    const key=((lod*32+ix+16)*16+iy)*32+iz+16;
    const store=pieces[round];
    let group=store.get(key);
    if(!group) {
      group={center:new T.Vector3(ix*64+32,iy*64+32,iz*64+32),lod,matrix:[],colors:[],extra:[]};
      store.set(key,group);
    }
    group.matrix.push(...dummy.matrix.elements);
    keyColor.set(hex);
    group.colors.push(keyColor.r,keyColor.g,keyColor.b);
    group.extra.push(power,(p.x*.33+p.y*.71+p.z*.18)%1);
  }
  function box(x,y,z,w,h,d,color,angle=0,power=0,lod=1) {
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    dummy.rotation.set(0,angle,0);
    append(0,color,power,lod);
  }
  function line(a,b,size,color,power=0,lod=1,round=0) {
    delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const l=delta.length();if(l<.001)return;
    dummy.position.fromArray(a).addScaledVector(delta,.5);
    dummy.scale.set(size,l,size);dummy.quaternion.setFromUnitVectors(up,delta.normalize());
    append(round,color,power,lod);
  }
  function finish(){
    const runs=[],clip=new T.Matrix4(),view=new T.Frustum();
    const bounds=new T.Sphere(new T.Vector3(),85);
    for(let k=0;k<2;k++) {
      const groups=Array.from(pieces[k].values());
      let count=0;
      for(const g of groups) {
        g.count=g.matrix.length/16;
        count+=g.count;
        g.matrix=new Float32Array(g.matrix);
        g.colors=new Float32Array(g.colors);
        g.extra=new Float32Array(g.extra);
      }
      const geo=k ? new T.CylinderGeometry(.5,.5,1,7) : new T.BoxGeometry();
      const attr=(n)=>new T.InstancedBufferAttribute(new Float32Array(count*n),n)
        .setUsage(T.DynamicDrawUsage);
      const mesh=new T.InstancedMesh(geo,steel,count);
      mesh.frustumCulled=false;
      const extra=attr(2),colors=mesh.instanceColor=attr(3);
      geo.setAttribute('equipment',extra);
      const transforms=mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.name=k?'Copper services and coolant pipes':'Access decks and rigging';
      scene.add(mesh);
      runs.push(eye=>{
        let at=0;
        for(const g of groups) {
          const limit=(g.lod===0?585:g.lod===1?300:156)*scene.userData.quality.lod;
          if(g.center.distanceToSquared(eye)>limit*limit)continue;
          bounds.center.copy(g.center);
          if(!view.intersectsSphere(bounds)){
            // Low-altitude wet asphalt reflects the upper floors beyond
            // the vertical cutoff, so admit their mirrored cell as well.
            if(eye.y>33)continue;
            bounds.center.y*=-1;
            if(!view.intersectsSphere(bounds))continue;
          }
          transforms.array.set(g.matrix,at*16);colors.array.set(g.colors,at*3);
          extra.array.set(g.extra,at*2);at+=g.count;
        }
        mesh.count=at;
        for(const buffer of [transforms,colors,extra]){
          buffer.clearUpdateRanges();
          if(at)buffer.addUpdateRange(0,at*buffer.itemSize);
          buffer.needsUpdate=true;
        }
      });
    }
    const last=new T.Vector3(999,999,999),forward=new T.Vector3(),heading=new T.Vector3();
    let aspect=0,fov=0,lastLod=0;
    return camera=>{
      const eye=camera?.position;
      if(!eye)return;
      camera.getWorldDirection(forward);
      if(last.distanceToSquared(eye)<100 && heading.dot(forward)>.996 &&
          camera.aspect===aspect && Math.abs(camera.fov-fov)<4&&lastLod===scene.userData.quality.lod)return;
      lastLod=scene.userData.quality.lod;
      aspect=camera.aspect;fov=camera.fov;heading.copy(forward);
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      view.setFromProjectionMatrix(clip);
      last.copy(eye);for(const run of runs)run(eye);
    };
  }
  return {box,line,finish};
}

export function highriseDetails(scene,sites,walls,metal,strip,obstacle) {
  const r=rng(698204),kit=serviceKit(scene);
  const {line,box}=kit;
  const pick=a=>a[Math.floor(r()*a.length)];
  const steel=0x455366,graphite=0x1a2535,silver=0x8796a1,gun=0x2f3a45;
  const orange=0xff8c43,gold=0xffd79c,ice=0x8fddff;
  const paint=(c,gain=1)=>new T.Color(c).multiplyScalar(gain);
  const lens=paint(0xe0f1ff,1.36);
  const TAU=Math.PI*2;
  // Both forms run counter-clockwise about +Y. Every step has a genuine
  // soffit and slab so the underside reads as clearly as the roof.
  function shape(x,y,z,w,d,f,round=false) {
    if(round) return Array.from({length:20},(_,i)=>{
      const a=i*TAU/20;
      return [x+Math.sin(a)*w*.5,y,z+Math.cos(a)*d*.5];
    });
    const a=w*.5,b=d*.5,q=Math.min(a*.8,b*.8,f);
    return [[-a+q,b],[a-q,b],[a,b-q],[a,q-b],[a-q,-b],[q-a,-b],[-a,q-b],[-a,b-q]]
      .map(([dx,dz])=>[x+dx,y,z+dz]);
  }
  function sides(lower,upper,color,kind=-1){
    for(let i=0;i<lower.length;i++){
      const j=(i+1)%lower.length,a=lower[i],b=lower[j],q=[a,b,upper[j],upper[i]];
      if(kind<0) {
        (kind===-1 ? metal : strip).face(q,color);
        continue;
      }
      const u=Math.floor(r()*16)/16,v=Math.floor(r()*40)/40;
      const end=u+Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/(1.04+r()*.48))/16;
      const top=v+Math.max(1,Math.round((upper[i][1]-a[1])/2.77))/40;
      walls[kind].face(q,color,[u,v,end,v,end,top,u,top]);
    }
  }
  function layer(x,y,z,w,d,h,bevel,style,tint,shrink=0,round=false){
    const lo=shape(x,y,z,w,d,bevel,round);
    const hi=shape(x,y+h,z,w-shrink,d-shrink,bevel,round);
    sides(lo,hi,tint,style);
    metal.face(lo.slice().reverse(),paint(graphite));
    metal.face(hi,paint(steel));
    return {lo,hi};
  }
  function closedDeck(x,y,z,w,d,h,bevel,accent,round=false) {
    layer(x,y,z,w-3,d-3,1.76,bevel,-1,paint(steel),-3,round);
    layer(x,y+1.76,z,w,d,.49,bevel,-1,paint(0x8296a3),0,round);
    layer(x,y+2.25,z,w-.25,d-.25,h-3.37,bevel,3,paint(0xffe4b3,1.54),0,round);
    layer(x,y+h-1.12,z,w+.25,d+.25,.87,bevel,-1,paint(gun),0,round);
    layer(x,y+h-.25,z,w+.15,d+.15,.21,bevel,-2,paint(accent,1.32),0,round);
  }

  // Folded service spine with glazing between twin vertical buttresses.
  function wing(x,z,sx,sz,bottom,top,w,d,style,c) {
    const px=x+sx*(19.2-w*.5),pz=z+sz*(19.2-d*.5),e=Math.min(w,d)*.26;
    const depth=top-bottom;
    layer(px,bottom,pz,w-3,d-3,4,e,-1,paint(steel),-3);
    layer(px,bottom+4,pz,w,d,depth-4,e,style,paint(0xbfdffc,1.07));
    for(let y=bottom+5;y<top-5;y+=19+r()*12){
      layer(px,y,pz,w+.85,d+.85,.72,e,-1,paint(0x6e7983));
      if(r()<.65)layer(px,y+.72,pz,w+.72,d+.72,.19,e,-2,paint(c,1.82));
    }
    layer(px,top,pz,w+.54,d+.54,1.1,e,-1,paint(silver));
    box(px,top+1.95,pz,w*.57,1.8,d*.55,gun,0,0,0);
    for(const side of [-1,1]) {
      const a=px+side*(w*.5-e-.13),b=pz+sz*d*.5;
      box(a,bottom+(depth+4)*.5,b,.46,depth-4,.48,0x798896,0,0,0);
      if(side===sx) box(a,bottom+depth*.64,b+sz*.29,.15,depth*.63,.09,c,0,2.5,0);
      box(px+sx*w*.5,bottom+(depth+4)*.5,pz+side*(d*.5-e-.13),.39,depth-4,.44,steel,0,0,0);
    }
    if(depth>45)obstacle?.(px,pz,bottom+3,top,w-1.2,d-1.2);
  }

  function facade(x,z,f) {
    const angle=f*Math.PI*.5,nx=Math.round(Math.sin(angle)),nz=Math.round(Math.cos(angle));
    const p=(u,y,v)=>[x+u*nz+v*nx,y,z-u*nx+v*nz];
    const slab=(u,y,v,w,h,d,col,power=0,lod=1)=>box(...p(u,y,v),w,h,d,col,angle,power,lod);
    const rod=(a,b,size,col,power=0,lod=2,round=0)=>line(p(...a),p(...b),size,col,power,lod,round);
    return {p,slab,rod};
  }

  // A stack of dryers, exhaust fans and reversible heat pumps. The fan
  // vanes sit behind the circular lip, with cabling routed to the rear.
  function machinery({slab,rod},u,y,s) {
    const frame=pick([0x8b9499,0x616c77,0x637685]);
    slab(u,y,17.06,2.09*s,1.42*s,1.25,frame);
    slab(u,y,17.71,1.93*s,1.29*s,.12,graphite);
    const cx=u-.27*s;
    rod([cx,y,17.77],[cx,y,17.93],s*1.27,0x80949b,0,2,1);
    rod([cx,y,17.92],[cx,y,17.96],s*1.09,0x101c23,0,2,1);
    for(let n=0;n<6;n++) {
      const a=n*TAU/6,b=a+.24;
      rod([cx+.075*s*Math.sin(a),y+.075*s*Math.cos(a),17.97],
        [cx+.465*s*Math.sin(b),y+.465*s*Math.cos(b),17.97],.109*s,steel);
      slab(u+.58*s,y+(.42-n*.16)*s,17.82,s*.49,.056,.07,0x758694,0,2);
    }
    rod([cx,y,17.91],[cx,y,18.04],s*.24,silver,0,2,1);
    slab(u+.68*s,y+.54*s,17.81,.21,.07,.12,orange,2.25,2);
    for(const d of [-1,1]) {
      const i=u+s*(1.26+d*.075);
      rod([u+s,y+d*.12,17.23],[i,y+d*.12,17.23],.092,0x97765b,0,2,1);
      rod([i,y+d*.12,17.23],[i,y-1,17.23],.092,0x96775b,0,2,1);
    }
  }

  function rig(wall,u,y,w,c,detail) {
    const {slab,rod}=wall;
    const depth=detail?3.14:2.52,edge=16+depth;
    slab(u,y,16+depth*.5,w,.3,depth,gun);
    slab(u,y+.21,edge,w-.08,.23,.24,steel);
    slab(u,y+1.31,edge,w,.105,.13,silver);
    slab(u,y+1.04,edge,w,.045,.08,gun,0,2);
    slab(u,y-.19,edge-.44,w*.87,.11,.145,c,1.95);
    const count=Math.ceil(w/1.67);
    for(let k=0;k<=count;k++) {
      const at=u-w*.5+k*w/count;
      slab(at,y+.72,edge,.085,1.24,.144,0x8b97a4,0,2);
      if(k%3===0||k===count) {
        rod([at,y-1.97,16],[at,y-.17,edge-.22],.23,0x647788,0,1);
        slab(at,y-.16,edge-.46,.22,.56,1.36,0x465464);
      }
      if(detail) {
        if(k<count){
          rod([at,y+.33,edge],[at+w/count,y+1.02,edge],.043,0x506170);
          rod([at,y+1.02,edge],[at+w/count,y+.33,edge],.043,0x506170);
        }
        if(k%3===1) slab(at,y+.21,edge+.145,.42,.085,.1,orange,1.25);
      }
    }
    for(const s of [-1,1]){
      const at=u+w*.5*s;
      slab(at,y+1.31,16+depth*.5,.1,.1,depth,steel,0,2);
      slab(at,y+.75,16.14,.13,1.33,.12,silver,0,2);
    }
    if(detail) {
      machinery(wall,u-w*.5+1.47,y+1.05,1.06);
      if(w>7.4) machinery(wall,u-w*.5+4.07,y+1,.94);
      const slot=u+w*.5-.68;
      slab(slot,y+1.29,16.84,1.16,2.25,1.42,steel);
      for(let k=-2;k<3;k++)
        slab(slot+k*.181,y+1.29,17.57,.11,1.95,.109,0x1d2737,0,2);
      slab(slot,y+2.51,16.84,1.23,.17,1.56,0x717e80);
      slab(slot,y+2.24,17.65,.31,.112,.03,c,2.12,2);
    }
  }

  function riser(wall,u,base,top,c) {
    const {slab,rod}=wall;
    slab(u,(base+top)*.5,16.25,1.4,top-base,.61,graphite);
    for(let k=0;k<4;k++){
      const dx=u-.56+k*.36;
      const tint=[0x8794a3,0x667481,0x637687,0xc38a61][k];
      const radius=[.24,.33,.16,.13][k];
      rod([dx,base,16.66],[dx,top,16.66],radius,tint,0,1,1);
      rod([dx,top,16.66],[dx,top+.65,16.01],radius,tint,0,2,1);
    }
    for(let h=base+1.8;h<top-2;h+=4.2){
      slab(u,h,16.62,1.62,.122,.61,0x677783,0,2);
      if(r()<.31){
        slab(u,h+.68,16.83,1.48,1.16,.86,0x637081);
        slab(u,h+.92,17.3,.82,.13,.08,c,1.53);
      }
    }
  }
  function cables(wall,u,v,y,h) {
    const {rod}=wall;
    for(let k=0;k<4;k++){
      const sag=1.1+r()*2.45;
      const pt=t=>[u+t*(v-u),y+h*t-sag*4*t*(1-t),18.1+.145*k];
      for(let j=0;j<10;j++)
        rod(pt(j/10),pt((j+1)/10),k===1?.088:.043,0x111a20);
    }
  }

  // Mechanical floor with a projecting lower beam, outward-slanted glass,
  // truss brackets, an illuminated soffit and small rooftop service lamps.
  function gallery(x,z,y,w,d,accent,near) {
    closedDeck(x,y,z,w,d,7.26,3.3,accent);
    for(let f=0;f<4;f++) {
      const {slab,rod}=facade(x,z,f);
      const depth=.5*(f%2?w:d),length=(f%2?d:w)-6.5;
      slab(0,y+6.41,depth+.14,length,.31,.34,0x526980,0,0);
      for(let a=-length*.5+.37;a<length*.5;a+=3.27){
        slab(a,y+4.13,depth,.19,4.12,.315,silver,0,1);
        if(near){
          rod([a,y-.96,16.05],[a,y+1.95,depth],.29,0x627481,0,1);
          slab(a,y+1.66,depth-.03,1.14,.14,.22,pick([ice,gold]),2.13,1);
        }
      }
    }
    if(near)obstacle?.(x,z,y+1.2,y+7,w-1.6,d-1.6);
  }

  function radio(x,z,y,h,accent) {
    const base=(a,t)=>[x+Math.sin(a)*(1-t*.8)*1.71,y+h*t,z+Math.cos(a)*(1-t*.8)*1.71];
    for(let i=0;i<3;i++){
      const a=i*TAU/3,b=a+TAU/3;
      line(base(a,0),base(a,1),.25,0x7890a1,0,0);
      for(let n=0;n<8;n++) {
        line(base(a,n/8),base(b,(n+1)/8),.11,0x5f7381,0,1);
        line(base(a,n/8),base(b,n/8),.135,0x8b929d,0,1);
      }
      line(base(a,.68),[x+4.5*Math.sin(a),y,z+4.5*Math.cos(a)],.063,0x546779,0,1);
      box(...base(a,.49),.94,3.35,.46,0x8a9aa5,a,0,1);
    }
    box(x,y+h*.69,z,.19,h*.94,.19,0x9eabba,0,0,0);
    box(x,y+h*1.17,z,.34,.74,.34,accent,0,4.34,0);
  }

  // An off-centre four-fin aerostat terminal surrounding the central spire.
  // Its louvred crown is visible above the haze on the main skyline approach.
  function beaconTerminal(x,z,cap) {
    const c=0xfbc278;
    for(const [y,w,h] of [[cap-76,39,8.5],[cap-32,41,10.5],[cap-16,37,5.8]]) {
      closedDeck(x,y,z,w,w,h,5.9,c);
      for(let f=0;f<4;f++){
        const {slab,rod}=facade(x,z,f);
        const edge=w*.5;
        for(let p=-12;p<=12;p+=2.4) {
          slab(p,y+h*.5,edge,.18,h*.72,.37,0x6e7d83,0,0);
          rod([p,y-3.2,16.04],[p,y+1.93,edge],.39,steel,0,0);
          if(p<11)slab(p+1.2,y+2.03,edge,.83,.15,.11,0xffc977,2.11,0);
        }
      }
    }
    for(let s of [-1,1]){
      const a=x+s*15.52,b=z+11.2;
      const high=cap+(s===1?74:24);
      const low=cap-103;
      layer(a,low,b,6.8,13.7,high-low,1.62,1,paint(0x748692),1.48);
      for(const t of [-1,1]){
        line([a+t*1.73,low,b+6.91],[a+t*1.61,high,b+6.2],.68,0x657c8b,0,0);
        line([a+t*1.75,low+20,b+7.29],[a+t*1.58,high-2,b+6.58],.21,c,2.8,0);
      }
      for(let y=low+6;y<high;y+=9.4){
        box(a,y,b+6.83,5,.61,.89,0x334655,0,0,0);
        box(a,y+.42,b+7.29,2.64,.13,.12,ice,0,1.85,0);
      }
      radio(a,b,high,s>0?25:17,0xff4934);
    }
    // Broad segmented radome tucked against the survey crown.
    const rx=x-13.3,rz=z-4;
    for(let j=0;j<3;j++)
      layer(rx,cap+1+j*3.4,rz,19-1.7*j,19-1.7*j,3.4,3,2,paint(0x97b2d5),1.7,true);
    const lower=shape(rx,cap+11.1,rz,14,14,0,true);
    const upper=shape(rx,cap+16.7,rz,16,16,0,true);
    sides(lower,upper,paint(steel));
    for(let k=0;k<20;k++)line(lower[k],upper[k],.29,0x8192a6,0,0);
    metal.face(upper,paint(0x54677a));
    sides(upper,upper.map(([a,b,c])=>[a,b+.37,c]),paint(ice,2.1),-2);
  }

  function skyline() {
    // Secondary ridgelines sit behind the tall open avenues. The massing at
    // this distance only needs progressively nested shells and luminous caps.
    for(let n=0;n<152;n++) {
      const a=TAU*(n+r()*.61)/152;
      const radius=(541+r()*193)/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)));
      const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
      const h=262+r()*154+58*Math.sin(6*a),w=16+r()*32,d=15+r()*28;
      const tint=paint(pick([0x9eb8d1,0x74899f,0x9face1]));
      layer(x,0,z,w,d,h,3,n%4,tint,r()*3);
      layer(x,h,z,w*.72,d*.72,21+3*(n%9),3,(n+1)%4,tint,2);
      if(n%3===0) {
        layer(x,h,z,w*.92,d*.92,.81,2,-2,paint(ice,.91));
        line([x,h,z],[x,h+67,z],.69,0x727686,0,0);
      }
    }
  }
  for(const {x,z,baseHeight:h,style,accent} of sites) {
    const radius=Math.max(Math.abs(x),Math.abs(z));
    const media=(Math.abs(x)===32&&Math.abs(z)<=96)||(x===-96&&z===-32);
    const sx=pick([-1,1]),sz=pick([-1,1]);
    // Asymmetrical circulation wings on the plinths below the sky courts.
    const y0=media?177:42+r()*46;
    if(y0<h-20) {
      const high=h+pick([-12,-4,5,16]);
      wing(x,z,sx,sz,y0,high,7.2+r()*5.3,9.6+r()*6.8,(style+2)%4,accent);
    }
    if(!media&&r()<.76)
      wing(x,z,-sx,-sz,22+r()*35,h*.85,8+r()*5,7+r()*7,style,0xffb665);
    if(h>119&&z!==-96&&(x!==-96||z!==-32))
      gallery(x,z,103+r()*6,35.6,36.5,0xfdd49b,true);
    // Long banks of grilles and trusses at distinct storeys. The projecting
    // fixtures cluster near the side returns, away from the advertising walls.
    for(let f=0;f<4;f++) {
      const wall=facade(x,z,f),{slab,rod}=wall;
      const facing=(f===1&&x<0)||(f===3&&x>0)||(f===0&&z<0)||(f===2&&z>0);
      const central=radius<=96&&facing;
      const special=(x===-96&&f===1||x===-32&&f===3)&&z===-32;
      const billboard=media&&(f===0||(f===3&&x===32&&z===32));
      const u0=pick([-1,1]);
      // The radio terminal has a second pair of risers above its galleries.
      if(!billboard&&facing)riser(wall,(special?12.19:14.43)*u0,11+r()*8,h-4,accent);
      if(central && !billboard) {
        const ps=pick([1,-1]);
        for(let q=0;q<3;q++) {
          const y=14+r()*11+q*36;
          rig(wall,ps*(q%2?-9.3:9.3),y,8+r()*3.9,pick([gold,ice]),true);
        }
        if(!special&&h>176)rig(wall,-u0*9.2,154+r()*7,9.8,accent,true);
      }
      if(special) {
        const u=x===-96?-1:1;
        for(const y of [117.1,129.4,143.5,152.6,163.2]){
          rig(wall,10.35*u,y,8.56,y>140?gold:ice,true);
          if(y!==129.4)rig(wall,-10.7*u,y+2.2,7.53,ice,true);
        }
        cables(wall,-11.8,11.8,129.7,1.6);
        cables(wall,-9.6,10.7,165.82,-1.76);
        riser(wall,14.6*u,96,176,ice);
        riser(wall,-14.43*u,98,177,gold);
        for(let k=0;k<9;k++)
          slab((k-4)*3.63,131,16.22,.158,79,.52,0x74889b,0,2);
      }
      if(h>187&&facing){
        const start=media?176:153;
        const pitch=pick([12.4,16.7,21.3]);
        const centre=pick([-6,6]);
        for(let y=start;y<h-10;y+=pitch){
          const w=12+r()*7;
          slab(centre,y,17.04,w,.57,2.13,gun,0,0);
          slab(centre,y+.53,18.13,w-.08,.7,.12,steel,0,1);
          slab(centre,y+1.17,18.13,w,.121,.13,silver,0,1);
          slab(centre,y-.24,18.13,w*.73,.14,.16,pick([gold,accent,ice]),1.52,0);
          for(let k=-2;k<=2;k++) {
            const u=centre+k*(w*.24);
            rod([u,y-2.25,16.1],[u,y-.21,17.94],.26,steel,0,1);
            slab(u,y+.58,18.13,.09,1.22,.14,silver,0,1);
          }
          if(r()<.32)machinery(wall,centre+3.28,y+1.27,1.33);
        }
      }
      if(central && !billboard) {
        for(let i=0;i<6;i++) {
          const u=-12.7+5.1*i;
          const end=Math.min(138.5,h-1);
          slab(u,(11.5+end)*.5,16.077,.17,end-11.5,.21,0x506679,0,2);
          for(let n=0;n<6&&22+n*19.6<end;n++)
            slab(u,22+n*19.6,16.26,.39,.31,.19,0x95a3ab,0,2);
        }
      }
    }
    if(x===-96&&z===-32)beaconTerminal(x,z,h);
    if((x===-32&&z===32)||(x===-96&&z===96)||(x===32&&z===-96)) {
      radio(x+13,z-12,h+1,18+r()*11,0xff5433);
      radio(x-13,z-14,h+1,13+r()*9,0xff4b37);
    }
  }
  skyline();

  // Cantilevered dining rooms on the inner returns of the central avenue.
  // The ends of each drum disappear into a different apartment floor. The
  // different levels leave the existing advertising, skyways and wire runs free.
  for(const [x,z,low,high,w,d,style,edge] of [
    [-19.5,29.2,15.5,43.7,14.3,12.5,3,gold],
    [-18.1,-43.2,26.1,46.2,11.7,9.1,1,ice],
    [-18.7,-40.4,54.1,96.5,12.4,13.8,0,gold],
    [18.6,-39.4,35.5,80.2,12.1,14.9,1,ice],
    [-19.1,-100.9,64,110.3,13,12.9,3,ice],
    [18.7,-89.4,23,45.2,12.4,14.3,1,gold],
    [18.6,-96.9,64.5,82.3,12.2,20.4,3,ice]
  ]) {
    const h=high-low;
    layer(x,low,z,w-4.1,d-4.1,2.11,0,-1,paint(steel),-4.1,true);
    layer(x,low+2.11,z,w,d,h-2.11,0,style,paint(0xd3ebff),0,true);
    const floors=Math.round((h-2.11)/3.62);
    for(let k=0;k<=floors;k++){
      const y=low+2.11+(h-2.11)*k/floors;
      layer(x,y,z,w+.71,d+.71,.33,0,-1,paint(steel),0,true);
      if(k===0||k===floors||k%3===0)
        layer(x,y+.32,z,w+.76,d+.76,.11,0,-2,paint(edge,1.78),0,true);
    }
    const forward=-Math.sign(x);
    for(let k=-3;k<=3;k++){
      const angle=k*.31,dx=forward*w*.5*Math.cos(angle),dz=d*.5*Math.sin(angle);
      line([x+dx,low+2.1,z+dz],[x+dx,high,z+dz],.19,silver,0,1);
      if(k%2===0)line([forward*-16.1,low-1,z+dz*.73],[x+dx,low+2.1,z+dz],.33,steel,0,1);
    }
    obstacle(x,z,low+1,high+.4,w-.36,d-.64);
  }
  // A continuous curved plinth under the concourse's wraparound display.
  // Both returns are buried in the original building, including the soffit.
  const arc=(y,r)=>Array.from({length:25},(_,i)=>{
    const a=-2.32+i*1.56/24;
    return [30.65+Math.sin(a)*r,y,30.65+Math.cos(a)*r];
  });
  for(const [y,h,r1,r2,tint,style] of [
    [11.25,2.21,14.6,17.98,paint(steel),-1],
    [13.46,.42,17.98,17.98,paint(ice,1.6),-2],
    [13.88,19.82,17.68,17.68,paint(graphite),-1],
    [33.7,1.34,18.08,18.08,paint(gun),-1],
    [35.04,.17,18.08,18.08,paint(ice,2.65),-2],
    [35.21,14.42,17.45,16.76,paint(0xaad8ff),1],
    [49.63,1.2,17.19,17.19,paint(steel),-1]
  ]) {
    const lo=arc(y,r1),hi=arc(y+h,r2);
    sides(lo,hi,tint,style);
    metal.face(lo.slice().reverse(),paint(graphite));
    metal.face(hi,paint(steel));
  }
  for(const [i,pt] of arc(35.16,17.5).entries()) {
    if(i%2===0)line(pt,arc(49.72,16.85)[i],.21,steel,0,1);
  }
  obstacle(14.44,30.65,12.6,50.83,3.18,14.17);

  for(const x of [-32,32]) {
    const wall=facade(x,-32,0),{slab,rod}=wall;
    const s=Math.sign(x);
    // Keep the western equipment rig above the 49 m pedestrian bridge.
    const start=x<0?54.65:45.56;
    riser(wall,s*14.53,start-.85,173,ice);
    for(const a of [-1,1]) {
      const offset=a*(a===s?9.96:10.88);
      for(let k=a===s?0:2;k<4;k++){
        const y=start+k*31.18+(a===s?0:8.3);
        const w=a===s?8.1:6.78;
        rig(wall,offset,y,w,a===s?gold:ice,true);
        for(let j=1;j<=3;j++) {
          const py=y+j*3.22;
          slab(offset,py,16.88,w,.29,1.76,0x374558);
          slab(offset,py+.64,17.73,w,.58,.105,0x25313b);
          slab(offset,py+1.18,17.73,w,.073,.124,silver);
          slab(offset,py-.13,17.55,w*.59,.092,.138,j===1?gold:ice,.85);
          for(let col=-2;col<=2;col++)
            slab(offset+col*w*.245,py+.67,17.73,.085,1.16,.084,steel,0,2);
        }
        const dx=offset+a*(w*.5-.44);
        for(let j=0;j<2;j++) {
          const xpos=dx+j*.56;
          slab(xpos,y+5.52,17.97,.09,10.43,.1,0x748392,0,2);
        }
        for(let j=0;j<22;j++)
          slab(dx+.28,y+.3+j*.46,17.97,.63,.065,.083,0x708393,0,2);
      }
      if(a===s) {
        const low=10.2;
        riser(wall,13.6*a,low,start-1.6,gold);
        for(let k=0;k<4;k++){
          const y=low+1.4+7.77*k;
          slab(13.4*a,y,16.98,4.79,.27,2.17,steel);
          machinery(wall,13.12*a,y+.93,.98);
          rod([13.7*a,y-1.98,16.22],[13.7*a,y-.1,17.94],.14,0x748693,0,1);
          slab(13.4*a,y-.133,17.87,2.9,.11,.17,gold,1.99);
        }
      }
    }
  }
  return kit.finish();
}

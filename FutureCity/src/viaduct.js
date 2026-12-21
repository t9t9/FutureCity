import * as T from 'three';
import {asphalt} from './materials.js';

// The inner lane and outside parapets use the same cross-sections. This also
// gives the traffic a continuous tangent in both directions through the S bend.
export const bend=z=>4.32*Math.sin(z*.04-.14)+.73*Math.sin(z*.073+.22);
export const tangent=z=>.1728*Math.cos(z*.04-.14)+.05329*Math.cos(z*.073+.22);
export function viaduct(ctx,routes){
  const {scene,beam,glow,box,flare,obstacle,paint}=ctx;
  const x=-64,h=68,asphaltWidth=10.6;
  routes.roads.push({x1:x,z1:-512,x2:x,z2:512,y:h,width:9,curve:true});
  const trim=0x495a68,deck=0x1c2833,silver=0xa8bbca;
  const pt=(z,s,y)=>[x+bend(z)+s,h+y,z];
  function strip(z,end,s,y,width,height,color,lum=0){
    const mid=(z+end)*.5,slope=(bend(end)-bend(z))/(end-z);
    const angle=Math.atan(slope),overlap=width>.8?.21:.035;
    const q=[x+s+(bend(z)+bend(end))*.5,h+y,mid,width*Math.cos(angle),height,(end-z)/Math.cos(angle)+overlap,color];
    if(lum)glow(...q,lum,angle);else box(...q,angle);
  }
  for(let z=-512;z<512;z+=4){
    if(z%8===0){
      obstacle(x+bend(z+4),z+4,h-1.39,h,asphaltWidth+1.84,8.02);
      strip(z,z+3,0,.014,.148,.014,0xd5cdb4);
    }
    strip(z,z+4,0,-.612,asphaltWidth,1.031,deck);
    for(const side of [-1,1]){
      strip(z,z+4,side*4.98,.16,.56,.52,trim);
      strip(z,z+4,side*4.51,.011,.113,.012,0xc1ced1);
      strip(z,z+4,side*4.85,.54,.14,.116,silver);
      strip(z,z+4,side*5.223,-.7,.12,.07,0x33cfff,1.8);
      strip(z,z+4,side*3.7,-1.17,.48,.44,trim);
      box(...pt(z,side*4.97,.42),.21,.69,.23,trim);
      glow(...pt(z,4.787*side,.37),.138,.128,.42,side===1?0xff8957:0xbbe7ff,3.9);
      if(z%32===0){
        for(const dz of [-1.4,1.4])
          beam(...pt(z+dz,4.37*side,-1.24),x+16.6*side,h-6.6,z,.61,trim);
        const sideLamp=side>0?0xff9d4f:0x9bdfff;
        const lamp=pt(z,side*5.16,0);
        const mast=pt(z,side*4.79,5.62);
        const light=pt(z,side*3.09,5.82);
        beam(...lamp,...mast,.104,trim);
        beam(...mast,...light,.152,silver);
        box(...light,.99,.138,.38,deck);
        glow(...pt(z,side*3.09,5.74),.91,.051,.337,sideLamp,4.72);
        flare(...light,3.15,sideLamp,.37);
        paint(...pt(z,side*3.09,4.8),sideLamp,6.6,.58);
      }
    }
  }
  // A continuous asphalt ribbon eliminates the holes between rotated spans.
  const geo=new T.PlaneGeometry(asphaltWidth,1024,1,512);
  geo.rotateX(-Math.PI/2);
  const pos=geo.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    pos.setX(i,pos.getX(i)+bend(pos.getZ(i)));
    geo.attributes.uv.setXY(i,i%2,pos.getZ(i)/asphaltWidth);
  }
  geo.computeBoundingBox();geo.computeBoundingSphere();
  // A cloned map keeps the same Three.Source alive at its old GPU size
  // when the road atlas is resized. Share the texture and override UVs.
  const surface=new T.MeshStandardMaterial({map:asphalt.color,normalMap:asphalt.normal,roughnessMap:asphalt.arm,
    roughness:.43,metalness:.14,normalScale:new T.Vector2(.38,.38),color:0x737986});
  surface.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvNormalMapUv = vMapUv;');
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float channel=abs(fract(vMapUv.x*2.)-.5);
      float wetPatch=smoothstep(.29,.79,texture2D(roughnessMap,vMapUv*.32).g);
      float track=smoothstep(.13,.173,channel)*(1.-smoothstep(.212,.273,channel));
      roughnessFactor=clamp(.07+roughnessFactor*(.38+.64*wetPatch)-.066*track,.099,.58);
      diffuseColor.rgb*=.83+.31*wetPatch-.23*track;
    `);
  };
  const ribbon=new T.Mesh(geo,surface);ribbon.position.set(x,h,0);ribbon.name='North viaduct · wet surface';
  scene.add(ribbon);
}

import * as T from 'three';
import {canvas,rng,texture} from './batches.js';

// Weathering in surface metres, so exposed structural members, bronze brackets,
// panels and railings share one material without stretching the texel scale.
export function alloy(){
  const c=canvas(512),r=rng(922);
  const p=c.createImageData(512,512);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const at=(x+y*512)*4;
    let b=209+(r()-.5)*54;
    p.data[at]=b;p.data[at+1]=b;p.data[at+2]=b;p.data[at+3]=255;
  }
  c.putImageData(p,0,0);
  for(let i=0;i<760;i++){
    const x=r()*512,y=r()*512,w=r()**5*22+.3,h=r()**3*210+5;
    c.fillStyle=r()>.39?'rgba(53,42,37,.08)':'rgba(255,248,246,.14)';
    c.fillRect(x,y,w,h);if(y+h>512)c.fillRect(x,y-512,w,h);
  }
  for(let j=0;j<512;j+=128)for(let i=0;i<512;i+=256){
    c.strokeStyle='#1f293b9a';c.strokeRect(i,j,256,128);
    c.strokeStyle='#e2eff991';c.strokeRect(i+1,j+1,254,126);
    c.fillStyle='#171f25c8';
    for(let x of [7,249])for(let y of [7,121]){
      c.beginPath();c.arc(i+x,j+y,1.74,0,2*Math.PI);c.fill();
    }
    if(r()<.33)for(let k=0;k<6;k++)c.fillRect(i+28,j+81+5*k,44,2.3);
  }
  const pattern=texture(c);pattern.wrapS=pattern.wrapT=T.RepeatWrapping;
  const material=new T.MeshStandardMaterial({metalness:.57,roughness:.38,envMapIntensity:1.15});
  material.onBeforeCompile=s=>{
    s.uniforms.patina={value:pattern};
    const v='varying vec2 steelUv,localUV; varying vec2 extents; varying vec3 U,V;\n';
    s.vertexShader=v+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 f=abs(normal);
      vec3 u=vec3(1.-f.x,0.,f.x),v=vec3(0.,1.-f.y,f.y);
      extents=vec2(dot(u,dims),dot(v,dims));
      localUV=vec2(dot(u,position),dot(v,position));
      steelUv=localUV*extents/4.+fract(instanceMatrix[3].xy*.739);
      U=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*u);
      V=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*v);
    `);
    s.fragmentShader=v+'uniform sampler2D patina;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float dirt=texture2D(patina,steelUv).r;
      vec2 d=(.5-abs(localUV))*extents;
      vec2 bevel=1.-smoothstep(vec2(0.),max(.0001+fwidth(d),min(vec2(.033),extents*.12)),d);
      float sheen=max(bevel.x,bevel.y)*(1.-smoothstep(38.,115.,vViewPosition.z));
      diffuseColor.rgb*=.42+.97*dirt;
      diffuseColor.rgb+=sheen*.054;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.56-.32*dirt-.17*sheen,.12,.74);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 slope=sign(localUV)*bevel*sheen;
      normal=normalize(normal+.85*(slope.x*U+slope.y*V));
    `);
  };
  return material;
}

import * as T from 'three';

// Capture two static local environments only when entering a desktop reflection
// profile. Capture layer contains no glass, moving objects, HUD or planar mirror.
export function localProbes(scene,renderer){
  const targets=[],uniforms={downtown:{value:null},market:{value:null},localGlass:{value:false}};
  const centers=[[1,6,20],[128,6,-30]];
  const layer=29;
  function release(){
    uniforms.localGlass.value=false;
    uniforms.downtown.value=uniforms.market.value=null;
    for(const t of targets)t.dispose();
    targets.length=0;
  }
  function capture(){
    const q=scene.userData.quality;
    const size=q.ssr?(q.tier==='ULTRA'?128:64):0;
    if((targets[0]?.width||0)===size)return;
    release();
    if(!size)return;
    scene.traverse(o=>{
      if(o.isLight||o.name.startsWith('Envelope / ')||o.userData.probeSource)o.layers.enable(layer);
    });
    const saved=renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate=false;
    try{
      for(const center of centers){
        const rt=new T.WebGLCubeRenderTarget(size,{type:scene.userData.hdr?T.HalfFloatType:T.UnsignedByteType,
          generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
        targets.push(rt);
        const cam=new T.CubeCamera(.4,1800,rt);
        cam.layers.set(layer);cam.position.set(...center);
        cam.update(renderer,scene);
      }
      uniforms.downtown.value=targets[0].texture;
      uniforms.market.value=targets[1].texture;
      uniforms.localGlass.value=true;
    }finally{renderer.shadowMap.needsUpdate=saved}
  }
  return {capture,release,uniforms};
}

import {ShaderChunk} from 'three';

// Directional shadows use an orthographic depth, so a blocker gap in shadow
// space is linear in metres. Keep the light size consistent across CSM splits.
const shadowFunctions=`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform vec2 sunSpread;
float filteredSun(sampler2D atlas,vec2 mapSize,float strength,float bias,
                  float radius,vec4 projected,float spread){
  vec3 p=projected.xyz/projected.w;
  p.z+=bias;
  vec2 edge=min(p.xy,1.-p.xy)*mapSize;
  bool search=spread>0.&&min(edge.x,edge.y)>=5.&&p.z<1.&&p.z>0.;
  // Fixed rotations in light space keep penumbrae stable when the eye moves.
  const mat2 rotate=mat2(-.737369,.67549,-.67549,-.737369);
  vec2 dir=vec2(.8,.6);
  float sum=0.,count=0.;
  if(search)for(int j=0;j<8;j++){
    vec2 q=p.xy+dir*(1.48*sqrt(float(j)))/mapSize;
    float z=unpackRGBAToDepth(textureLod(atlas,q,0.));
    if(z<p.z-.00007){sum+=p.z-z;count+=1.;}
    dir=rotate*dir;
  }
  // Near contact, use the hardware-friendly bilinear PCF kernel.
  float result=1.;
  if(count>0.&&sum*spread>=count){
    float penumbra=clamp(sum/max(count,1.)*spread,1.,4.5);
    float lit=0.;
    for(int j=0;j<12;j++){
      vec2 q=p.xy+dir*sqrt((float(j)+.4)/12.)*penumbra/mapSize;
      lit+=step(p.z-.000025*penumbra,unpackRGBAToDepth(textureLod(atlas,q,0.)));
      dir=rotate*dir;
    }
    result=mix(1.,lit/12.,strength);
  }else{
    result=getShadow(atlas,mapSize,strength,bias,radius,projected);
  }
  return result;
}
#endif
`;

export function sunFilter(csm){
  const spread={value:new Float32Array(2)};
  // Only replace directional shadow calls in this material. Do not patch
  // global chunks or apply orthographic depth math to the car spotlights.
  const source=ShaderChunk.lights_fragment_begin.replace(
    /getShadow\( directionalShadowMap\[ i \], ([^\n]+?)vDirectionalShadowCoord\[ i \] \)/g,
    'filteredSun( directionalShadowMap[ i ], $1vDirectionalShadowCoord[ i ], sunSpread[ i ] )');
  const compatible=source.includes('filteredSun(');
  return {
    install(shader){
      if(!compatible)return;
      shader.uniforms.sunSpread=spread;
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+shadowFunctions)
        .replace('#include <lights_fragment_begin>',()=>source);
    },
    update(enabled){
      for(let i=0;i<csm.lights.length;i++){
        const s=csm.lights[i].shadow,c=s.camera;
        spread.value[i]=enabled?.0092*(c.far-c.near)*s.mapSize.x/(c.right-c.left):0;
      }
      return enabled&&compatible;
    }
  };
}

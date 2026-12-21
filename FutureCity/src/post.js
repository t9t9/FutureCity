import * as T from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {RenderGraph} from '../../Engine/Render/web/graph.mjs';
import {attachmentBytes} from '../../Engine/Render/web/frame-policy.mjs';
import {historyPair,TemporalResolve} from '../../Engine/Render/web/temporal-resolve.mjs';

const blur=()=>new ShaderPass({
  uniforms:{tDiffuse:{value:null},threshold:{value:0},radius:{value:1}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 vUv;
    uniform sampler2D tDiffuse;uniform float threshold,radius;
    void main(){
      vec2 dx=radius/vec2(textureSize(tDiffuse,0));
      vec3 c=.25*(texture2D(tDiffuse,vUv+dx).rgb+texture2D(tDiffuse,vUv-dx).rgb+
                    texture2D(tDiffuse,vUv+vec2(-dx.x,dx.y)).rgb+texture2D(tDiffuse,vUv+vec2(dx.x,-dx.y)).rgb);
      // Preserve saturated red lanterns and cyan signs in the soft knee.
      float l=mix(dot(c,vec3(.299,.587,.114)),max(max(c.r,c.g),c.b),.47);
      float gain=smoothstep(threshold*.5,threshold*1.64,l);
      gl_FragColor=vec4(c*(threshold>0.?gain:1.),1.);
    }`
});

export function postGraph(renderer,scene,camera,air,lens){
  const hdr=scene.userData.hdr,filter=blur();
  const taa=new TemporalResolve(camera);
  const graph=new RenderGraph(d=>{
    const create=()=>new T.WebGLRenderTarget(d.width,d.height,{
      type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:d.samples||0,
      depthBuffer:!!d.depth,depthTexture:d.depth?new T.DepthTexture(d.width,d.height):null
    });
    return d.history?historyPair(create):create();
  });
  let temporal=false,w,h,stats={};
  function reset(){taa.reset();air.history=false}
  return {
    get passes(){return graph.steps.map(s=>s.name)},
    get stats(){return stats},
    get historyFrames(){return taa.index},
    reset,
    configure(width,height,samples,levels,plan){
      w=width;h=height;temporal=plan.temporal;
      graph.nodes.clear();reset();
      const size={width,height};
      const fog={width:Math.ceil(width*plan.fog),height:Math.ceil(height*plan.fog)};
      air.setSize(width,height,fog);
      graph.pass('city',[],{...size,samples,depth:true},rt=>{
        renderer.setRenderTarget(rt);renderer.render(scene,camera);
      }).pass('volume',['city'],fog,(out,[input])=>air.integrate(renderer,out,input))
        .pass('surface',['city','volume'],size,(out,[input,v])=>air.compose(renderer,out,input,v));
      // One shared downsample chain. Lens blends all levels directly during
      // presentation, without a full-resolution additive intermediate.
      if(temporal)graph.pass('temporal',['surface','city'],{...size,history:true},(pair,[surface,city])=>
        taa.resolve(renderer,pair,surface,city.depthTexture));
      const sources=[temporal?'temporal':'surface'];
      for(let i=0;i<levels;i++){
        const name='glow'+i,k=2**(i+1);
        graph.pass(name,[sources.at(-1)],{width:Math.ceil(width/k),height:Math.ceil(height/k)},(out,[input])=>{
          filter.uniforms.threshold.value=i===0?(hdr?.89:.68):0;
          filter.uniforms.radius.value=i===0?.75:1.1;
          filter.render(renderer,out,input);
        });
        sources.push(name);
      }
      graph.pass('display',sources,null,(_,[input,...mips])=>{
        for(let i=0;i<5;i++)lens.uniforms['glow'+i].value=mips[i]?.texture||null;
        lens.uniforms.levels.value=levels;
        lens.uniforms.fxaa.value=!samples&&!temporal;
        lens.renderToScreen=true;
        lens.render(renderer,null,input);
      }).compile('display',{reuse:true});
      let bytes=0;
      for(const {descriptor:d} of graph.pool)
        bytes+=attachmentBytes({...d,w:d.width,h:d.height},hdr)*(d.history?2:1);
      stats={temporal,samples,bytes,levels,targets:graph.pool.length+Number(temporal)};
    },
    release(){
      graph.dispose();reset();taa.release();
      for(const m of [air.volumetric.material,air.combine.material,filter.material,lens.material])m.dispose();
    },
    render(){
      air.uniforms.sequence.value=temporal?(taa.index%8)*.375:0;
      if(!temporal){graph.render();return}
      // The camera used for streaming, CSM and controls must never see jitter.
      taa.begin(w,h,stats.samples);
      try{graph.render()}finally{taa.end()}
    }
  };
}

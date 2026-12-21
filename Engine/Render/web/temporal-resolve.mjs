import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// A pair is a single graph resource. Flip ownership after the draw instead
// of blitting the frame to a second history texture. Alpha is eye depth in m.
export function historyPair(create){
  const a=create(),b=create();
  return {
    read:a,write:b,
    get texture(){return this.read.texture},
    swap(){const old=this.read;this.read=this.write;this.write=old},
    dispose(){a.dispose();b.dispose()}
  };
}

const offsets=[[4,1],[2,3],[-1,4],[-3,2],[-4,-1],[-2,-3],[1,-4],[3,-2]];
const shader=`
  varying vec2 vUv;
  uniform sampler2D currentColor,history;
  uniform highp sampler2D depthMap;
  uniform mat4 clipToPrior;
  uniform vec2 depthParams;
  uniform bool valid;
  // Clip in luminance / chroma so a coloured edge doesn't leave a grey trail.
  vec3 encode(vec3 x){
    return vec3(dot(x,vec3(.25,.5,.25)),(x.r-x.b)*.5,dot(x,vec3(-.25,.5,-.25)));
  }
  vec3 decode(vec3 x){return vec3(x.x+x.y-x.z,x.x+x.z,x.x-x.y-x.z);}
  // Five bilinear fetches approximate a separable Catmull-Rom kernel.
  // A purely bilinear history loses fine window frames in a slow pan.
  vec4 priorSample(vec2 uv,vec2 size) {
    vec2 center=floor(uv*size-.5)+.5,f=uv*size-center;
    vec2 a=-.5*f*(1.-f)*(1.-f),b=-.5*(1.-f)*f*f;
    vec2 mid=1.-a-b,shift=f*(.5+f*(2.-1.5*f))/mid;
    vec2 p=(center+shift)/size,lo=(center-1.)/size,hi=(center+2.)/size;
    vec4 old=textureLod(history,p,0.);
    vec3 x=a.x*textureLod(history,vec2(lo.x,p.y),0.).rgb+
           b.x*textureLod(history,vec2(hi.x,p.y),0.).rgb;
    vec3 y=a.y*textureLod(history,vec2(p.x,lo.y),0.).rgb+
           b.y*textureLod(history,vec2(p.x,hi.y),0.).rgb;
    float sum=mid.x*mid.y+(a.x+b.x)*mid.y+(a.y+b.y)*mid.x;
    vec3 sharp=(old.rgb*mid.x*mid.y+x*mid.y+y*mid.x)/sum;
    // The negative lobes apply to radiance only, never to stored depth.
    return vec4(max(sharp,vec3(0.)),old.a);
  }
  void main(){
    float depth=texture2D(depthMap,vUv).r;
    float z=1./(depthParams.x*(depth*2.-1.)+depthParams.y);
    vec3 current=texture2D(currentColor,vUv).rgb;
    gl_FragColor=vec4(current,z);
    if(!valid)return;
    vec4 prev=clipToPrior*vec4(vUv*2.-1.,depth*2.-1.,1.);
    if(prev.w<=0.)return;
    vec2 uv=.5+.5*prev.xy/prev.w;
    vec2 size=vec2(textureSize(history,0));
    if(any(greaterThan(abs(uv-.5),.5-.51/size)))return;
    vec4 old=priorSample(uv,size);
    // Linear filtering of depth deliberately rejects mixed foreground /
    // background footprints. Reject newly uncovered surfaces and moving cars.
    float mismatch=abs(old.a-prev.w*z)/max(.045,z*.013);
    // AirPass is capped at 48. Leave headroom for cubic overshoot and
    // reject non-finite samples with ordered comparisons on ANGLE.
    if(!(mismatch<1.)||!all(lessThanEqual(abs(old.rgb),vec3(96.))))return;
    vec3 c=encode(current),lo=c,hi=c,mean=c,sq=c*c;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      if(i==0&&j==0)continue;
      vec3 v=encode(textureLod(currentColor,vUv+vec2(float(i),float(j))/size,0.).rgb);
      lo=min(lo,v);hi=max(hi,v);mean+=v;sq+=v*v;
    }
    mean/=9.;
    vec3 sigma=sqrt(max(vec3(0.),sq/9.-mean*mean));
    vec3 prior=encode(old.rgb);
    float change=abs(prior.x-c.x)/(.055+max(c.x,prior.x));
    float drift=length((uv-vUv)*size);
    vec3 limits=1.42*sigma+vec3(.0008);
    vec3 clipped=clamp(prior,max(lo,mean-limits),min(hi,mean+limits));
    float weight=mix(.87,.49,smoothstep(.9,15.,drift));
    weight*=1.-.92*smoothstep(.10,.68,change);
    weight*=1.-smoothstep(.32,1.,mismatch);
    gl_FragColor.rgb=mix(current,max(vec3(0.),decode(clipped)),weight);
  }`;

export class TemporalResolve {
  constructor(camera){
    this.camera=camera;
    this.previous=new T.Matrix4();
    this.base=new T.Matrix4();this.inverseBase=new T.Matrix4();
    this.uniforms={
      currentColor:{value:null},history:{value:null},depthMap:{value:null},
      clipToPrior:{value:new T.Matrix4()},depthParams:{value:new T.Vector2()},valid:{value:false}
    };
    this.quad=new FullScreenQuad(new T.ShaderMaterial({
      uniforms:this.uniforms,depthTest:false,depthWrite:false,toneMapped:false,
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:shader
    }));
    this.reset();
  }
  reset(){this.index=0;this.uniforms.valid.value=false}
  begin(width,height,samples=0){
    const c=this.camera,m=c.projectionMatrix;
    this.base.copy(m);
    this.inverseBase.copy(c.projectionMatrixInverse);
    // A multisampled color buffer already covers four subpixel positions.
    // Moving all four together produces shimmer on high contrast wires.
    if(samples)return;
    const [x,y]=offsets[this.index%offsets.length];
    m.elements[8]+=x/(20*width);m.elements[9]+=y/(20*height);
    c.projectionMatrixInverse.copy(m).invert();
  }
  end(){
    const c=this.camera;
    c.projectionMatrix.copy(this.base);
    c.projectionMatrixInverse.copy(this.inverseBase);
  }
  resolve(renderer,pair,surface,depthTexture){
    const c=this.camera,u=this.uniforms,inv=this.inverseBase;
    // Resolve onto pixel centres. Keep the camera motion transform free of
    // sample jitter, otherwise even static geometry reprojects every frame.
    u.currentColor.value=surface.texture;
    u.history.value=this.index?pair.read.texture:surface.texture;
    u.depthMap.value=depthTexture;
    u.depthParams.value.set(inv.elements[11],inv.elements[15]);
    u.clipToPrior.value.copy(this.previous).multiply(c.matrixWorld).multiply(inv);
    u.valid.value=this.index>0;
    renderer.setRenderTarget(pair.write);
    this.quad.render(renderer);
    pair.swap();
    this.previous.multiplyMatrices(this.base,c.matrixWorldInverse);
    this.index++;
  }
  release(){this.reset();this.quad.material.dispose()}
}

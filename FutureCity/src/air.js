import * as T from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function cloudField(wasm){
  const density=new Uint8Array(wasm.memory.buffer,wasm.mist(457),96**3);
  const tex=new T.Data3DTexture(density,96,96,96);
  tex.format=T.RedFormat;tex.type=T.UnsignedByteType;
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.unpackAlignment=1;tex.needsUpdate=true;
  return tex;
}
const vertexShader=`varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const view=`
varying vec2 vUv;
uniform highp sampler2D sceneDepth;
uniform mat4 invProjection,eyeToWorld;
uniform vec3 eye;
uniform vec2 invSize;
uniform float clock;
float eyeDistance(vec2 at){
  // The buffers have a single mip. SSR rays terminate per pixel, so their
  // depth and colour lookups must not require implicit quad derivatives.
  float d=textureLod(sceneDepth,at,0.).x;
  return 1./(invProjection[2].w*(d*2.-1.)+invProjection[3].w);
}
vec3 eyeRay(vec2 uv){return vec3((uv*2.-1.)*vec2(invProjection[0].x,invProjection[1].y)+invProjection[3].xy,-1.);}
vec3 posAt(vec2 uv){return eyeRay(uv)*eyeDistance(uv);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
`;
// Sample the moon's actual shadow map and the same 3D sign irradiance used on
// buildings. A different steam layer hugs the street. All depths are in metres.
const integrate=view+`
#include <packing>
uniform highp sampler3D clouds, radiance;
uniform sampler2D shadowAtlas;
uniform mat4 lightProjection;
uniform int steps;
uniform float wet,sequence;
float phase(vec3 p){return texture(clouds,p).r;}
void main(){
  vec3 dir=mat3(eyeToWorld)*eyeRay(vUv);
  float lengthLimit=min(length(dir)*eyeDistance(vUv),535.);
  dir=normalize(dir);
  float toSun=pow(max(0.,dot(dir,normalize(vec3(-.51,1.,-.31)))),4.);
  float rnd=fract(hash(gl_FragCoord.xy)+sequence);
  float skylight=pow(max(0.,dot(dir,normalize(vec3(-.58,.13,-.81)))),8.);
  vec3 fogLight=vec3(0.);
  float visibility=1.;
  float previous=0.;
  for(int i=0;i<42;i++){
    if(i>=steps)break;
    float u=float(i+1)/float(steps);
    float next=lengthLimit*(.22*u+.78*u*u);
    float ds=next-previous;
    float t=previous+ds*(.25+.5*rnd);
    previous=next;
    vec3 p=eye+dir*t;
    float upper=smoothstep(60.,265.,p.y);
    vec3 toward=vec3(clock*.008,0.,-clock*.003);
    float f=phase(p*vec3(.0034,.008,.0034)-toward);
    float fine=phase(p*vec3(.018,.043,.018)-toward*1.9);
    float layer=exp(-abs(p.y-2.2)*.22);
    float street=layer*smoothstep(.25,.92,fine)*(.004+.008*wet);
    float bank=smoothstep(.52,.85,f+.17*fine)*exp(-abs(p.y-188.)*.024);
    float dust=mix(.0036,.00082,upper)*(.24+1.16*f)+.013*bank;
    // Rooftop exhaust collects under the viaduct in the valley around the pagodas.
    vec3 district=(p-vec3(118.,19.,-54.))/vec3(42.,13.,59.);
    float canopy=exp(-dot(district,district))*smoothstep(.4,.8,fine+.13*f);
    // Thermal plumes from the drains and kitchen vents. Their widths increase
    // with height. Evaluate turbulence in world space so it survives cuts.
    float steam=0.;
    if(p.y<6.&&t<82.){
      vec2 grid=mod(p.xz+32.,64.)-32.;
      vec2 centre=vec2(sign(grid.x)*8.86,sign(grid.y)*20.6);
      vec2 rel=grid-centre;
      if(p.x>112.&&p.x<142.&&p.z<0.)
        rel=p.xz-vec2(130.8,-19.2);
      float height=max(0.,p.y);
      vec2 radial=(rel-height*vec2(.77,-.35))/vec2(1.3+height,2.74+height);
      float fp=phase(p*vec3(.138,.209,.143)-clock*vec3(.032,.092,-.029));
      float boil=smoothstep(.29,.74,fp*.77+fine*.4);
      steam=exp(-dot(radial,radial)-height*.76)*boil*.41;
    }
    vec3 mist=(p-vec3(112.,23.,-20.))/vec3(18.,10.,19.);
    float neonMist=exp(-dot(mist,mist))*smoothstep(.26,.83,fine);
    float density=(dust+street+steam+neonMist*.006+canopy*(.004+.0065*wet))*smoothstep(.3,6.,t);
    vec3 q=(lightProjection*vec4(p,1.)).xyz;
    float inside=1.-smoothstep(.40,.5,max(abs(q.x-.5),abs(q.y-.5)));
    float lit=mix(.13+.34*upper,step(q.z-.00025,unpackRGBAToDepth(texture2D(shadowAtlas,q.xy))),inside);
    vec3 city=(p+vec3(193.,1.,193.))/vec3(384.,160.,384.);
    float bounds=1.-smoothstep(.46,.5,max(abs(city.x-.5),max(abs(city.z-.5),city.y-.5)));
    vec4 field=texture(radiance,city);
    vec3 hue=field.rgb*bounds;
    float openness=mix(1.,field.a,bounds);
    vec3 air=mix(vec3(.016,.065,.121),vec3(.067,.176,.31),upper);
    air*=.58+.42*openness;
    air+=vec3(.002,.092,.137)*layer;
    air+=min(1.,steam*10.)*vec3(.037,.247,.34);
    air+=neonMist*mix(vec3(.46,.007,.061),vec3(.008,.144,.203),smoothstep(104.,119.,p.x));
    // Cold daylight filters down the narrow slot between the residential wings.
    float atrium=smoothstep(48.,82.,p.y)*exp(-dot((p.xz-vec2(64.,41.))/vec2(12.,41.),(p.xz-vec2(64.,41.))/vec2(12.,41.)));
    air+=atrium*vec3(.161,.262,.427);
    // Warm light breaks through the upper bank. Under bridges, the visibility
    // term comes from the same geometry as the indirect surface lighting.
    air+=skylight*upper*vec3(.57,.45,.30)*(.14+.86*lit);
    air+=bank*vec3(.052,.103,.16);
    air+=lit*mix(vec3(.071,.185,.26),vec3(.32,.44,.59),upper)*(.55+toSun*2.4)*(.45+.55*openness);
    // Overlapping emitters should not turn the courtyard into a white disk.
    float peak=max(max(hue.r,hue.g),hue.b);
    air+=hue*vec3(1.32,1.29,1.46)*(.51+.76*fine)/(1.+4.2*peak*neonMist);
    air+=canopy*mix(vec3(.42,.026,.085),vec3(.015,.31,.46),smoothstep(.41,.76,f-.24*district.y+.32*district.x));
    float transmit=exp(-ds*density);
    fogLight+=visibility*(1.-transmit)*air;
    visibility*=transmit;
  }
  gl_FragColor=vec4(fogLight,visibility);
}`;
// Reconstruct local surfaces on the nearer side of a depth discontinuity.
// A screen-space hemisphere estimates short-range contact darkening.
const composite=view+`
uniform sampler2D colorBuffer,fogBuffer;
uniform vec2 fogSize;
uniform int taps;
uniform bool useSSR,contact,motion;
uniform mat4 previous;
uniform float focusDistance,aperture,sequence;
// Approximate a circular iris in linear radiance, before bloom and tonemapping.
// For distant pixels, reject samples in front of the focal plane to retain a
// clean rim on hair, moving pedestrians and the A-pillars of the coupe.
vec3 defocus(vec3 centre,float depth){
  if(aperture<.01)return centre;
  float coc=min(9.,abs(1.-focusDistance/max(.2,depth))*6.8*aperture);
  if(coc<.46)return centre;
  vec2 angle=vec2(.60876,.79335);
  vec2 pitch=vec2(invSize.x/invSize.y,1.)*(coc/1080.);
  float weight=1.;
  vec3 sum=centre;
  const int N=22;
  for(int i=0;i<N;i++){
    float radius=sqrt((float(i)+.71)/float(N));
    vec2 coord=vUv+angle*radius*pitch;
    float z=eyeDistance(coord);
    float w=depth>focusDistance?smoothstep(.79,1.02,z/focusDistance):1.;
    vec3 sampleLight=textureLod(colorBuffer,coord,0.).rgb;
    w*=1.+min(1.2,dot(sampleLight,vec3(.13,.28,.07)));
    sum+=sampleLight*w;weight+=w;
    angle=mat2(-.73737,-.67549,.67549,-.73737)*angle;
  }
  return mix(centre,sum/weight,smoothstep(.46,1.49,coc));
}
vec3 closer(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
// Analytic cosine integral over one visible horizon arc in a view-aligned slice.
float arcEnergy(float h,float a){
  return .25*(cos(a)+2.*h*sin(a)-cos(2.*h-a));
}
float horizonAO(vec3 p,vec3 n,float radius,float pixels,float angle){
  vec3 v=normalize(-p);
  float visible=0.,total=0.;
  for(int slice=0;slice<3;slice++){
    float a=angle+float(slice)*1.04719755;
    vec2 axis=vec2(cos(a),sin(a));
    vec3 side=normalize(cross(v,vec3(axis,0.)));
    vec3 tangent=cross(side,v);
    vec3 local=n-side*dot(n,side);
    float mass=length(local);
    if(mass<.001)continue;
    float tilt=atan(dot(local,tangent),max(.00001,dot(local,v)));
    vec2 bounds=vec2(1.57079633-tilt,1.57079633+tilt);
    vec2 horizon=cos(bounds);
    int count=slice==2?3:4;
    for(int i=1;i<=4;i++){
      if(i>count)break;
      float t=float(i)/float(count);
      vec2 offset=round(axis*max(1.5,pixels*t*t))*invSize;
      for(int k=0;k<2;k++){
        vec2 uv=vUv+(k==0?-offset:offset);
        if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
        vec3 delta=posAt(uv)-p;
        float d=length(delta);
        if(d<.002||d>radius)continue;
        float c=dot(v,delta)/d-.035;
        float w=1.-smoothstep(.25*radius,radius,d);
        horizon[k]=max(horizon[k],mix(cos(bounds[k]),c,w));
      }
    }
    vec2 h=min(bounds,acos(clamp(horizon,-1.,1.)));
    visible+=mass*(arcEnergy(-h.x,tilt)+arcEnergy(h.y,tilt));
    total+=mass*(arcEnergy(-bounds.x,tilt)+arcEnergy(bounds.y,tilt));
  }
  return clamp(1.-visible/max(total,.0001),0.,.73)*(1.-smoothstep(100.,245.,-p.z));
}
float occlusion(vec3 p,out vec3 n){
  vec2 dx=vec2(invSize.x,0.),dy=vec2(0.,invSize.y);
  vec3 tx=closer(posAt(vUv+dx)-p,p-posAt(vUv-dx));
  vec3 ty=closer(posAt(vUv+dy)-p,p-posAt(vUv-dy));
  n=normalize(cross(tx,ty)+vec3(0.,0.,1e-8));
  float rad=clamp(.49-.057*p.z,.46,7.);
  float px=clamp(rad/max(.00001,-2.*p.z*invProjection[1].y*invSize.y),4.,52.);
  float angle=fract(hash(gl_FragCoord.xy)+sequence)*6.28318,ao=0.;
  if(taps==22){
    ao=horizonAO(p,n,rad,px,angle);
  }else if(taps>0){
    vec2 ray=vec2(cos(angle),sin(angle));
    for(int i=0;i<22;i++){
      if(i>=taps)break;
      float u=(float(i)+.6)/float(taps);
      vec3 d=posAt(vUv+round(ray*max(1.5,px*u*u))*invSize)-p;
      float l=length(d);
      ao+=max(0.,dot(n,d)/max(.001,l)-.097)*(1.-smoothstep(rad*.28,rad,l));
      ray=mat2(-.73737,-.67549,.67549,-.73737)*ray;
    }
    ao=min(.73,ao*3.85/float(taps))*(1.-smoothstep(100.,245.,-p.z));
  }
  return ao;
}
// Resolve nearby on-screen light sources on wet terraces and high roads.
// Ray travel is perspective-correct in view space. Leave the underlying
// planar projection and radiance probe untouched where the ray loses support.
vec2 projectEye(vec3 v){
  return .5-.5*(v.xy/v.z+invProjection[3].xy)/vec2(invProjection[0].x,invProjection[1].y);
}
vec3 screenReturn(vec3 p,vec3 N,vec3 colour){
  vec3 w=eye+mat3(eyeToWorld)*p;
  vec3 wn=mat3(eyeToWorld)*N;
  bool road=w.y<.32||abs(w.y-68.)<.18||abs(w.y-61.)<.18||abs(w.y-54.)<.18||abs(w.y-106.)<.18;
  bool gallery=(abs(w.y-8.599)<.07||abs(w.y-12.766)<.07)&&w.x>114.&&w.x<142.;
  if(wn.y<.952||(!road&&!gallery))return colour;
  vec3 up=vec3(eyeToWorld[0].y,eyeToWorld[1].y,eyeToWorld[2].y);
  vec3 v=normalize(p);
  vec3 dir=reflect(v,up);
  vec3 from=p+.042*up;
  float prev=.0;
  float j=hash(floor(w.xz*53.))*.28;
  int rays=taps>15?22:14;
  for(int i=0;i<22;i++){
    if(i>=rays)break;
    float s=(float(i)+.78+j)/float(rays);
    float dist=.1+(.85*s+37.*s*s);
    vec3 q=from+dir*dist;
    if(q.z>-.2)break;
    vec2 uv=projectEye(q);
    if(any(greaterThan(abs(uv-.5),vec2(.498))))break;
    float dz=-q.z-eyeDistance(uv);
    if(dz>0.&&dz<.32+(dist-prev)*1.28){
      float a=prev,b=dist;
      for(int k=0;k<4;k++){
        float mid=(a+b)*.5;
        vec3 samplePt=from+dir*mid;
        if(-samplePt.z>eyeDistance(projectEye(samplePt)))b=mid;else a=mid;
      }
      vec3 end=from+dir*b;
      uv=projectEye(end);
      float confidence=1.-smoothstep(.055,.34+.014*b,abs(eyeDistance(uv)+end.z));
      vec2 e=smoothstep(vec2(0.),vec2(.094),min(uv,1.-uv));
      float f=1.-abs(dot(v,up));
      float strength=e.x*e.y*confidence*f*f*(1.-smoothstep(14.,36.,b));
      vec2 blur=invSize*vec2(.71,1.7+5.6*j);
      vec3 hit=(textureLod(colorBuffer,uv+blur,0.).rgb+textureLod(colorBuffer,uv-blur,0.).rgb+textureLod(colorBuffer,uv,0.).rgb)*.3333;
      float weight=w.y<.12?.088:gallery?.39:.306;
      return colour+min(hit,vec3(2.7))*strength*weight;
    }
    prev=dist;
  }
  return colour;
}
vec4 bilateral(float z){
  vec2 tc=vUv*fogSize-.5,delta=fract(tc);
  vec4 sum=vec4(0.);float mass=0.;
  for(int i=0;i<4;i++){
    vec2 f=vec2(i%2,i/2),uv=(floor(tc)+f+.5)/fogSize;
    float diff=abs(eyeDistance(uv)-z)/(.62+z*.067);
    vec2 b=mix(1.-delta,delta,f);
    float w=(.0001+b.x*b.y)/(1.+diff*diff);
    sum+=w*texture2D(fogBuffer,uv);mass+=w;
  }
  return sum/max(mass,.00000001);
}
void main(){
  vec3 color=texture2D(colorBuffer,vUv).rgb;
  vec3 p=posAt(vUv);
  float z=-p.z;
  vec4 fog=bilateral(z);
  color=defocus(color,z);
  if(motion){
    vec4 prev=previous*eyeToWorld*vec4(p,1.);
    vec2 delta=(prev.xy/max(.001,prev.w)*.5+.5-vUv);
    float speed=length(delta);
    if(speed>.001&&speed<.085&&prev.w>0.){
      vec3 sum=color;
      float weight=1.;
      for(int s=1;s<=4;s++){
        vec2 uv=vUv+delta*(float(s)*.125);
        if(abs(eyeDistance(uv)-z)<max(.3,z*.06)){
          sum+=textureLod(colorBuffer,uv,0.).rgb;weight+=1.;
        }
      }
      color=sum/weight;
    }
  }
  float value=dot(color,vec3(.262,.641,.097));
  if(z<245.&&taps>0){
    vec3 normal;
    float ao=occlusion(p,normal);
    if(useSSR&&z<71.)color=screenReturn(p,normal,color);
    if(contact&&z<32.){
      vec3 L=transpose(mat3(eyeToWorld))*normalize(vec3(-.418,1.,-.284));
      if(dot(L,normal)>.05){
        for(int j=1;j<=5;j++){
          vec3 q=p+normal*.035+L*(float(j)*.095);
          vec2 uv=projectEye(q);
          if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
          float dz=-q.z-eyeDistance(uv);
          if(dz>.025&&dz<.17){ao=max(ao,.19*(1.-smoothstep(16.,32.,z)));break;}
        }
      }
    }
    color*=1.-ao*(1.-smoothstep(.19,.95,value));
  }
  // Suppress foreground haze bleeding onto narrow wires.
  float attenuation=clamp(fog.a,exp(-.035*z*length(eyeRay(vUv))),1.);
  color=color*attenuation+fog.rgb*((1.-attenuation)/max(.0001,1.-fog.a));
  // Never let a non-finite HDR sample fan out through every bloom mip.
  if(any(isnan(color))||any(isinf(color)))color=vec3(.01,.017,.026);
  gl_FragColor=vec4(clamp(color,vec3(0.),vec3(48.)),1.);
}`;
export class AirPass extends Pass {
  constructor(scene,camera,clouds){
    super();this.scene=scene;this.camera=camera;this.history=false;
    const uniforms=this.uniforms={
      sceneDepth:{value:null},invProjection:{value:camera.projectionMatrixInverse},
      eyeToWorld:{value:camera.matrixWorld},eye:{value:camera.position},
      invSize:{value:new T.Vector2()},fogSize:{value:new T.Vector2()},
      clock:{value:0},steps:{value:24},taps:{value:12},wet:{value:1},sequence:{value:0},
      focusDistance:{value:15},aperture:{value:0},
      shadowAtlas:{value:null},lightProjection:{value:null},
      clouds:{value:clouds},radiance:{value:null},colorBuffer:{value:null},fogBuffer:{value:null},
      previous:{value:new T.Matrix4()},motion:{value:false},useSSR:{value:false},contact:{value:false}
    };
    const quad=(fragmentShader)=>new FullScreenQuad(new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false}));
    this.volumetric=quad(integrate);this.combine=quad(composite);
  }
  setSize(w,h,fog){
    this.history=false;
    this.uniforms.fogSize.value.set(fog.width,fog.height);
    this.uniforms.invSize.value.set(1/w,1/h);
  }
  integrate(renderer,out,input){
    const u=this.uniforms,shadow=this.scene.userData.sun.shadow,q=this.scene.userData.renderPlan;
    u.steps.value=q.steps;u.taps.value=q.taps;
    u.useSSR.value=q.ssr;u.contact.value=q.contact;
    u.radiance.value=this.scene.userData.illumination;
    u.shadowAtlas.value=shadow.map.texture;u.lightProjection.value=shadow.matrix;
    u.sceneDepth.value=input.depthTexture;
    renderer.setRenderTarget(out);this.volumetric.render(renderer);
  }
  compose(renderer,out,input,fog){
    const u=this.uniforms;
    u.motion.value=this.history&&this.motion;
    u.colorBuffer.value=input.texture;u.fogBuffer.value=fog.texture;
    renderer.setRenderTarget(out);this.combine.render(renderer);
    u.previous.value.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);
    this.history=true;
  }
}

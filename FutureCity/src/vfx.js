import * as T from 'three';

// Water sheared off the contact patches: one draw for vapour and droplets.
// All positions are relative to the actual turning axle and road elevation.
export function tyreSpray(scene){
  const plane=new T.PlaneGeometry(1,1);
  const geo=new T.InstancedBufferGeometry();
  geo.index=plane.index;
  geo.setAttribute('position',plane.attributes.position);
  geo.setAttribute('uv',plane.attributes.uv);
  const count=32,particles=54;
  const centre=new T.InstancedBufferAttribute(new Float32Array(count*4),4,false,particles);
  const travel=new T.InstancedBufferAttribute(new Float32Array(count*4),4,false,particles);
  centre.setUsage(T.DynamicDrawUsage);travel.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('axle',centre);geo.setAttribute('velocity',travel);
  const clock={value:0};
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock},
    vertexShader:`
      uniform float clock;
      attribute vec4 axle,velocity;
      varying vec2 disc;
      varying vec4 tint;
      float hash(float x){return fract(sin(x*13.87)*317.217);}
      void main(){
        float i=mod(float(gl_InstanceID),54.);
        float seed=floor(i*.5)+velocity.w;
        float side=mod(i,2.)*2.-1.;
        float speed=length(velocity.xy);
        vec2 dir=velocity.xy/speed;
        vec2 across=side*vec2(dir.y,-dir.x);
        float t=fract(clock*(1.85+hash(seed+.8)*.89)+hash(seed+9.1));
        float mist=step(i,15.);
        float wide=hash(seed+.84);
        float lengthwise=t*(.14+speed*(.17+.13*wide));
        vec3 origin=axle.xyz;
        origin.xz+=across*(velocity.z+t*(.07+wide*.63))-dir*lengthwise;
        origin.y+=4.*t*(1.-t)*(.063+hash(seed+.21)*.27)+.07*t*mist;
        vec4 point=viewMatrix*vec4(origin,1.);
        vec2 diameter=mix(vec2(.011,.029),vec2(.39, .24)+t*vec2(.51,.39),mist);
        point.xy+=position.xy*diameter;
        disc=uv*2.-1.;
        vec3 glint=mix(vec3(.43,.61,.79),vec3(1.,.225,.144),.79*(1.-t));
        tint=vec4(glint,(1.-t*t)*axle.w*mix(.77,.16,mist));
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`
      varying vec2 disc;
      varying vec4 tint;
      void main(){
        float f=max(0.,1.-dot(disc,disc));
        gl_FragColor=vec4(tint.rgb,tint.a*f*f);
      }`});
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Wheel spray · wet lanes';mesh.frustumCulled=false;mesh.renderOrder=9;
  scene.add(mesh);
  return (t,wet,vehicles)=>{
    clock.value=t;
    let n=0;
    if(wet)for(const v of vehicles){
      if(n>=count)break;
      const bus=v.kind==='bus';
      if((!bus&&v.kind!=='drive')||v.d2>45*45)continue;
      const speed=Math.hypot(v.vx,v.vz);
      if(speed<3)continue;
      const dist=(bus?3.33:1.46)/speed;
      const strength=T.MathUtils.smoothstep(speed,3,13)*(1.-T.MathUtils.smoothstep(v.d2,27**2,45**2));
      centre.setXYZW(n,v.x-dist*v.vx,v.y-.56,v.z-dist*v.vz,strength);
      travel.setXYZW(n,v.vx,v.vz,bus?1.06:.79,v.phase*41);
      n++;
    }
    geo.instanceCount=n*particles;mesh.visible=n>0;
    centre.needsUpdate=travel.needsUpdate=true;
  };
}

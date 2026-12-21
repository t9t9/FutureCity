import * as T from 'three';
import {postGraph} from './post.js';
import {localProbes} from './probes.js';
import {dimensions} from '../../Engine/Render/web/quality.mjs';
import {inspectGL,renderPlan} from '../../Engine/Render/web/frame-policy.mjs';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { rng } from './batches.js';
import {cityProbe,rigs} from './skyLighting.js';
import {asphalt} from './materials.js';
import { AirPass, cloudField } from './air.js';

export function pipeline(screen,scene,camera,wasm,quality){
  const {gl,info}=scene.userData.backend;
  const renderer=new T.WebGLRenderer({canvas:screen,context:gl,powerPreference:'high-performance',precision:info.precision});
  let caps=inspectGL(gl,info);
  const hdr=scene.userData.hdr=caps.float;
  const formats=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
  const depth=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES);
  const samples=[4,2].find(n=>formats.includes(n)&&depth.includes(n))||0;
  scene.userData.profile={hdr,samples,aniso:renderer.capabilities.getMaxAnisotropy(),
    textureUnits:renderer.capabilities.maxTextures,textureSize:renderer.capabilities.maxTextureSize};
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.053;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.enabled=true;
  const atmosphere=new AirPass(scene,camera,cloudField(wasm));
  const bloom={enabled:true};
  const options={motion:false,dof:false,cinematicFocus:true,temporal:true,tone:'ACES'};
  const lens=new ShaderPass({
    uniforms:{tDiffuse:{value:null},clock:{value:0},streak:{value:0},levels:{value:0},fxaa:{value:false},
      glow0:{value:null},glow1:{value:null},glow2:{value:null},glow3:{value:null},glow4:{value:null}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform float clock,streak;varying vec2 vUv;
    uniform sampler2D glow0,glow1,glow2,glow3,glow4;
    uniform int levels;uniform bool fxaa;
    float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
    vec3 edgeAA(vec3 c,vec2 dx,vec2 dy){
      float a=lum(texture2D(tDiffuse,vUv-dx-dy).rgb),b=lum(texture2D(tDiffuse,vUv+dx-dy).rgb);
      float e=lum(texture2D(tDiffuse,vUv-dx+dy).rgb),f=lum(texture2D(tDiffuse,vUv+dx+dy).rgb);
      float lo=min(lum(c),min(min(a,b),min(e,f))),hi=max(lum(c),max(max(a,b),max(e,f)));
      if(hi-lo<max(.025,hi*.12))return c;
      vec2 dir=vec2(e+f-a-b,a+e-b-f);
      dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max(.008,(a+b+e+f)*.03125)),-8.,8.)*(dx+dy);
      vec3 s=.5*(texture2D(tDiffuse,vUv-dir/6.).rgb+texture2D(tDiffuse,vUv+dir/6.).rgb);
      vec3 t=.5*s+.25*(texture2D(tDiffuse,vUv-dir*.5).rgb+texture2D(tDiffuse,vUv+dir*.5).rgb);
      return lum(t)<lo||lum(t)>hi?s:t;
    }
    void main(){
      vec2 d=vUv-.5,shift=d*dot(d,d)*.00103;
      vec2 dx=vec2(1./float(textureSize(tDiffuse,0).x),0.),dy=vec2(0.,1./float(textureSize(tDiffuse,0).y));
      vec3 rgb=texture2D(tDiffuse,vUv).rgb;
      if(fxaa)rgb=edgeAA(rgb,dx,dy);
      else{
        vec3 hood=.25*(texture2D(tDiffuse,vUv+dx).rgb+texture2D(tDiffuse,vUv+dy).rgb+
                       texture2D(tDiffuse,vUv-dx).rgb+texture2D(tDiffuse,vUv-dy).rgb);
        rgb.r=texture2D(tDiffuse,vUv+shift).r;rgb.b=texture2D(tDiffuse,vUv-shift).b;
        rgb+=clamp((rgb-hood)*.29,-.15*rgb,.15*rgb);
      }
      if(levels>0)rgb+=.16*texture2D(glow0,vUv).rgb;
      if(levels>1)rgb+=.21*texture2D(glow1,vUv).rgb;
      if(levels>2)rgb+=.23*texture2D(glow2,vUv).rgb;
      if(levels>3)rgb+=.29*texture2D(glow3,vUv).rgb;
      if(levels>4)rgb+=.41*texture2D(glow4,vUv).rgb;
      if(streak>0.){
        vec3 scatter=vec3(0.);
        for(int i=1;i<=9;i++){
          float x=float(i);
          vec2 at=vec2(x*x*.00059,0.);
          vec3 a=texture2D(tDiffuse,vUv-at).rgb,b=texture2D(tDiffuse,vUv+at).rgb;
          scatter+=(max(a-.938,vec3(0.))+max(b-.938,vec3(0.)))*exp(-x*.315);
        }
        rgb+=min(vec3(.27),scatter*.014)*vec3(.81,.89,1.1)*streak;
      }
      float n=fract(52.982*fract(dot(gl_FragCoord.xy+fract(clock)*300.,vec2(.06711056,.00583715))))-.5;
      float luma=dot(rgb,vec3(.26,.65,.09));
      rgb=mix(rgb,vec3(luma),.064);
      rgb*=mix(vec3(.68,.843,.881),vec3(1.118,1.02,.916),smoothstep(.022,.343,luma));
      rgb*=.884+.18*smoothstep(.008,.29,luma);
      rgb*=1.-.46*dot(d,d);
      rgb+=n*(.0014+.026*min(rgb,vec3(.6)));
      gl_FragColor=vec4(max(rgb,vec3(0.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const graph=postGraph(renderer,scene,camera,atmosphere,lens);
  const probes=scene.userData.probes=localProbes(scene,renderer);
  let signature='',lastDpr=0,dirty=true,plan;
  function resize(force=false){
    const w=innerWidth,h=innerHeight,q=quality.current;
    if(!w||!h)return;
    lastDpr=info.dpr=devicePixelRatio||1;
    const {width,height}=dimensions(q,w,h,lastDpr,caps.maxSize);
    const policy=renderPlan(q,caps,width,height);
    // The print renderer already integrates shutter and subpixel samples.
    const temporal=!CITY_FILM&&policy.temporal&&options.temporal;
    const msaa=Math.min(samples,policy.samples),levels=bloom.enabled?q.bloom:0;
    plan=scene.userData.renderPlan={...policy,allowTAA:!CITY_FILM&&policy.temporal,temporal,samples:msaa};
    scene.userData.rescaleMirror?.(plan,w/h);
    const key=[width,height,msaa,levels,plan.fog,temporal].join('/');
    camera.aspect=w/h;camera.updateProjectionMatrix();
    scene.userData.renderHeight=height;
    if(force===true||signature!==key){
      if(force===true||screen.width!==width||screen.height!==height)renderer.setSize(width,height,false);
      graph.configure(width,height,msaa,levels,plan);
      signature=key;
    }
    dirty=false;
  }
  addEventListener('resize',()=>{dirty=true});
  resize();
  const position=new T.Vector3(),rotation=new T.Quaternion();
  let shotID=-2,angle=0;
  return {renderer,bloom,graph,options,resize,invalidate:graph.reset,quality(value){quality.set(value?'ULTRA':'HIGH')},
    release(){
      // Remove the old renderer's disposal listeners while the context is
      // still lost. Deleting old GL handles in the new context is invalid.
      graph.release();probes.release();
      scene.userData.streaming.signs.dispose();
      scene.environment?.dispose();scene.environment=null;
      const resources=new Set();
      scene.traverse(o=>{
        if(o.isReflector)o.getRenderTarget().dispose();
        if(o.shadow?.map){o.shadow.map.dispose();o.shadow.map=null}
        if(o.isInstancedMesh)o.dispose();
        if(o.geometry)resources.add(o.geometry);
        if(o.material)for(const m of [].concat(o.material)){
          resources.add(m);
          for(const t of Object.values(m))if(t?.isTexture)resources.add(t);
        }
      });
      for(const resource of resources)resource.dispose();
    },
    restore(){
      caps=inspectGL(gl,info);
      scene.environment=cityProbe(renderer,hdr);
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate=false;
      renderer.shadowMap.needsUpdate=true;
      resize(true);
    },
    render(t,dt,raining,shot){
      const q=quality.current;
      if(dirty||lastDpr!==devicePixelRatio||bloom.enabled!==this.bloomWasOn)resize();
      this.bloomWasOn=bloom.enabled;
      const id=shot?.index??-1;
      if(id!==shotID||Math.abs(camera.fov-angle)>2||dt>=.074||
        position.distanceToSquared(camera.position)>16||Math.abs(rotation.dot(camera.quaternion))<.998)
        graph.reset();
      position.copy(camera.position);rotation.copy(camera.quaternion);angle=camera.fov;shotID=id;
      const agx=options.tone==='AgX';
      renderer.toneMapping=agx?T.AgXToneMapping:T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=agx?1.37:1.053;
      const u=atmosphere.uniforms;
      u.focusDistance.value=shot?.focus??12;
      u.aperture.value=shot?(options.cinematicFocus?shot.iris??0:0):options.dof?.36:0;
      atmosphere.motion=options.motion;
      u.wet.value=+raining;u.clock.value=lens.uniforms.clock.value=t;
      lens.uniforms.streak.value=bloom.enabled&&q.bloom>=3?(shot?.index===3?.84:shot?.index===5?.35:q.tier==='ULTRA'?.24:0):0;
      graph.render();
      probes.capture();
    }
  };
}

export function lighting(scene,renderer,camera){
  scene.environment=cityProbe(renderer,scene.userData.hdr);
  scene.environmentIntensity=.88;
  scene.fog=new T.FogExp2(0x497798,.005);
  const lightTick=rigs(scene,camera,renderer);
  scene.add(new T.HemisphereLight(0xbcd9f3,0x513743,.85));
  const sky=new T.Mesh(new T.SphereGeometry(1550,32,16),new T.ShaderMaterial({
    uniforms:{horizon:{value:scene.fog.color}},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;uniform vec3 horizon;
      float noise(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f); p=floor(p);
        vec4 h=fract(sin(dot(p,vec2(17.13,143.1))+vec4(0,17.13,143.1,160.23))*1728.53);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
      void main(){vec3 d=normalize(ray);float h=max(0.,d.y);
        vec3 base=mix(horizon,vec3(.009,.026,.063),pow(h,.52));
        float haze=pow(max(.0,dot(d,normalize(vec3(-.4,.23,-1.)))),18.);
        vec2 uv=d.xz/(.075+h)*2.;
        float cloud=noise(uv)*.6+noise(uv*2.9)*.26+noise(uv*7.4)*.14;
        base+=vec3(.24,.285,.34)*haze;
        base+=smoothstep(.0,.13,h)*(cloud-.44)*vec3(.09,.123,.165);
        gl_FragColor=vec4(base,1.);
      }`
  }));sky.userData.probeSource=true;scene.add(sky);
  const low=new T.Color(0x315f77),high=new T.Color(0x739ab9);
  return (t,camera)=>{
    sky.position.copy(camera.position);
    lightTick(t);
    const f=T.MathUtils.smoothstep(camera.position.y,42,330);
    scene.fog.color.copy(low).lerp(high,f);
    scene.fog.density=.00265-.00178*f;
  };
}

export function streets(scene,wasm){
  const data=new Uint8Array(wasm.memory.buffer,wasm.asphalt(147),512*512*4);
  const map=new T.DataTexture(data,512,512);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(188,188);
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true;
  const wet=new Reflector(new T.PlaneGeometry(2400,2400),{textureWidth:1104,textureHeight:624,multisample:0});
  wet.rotation.x=-Math.PI*.5;
  if(!scene.userData.hdr)wet.getRenderTarget().texture.type=T.UnsignedByteType;
  const old=wet.material.uniforms, reflect=wet.onBeforeRender, amp={value:0};
  const wetTime={value:0},rainRate={value:1};
  const material=new T.MeshStandardMaterial({color:0x333844,metalness:.23,roughness:1,normalMap:asphalt.normal,normalScale:new T.Vector2(.42,.42),
    roughnessMap:map,metalnessMap:map,envMapIntensity:.65});
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{asphaltColor:{value:asphalt.color},asphaltARM:{value:asphalt.arm},mirror:old.tDiffuse,reflectMatrix:old.textureMatrix,clarity:amp,wetTime,rainRate});
    s.vertexShader='uniform mat4 reflectMatrix;varying vec4 refCoord;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrefCoord=reflectMatrix*vec4(position,1.);');
    s.fragmentShader=`uniform sampler2D mirror,asphaltColor,asphaltARM; uniform float clarity,wetTime,rainRate; varying vec4 refCoord;
    vec3 h3(vec2 p){
      vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      v+=dot(v,v.yzx+19.19);return fract((v.xxy+v.yzz)*v.zyx);
    }
    vec2 drop(vec2 p,float phase){
      vec3 h=h3(floor(p));vec2 r=fract(p)-.5-(h.xy-.5)*.43;
      float u=fract(phase+h.z),dist=length(r);
      float v=dist-.32*u;
      return r*exp(-abs(v)*33.)*cos(v*99.)*(1.-u)*smoothstep(.0,.11,u);
    }
    `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 pores=texture2D(asphaltARM,vNormalMapUv).rgb;
      vec3 grain=texture2D(asphaltColor,vNormalMapUv).rgb;
      float soaked=texture2D(roughnessMap,vRoughnessMapUv).a;
      diffuseColor.rgb*=mix(.27+grain*5.6,vec3(.53),soaked*.67)*pores.r;
      roughnessFactor=clamp(roughnessFactor*.76+(pores.g-.39)*.38*(1.-soaked),.052,.89);
    `).replace('#include <normal_fragment_maps>',`
      vec3 plainNormal=normal;
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,plainNormal,.29+.645*soaked));
    `).replace('#include <opaque_fragment>',`
      vec4 gravel=texture2D(roughnessMap,vRoughnessMapUv);
      vec2 m=vRoughnessMapUv*12.76595745-vec2(1200.);
      vec2 tracks=abs(mod(m+32.,64.)-32.);
      float track=min(tracks.x,tracks.y);
      float band=abs(mod(track,4.5)-2.25);
      float tyre=(1.-smoothstep(.09,.4,abs(band-.77)))*(1.-smoothstep(8.,9.,track));
      float market=step(116.,m.x)*step(m.x,140.)*step(0.,m.y)*step(m.y,128.);
      vec2 tile=fract(m*vec2(.73,1.64));tile=min(tile,1.-tile);
      float joint=(1.-smoothstep(.003,.023,min(tile.x,tile.y)))*(1.-smoothstep(21.,57.,vViewPosition.z));
      float rain=rainRate*(1.-smoothstep(9.,33.,vViewPosition.z));
      vec2 ripples=(drop(m*1.54,wetTime*1.93)+drop(m*2.46+.7,wetTime*2.6))*rain;
      float second=texture2D(roughnessMap,m.yx*.123).r;
      float puddle=clamp(.23+.8*gravel.a+.16*tyre-(second-.43)*.39,.02,1.);
      if(clarity>0.001){
        vec2 p=refCoord.xy/refCoord.w;
        vec2 delta=vec2(dFdx(gravel.r),dFdy(gravel.r));
        vec2 slope=texture2D(normalMap,vNormalMapUv).rg-.5;
        p+=delta*vec2(.012,.065)+vec2(0.,(gravel.r-.45)*.061+(second-.5)*.016);
        p+=slope*vec2(.047,.32)*(1.-.87*puddle);
        p+=ripples*vec2(.088,.24);
        vec2 blur=vec2(.0007,.002+.019*gravel.g);
        vec3 image=texture2D(mirror,p).rgb*.42+
          (texture2D(mirror,p+blur).rgb+texture2D(mirror,p-blur).rgb)*.2+
          (texture2D(mirror,p-2.*blur).rgb+texture2D(mirror,p+2.*blur).rgb)*.09;
        float f=1.-abs(dot(normalize(vViewPosition),normal));
        outgoingLight+=image*clarity*(.019+.285*puddle+.44*f*f*f)*(.52+.58*pores.r);
      }
      outgoingLight*=.67+gravel.r*.51+.12*tyre-.62*market*joint;
      outgoingLight+=length(ripples)*(.03+puddle*.19)*vec3(.62,.81,1.);
      #include <opaque_fragment>`);
  };
  wet.material=material;
  let cadence=0,rate=1,enabled=true;
  const last=new T.Vector3(Infinity,0,0),orientation=new T.Quaternion();
  let aspect=0,fov=0;
  wet.onBeforeRender=(renderer,world,camera)=>{
    amp.value=1.-T.MathUtils.smoothstep(camera.position.y,12,32);
    if(!enabled)amp.value=0;
    if(amp.value>.001&&(cadence++%rate===0||last.distanceToSquared(camera.position)>25||
      Math.abs(orientation.dot(camera.quaternion))<.999||aspect!==camera.aspect||Math.abs(fov-camera.fov)>1.)){
      last.copy(camera.position);
      orientation.copy(camera.quaternion);aspect=camera.aspect;fov=camera.fov;
      // Other wet surfaces share this projection in the main view only.
      // While drawing the mirror itself its colour attachment must not be read.
      const paving=scene.userData.paving;
      paving.mirror.value=null;
      try{reflect.call(wet,renderer,world,camera)}
      finally{paving.mirror.value=old.tDiffuse.value}
    }
  };
  scene.userData.paving={mirror:{value:old.tDiffuse.value},projection:old.textureMatrix,
    clarity:amp,noise:{value:map},rainRate,wetTime};
  scene.add(wet);
  function configure(q,aspect=innerWidth/Math.max(1,innerHeight)){
    rate=q.mirrorRate;enabled=q.mirror>0;cadence=0;
    // Keep portrait reflections proportional, within the same pixel cap.
    const edge=q.mirror||1,budget=edge*edge*9/16;
    const width=Math.max(1,Math.floor(Math.min(edge,Math.sqrt(budget*aspect))));
    wet.getRenderTarget().setSize(width,q.mirror?Math.max(1,Math.min(edge,Math.round(width/aspect))):1);
  }
  scene.userData.rescaleMirror=configure;
  return {quality(ultra){configure({mirror:ultra?1920:1104,mirrorRate:1})},
          update(t,rain){wetTime.value=t;rainRate.value=+rain}};
}

export function weather(scene){
  const n=16400,g=new T.BufferGeometry(),r=rng(2293),p=new Float32Array(n*6);
  for(let i=0;i<n;i++){
    const x=r()-.5,y=r(),z=r()-.5;p.set([x,y,z,x,y+2,z],6*i);
  }
  g.setAttribute('position',new T.BufferAttribute(p,3));
  const time={value:0},mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time},vertexShader:`uniform float time;varying float a;varying vec3 tint;
      void main(){
        float tail=step(1.5,position.y);
        vec3 origin=vec3(position.x,position.y-2.*tail,position.z)*vec3(49.,38.,49.);
        float speed=13.+4.*sin(origin.x);
        vec3 p=mod(origin+vec3(time*1.2,-time*speed,time*.64)-cameraPosition,vec3(49.,38.,49.))-vec3(24.5,19.,24.5);
        tint=mix(vec3(.25,.65,1.),vec3(1.,.26,.39),.5+.48*sin((p.x+cameraPosition.x)*.18));
        p+=tail*vec3(-.037,.28+.54*abs(position.x),-.023);
        a=.142*(1.-smoothstep(8.,24.,length(p)))*smoothstep(1.2,4.2,length(p))*(1.-.87*tail);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
      }`,fragmentShader:`varying vec3 tint;varying float a;void main(){gl_FragColor=vec4(tint,a);}`
  });
  const rain=new T.LineSegments(g,mat);rain.frustumCulled=false;rain.renderOrder=12;scene.add(rain);
  // Integrate density along eye rays inside several moving cones.
  const shaftGeo=new T.CylinderGeometry(.8,14,130,24,1,true);
  const beams=[];
  for(const [x,y,z] of [[6,131,-134],[-8,104,-189],[65,186,43],[134,245,-73],[-64,290,-64],[-127,198,62]]){
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,
      vertexShader:`varying vec3 pt;varying vec3 eye;void main(){pt=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 pt;varying vec3 eye;
        void main(){vec3 dir=normalize(eye-pt);
          float sum=0.;float stepLen=min(4.,length(eye-pt)/12.);
          for(int j=0;j<12;j++){vec3 q=pt+(float(j)+.5)*stepLen*dir;
            float h=clamp((65.-q.y)/130.,0.,1.);float r=.8+13.2*h;
            sum+=max(0.,1.-length(q.xz)/r)*(1.-smoothstep(.49,1.,h))/r;}
          gl_FragColor=vec4(.24,.58,.91,.16*sum*stepLen*exp(-.004*length(eye-pt)));}`});
    const shaft=new T.Mesh(shaftGeo,material);shaft.position.set(x,y,z);scene.add(shaft);beams.push(shaft);
  }
  return {rain,update(t){time.value=t;g.setDrawRange(0,2*Math.floor(g.attributes.position.count*.5*scene.userData.quality.rain));beams.forEach((m,i)=>{m.rotation.z=.16*Math.sin(.21*t+i*5);m.rotation.x=.29*Math.cos(.17*t+i*2.5)})}};
}

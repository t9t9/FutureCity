import * as T from 'three';
import { canvas, rng, texture } from './batches.js';
import {streetArcades, tenants} from './shopfront.js';
import {roomUniforms,roomShader} from './roomShader.js';
import {parcel} from './massing.js';

// Each tile is an eight-metre frontage. The atlas contains the shop interiors
// and the smaller tenants upstairs, so a distant block needs only one box.
function arcadeAtlas() {
  const s=384, c=canvas(4*s), r=rng(718), pick=a=>a[Math.floor(r()*a.length)];
  const cloth=['#391f2e','#122533','#302427','#172b39','#141d22','#253234'];
  const inks=['#ffd99c','#d3f4ff','#ff754a','#8bfff8','#fff1cf','#ffba6c','#e88b73'];
  const warm=['#fcbd7b','#f7e1b8','#f2a359','#ffc981','#e47843'];
  const cool=['#9ac9da','#bbeaf5','#97badf','#86e2e9'];
  const font='"Malgun Gothic","Microsoft YaHei","Yu Gothic",sans-serif';
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const text=(label,x,y,size,color,maxWidth)=>{
    c.fillStyle=color;c.font='bold '+size+'px '+font;
    c.textBaseline='middle';c.textAlign='center';c.fillText(label,x,y,maxWidth);
  };
  for(let k=0;k<16;k++) {
    c.save();c.translate((k%4)*s,Math.floor(k/4)*s);
    const paint=pick(cloth), accent=pick(inks), key=pick(k%3===1?cool:warm);
    rect('#09121c',0,0,s,s);
    rect(paint,4,12,s-8,339);
    // Upper floor offices, dropped ceilings and striped roller blinds.
    for(let i=0;i<8;i++) {
      const x=13+45*i;
      rect('#0b1720',x,23,44,104);
      const lamp=r()<.56 ? pick(k%2?warm:cool) : '#23516b';
      rect(lamp,x+2,27,40,88);
      rect('rgba(0,12,25,.56)',x+2,34,40,81);
      rect('rgba(5,12,23,.4)',x+2,88,40,27);
      rect('#091526',x+1,60,42,2);
      const blinds=35+r()*72;
      for(let py=28;py<blinds;py+=4)rect('rgba(4,14,29,.5)',x+2,py,40,2);
      rect('#101822',x+9,79+r()*18,6+r()*14,18);
    }
    rect('#121f29',0,106,s,7);
    for(let x=8;x<s;x+=10) rect('#101a24',x,107,2,26);
    rect('#070e18',0,123,s,7);
    rect('#354658',0,133,s,3);
    rect('#0a0e17',10,141,s-20,54);
    rect(accent,14,145,s-28,2);
    rect(accent,14,189,s-28,2);
    c.shadowColor=accent;c.shadowBlur=8;
    text(tenants[k],s*.5,167,34,accent,s-88);
    c.shadowBlur=0;
    rect('#151b24',5,198,s-10,8);
    const inside=c.createLinearGradient(0,209,0,350);
    inside.addColorStop(0,key);inside.addColorStop(.3,'#755442');inside.addColorStop(1,'#241f2c');
    rect(inside,13,210,s-26,142);
    // Reveals, clerestory lighting and a recessed central door.
    for(let j=0;j<4;j++){
      rect('#1a181f',26+89*j,217,66,3);
      rect('#fff2d0',31+89*j,222,56,3);
    }
    for(const x of [21,233]) {
      rect('#1b1d28',x,246,130,82);
      for(let shelf=0;shelf<4;shelf++) {
        const y=263+shelf*18;
        for(let u=x+3;u<x+121;u+=5+8*r()) {
          const h=4+r()*10;
          rect(pick([key,'#ce6250','#9b804c','#525354','#d5ab6a','#a39e7d','#352c32']),u,y-h,3+r()*5,h);
        }
        rect('#160f0d',x,y,130,3);
        rect(key,x,y+3,130,1);
      }
      rect('#4a3330',x-2,321,134,17);
      rect(key,x-1,324,132,2);
      rect('rgba(4,13,29,.24)',x-5,232,140,116);
    }
    if(k%7===2) {
      rect('#263746',13,210,s-26,143);
      for(let y=210;y<353;y+=4)rect('#0c1621',13,y,s-26,2);
      text(tenants[k],s*.5,278,27,'#6c7784',300);
    }
    for (const x of [12,84,155,191,227,298,367]) {
      rect('#08101a',x,209,5,154); rect('#585452',x+1,210,1,147);
    }
    rect('#0b1726',14,232,355,4);
    rect('#101e2d',14,344,355,8);
    rect('#46474b',14,356,355,4);
    rect('#0e1722',0,361,s,23);
    rect('#5a6770',3,16,2,342);
    rect('#233341',s-4,16,2,342);
    c.restore();
  }
  return texture(c);
}

function podiums(scene,sites) {
  const base=new T.BoxGeometry(1,1,1);
  const shop=new T.MeshBasicMaterial({map:arcadeAtlas()});
  const rooms=roomUniforms(3);
  shop.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,rooms);
    const varying='flat varying float vTenant; centroid varying vec3 storefrontEye;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 v=cameraPosition-(instanceMatrix*vec4(position,1.)).xyz;
      storefrontEye=vec3(dot(v,vec3(normal.z,0.,-normal.x)),v.y,dot(v,normal));
      vTenant=mod(float(gl_InstanceID)*7.+floor(float(gl_InstanceID)/16.)*8.+dot(normal.xz,vec2(3.,6.))+16.,16.);
    `);
    shader.fragmentShader=varying+roomShader+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 bay=vec2(vMapUv.x*4.,vMapUv.y);
      float tile=mod(vTenant+floor(bay.x)*5.,16.);
      vec2 offset=vec2(mod(tile,4.),floor(tile/4.));
      vec2 at=(offset+vec2(fract(bay.x),bay.y)*.993+.0035)*.25;
      vec3 light=textureGrad(map,at,dFdx(bay)*.25,dFdy(bay)*.25).rgb;
      vec2 officeUV=(bay*384.-vec2(14.,267.))/vec2(90.,91.);
      float lod=roomMip(officeUV);
      vec2 frame=vec2(fract(bay.x),bay.y)*384.;
      float pane=mod(frame.x-13.,45.);
      if(frame.x>15.&&frame.x<372.&&pane>3.&&pane<42.&&officeUV.y>0.&&officeUV.y<1.&&length(storefrontEye)<80.){
        float seed=fract(.17*tile+.63*floor(officeUV.x));
        vec3 interior=interiorBox(fract(officeUV),storefrontEye,vec2(1.13,.98),seed,lod);
        light=mix(light,interior*(.21+seed*1.54)+light*.44,.84*(1.-smoothstep(26.,80.,length(storefrontEye))));
      }
      diffuseColor.rgb *= light * mix(1.6,.89,smoothstep(.59,.85,bay.y));
    `);
  };
  const blocks=new T.InstancedMesh(base,shop,sites.length);
  const matrix=new T.Matrix4(), r=rng(815);
  const p=canvas(1024);
  p.fillStyle='#172432';p.fillRect(0,0,1024,1024);
  for(let i=0;i<32;i++)for(let j=0;j<64;j++) {
    const b=39+Math.floor(r()*17);
    p.fillStyle='rgb('+b+','+(b+11)+','+(b+20)+')';
    p.fillRect(i*32+1,j*16+1,31,15);
  }
  for(let i=0;i<4;i++) {
    p.fillStyle='#65707d';p.fillRect(0,0,1024,6);
    p.fillStyle='#192332';p.fillRect(0,6,1024,2);
    for(let x=60;x<978;x+=7) {
      p.fillStyle='#b18c56';p.fillRect(x,23,5,3);
    }
    for(let x=112;x<950;x+=167) {
      p.fillStyle='#131722';p.fillRect(x,9,42,11);
      for(let a=1;a<42;a+=3) {p.fillStyle='#3c4852';p.fillRect(x+a,10,1,9)}
    }
    p.translate(1024,0);p.rotate(Math.PI/2);
  }
  const pavement=new T.MeshStandardMaterial({
    map:texture(p),roughness:.34,metalness:.24,envMapIntensity:1.22
  });
  const paving=scene.userData.paving;
  if(paving)pavement.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{streetMirror:paving.mirror,streetProjection:paving.projection,
      puddleMap:paving.noise,groundGain:paving.clarity,rainClock:paving.wetTime,rainRate:paving.rainRate});
    s.vertexShader='varying vec3 pavingCoord;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      pavingCoord=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `);
    s.fragmentShader=`
      varying vec3 pavingCoord;uniform mat4 streetProjection;
      uniform sampler2D streetMirror,puddleMap;uniform float groundGain,rainClock,rainRate;
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(groundGain>.001 && pavingCoord.y>.17){
        vec2 m=pavingCoord.xz;
        vec4 grain=texture2D(puddleMap,m*.166);
        vec2 seam=abs(fract(vMapUv*vec2(32.,64.)+.5)-.5);
        float inset=smoothstep(.0,.05,min(seam.x,seam.y));
        vec4 lookup=streetProjection*vec4(m.x,-m.y,0.,1.);
        vec2 uv=lookup.xy/lookup.w;
        float wetness=clamp(grain.a*.91+grain.r*.42,.08,1.);
        vec2 micro=texture2D(puddleMap,m*.38+sin(rainClock*2.7)*.002*rainRate).rg;
        uv+=vec2(grain.r-.46,micro.r-.49)*vec2(.021,.19);
        vec3 glass=texture2D(streetMirror,uv).rgb*.56
          +.22*(texture2D(streetMirror,uv+vec2(0.,.012)).rgb+texture2D(streetMirror,uv-vec2(0.,.012)).rgb);
        float fresnel=pow(clamp(1.-abs(normalize(vViewPosition).y),.0,1.),2.);
        outgoingLight=outgoingLight*(.48+.48*grain.r)+glass*groundGain*wetness*(.065+.38*fresnel)*(.32+.68*inset);
      }
      #include <opaque_fragment>`);
  };
  const sidewalks=new T.InstancedMesh(base,pavement,sites.length);
  sites.forEach(({x,z,w,d,gx,gz},i)=>{
    blocks.setMatrixAt(i,matrix.makeScale(w,8.1,d).setPosition(x,3.95,z));
    sidewalks.setMatrixAt(i,matrix.makeScale(46,.24,46).setPosition(gx,.06,gz));
    const b=.66+r()*.36;
    blocks.setColorAt(i,new T.Color(b,b*.96,b*.96));
  });
  blocks.name='Retail arcades';sidewalks.name='Wet pavement';
  scene.add(blocks,sidewalks);
}

export function createShops(ctx) {
  const {scene,box,glow,flare,sign,beam}=ctx;
  const sites=[],random=rng(27081);
  for(let i=-8;i<8;i++)for(let j=-8;j<8;j++) {
    if ((i===1 || i===2) && (j===-1 || j===-2)) continue;
    sites.push(parcel(i*64+32,j*64+32));
  }
  podiums(scene,sites);
  const arcades=streetArcades(ctx);
  const pick=a=>a[Math.floor(random()*a.length)];
  const steel=0x273842, alloy=0x526474, gold=0xffb36e, ice=0x8de9ff;
  const signs=['METRO','TEA','24H','INFO','RX','OPEN','GREENS','SKY','PHO','BOOKS','LAB','MUSIC'];
  for(const [index,{x,z,w,d,gx,gz,core:central}] of sites.entries()) {
    const mid=Math.max(Math.abs(gx),Math.abs(gz))<=224;
    box(x,8.31,z,w+.85,.59,d+.85,steel);
    for(let f=0;f<4;f++) {
      const yaw=f*Math.PI/2, nx=Math.round(Math.sin(yaw)), nz=Math.round(Math.cos(yaw));
      const width=nx?d:w,edge=(nx?w:d)*.5;
      const pos=(u,y,v)=>v>=21?[gx+u*nz+v*nx,y,gz-u*nx+v*nz]:
        [x+u*nz+(v+edge-16)*nx,y,z-u*nx+(v+edge-16)*nz];
      const slab=(u,y,v,w,h,d,color,tilt=0)=>box(...pos(u,y,v),w,h,d,color,yaw,tilt);
      const tube=(u,y,v,w,h,d,color,intensity=2)=>glow(...pos(u,y,v),w,h,d,color,intensity,yaw);
      const lamp=pick([0xffc586,0xffdeb0,0xcdedff,0xa6d9ff]);
      if(mid || random()<.28) {
        // Keep the paired pedestrian lanes clear between the awnings and kerb.
        for(const u of central ? [-10.8,10.8] : [7]) {
          slab(u,.64,22.45,.29,.93,.29,steel);
          slab(u,3.18,22.45,.107,6.04,.107,alloy);
          beam(...pos(u,5.85,22.45),...pos(u,6.42,22.94),.113,alloy);
          slab(u,6.43,22.59,.39,.18,.81,steel);
          tube(u,6.31,22.59,.34,.065,.74,lamp,4.3);
          if(mid)flare(...pos(u,6.24,22.61),3.9,lamp,.37);
        }
      }
      if(!mid)continue;
      slab(0,4.04,16.27,width-.18,.24,.71,steel);
      if(!central) {
        tube(0,3.83,16.55,width-4,.095,.095,lamp,1.7);
        continue;
      }
      for(const u of [-15.68,-8,0,8,15.68])slab(u,4.23,16.14,.42,8,.44,steel);
      const onAvenue=nx*x===-32&&Math.abs(z)<=96;
      if(onAvenue || (nz*z===-32 && Math.abs(x)===32)) {
        const first=(index*7+Math.floor(index/16)*8+nx*3+nz*6+16)%16;
        arcades.face(pos,yaw,first);
        continue;
      }
      for(let b=0;b<4;b++) {
        const u=-12+8*b;
        const ink=pick([0x944132,0x682334,0x183747,0x945738,0x123745,0x254556]);
        if(random()<.84) {
          slab(u,3.97,16.96,7.64,.18,1.94,ink,.16);
          slab(u,3.76,17.9,7.74,.31,.14,ink);
          tube(u,3.69,17.73,7.43,.08,.17,lamp,2.17);
          for(const side of [-1,1])beam(...pos(u+side*3.56,3.22,16.14),...pos(u+side*3.56,3.75,17.72),.085,alloy);
          flare(...pos(u,3.57,16.8),4.1,lamp,.15);
        }
      }
      const ink=pick([gold,ice,0xff5049,0xffdb81]);
      const u=pick([-8,0,8]);
      const badge=pick(signs);
      ctx.blade(...pos(u,5.42,16.87),1.72,1.52,yaw+Math.PI/2,badge,ink,1,.352);
      if(random()>.57) continue;
      // Street carts have a recessed serving hatch, illuminated shelf and
      // menu board. They tuck into the 2.4 m strip against the shopfronts.
      const cart=pick([-11,-4.3,4.3,11]);
      slab(cart,.77,17.24,3.75,1.18,1.72,0x39424a);
      slab(cart,1.43,17.36,3.93,.17,1.92,alloy);
      slab(cart,2.95,17.35,4.12,.32,2.24,0x862635);
      tube(cart,2.73,18.23,3.91,.095,.16,gold,2.7);
      for(const side of [-1,1]) {
        slab(cart+side*1.77,2.1,18.06,.11,1.48,.11,steel);
        slab(cart+side*1.77,2.1,16.51,.11,1.48,.11,steel);
        slab(cart+side*.82,1.64,17.81,.91,.33,.66,0xd09354);
      }
      sign(...pos(cart,.82,18.18),2.66,.74,yaw,pick(['SUPPER','DINER','RAMEN','FISH','SNACKS']),gold);
      flare(...pos(cart,2.28,17.96),3.7,0xff813e,.24);
    }
  }
  arcades.finish();
  for(const nx of [-1,1])for(const nz of [-1,1]) {
    const x=nx*14.79,z=nz*14.79;
    box(x,.47,z,1.62,.58,1.62,steel);
    glow(x,.74,z,1.64,.09,1.64,ice,1.8);
    box(x,1.91,z,.94,2.35,.94,steel);
    sign(x,1.94,z-nz*.49,.89,1.98,nz>0?Math.PI:0,'METRO',ice,0,false);
    sign(x-nx*.49,1.94,z,.89,1.98,-nx*Math.PI/2,'SUBWAY',ice,0,false);
    for(const alongX of [false,true]) {
      const px=x+(alongX?nx*4.34:0),pz=z+(alongX?0:nz*4.34);
      const yaw=alongX?0:Math.PI/2;
      box(px,.45,pz,3.38,.57,.71,steel,yaw);
      box(px,.78,pz,3.45,.12,.81,0x926142,yaw);
      glow(px,.34,pz,3.41,.065,.728,gold,1.75,yaw);
    }
  }
}

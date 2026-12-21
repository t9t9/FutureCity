import * as THREE from 'three';
import {marketDetails} from './chinaMarket.js';
import {roomUniforms,roomShader} from './roomShader.js';

// A southern gate, a raised market and four terraced blocks flank the pedestrian spine.
const C = 128, pi = Math.PI, tau = pi * 2;
const lacquer = 0x720e1d, oxblood = 0x420918, wood = 0x281220, brass = 0x956833;
const slate = 0x11232c, iron = 0x0d1724, jade = 0x0a4241, red = 0xff0325;
const gold = 0xff8214, ice = 0x10ebdb, plum = 0xff1654;

// Indexed surfaces keep curved roof profiles, screen walls and the hologram in three batches.
function surface() {
  const position = [], uv = [], color = [], index = [];
  return {
    grid(nx, ny, vertex) {
      const base = position.length / 3;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const [x, y, z, u, v, r, g, b] = vertex(i / nx, j / ny);
        position.push(x,y,z); uv.push(u,v); color.push(r,g,b);
        if (i && j) {
          const d = base + (nx + 1)*j + i, a = d - nx - 2;
          index.push(a,a+1,d, a,d,d-1);
        }
      }
    },
    geometry() {
      const geo = new THREE.BufferGeometry();
      for (const [name,data,n] of [['position',position,3],['uv',uv,2],['color',color,3]])
        geo.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
      geo.setIndex(index);
      geo.computeVertexNormals();
      return geo;
    }
  };
}

// The tile relief uses the roof's own coordinates so ridges follow each sweeping corner.
const roofFragment = `
  float periodic(float u,float halfWidth) {
    float a = min(.48,fwidth(u)*.48);
    return mix(1.0-smoothstep(halfWidth-a-.005,halfWidth+a+.005,abs(fract(u)-.5)),
        halfWidth*2.,smoothstep(.2,.48,a));
  }
  void main(){
    vec3 n=vNormal*inversesqrt(max(dot(vNormal,vNormal),1e-9));
    vec3 v=normalize(cameraPosition-vWorld);
    float rim=pow(clamp(1.-abs(dot(n,v)),0.,1.),3.);
    float up=step(0.,vTint.r);
    // Grazing tiles can cover one MSAA sample without hitting the pixel centre.
    // Stay in the actual roof profile before applying exponential falloff.
    float u=vUV.x, t=clamp(vUV.y,0.,15.);
    float rib=clamp(periodic(u,.115),0.,1.), lip=periodic(t,.055);
    float tileHash=fract(sin(dot(floor(vec2(u,t)),vec2(28.17,1.31)))*563.17);
    float grain=fract(sin(dot(floor(vec2(u,t)*57.),vec2(.17,1.31)))*7563.17);
    float hip=1.-smoothstep(.006,.026,vTint.b);
    float sparkle=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.33,.7,.62)))),8.);
    vec3 tile=mix(vec3(.011,.017,.022),vec3(.024,.065,.069),rib+.4*lip);
    tile+=vec3(.054,.157,.186)*(rim*.43+sparkle*(.35+rib)+.03);
    tile*= (.43+.44*tileHash+.26*grain)*(.83+.17*cos(6.28*(t-.4)));
    vec3 scarlet=vec3(1.,.001,.017);
    vec3 trim=mix(scarlet,vec3(1.,.218,.013),clamp(vTint.g,0.,1.));
    vec3 c;
    if(up>.5){
      float tip=1.-smoothstep(.15,.29,t);
      c=tile+scarlet*(.082*exp(-t*.89)+.24*hip+tip*(.17+rib*.74));
      c+=trim*(rib*rib)*exp(-t*.34)*.27;
    } else {
      float row=1.-smoothstep(.12,.29,abs(t-.61));
      float band=smoothstep(.9,.99,t)+1.-smoothstep(.01,.08,t);
      float button=1.-smoothstep(.16,.28,length(vec2(fract(u)-.5,t-.61)));
      c=vec3(.047,.002,.012)+scarlet*(.034+.29*band)+trim*(button*(1.+.93*tileHash)+row*.037);
    }
    gl_FragColor=vec4(c,1.);
    #include <fog_fragment>
  }`;

const screenFragment = roomShader+`
  void main(){
    vec2 cell=floor(vUV), f=fract(vUV);
    float seed=fract(sin(dot(cell+floor(vTint.r),vec2(31.1,19.7)))*3321.51);
    float glow=seed>.32?.12+.33*seed:.005;
    float edge=smoothstep(.08,.2,min(f.x,1.-f.x))*smoothstep(.01,.26,min(f.y,1.-f.y));
    float lattice=step(.085,fract(f.x*4.))*step(.08,fract(f.y*5.));
    float bar=step(.032,abs(f.y-.785))*step(.026,abs(f.y-.18))*step(.035,min(f.x,1.-f.x));
    vec3 paper=mix(vec3(1.,.092,.018),vec3(.019,.72,.68),smoothstep(.11,.65,vTint.g));
    vec3 c=vec3(.014,.006,.012)+paper*glow*(edge+.04)*bar*(.09+.91*lattice)*vTint.b;
    c+=vec3(.19,.002,.007)*exp(-5.*abs(.91-f.y))*bar;
    // The screen grid is drawn from both sides. UV increases along world Z
    // on the lateral elevations and along world X on the front elevations.
    vec3 v=cameraPosition-vWorld;
    float side=abs(vNormal.x);
    vec3 local=vec3(mix(v.x,v.z,side),v.y,abs(dot(v,vNormal)));
    float lod=roomMip(vUV);
    float access=(1.-smoothstep(35.,121.,length(v)))*lattice*bar;
    if(access>0.){
      vec3 room=interiorBox(f,local,vec2(1.14,.77),seed,lod);
      vec3 lightColor=mix(vec3(1.,.78,.62),vec3(.54,.96,1.),vTint.g);
      vec3 lantern=room*lightColor*(.18+glow*3.62)*vTint.b;
      c=mix(c,lantern+.24*c+vec3(.014,.013,.022),access*.92);
    }
    gl_FragColor=vec4(c,1.);
    #include <fog_fragment>
  }`;

function courtyardMaterial(fragmentShader) {
  return new THREE.ShaderMaterial({
    uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),...(fragmentShader===screenFragment?roomUniforms(4):{})},
    fog:true,side:THREE.DoubleSide,vertexColors:true,
    vertexShader:`
      #include <fog_pars_vertex>
      centroid varying vec2 vUV;
      centroid varying vec3 vTint,vWorld,vNormal;
      void main(){
        vUV=uv; vTint=color; vWorld=position; vNormal=normal;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      centroid varying vec2 vUV;
      centroid varying vec3 vTint,vWorld,vNormal;
      ` + fragmentShader
  });
}

export function createChinatown(ctx) {
  const {scene,box,glow,beam,flare,sign,random} = ctx;
  const clock = {value:0};
  const group = new THREE.Group();
  const market=marketDetails(group,ctx,clock);
  group.name = 'Dragon Gate · Lantern District';
  scene.add(group);
  const roofs = surface(), screens = surface(), lamps = [], columns = [], steam = [];

  // Square hips converge on a short ridge. Both the ridge and fascia kick up at the ends.
  function roof(x,y,z,w,d,h,warm=0.6,hero=false) {
    const a=w*.5, b=d*.5, rx=Math.max(.06,a-b*.94), rz=Math.max(.06,b-a*.94);
    for (let k=0;k<4;k++) {
      const side = k%2, s = k<2 ? 1:-1, half = side?b:a;
      const tileCount=Math.ceil(half*2/(hero?.28:.4));
      const point = (f,t,drop) => {
        const u = 2*f-1, dx=a+(rx-a)*t, dz=b+(rz-b)*t;
        const lift = Math.pow(Math.abs(u),4)*(.39-.39*t)*(1+Math.pow(Math.abs(u),7)*.34);
        const py = y+h*(.34*t+.66*t*t+lift)-drop;
        return [x+s*dx*(side?1:u),py,z+s*dz*(side?-u:1)];
      };
      const close=hero&&z===-16.65;
      const n=close?tileCount*4:hero?26:12;
      if(close)market.hip(point,tileCount);
      roofs.grid(n,hero?6:4,(f,t)=>{
        const ridge=close?.094*(1-Math.cos(tau*f*tileCount))*.5:0;
        const p=point(f,t,-ridge*(1-.74*t));
        return [...p,f*tileCount,t*h*3,1,warm,Math.min(f,1-f)];
      });
      roofs.grid(n,1,(f,t)=>[...point(f,0,(1-t)*(hero?.31:.22)),f*tileCount,t,-1,warm,0]);
      // Finials are pitched outward beyond the tiled corners.
      if(hero){
        const [px,py,pz]=point(0,0,0);
        const sx=Math.sign(px-x), sz=Math.sign(pz-z);
        beam(px-.26*sx,py-.27,pz-.2*sz,px+.16*sx,py+.53,pz+.12*sz,.115,brass);
        beam(px,py,pz,px+.16*sx,py+.48,pz+.12*sz,.055,gold,3);
        flare(px,py+.24,pz,.9,gold,.3);
      }
    }
    box(x,y+h,z,2*rx+.24,.28,2*rz+.24,oxblood);
    glow(x,y+h+.14,z,2*rx+.26,.06,2*rz+.26,red,1.27);
    if (hero) for (const s of [-1,1]) {
      const px=x+s*rx,pz=z+s*rz;
      beam(px,y+h,pz,px+s*.43,y+h+.76,pz+s*.14,.18,brass);
      glow(px+s*.43,y+h+.75,pz+s*.14,.15,.16,.15,gold,3);
    }
  }
  function screen(x,y,z,w,h,side,cool=0,lit=1) {
    const n = Math.max(2,Math.round(w/1.66)), seed = random()*931;
    screens.grid(1,1,(u,v)=>[x+(side?0:(u-.5)*w),y+(v-.5)*h,z+(side?(u-.5)*w:0),
      u*n,v,seed,cool,lit]);
  }
  function lamp(x,y,z,r,warm=false) {
    lamps.push([x,y,z,r,warm]);
    if(r>.33) flare(x,y,z,8.4*r,warm?0xff5016:red,.32);
  }
  function post(x,y,z,h,r) {
    columns.push([x,y+h*.5,z,r,h]);
    for (const s of [.11,.82,.94]) {
      const w=r*(s===.11?2.66:2.28);
      box(x,y+h*s,z,w,.14,w,brass);
      glow(x,y+h*s+.08,z,w+.027,.036,w+.027,gold,.93);
    }
    box(x,y+.38,z,r*3.24,.76,r*3.24,slate);
    box(x,y+.13,z,r*3.75,.25,r*3.75,iron);
  }
  function brackets(x,y,z,width) {
    for(let j=0;j<3;j++){
      const offset=width*(.23+j*.17);
      box(x,y+.25*j,z,2*offset,.22,1.15+j*.23,j===1?jade:lacquer);
      for(const s of [-1,1]){
        box(x+s*offset,y+.25*j+.07,z,.22,.29,1.22+j*.25,oxblood);
        glow(x+s*offset,y+.25*j+.07,z+.66+j*.12,.135,.15,.04,red,1.7);
      }
    }
  }
  function gate(z,hero) {
    ctx.obstacle(C,z,7.4,11.92,13.05,3.26);
    for (const s of [-1,1]) {
      const x=C+s*5.3, xo=C+s*10.1;
      ctx.obstacle(x,z,0,9.93,.94,.94);
      ctx.obstacle(xo,z,0,7.31,.65,.65);
      ctx.obstacle(C+s*7.84,z,5.48,8.14,5.53,2.79);
      post(x,0,z,9.93,.49); post(xo,0,z,7.31,.34);
      brackets(x,9.06,z,3.7);
      brackets(xo,6.55,z,2.45);
      const mid=C+s*7.84;
      box(mid,6.02,z,5.5,1.12,1.13,oxblood);
      box(mid,6.64,z,6.3,.26,1.35,jade);
      if(!hero)for (let j=0;j<7;j++) {
        const bx=mid+(j-3)*.63;
        box(bx,6.02,z+.58,.38,.38,.13,brass,0,0,pi/4);
        glow(bx,6.02,z+.66,.235,.235,.04,red,1.22,0,0,pi/4);
      }
      glow(mid,5.48,z,5.58,.071,1.2,red,1.64);
      roof(mid,7.15,z,7.7,4.4,1.73,.38,hero);
      for(const i of [-1,0,1]) {
        const lx=mid+i*1.27;
        beam(lx,5.47,z+.49,lx,5.05,z+.49,.039,iron);
        lamp(lx,4.61,z+.49,.454);
        flare(lx,5.34,z+.96,4.21,red,.28);
      }
      if(hero){
        sign(xo,3.55,z+.48,1.05,3.85,0,s<0?'KOWLOON':'NIGHT',s<0?ice:red,0);
        flare(xo,3.55,z+.62,6.8,s<0?ice:red,.16);
        flare(x,6.18,z+.81,5.7,red,.26);
        for(const d of [-1,1]) {
          const edge=x+d*.41;
          glow(edge,3.7,z+.29,.044,4.68,.037,red,.68);
          for(const y of [1.47,5.98])box(edge,y,z+.33,.14,.14,.07,brass,0,0,pi/4);
        }
        for(let i=0;i<7;i++){
          const a=i/7,b=(i+1)/7;
          const curve=f=>[C+s*f*5.3,7.53-2.4*Math.pow(f,3.35)];
          for(const dz of [-.44,.44]){
            const [ax,ay]=curve(a), [bx,by]=curve(b);
            beam(ax,ay,z+dz,bx,by,z+dz,.31,lacquer);
            beam(ax,ay-.13,z+dz+.12,bx,by-.13,z+dz+.12,.053,red,1.79);
          }
        }
      }
    }
    box(C,7.64,z,12.46,.43,1.52,lacquer);
    box(C,8.52,z,11.28,1.71,1.17,oxblood);
    box(C,9.67,z,13.32,.61,1.7,lacquer);
    for (let i=-9;i<=9;i++) {
      const x=C+i*.62;
      box(x,9.57,z,.24,.44,2.55,jade);
      glow(x,9.55,z+1.29,.145,.23,.048,gold,1.01);
      if (!hero && Math.abs(i)>3 && Math.abs(i)<8) {
        box(x,8.55,z,.39,.86,1.39,brass,0,0,.49);
        glow(x,8.55,z+.72,.22,.55,.04,red,1.26,0,0,.49);
      }
    }
    for (const y of [7.41,7.89,9.27,9.94])
      glow(C,y,z,12.14,.054,1.64,y===7.89?0x9c0a1d:red,1.51);
    for (const s of [-1,1]) {
      box(C,8.59,z+s*.95,5.23,2.32,.34,brass);
      if(!hero)sign(C,8.59,z+s*1.18,5.02,2.12,s>0?0:pi,'KOWLOON',gold,0);
      else ctx.paint?.(C,8.56,z+s*1.13,0xff3e0a,4.4,.28);
      for (const i of [-1,1]) {
        beam(C+3.82*i,7.43,z+s*.81,C+3.82*i,6.84,z+s*.81,.05,brass);
        lamp(C+3.82*i,6.56,z+s*.81,.47);
      }
    }
    roof(C,10.06,z,14.92,5.17,2.75,.64,hero);
    for (const side of [-1,1]) {
      flare(C+side*2.28,8.44,z+1.49,9,red,.21);
      flare(C+side*4.52,9.64,z+1.67,8,red,.22);
    }
  }
  gate(-16.65,true);
  gate(-111,false);

  // Enclosed galleries, overhanging shops and set-back upper tiers.
  const names=['KOWLOON','GATE','TEA','NIGHT','NEON','TECH','KOI','LUCK','MEDS','DINER','FLORA','CHAI'];
  const inks=[red,gold,ice,plum,0xff5123,0x2beed5];
  function pagoda(x,z,size,levels) {
    const base=12;
    if(z>-64){
      for(let k=0;k<levels;k++){
        const y=base+k*6.33+2.3;
        const front=(size-k*1.8)*.5;
        ctx.paint(x,y,z+front,0xff3911,11,1.72);
        ctx.paint(x+front,y,z,0xff173e,12,1.14);
      }
      if(x<128){
        ctx.paint(x+12,24,z+12,0x19f0ff,16,1.36);
        sign(x+7.81,23.68,z+8.51,1.94,16.68,.74,'DRAGON',0xff771a,0);
        for(let i=0;i<6;i++){
          const y=15.6+3.09*i;
          beam(x+4.18,y,z+4.18,x+7.8,y,z+8.51,.183,iron);
          flare(x+7.84,y,z+8.65,5.15,plum,.228);
        }
      }
    }
    box(x,base/2,z,size-3,base,size-3,wood);
    for(let i=0;i<levels;i++){
      const w=size-i*1.8, y=base+i*6.33;
      const top=i===levels-1;
        ctx.obstacle(x,z,y,y+4.51,w-5.16,w-5.16);
        ctx.obstacle(x,z,y+4.53,y+(top?7.8:6.32),w-1.36,w-1.36);
      box(x,y+2.28,z,w-5.2,4.75,w-5.2,i%2?slate:wood);
      box(x,y+.24,z,w-1.8,.53,w-1.8,iron);
      glow(x,y+.03,z,w-1.72,.07,w-1.72,i%3?red:ice,1.89);
      for(const s of [-1,1]) {
        const wall=s*(w-5.12)*.5, rail=s*(w-2)*.5;
        screen(x+wall,y+2.58,z,w-5.32,2.92,true,i%3===0?.58:0);
        screen(x,y+2.58,z+wall,w-5.32,2.92,false,i%3===0?.58:0);
        box(x+rail,y+1.52,z,.13,.17,w-1.9,lacquer);
        box(x,y+1.52,z+rail,w-2.13,.17,.13,lacquer);
        for(let j=-3;j<=3;j++) {
          const off=j*(w-2)/6;
          box(x+rail,y+1.09,z+off,.16,1.28,.16,wood);
          if(Math.abs(j)!==3)box(x+off,y+1.09,z+rail,.16,1.28,.16,wood);
          if(j%2!==0){
            columns.push([x+rail,y+2.36,z+off,.19,4.37]);
            if(Math.abs(j)!==3)columns.push([x+off,y+2.36,z+rail,.19,4.37]);
          }
        }
      }
      if(z>-64)market.veranda(x,z,y,w,i,lamp);
      roof(x,y+4.34,z,w+1.12,w+1.12,top?4.72:2.63,i%2?.46:.06,top);
      if(top) {
        columns.push([x,y+10.29,z,.38,3.22]);
        for(let k=0;k<4;k++){
          const cap=2.4-k*.46;
          box(x,y+9.24+k*.67,z,cap,.28,cap,brass,pi/4);
        }
        glow(x,y+11.9,z,.31,.32,.31,red,4.71);
        flare(x,y+11.9,z,3.2,red,.54);
      }
    }
  }
  for(const s of [-1,1]) for (let j=0;j<2;j++){
    const z=-32.8-63*j;
    pagoda(C+s*(s===-1?26:27.2),z+(s===-1?-4.8:4),21,j===0?(s===-1?5:3):(s===1?6:3));
    // Stepped, inhabited blocks behind the shops.
    for (let k=0;k<3;k++) {
      const dz=z+12-12*k, floors=4+Math.floor(random()*5);
      // Leave the pagoda's upper galleries clear where the back row abuts it.
      const width=k===(s===-1?0:2)?24:9.4, outside=C+s*(47.5-width/2);
      box(outside,2.11*floors,dz,width,4.22*floors,11.93,slate);
      ctx.obstacle(outside,dz,0,4.22*floors,width,11.93);
      for (let f=1;f<floors;f++){
        const y=f*4.22;
        for(const d of [-1,1]) {
          screen(outside,y+1.87,dz+d*6.01,width-.06,2.64,false,(k+f)%3===0?.73:.14,.83);
          screen(outside+d*(width/2+.07),y+1.87,dz,11.6,2.56,true,.69,.65);
        }
        box(outside,y,dz,width+.67,.42,11.984,iron);
      }
      const py=4.22*floors;
      box(outside,py+1.13,dz,Math.min(width,11),2.26,8,iron);
      for(let p=-1;p<=1;p++)box(outside+p*3,py+2.51,dz,2.5,.66,2.5,slate);
      if(j===0)market.rooftop(outside,dz,width,py,steam);
    }
    for(let k=0;k<4;k++) {
      const dz=z+13.5-9*k, front=C+s*(11.9+random()*.61);
      const h=2+(k+j+(s===1?1:0))%3, ink=inks[(k+j*3+(s===1?0:1))%6];
      const depth=k===(s===-1?0:3)?11.7:6.7;
      box(front+depth*.5*s,h*2.11-.065,dz,depth,h*4.22+.13,8.96,wood);
      // The short ends are exposed where the roof heights step down.
      for(const end of [-1,1]){
        const zh=dz+end*4.513;
        const ax=front+depth*.5*s;
        for(let floor=k===0&&end===1?1:2;floor<h;floor++){
          const py=floor*4.22;
          screen(ax,py+1.89,zh,depth-.68,2.95,false,k%2?.41:.13,.97);
          box(ax,py+.012,zh,depth+.22,end>0?.27:.193,.44,jade);
          if(j===0)market.windowDeck(ax,zh,depth,py,end,lamp);
        }
      }
      for(let i=0;i<h;i++){
        const y=i*4.22;
        screen(front-.05*s,y+1.83,dz,8.78,3.17,true,k%2?.07:.28,i===0?1.8:.92);
        for (let n=-2;n<=2;n++) {
          box(front-.14*s,y+1.86,dz+n*2.19,.32,3.73,.23,n%2?wood:oxblood);
        }
        box(front-.54*s,y+3.54,dz,1.48,.41,8.986,wood);
        glow(front-1.32*s,y+3.53,dz,.067,.076,8.85,i===0?ink:red,1.15);
        if(i===0 || i===h-1)roof(front+(depth/2-.82)*s,y+3.77,dz,depth+2.12,9.27,i===0?1.36:2.19,i===0?.72:.19);
        else{
          box(front-.67*s,y+.07,dz,1.48,.29,8.986,slate);
          box(front-1.32*s,y+1.2,dz,.1,.091,8.96,brass);
          for(let n=-2;n<=2;n++)box(front-1.32*s,y+.64,dz+n*2.19,.074,1.14,.09,brass);
        }
      }
      // Ground-level serving hatch, worktop, shutters and projecting blade signs.
      box(front-.36*s,.5,dz,1.02,1.08,7.66,jade);
      box(front-.46*s,1.07,dz,1.28,.09,7.84,brass);
      sign(front-.35*s,2.81,dz,5.46,.92,-s*pi/2,names[(k+3*j+(s===1?7:0))%12],ink,1);
      const sy=6.66+random()*2.19;
      for(const y of [sy-1.7,sy+1.7])box(front-1.31*s,y,dz+2.9,2.68,.14,.14,iron);
      sign(front-2.28*s,sy,dz+2.9,1.42,4.16,0,names[(k+4*j+(s===1?3:0))%12],ink,0);
      for(const n of [-1,1]) lamp(front-1.32*s,2.76,dz+3.16*n,.387,n===1&&k===1);
      if(k%2===0){
        const vx=front-1.83*s;
        box(vx,.157,dz,1.25,.32,1.25,slate);
        for(let q=-3;q<=3;q++)box(vx,.334,dz+.14*q,1.14,.044,.058,iron);
        steam.push([vx,.38,dz]);
      }
    }
    const entry=C+s*14.58;
    sign(entry,7.8,z+18.78,2.04,6.21,0,names[(j+(s===1?4:1))],s===1?red:ice,0);
    box(entry+4.68*s,1.77,z+18.38,12.84,3.54,.76,wood);
    screen(entry+4.68*s,1.8,z+18.79,12.66,3.18,false,s===1?.05:.67,.8);
    box(entry+4.68*s,3.66,z+18.81,12.95,.32,2.07,lacquer);
    glow(entry+4.68*s,3.61,z+19.86,12.82,.081,.087,s===1?red:ice,1.04);
    for(let n=0;n<3;n++){
      const x=entry+s*(n*1.05-1.07);
      lamp(x,2.88,z+19.61,.421);
      flare(x,3.24,z+19.94,3.94,red,.19);
    }
  }

  function wire(ax,ay,az,bx,by,bz,sag,count=0,r=.33) {
    const p=u=>[ax+(bx-ax)*u,ay+(by-ay)*u-sag*4*u*(1-u),az+(bz-az)*u];
    for(let i=0;i<14;i++)beam(...p(i/14),...p((i+1)/14),.042,iron);
    for(let i=0;i<count;i++) {
      const [x,y,z]=p((i+.5)/count);
      lamp(x,y-r*1.35,z,r,count>9&&i%9===4);
    }
  }
  for (const s of [-1,1]){
    const hook=C+13.1*s;
    beam(hook,8.02,-10.36,hook,8.02,-15.41,.13,brass);
    beam(hook,8.02,-10.36,hook,10.26,-14.5,.086,iron);
    beam(hook,8.02,-10.36,hook,7.55,-10.36,.083,brass);
    lamp(hook,7.15,-10.36,.48);
    wire(hook,8.02,-10.36,C+5.3*s,7.55,-16.65,1.08,7,.39);
    wire(C+12*s,5.92,-15.8,C+11*s,6.78,-50.68,.66,15,.338);
    wire(C+10*s,10.95,-18.34,C+13*s,19.78,-46.13,3.13);
    // Service bundles slope down from the upper tenements to the ends of the eaves.
    const mast=C+s*17.42;
    box(mast,14.76,-16.5,.177,14.77,.177,iron);
    beam(mast,14.97,-16.5,mast,14.97,-14.89,.14,iron);
    beam(mast,19.74,-16.5,C+20.85*s,19.74,-15.98,.13,iron);
    beam(mast,17.28,-16.5,C+20.85*s,19.74,-15.98,.076,iron);
    const tie=s<0?[C-23.61,21.24,-16.87]:[C+18.47,18.09,-18.49];
    beam(...tie,tie[0],8,tie[2],.141,iron);
    beam(...tie,mast,18,-16.5,.115,iron);
    beam(C+8.75*s,8.98,-20.63,C+12.87*s,7.08,-20.63,.109,iron);
    beam(C+8.25*s,9.93,-27.51,C+13.29*s,8.64,-27.51,.099,iron);
    for (const sag of [.69,.85,1.42]){
      wire(C+17.42*s,14.97,-14.89,C+8.75*s,8.98,-20.63,sag);
      wire(C+20.85*s,19.74,-15.98,C+8.25*s,9.93,-27.51,sag*1.78);
    }
    wire(C+12.46*s,11.5,-16.02,hook,8.02,-10.36,1.84);
    wire(C+12.46*s,11.5,-16.02,hook,8.02,-10.36,1.59);
    wire(C+13.49*s,9.42,-15.01,C+9.08*s,8.36,-16.58,1.09);
  }
  for (const sag of [4.25,4.48,5.14])
    wire(C-23.61,21.24,-16.87,C+18.47,18.09,-18.49,sag);
  for(const z of [-27,-35,-47,-80,-96]){
    wire(C-11.3,7,z,C+11.3,8.4,z-4.21,1.67,12,.374);
    wire(C-12.28,11.51,z-1.2,C+12.64,10.27,z+2,2.1);
    wire(C-12.28,11.51,z-1.2,C+12.64,10.27,z+2,1.62);
  }
  // Elevated plank paths pass between the galleries, with suspended cables below.
  for(const [y,z] of [[8.53,-43],[12.7,-82],[8.53,-98]]) {
    for(const j of [-1,1]){
      const a=C+10.45*j;
      sign(a,y+2.46,z+2.15,1.07,4.6,-j*pi/2,'TEA',j===1?ice:plum,0);
      beam(a,y-.12,z+1.83,a,y+4.94,z+1.83,.164,wood);
      for(const b of [.49,4.6])beam(a,y+b,z+1.54,a+2*j,y+b,z+1.54,.14,brass);
      for(let i=0;i<3;i++)lamp(a-.2*j,y+1.23+1.04*i,z-1.52,.398,i===1);
      ctx.paint(a,y+1.73,z-1.36,0xff293e,7.3,1.12);
    }
    ctx.obstacle(C,z,y-.36,y+.07,24,3.68);
    box(C,y-.18,z,24,.31,3.52,iron);
    for(let q=-32;q<=32;q++)box(C+q*.362,y,z,.343,.13,3.68,q%3?wood:0x5a3733);
    for(const s of [-1,1]) {
      const rail=z+s*1.68;
      for(let i=-6;i<=6;i++)box(C+i*1.92,y+.48,rail,.17,1.56,.17,wood);
      for(const dy of [.5,1.08])box(C,y+dy,rail,23.87,.11,.1,wood);
      glow(C,y-.21,rail+s*.12,23.89,.052,.04,red,1.86);
      wire(C-11,y-.23,rail,C+11,y-.23,rail,1.34);
      for(const d of [-1,1])beam(C+7.32*d,y-.28,rail,C+11.67*d,y-3.7,rail,.31,wood);
    }
    sign(C,y+.52,z+1.92,4.55,1.51,0,'NIGHT',plum,0);
  }
  for (const [data,shader] of [[roofs,roofFragment],[screens,screenFragment]])
    group.add(new THREE.Mesh(data.geometry(),courtyardMaterial(shader)));

  const matrix = new THREE.Matrix4();
  const poleMat=new THREE.MeshStandardMaterial({color:lacquer,roughness:.36,metalness:.41,emissive:0x23020a});
  poleMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 lacquerUv;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lacquerUv=uv;
    `);
    shader.fragmentShader='varying vec2 lacquerUv;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float rise=lacquerUv.y;
      float wear=sin(237.*lacquerUv.x+6.4*rise+sin(17.1*rise));
      float b=fract(sin(dot(floor(lacquerUv*vec2(218.,640.)),vec2(32.,7.1)))*881.7);
      diffuseColor.rgb*=.52+.18*wear+.44*b;
      diffuseColor.rgb*=.29+.71*smoothstep(.04,.32,rise)*(1.-smoothstep(.82,.99,rise));
    `);
  };
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,16,1,true),poleMat,columns.length);
  columns.forEach(([x,y,z,r,h],i)=>poles.setMatrixAt(i,matrix.makeScale(r,h,r).setPosition(x,y,z)));
  group.add(poles);
  const marketTick=market.finish(steam);
  const lampTier=addLanterns(group,clock,lamps);
  addSteam(group,clock,steam);
  addDragon(group,clock);
  return (time,camera)=>{
    clock.value=time;
    const p=camera.position;
    marketTick(p);
    const distanceSq=(p.x-C)**2+(p.y-22)**2+(p.z+64)**2;
    group.visible=distanceSq<520*520;
    lampTier(distanceSq<113*113);
  };
}

function addLanterns(group,clock,lamps) {
  // A lathed paper body, crimped brass caps and silk tassel share one profile.
  const section=[[.111,-2.09],[.073,-1.59],[.102,-1.51],[.079,-1.43],[.031,-1.27],
    [.29,-1.21],[.31,-1.03],[.69,-.83],[.94,-.49],[1,0],[.94,.49],[.69,.83],
    [.31,1.03],[.31,1.21],[.047,1.24],[.047,1.43]];
  const geo = new THREE.LatheGeometry(section.map(v=>new THREE.Vector2(...v)),12);
  const material = new THREE.ShaderMaterial({
    fog:true,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),clock},
    vertexShader:`
      #include <fog_pars_vertex>
      uniform float clock;
      varying vec3 vData;
      varying float vHeat;
      void main(){
        vec3 p=position;
        float pulse=clock*1.69+instanceMatrix[3].x*.39+instanceMatrix[3].z*.36;
        p.x+=(1.4-p.y)*sin(pulse)*.057+max(0.,-p.y-1.35)*sin(3.6*clock+pulse)*.139;
        p.y+=min(0.,p.y+1.84)*.17*sin(62.832*uv.x);
        vData=vec3(uv.x,position.y,sin(pulse*.82));
        vHeat=instanceColor.r;
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 vData;
      varying float vHeat;
      void main(){
        float u=vData.x,h=vData.y;
        // The paper transmits more light between the ribs. Filter the ribs at
        // distance so small lamps stay crimson instead of flickering orange.
        float ridge=.5+.5*cos(h*34.1+.28*sin(u*18.8495));
        float rib=mix(pow(ridge,2.84),.31,smoothstep(.055,.16,fwidth(h)));
        float fiber=fract(sin(dot(floor(vec2(u*253.,h*82.)),vec2(14.27,32.71)))*18081.63);
        float folds=(1.-.74*rib)*(.86+.08*cos(u*75.3982)+.12*fiber);
        float light=folds*max(0.,1.-.83*h*h)*(1.21+.16*vData.z);
        vec3 paper=mix(vec3(1.,.003,.012),vec3(1.,.19,.004),vHeat);
        vec3 col=paper*(.044+light)+vec3(.14,.038,.003)*pow(max(0.,1.-h*h),4.)*folds;
        if(abs(h)>.92&&abs(h)<.983)col=vec3(.35,.09,.006);
        if(abs(h)>1.0)col=abs(h)<1.18?vec3(.15,.033,.005):vec3(.041,.006,.006);
        if(h< -1.45)col=h< -1.57?vec3(.39,.008,.006)*(.64+.32*sin(u*87.96)):vec3(.52,.17,.021);
        gl_FragColor=vec4(col,1.);
        #include <fog_fragment>
      }`
  });
  const mesh=new THREE.InstancedMesh(geo,material,lamps.length);
  const matrix=new THREE.Matrix4(), tint=new THREE.Color();
  lamps.forEach(([x,y,z,r,warm],i)=>{
    const stretch=1+.12*Math.sin(i*2.39);
    mesh.setMatrixAt(i,matrix.makeScale(r*.97,r*stretch,r*.97).setPosition(x,y+(1-stretch)*r*1.35,z));
    mesh.setColorAt(i,tint.setRGB(warm?1:0,0,0));
  });
  group.add(mesh);
  // Beyond sign-reading distance a coarse paper silhouette is enough.
  const distant=new THREE.LatheGeometry([section[6],section[7],section[9],section[11],section[12]]
    .map(v=>new THREE.Vector2(...v)),6);
  mesh.computeBoundingSphere();
  return close=>{mesh.geometry=close?geo:distant;};
}

function addSteam(group,clock,vents) {
  const material=new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,uniforms:{clock},
    vertexShader:`
      uniform float clock;
      varying vec2 vP;
      varying vec3 vTint;
      void main(){
        float seed=float(gl_InstanceID);
        float phase=fract(seed*.61803+clock*.22);
        vec3 p=instanceMatrix[3].xyz;
        p.y+=phase*4.2;
        p.x+=phase*(.68*sin(seed*13.+clock*.83)+.41);
        p.z+=phase*.81*sin(seed*7.);
        vec4 view=modelViewMatrix*vec4(p,1.);
        view.xy+=position.xy*(.5+phase*3.43);
        gl_Position=projectionMatrix*view;
        vP=uv*2.-1.;
        vTint=mix(vec3(.24,.49,.64),vec3(1.,.25,.18),.47+.4*sin(p.z));
        vTint*=.071*sin(phase*3.14159)*(1.-smoothstep(44.,143.,-view.z));
      }`,
    fragmentShader:`
      varying vec2 vP;
      varying vec3 vTint;
      void main(){
        float w=max(0.,1.-dot(vP,vP));
        gl_FragColor=vec4(vTint*w*w,1.);
      }`
  });
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(),material,vents.length*9);
  const matrix=new THREE.Matrix4();
  vents.forEach((p,i)=>{
    for(let k=0;k<9;k++)mesh.setMatrixAt(i*9+k,matrix.makeTranslation(...p));
  });
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius+=6;
  group.add(mesh);
}

// A luminous ribbon of scales spirals round the western pagoda. The spine, muzzle,
// antlers and whiskers all deform in world space so they never drift apart.
function addDragon(group,clock) {
  const model=surface(), V=THREE.Vector3;
  const body=[.003,.53,1.], crest=[1.,.017,.29], pearl=[.086,.89,.85];
  function tube(points,r0,r1,light,n=13,segments=7) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new V(...p)));
    const path=curve.getSpacedPoints(n), frame=curve.computeFrenetFrames(n,false);
    model.grid(n,segments,(t,a)=>{
      const i=Math.round(t*n),r=r0+(r1-r0)*t;
      const p=path[i].clone().addScaledVector(frame.normals[i],Math.sin(tau*a)*r)
        .addScaledVector(frame.binormals[i],Math.cos(tau*a)*r);
      return [p.x,p.y,p.z,n===190?t*203:t,a,...light];
    });
    return curve;
  }
  function pearlAt([x,y,z],rx,ry,rz,light){
    model.grid(14,8,(t,a)=>{
      const lat=pi*(a-.5);
      return [x+rx*Math.cos(t*tau)*Math.cos(lat),y+ry*Math.sin(lat),
        z+rz*Math.sin(t*tau)*Math.cos(lat),t,a,...light];
    });
  }
  const spine=tube([[123.4,31,-37],[120.5,28.7,-36],[116.6,28.4,-34],
    [111,34,-30],[106,36.1,-26.5],[98,32,-25.7],[92.6,28.3,-27.3],[92.4,24.6,-37.4],
    [96,22,-50.3],[112,21.6,-49.5],[119.8,18.1,-38],[119.8,15.1,-29.1],
    [118.7,12.7,-24.25],[120.7,11.1,-22.2],[122.5,13.4,-23]],1.32,.07,body,190,14);
  const dorsal=spine.getSpacedPoints(52);
  for(let i=1;i<dorsal.length-1;i++){
    const p=dorsal[i],d=dorsal[i+1].clone().sub(p).normalize(),r=1.32-1.25*i/52;
    const foot=p.clone().add(new V(0,r*.85,0)),tip=foot.clone().addScaledVector(d,r*.89);
    tip.y+=r*1.34;
    tube([foot.toArray(),tip.toArray()],r*.37,.021,i%2?pearl:crest,2,5);
    if(i<26&&i%2===1)for(const s of [-1,1]){
      const flank=p.clone().add(new V(d.z*.81*s,.24,-d.x*.81*s).multiplyScalar(r));
      const spur=flank.clone().add(new V(d.z*.58*s,.49,-d.x*.58*s).multiplyScalar(r)).addScaledVector(d,r*1.16);
      tube([flank.toArray(),spur.toArray()],.21*r,.019,crest,3,5);
    }
  }
  pearlAt([123.4,31,-37],1.82,1.5,1.21,body);
  tube([[123,31.4,-37],[124.7,31.28,-36.9],[126.26,30.81,-36.5],[127,31.2,-36.4]],.84,.53,body);
  tube([[123.15,30.28,-37],[124.2,29.61,-36.95],[126.76,29.57,-36.44]],.58,.18,pearl);
  tube([[124.77,29.81,-36.91],[126.13,29.76,-36.53],[126.82,29.99,-36.37]],.13,.058,crest,10,6);
  pearlAt([127.28,31.15,-36.38],.41,.36,.5,body);
  for(const s of [-1,1]){
    const z=-37+s;
    pearlAt([124.08,31.59,z],.38,.28,.21,crest);
    pearlAt([124.15,31.68,z+.15*s],.23,.16,.12,[1.4,.38,.013]);
    pearlAt([124.18,31.71,z+.29*s],.079,.118,.044,pearl);
    pearlAt([127.28,31.37,-36.38+s*.3],.145,.11,.119,crest);
    tube([[126.7,31.61,-36.42+s*.28],[126.29,31.68,z+.24],[125.29,31.73,z+.17]],
      .095,.047,pearl,8);
    tube([[124.85,31.97,z],[123.53,32.41,z],[121.47,32.32,z+.43*s]],.135,.048,pearl);
    tube([[123.1,32.07,z],[122,33.59,z+.25*s],[121.3,34.36,z+.84*s],[119.74,35.27,z+.77*s]],.27,.025,pearl);
    tube([[121.35,34.3,z+.84*s],[121.58,35.54,z+.65*s]],.136,.01,pearl,4);
    tube([[122.23,33.23,z+.19*s],[121.68,33.64,z+.21*s],[120.08,33.87,z+.67*s]],.119,.018,pearl,7);
    tube([[124.03,31.39,z],[124.91,31.28,z-.11*s],[126.5,31.12,z+.23-.41*s]],
      .103,.032,crest,9);
    tube([[125.32,30.09,z+.1],[125.55,29.28,z+.22],[125.13,28.55,z+.31],[123.49,27.92,z+.21]],
      .103,.014,crest,10,5);
    tube([[126.75,31.34,z*.99],[127.59,31.22,z+1.2*s],[126.28,30.16,z+1.96*s],
      [124.29,29.12,z+2.41*s],[123.41,27.71,z+1.76*s],[124.38,27.17,z+1.17*s]],.068,.02,pearl,30,5);
    for(let i=0;i<6;i++){
      const y=32.42-.48*i;
      tube([[122.87,y,z],[120.74,y+.24,z+.51*s],[119.54,y+.99-i*.33,z+1.18*s]],
        .38,.019,i%2?crest:body,8,5);
    }
    for(const x of [125,126.28])tube([[x,30.8,z+.24-.65*s],[x+.08,30.01,z+.25-.65*s]],.155,.016,pearl,2,5);
  }
  const material=new THREE.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexColors:true,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float clock;
      varying vec3 vTint,vP,vN;
      varying vec2 scaleUV;
      void main(){
        vec3 p=position;
        float reach=smoothstep(112.,123.,p.x)*smoothstep(22.,28.,p.y);
        p.z+=6.8*reach;
        p.x-=1.43*reach;
        float sway=clock*1.13+p.x*.24+p.z*.14;
        p.y+=.73*sin(sway)+.17*cos(sway*2.);
        p.z+=.49*cos(sway);
        float glitch=step(.961,sin(clock*1.71))*step(.67,sin(p.y*7.+clock*11.));
        p.x+=glitch*.32*sin(p.y*132.+clock*15.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        vN=normal; vTint=color; vP=p;scaleUV=uv;
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec3 vTint,vP,vN;
      varying vec2 scaleUV;
      void main(){
        vec3 view=cameraPosition-vP;
        float edge=pow(max(0.,1.-abs(dot(normalize(view),normalize(vN)))),2.24);
        float lines=.8+.19*sin(vP.y*33.-clock*6.32)*(1.-smoothstep(.04,.14,fwidth(vP.y)));
        float pulse=pow(max(0.,sin(vP.y*.86-clock*2.)),14.);
        float fade=1.-smoothstep(68.,260.,length(view));
        vec3 c=vTint*(.101+edge*.97+pulse*.145);
        float scaleBlur=smoothstep(.11,.57,fwidth(scaleUV.x));
        if(scaleUV.x>1.){
          vec2 p=vec2(scaleUV.x,scaleUV.y*19.);
          p.y+=.5*mod(floor(p.x),2.);
          float arc=length(fract(p)-vec2(.04,.5));
          float cell=mix(1.-smoothstep(.028,.247,abs(arc-.69)),.31,scaleBlur);
          float ridge=pow(abs(sin(scaleUV.y*6.283)),6.);
          float wave=.5+.5*sin(vP.x*.3-vP.y*.46-clock*1.35);
          c+=mix(vec3(.002,.26,.66),vec3(.9,.002,.178),ridge*.56+.42*wave)*(.088+cell*.64);
        }
        gl_FragColor=vec4(c*lines*fade,1.);
      }`
  });
  group.add(new THREE.Mesh(model.geometry(),material));
}

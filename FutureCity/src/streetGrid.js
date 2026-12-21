// Walkable-looking sign maintenance platforms, junction boxes and overhead lines.
// All pieces feed the spatial batched PBR/illuminated instance buffers.
const steel=0x425362,iron=0x192634,alum=0x8192a2,black=0x0b131c,warm=0xffc07a,ice=0x78e6ff;
export function hardware(ctx,x,y,z,w,h,yaw) {
  const {box,beam,glow,flare}=ctx;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const p=(u,v,d)=>[x+u*c+d*s,y+v,z-u*s+d*c];
  const plate=(u,v,d,W,H,D,col,power=0)=>power?glow(...p(u,v,d),W,H,D,col,power,yaw):box(...p(u,v,d),W,H,D,col,yaw);
  for(const side of [-1,1]){
    const u=side*(w*.5+.35),t=side*(h*.5+.3);
    plate(0,t,-.35,w+1,.54,1.7,iron);
    plate(0,t+.24,.49,w+.9,.086,.18,alum);
    plate(u,0,-.32,.37,h+.65,1.4,steel);
    plate(u,0,.41,.084,h+.58,.073,alum);
    plate(u+side*.4,0,-.76,.11,h+.3,.12,alum);
    const n=Math.floor(h/1.98);
    for(let j=0;j<n;j++){
      const v=-h*.5+h*j/n;
      beam(...p(u,v,-.32),...p(u+side*.44,v+h/n,-.78),.114,steel);
      plate(u+side*.22,v,-.58,.62,.18,1.4,iron);
      if(j%4===1){
        plate(u,v+.61,.48,.24,1.15,.11,black);
        plate(u,v+.61,.56,.096,.79,.068,ice,1.83);
      }
    }
    for(let i=0;i<6;i++)plate((i-2.5)*w/6,t,-1.06,.43,.73,1.98,iron);
    plate(u,h/2+1.3,-.38,.131,2.71,.131,steel);
    plate(u,h/2+2.69,-.38,.19,.23,.19,0xff263f,3.59);
    flare(...p(u,h/2+2.69,-.16),2.54,0xff193b,.63);
  }
  const v=-h*.5-.53;
  plate(0,v,.28,w+1.7,.25,2.4,steel);
  plate(0,v+.97,1.4,w+1.6,.063,.063,alum);
  for(let i=0;i<=10;i++){
    const a=(i/10-.5)*(w+1.52);
    plate(a,v+.53,1.4,.075,1.01,.075,steel);
    beam(...p(a,v,1.28),...p(a,v-1.21,-1.65),.15,iron);
  }
  for(let i=0;i<4;i++){
    const u=(i-1.5)*w*.25;
    plate(u,v-.18,1.29,.68,.072,.22,warm,2.93);
    flare(...p(u,v-.25,1.45),1.95,warm,.33);
  }
}

export function grid(ctx){
  const {sign,box,beam,glow,flare,paint}=ctx;
  for(const [x,y,w,h,t,col,st] of [
    [-39.4,29.4,4.34,21.7,'FUTURE',0xff3851,1],[-39.4,15.94,4.3,2.7,'2186',warm,2],
    [-27.2,10.7,16.43,2.5,'SKY LOOP   /   L2    ↗',0x64c3ff,0],
    [19.48,26,4.08,18.64,'STAR INN',0xff8d2b,0],[26.9,12.27,13.5,3.65,'N O V A    T E L',0x69d6ff,2],
    [42.55,22,3.93,16.42,'YAMATO',0xff2861,0],
    [-41.4,73,4.02,23,'CINEMA',0x57d3ff,0],[-18.94,68,2.6,11.63,'DANCE',0xffb74c,1],
    [41.28,68,3.55,19.87,'AIRLINK',0xff485b,0],[27.5,49.3,13.8,3.7,'NIGHT  LINE',0x44ffdd,0],
    [-27.58,52,12.98,4.59,'DIGITAL CITY',0xfbb368,2]
  ]){
    sign(x,y,-13.94,w,h,0,t,col,st);
    for(const side of [-1,1]){
      box(x+side*(w*.5+.19),y,-14.68,.2,h+.53,1.14,iron);
      for(let i=-1;i<=1;i++){
        const yy=y+i*h*.44;
        if(side===1)box(x,yy,-15,w+.88,.15,2.03,steel);
        if(h>10)glow(x+side*(w*.5+.19),yy,-13.97,.095,.51,.064,col,2.62);
      }
    }
  }
  // Hanging utility runs have different sags and line spacings. Short bundled
  // droppers and ruby marker lamps give the in-between space an actual scale.
  for(const [z,y,dx,n] of [[14.6,18.3,4.2,3],[-19.3,13.7,-2.6,4],[-42.6,14,3.2,2],[-84,19.3,-3,2]]){
    for(const side of [-1,1]){
      box(side*14.92,y,z+side*dx,2.99,.28,.55,iron);
      beam(side*14,y,z+side*dx,side*16.21,y-2.1,z+side*dx,.14,steel);
      box(side*13.99,y+.38,z+side*dx,.19,1.84,.19,alum);
    }
    for(let j=0;j<n;j++){
      const sag=1.82+j*.64;
      const q=t=>[(t-.5)*28,y+.19*j-sag*4*t*(1-t),z+dx*(t*2-1)+.19*j];
      for(let i=0;i<28;i++){
        beam(...q(i/28),...q((i+1)/28),j===0?.062:.033,black);
        if(j===0&&i%3===1){
          const [x,h,Z]=q(i/28);
          box(x,h-.069,Z,.19,.15,.155,steel);
          glow(x,h-.208,Z,.151,.145,.15,0xff4914,3.68);
          flare(x,h-.24,Z,1.29,0xff4114,.53);
        }
      }
    }
  }
  // Corner service risers, projecting lightboxes and weather-proof conduits.
  for(const s of [-1,1]){
    const x=s*15.26;
    for(const start of [-46,17.1]){
      for(let i=0;i<4;i++){
        const z=start+1+.23*i;
        box(x+i*s*.133,21,z,.17,26,.151,i===1?alum:steel);
        for(let k=0;k<9;k++)box(x+i*s*.133,9.45+k*3,z,.236,.12,.218,iron);
      }
      for(let a=0;a<3;a++){
        const z=start+a*6.1+.2,yy=8.88+a*1.61;
        box(s*14.07,yy,z,4.15,.12,.21,steel);
        beam(s*12.63,yy,z,s*15.7,yy+1.56,z,.12,iron);
        const col=[0xff782b,0x4ecef1,0xff3f5c][a];
        if(a===1&&s===1&&start>0)continue;
        const text=(s===1?['TEA','EAST','WEST']:['FILM','STAGE','GRAND'])[a];
        sign(s*13.16,yy-1.91,z+.15,1.39,3.75,0,text,col,a===2?1:0);
        sign(s*13.16,yy-1.91,z-.28,1.39,3.75,Math.PI,text,col,0);
        paint(s*13,yy-1.87,z,col,5,.26);
      }
    }
  }
}

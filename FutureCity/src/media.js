import * as T from 'three';
import {rng,canvas,texture} from './batches.js';
import {hardware,grid} from './streetGrid.js';
import {parcel} from './massing.js';

function portrait(){
  const g=canvas(768,1280),rand=rng(47);
  const grad=(x,y,u,v,...colors)=>{
    const f=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));return f;
  };
  const fill=(d,c)=>{g.fillStyle=c;g.fill(new Path2D(d))};
  function trace(d,c,w=2){g.strokeStyle=c;g.lineWidth=w;g.stroke(new Path2D(d))}
  g.fillStyle=grad(0,0,690,970,'#040725','#2c0d58','#fa157f','#63006e','#110934');
  g.fillRect(0,0,768,1280);
  for(let k=0;k<110;k++){
    const x=rand()*768,y=rand()*960;g.fillStyle=k%2?'#fc72cf43':'#b95eff71';g.fillRect(x,y,2+rand()*100,1+rand()*2);
    if(k<15)trace('M'+x+' '+y+'v60 l35 35 v150','#ff7ba77f',1.8);
  }
  g.beginPath();g.arc(375,480,337,0,Math.PI*2);g.strokeStyle='#fa94ef';g.lineWidth=9;g.stroke();
  // Hand-drawn synthetic profile, ink lines, conductor traces and ion-lit hair.
  const neck='M191 832Q314 761 282 492L501 610 Q401 842 657 941L764 1090H0V927Z';
  fill(neck,grad(269,690,532,843,'#2c0b6b','#a51499','#101145','#ff65d6'));
  const skin='M312 136C540 63 644 248 605 396Q590 427 655 494Q663 509 607 521L616 548L603 562L606 582L590 598Q588 663 552 673Q505 685 384 633Q299 579 228 426Z';
  fill(skin,grad(338,490,628,430,'#100c4e','#53239c','#d3358a','#ffa1cd','#76f5ff'));
  g.save();g.clip(new Path2D(skin));
  function contour(x,y,w,h,a,col) {
    g.save();g.translate(x,y);g.rotate(a);g.scale(w,h);
    const sh=g.createRadialGradient(0,0,0,0,0,1);
    sh.addColorStop(0,col);sh.addColorStop(1,col.slice(0,7)+'00');
    g.fillStyle=sh;g.fillRect(-1,-1,2,2);g.restore();
  }
  contour(548,364,126,96,0,'#1d075fe7');
  contour(551,267,105,88,-.22,'#98fcffcd');
  contour(592,384,15,112,-.34,'#b5ffffe8');
  contour(519,439,97,34,-.14,'#ffdaffc6');
  contour(405,538,125,88,.35,'#0b226dc8');
  contour(524,602,96,64,.28,'#681366d9');
  contour(588,612,64,33,-.1,'#f8d9ffd9');
  contour(590,515,32,22,0,'#4a094eeb');
  contour(580,493,36,16,-.27,'#ffcdfaed');
  trace('M369 625L451 602L502 621Q566 652 586 634M466 615L486 588L477 524L524 482L590 468L606 448','#4a105aa6',3);
  trace('M371 630L451 607L502 626Q566 657 586 639M470 615L490 588L481 524L528 482L593 470L609 448','#c0f8ffbe',2);
  trace('M393 359L467 361L508 391L522 419L546 433L585 426M601 502L584 511L595 513','#280749',3);
  for(let i=0;i<10;i++){
    g.fillStyle=i%3?'#260842':'#92ffff';g.fillRect(508+i*6,452-i*.95,4,3);
  }
  g.restore();
  trace(skin,'#ffe6ff',4);
  fill('M428 395 Q479 315 591 378 Q530 389 513 430Z',grad(492,342,520,432,'#1d0557','#84239c','#ff4591'));
  fill('M473 384 Q551 390 585 401 L539 423 Q508 415 473 384','#130841');
  fill('M508 393 L572 401 532 411Z','#5fffff');
  trace('M550 396L545 409M547 402L570 401','#fbf9ff',4);
  trace('M450 337Q501 322 575 361 L519 342Z','#340941',10);
  trace('M577 398L601 391M567 401L596 375M503 402L482 396','#170325',4);
  fill('M550 548L594 539L616 548L602 560L553 554L602 563Q598 585 550 548','#8c0843');
  trace('M572 569L600 568M591 510L601 509','#ffb9df',4);
  fill('M262 701Q35 660 83 357Q140 15 459 90Q643 109 652 331Q546 332 499 215C456 318 375 322 369 523Q351 613 222 738L262 578Z',
    grad(150,185,462,608,'#c2faff','#115aef','#6d16b8','#2b095d','#100a2d'));
  for(let i=0;i<250;i++){
    const j=rand(),x=40+391*j;
    trace('M'+(x*1.08)+' '+(749-202*j)+' Q'+(x-57)+' '+(170-184*j)+' 488 157 Q533 262 '+(618+rand()*87)+' '+(299+rand()*90),
      i%7===0?'#d2dcff90':i%3===0?'#1d035686':'#fb67eb40',rand()*2.4);
  }
  g.save();g.translate(307,459);
  for(let i=0;i<100;i++){
    g.rotate(Math.PI/50);
    g.fillStyle=i%10?'#76baf0':'#ffd4d3';
    g.fillRect(0,84,2.7,i%10?7:15);
    if(i%4===0){g.fillStyle='#fc9fdd';g.fillRect(0,56,3.4,6)}
  }
  g.fillStyle=grad(-51,-34,38,56,'#eff6ff','#815de7','#1a0550','#ff9dea');
  g.beginPath();g.arc(0,0,47,0,Math.PI*2);g.fill();
  for(let i=0;i<12;i++){
    g.rotate(Math.PI/6);g.fillStyle='#140e4b';g.fillRect(-3,26,6,13);
  }
  g.fillStyle='#7bffff';g.beginPath();g.arc(0,0,14,0,Math.PI*2);g.fill();
  g.restore();
  for(let i=0;i<8;i++){
    g.beginPath();g.arc(307,459,107-i*9.7,0,Math.PI*2);
    g.strokeStyle=i===0?'#92eeff':i%3===0?'#f54dbf':'#22054b';g.lineWidth=i===0?6:10;g.stroke();
  }
  for(let i=0;i<5;i++) trace('M313 '+(480+13*i)+'L452 '+(534+10*i)+'L501 '+(491+12*i)+'H541','#7feaff',2);
  trace('M315 561L350 699L475 741M293 565L333 721L462 770','#ff8add',5);
  fill('M0 903L310 721L498 808L461 871L747 987L768 1280H0Z',grad(0,891,191,1062,'#150237','#11348b','#06041e'));
  trace('M36 890L306 738L470 813L436 876L751 1004','#ff67c3',13);
  trace('M24 903L308 751L427 807M403 877L681 998','#8dfaff',5);
  for(let i=0;i<18;i++){
    trace('M'+(44+i*16)+' '+(941-i*8.6)+' l27 40 v32 l-18 19','#5389ea7f',rand()*3.2);
    g.fillStyle='#ef5db7';g.fillRect(41+i*16,935-i*8.6,6,4);
  }
  g.fillStyle='#150527';g.globalAlpha=.46;
  for(let i=0;i<21900;i++)g.fillRect(rand()*768,rand()*1180,1.3,rand()*2.9);
  g.globalAlpha=1;
  g.fillStyle='#fff';g.font='bold 23px Arial';g.fillText('N E U R A L    /    S Y S T E M S                                    09—X',40,51);
  g.font='900 italic 148px Arial';g.fillText('M I R A',37,1093,689);
  g.font='bold 33px Arial';g.fillStyle='#67eaff';g.fillText('N E O     •     D I G I T A L     S O U L',53,1165,679);
  return texture(g);
}

function brand(){
  const g=canvas(768,1024);g.fillStyle='#050925';g.fillRect(0,0,768,1024);
  for(let i=0;i<100;i++){
    g.beginPath();g.ellipse(390,407,92+i*2.26,(89+i*1.72)*.71,i*.032,0,2*Math.PI);
    g.lineWidth=3;g.strokeStyle='hsl('+(182+i*.84)+',100%,62%)';g.stroke();
  }
  g.fillStyle='#fff';g.font='900 106px Arial';g.fillText('O R B I T',67,848,640);
  g.font='bold 31px Arial';g.fillStyle='#76eafa';g.fillText('F L I G H T     S Y S T E M S     /     08',83,930,600);
  return texture(g);
}

export function media(ctx){
  const {scene,sign,glow,box,beam,flare}=ctx,random=rng(9641);
  const colors=[0x41eeff,0xff134f,0x429aff,0xff4aba,0xff9725,0x53ffcc,0xbb5eff,0xfff1be];
  const names=['FUTURE','NITE','SEOUL','BAZAAR','RAMEN','GALAXY','ARCADE','LUX','EAST','TRAM','RADIO','INN','ORION','PLAY','DUSK','EPOCH','NOVA','CITY','HOTEL'];
  const brands=['V E C T O R','NIGHT TRAIN','ALTO STATION','SKYLINE','LAZULI','RECORDS','CLOUD BOOKS','QUARTZ','ION MOTORS','LATE DINER','KITE®','AIRPORT LINE','M O O N','SEA PHARMACY','CINEMA'];
  const pick=a=>a[Math.floor(random()*a.length)];
  for(let i=-5;i<5;i++)for(let j=-5;j<5;j++){
    if((i===1||i===2)&&(j===-1||j===-2))continue;
    const site=parcel(64*i+32,64*j+32),{x,z,gx,gz}=site;
    const core=Math.abs(gx)<148&&Math.abs(gz)<164;
    for(let face=0;face<4;face++){
      const yaw=face*Math.PI/2,dx=Math.sin(yaw),dz=Math.cos(yaw);
      const front=(face%2?site.w:site.d)*.5,edge=(face%2?site.d:site.w)*.5;
      const board=(a,b,y,w,h,turn,txt,c,st=0)=>{
        sign(x+a*dz+dx*b,y,z-a*dx+dz*b,w,h,yaw+turn,txt,c,st);
      };
      const leftScreen=(i===-1&&j===-1&&face===0)||(i===0&&j===-1&&face===0)||(i===0&&j===0&&face===3);
      if(!core&&random()<.45)continue;
      const levels=core?5:2;
      for(let k=0;k<levels;k++){
        let y=[12,26,48,79,130][k]+random()*[1,4,7,16,22][k];
        if(leftScreen&&k<((j===-1&&face===0)?4:3))continue;
        const vertical=random()>.5;
        const w=vertical?3+random()*2.4:8+random()*6,h=vertical?w*3.32:w*.31;
        if(k===0&&vertical)y+=4;
        const a=(k%2===0?1:-1)*Math.min(5+random()*3.2,Math.max(0,edge-w*.5-1.5)),c=pick(colors);
        if(!core&&k===1)y+=random()*72;
        // Keep the service fixtures and signs behind the dragon on the same floor.
        if(gx===96&&gz===-160&&face===0&&k===2)y+=15;
        const label=pick(vertical?names:brands),style=random()<.24?1:0;
        if(y+h*.5>site.baseHeight||w>edge*2-2)continue;
        board(a,front+.8,y,w,h,0,label,c,style);
        if(core){
          flare(x+a*dz+dx*(front+1.32),y,z-a*dx+dz*(front+1.32),Math.min(w,h)*3.8,c,.17);
          for(let s of [-1,1])box(x+(a+w*s*.34)*dz+dx*(front+.24),y,z-(a+w*s*.34)*dx+dz*(front+.24),.75,h*.86,.84,0x19262e,yaw);
        }
      }
      if(!core||leftScreen)continue;
      const n=1+(random()<.61);
      for(let k=0;k<n;k++){
        const a=(k===0?-1:1)*Math.min(11.75+random()*2,edge-2.28),b=front+2.6,c=pick(colors),txt=pick(names),
          w=2.1+random()*1.7,h=w*(2.9+random()*1.2),y=(k===0?14:28)+random()*8;
        if(y+h*.5>site.baseHeight)continue;
        ctx.blade(x+a*dz+dx*b,y,z-a*dx+dz*b,w,h,yaw+Math.PI*.5,txt,c,k,.28);
        for(let s of [-1,1])box(x+a*dz+dx*(front+1.6),y+h*s*.37,z-a*dx+dz*(front+1.6),.32,.24,4.1,0x314053,yaw);
      }
    }
  }
  const t={value:0},ad=portrait(),symbol=brand();
  grid(ctx);
  const ticker=canvas(2048,80);
  ticker.fillStyle='#00ddff';ticker.fillRect(0,0,2048,80);ticker.fillStyle='#031429';ticker.font='bold 43px Arial';
  ticker.fillText('●   FCN   /   LIVE     + + +    CITY LOOP ON TIME    •    NIGHT FLIGHT   22:40    ///    DOWNTOWN   +18°C    •    SKY PORT  03  →    ',22,55,2008);
  const scroll=texture(ticker);scroll.wrapS=T.RepeatWrapping;
  function panel(map){
    return new T.ShaderMaterial({uniforms:{map:{value:map},scroll:{value:scroll},t,...T.UniformsUtils.clone(T.UniformsLib.fog)},fog:true,
      vertexShader:`varying vec2 v;
        #include <fog_pars_vertex>
        void main(){v=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader:`uniform sampler2D map,scroll;uniform float t;varying vec2 v;
        #include <fog_pars_fragment>
        void main(){
          vec2 p=v;float shock=step(.976,sin(t*1.63))*step(.7,sin(v.y*77.-t*18.));
          p.x+=shock*.016*cos(t*113.);
          vec3 pic=texture2D(map,p).rgb;
          vec2 uv=vec2(v.x+t*.07,v.y);
          float wave=.46+.17*sin(uv.x*14.+t*2.)*cos(uv.x*26.-t)*sin(t*.63);
          float w=exp(-abs(wave-v.y)*42.);
          pic+=vec3(.04,.6,.87)*w*pow(.5+.5*sin(t*.54),7.);
          if(v.y<.061)pic=texture2D(scroll,vec2(.29*v.x+t*.036,v.y/.061)).rgb;
          float line=1.-.15*sin(v.y*975.-t*4.)*(1.-smoothstep(.001,.006,fwidth(v.y)));
          // Fine gaps between real LED cabinets survive minification at a distance.
          vec2 cell=v*vec2(12.,20.);
          vec2 d=abs(fract(cell+.5)-.5);
          vec2 pix=max(fwidth(cell),vec2(.0001));
          vec2 joint=1.-smoothstep(vec2(.001),pix*.72+.008,d);
          float grid=1.-.31*max(joint.x,joint.y)*(1.-smoothstep(.09,.53,max(pix.x,pix.y)));
          float tile=fract(sin(dot(floor(cell),vec2(17.35,71.26)))*8261.);
          gl_FragColor=vec4(pic*grid*(.88+.14*tile)*line*(1.13+.22*sin(6.*v.y+t)),1.);
          #include <fog_fragment>
        }`});
  }
  const a=panel(ad),b=panel(symbol);
  function adWall(x,y,z,w,h,yaw,mat){
    const screen=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    screen.position.set(x,y,z);screen.rotation.y=yaw;scene.add(screen);
    box(x-Math.sin(yaw)*.5,y,z-Math.cos(yaw)*.5,w+.52,h+.5,.92,0x122032,yaw);
    hardware(ctx,x,y,z,w,h,yaw);
    for(let s of [-1,1])glow(x,y+s*(h*.5+.02),z,w,.085,.14,mat===a?0xff2299:0x42e2ff,2.4,yaw);
  }
  adWall(-27,28,-14.23,16.8,28,0,a);
  adWall(31,28,-14.36,15,21,0,b);
  adWall(-28,74,-14.28,14,21,0,b);
  adWall(27.5,70,-14.16,17,28.3,0,a);
  adWall(31,154,-78.7,20,33,0,a);
  adWall(-32,157,-78.74,22,30,0,b);
  adWall(-93,122,-13.48,20,33,0,a);
  adWall(-49.35,151,-92,19,30,-Math.PI/2,b);
  const screen=new T.Mesh(new T.CylinderGeometry(18,18,19,48,1,true,-Math.PI*.69,Math.PI*.42),b);
  screen.position.set(30.65,24,30.65);scene.add(screen);
  sign(13.36,15,21.4,2.36,10.1,0,'NOVA',0xff247b,0);
  for(const y of [11.7,18.3])box(14.65,y,21.23,3.3,.14,.17,0x304153);
  for(const y of [8,21,32,41]){
    ctx.paint(-22,y,-12,0xff119d,18,.44);
    ctx.paint(20,y,-13,0x0bcfff,19,.5);
  }
  for(let z=-11;z>-123;z-=7){
    ctx.paint(119,4,z,0xff1807,12,.57);
    ctx.paint(137,4,z,0xff270f,11,.52);
    if(z%3===0)ctx.paint(128,3,z,0x07acff,13,.53);
  }
  ctx.paint(125,20,-32,0x02cffe,24,.56);
  ctx.paint(12,15,18,0xff007f,15,.54);

  // Orbital observatories with a moving scan surface and three inclined rings.
  const orbs=[];
  const orbMat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{t},
    vertexShader:`uniform float t;varying vec3 p,n;varying vec2 coord;
      void main(){coord=uv;vec3 q=position;q.x+=.06*step(.98,sin(t*2.))*sin(floor(q.y*11.)*5.);
      n=normalMatrix*normal;vec4 mv=modelViewMatrix*vec4(q,1.);p=mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float t;varying vec3 p,n;varying vec2 coord;
      void main(){float rim=pow(max(0.,1.-abs(dot(normalize(n),normalize(p)))),2.6);
      vec2 line=abs(fract(coord*vec2(28.,14.))-.5);
      float grid=1.-smoothstep(.01,.038,min(line.x,line.y));
      float scan=.5+.5*sin(coord.y*255.+t*5.);
      float opacity=(.045+grid*.35+rim*.74)*(.45+.66*scan);
      gl_FragColor=vec4(vec3(.03,1.3,2.25),opacity*exp(-length(p)*.005));}`
  });
  const globe=new T.SphereGeometry(1,44,32),ring=new T.TorusGeometry(1.27,.009,6,108);
  const band=new T.MeshBasicMaterial({color:new T.Color(1.9,.055,.32),transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  for(const [x,y,z,s] of [[10,25,-31,4.85],[-52,150,-70,6.2],[65,250,55,11],[-10,68,-170,6.1]]){
    const obj=new T.Group();obj.add(new T.Mesh(globe,orbMat));
    for(let j=0;j<2;j++){const m=new T.Mesh(ring,band);m.rotation.set(1.34+j*.6,.2,-.6);obj.add(m)}
    obj.position.set(x,y,z);obj.scale.setScalar(s);scene.add(obj);orbs.push(obj);
    flare(x,y,z,4*s,0x10dfff,.21);
  }
  return time=>{t.value=time;orbs.forEach((o,i)=>{o.rotation.set(.1+.12*Math.sin(time*.55+i),time*.25,-.28)})};
}

import * as T from 'three';
import {canvas,rng,texture} from './batches.js';

export const tenants=[
  'TIANHE','ORBIT','HANBIT','NORI • 24','WESTGATE','LUNA','YUNNAN','DAWN',
  'N° 91','BUSAN','MOONLIGHT','TIDELINE','TOMORROW','NINE FM','STARLIGHT','SORI'
];
const subtitles=[
  'T I A N H E   •   T E A   R O O M','A U D I O   /   H I – F I','H A N B I T   B O O K S','N O R I   D I N E R',
  'W E S T G A T E   P H A R M A C Y','N I G H T   C I N E M A','Y U N N A N   /   N O O D L E S','E L E C T R O N I C S',
  'S T U D I O','B U S A N   F I S H C A K E','M O O N L I G H T   C O F F E E','S U R F   /   S U P P L Y',
  'F R E S H   M A R K E T','M U S I C   /   V I N Y L','S T A R L I G H T   H O T E L','S O R I   T H E A T E R'
];
const accents=[0xffdb95,0x71ffef,0xffd69a,0xffba5f,0x99ffb3,0xffdfa6,0xffac79,0x68dcff,
  0xffe5b8,0xffb468,0xffcd88,0xb2ebff,0xffd49a,0xff8cb0,0xf9c58c,0xffd289];
const steel=0x404e5b,chrome=0x8496a1,brass=0xb17f44,iron=0x1e2934,ebony=0x16191f,wood=0x603929;

function shopLetters() {
  const g=canvas(2048,1024);
  const type='"Arial Black",Arial,sans-serif';
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const text=(txt,x,y,font,color,width)=>{
    g.font=font;g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';
    g.fillText(txt,x,y,width);
  };
  for(let k=0;k<16;k++) {
    const hue='#'+accents[k].toString(16).padStart(6,'0');
    g.save();g.translate(k%4*512,(k>>2)*128);
    rect('#090f15',0,0,512,128);
    const back=['#341b17','#081324','#0a2626','#5f1914','#0a3023','#54252d'][k%6];
    const gradient=g.createLinearGradient(0,0,0,128);
    gradient.addColorStop(0,'#111517');gradient.addColorStop(.54,back);gradient.addColorStop(1,'#101317');
    rect(gradient,4,4,504,120);
    for(let j=2;j<510;j+=8)rect('rgba(0,0,0,.26)',j,4,1,120);
    rect(hue,13,12,486,1.5);rect(hue,13,112,486,1.5);
    if(k===4) {
      rect('#71ffa0',36,34,21,59);rect('#71ffa0',17,53,59,21);
    }else{
      text(k===5||k===15?'★':'◆',44,62,'bold 28px '+type,hue,46);
    }
    text('0'+(k+11),466,63,'bold 19px monospace',hue,45);
    g.shadowBlur=9;g.shadowColor=hue;
    text(tenants[k],256,51,k===8||k===5?'bold 66px Georgia':'bold 58px '+type,hue,338);
    g.shadowBlur=0;
    text(subtitles[k],256,94,'bold 15px '+type,'#fff5db',369);
    for(let q=1;q<127;q+=4)rect('rgba(10,12,18,.16)',10,q,492,1);
    g.restore();
  }
  // Four portrait displays: cinema programme, café, theatre and a record shop.
  for(let n=0;n<4;n++) {
    g.save();g.translate(n*512,512);
    const hue=['#ff7149','#ffbb69','#5095ff','#ec4aaa'][n];
    const fill=g.createLinearGradient(0,0,512,512);
    fill.addColorStop(0,'#040616');fill.addColorStop(.55,n%2?'#431828':'#141843');fill.addColorStop(1,hue);
    rect(fill,0,0,512,512);
    g.lineWidth=6;g.strokeStyle='#fff2d7';g.strokeRect(21,17,470,478);
    g.fillStyle=hue;g.beginPath();g.arc(256,190,137,0,Math.PI*2);g.fill();
    if(n===0||n===2) {
      for(let j=0;j<12;j++) {
        const x=33+j*37,y=158+Math.sin(j*1.76)*58;
        rect('#0a1330',x,y,33,351-y);
        for(let p=y+6;p<346;p+=7)rect((p|0)%4?hue:'#ffc361',x+8,p,6+j,2);
      }
      for(let j=0;j<27;j++)rect('rgba(254,180,120,.35)',25,53+j*11,461,1);
    }else{
      for(let j=0;j<19;j++){
        g.beginPath();g.strokeStyle=j%3?'#302242':'#f5d791';g.lineWidth=3;
        g.arc(256,190,34+j*5.2,0,Math.PI*2);g.stroke();
      }
    }
    text(['MIDNIGHT','ROAST','THE HAZE','33 RPM'][n],256,399,'bold 67px Georgia','#ffe8c1',425);
    text(['N O W   S H O W I N G','E S T .   2 1 1 9','S O R I   /   8  P M','S T E R E O'][n],
      256,454,'bold 22px '+type,'#fff8eb',397);
    g.restore();
  }
  return texture(g);
}

function faces(){
  const p=[],rgb=[],tex=[],indices=[];
  const color=new T.Color();
  function quad(points,tint,power=1,coords) {
    const a=p.length/3;
    color.set(tint).multiplyScalar(power);
    for(const point of points){p.push(...point);rgb.push(color.r,color.g,color.b)}
    if(coords)tex.push(...coords);
    indices.push(a,a+1,a+2,a+2,a+3,a);
  }
  function add(scene,material,name) {
    if(!p.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    if(tex.length)geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    const m=new T.Mesh(geo,material);m.name=name;scene.add(m);
  }
  return {quad,add};
}

export function streetArcades(ctx) {
  const r=rng(121942),pick=a=>a[Math.floor(r()*a.length)];
  const cloth=faces(),art=faces(),glass=faces();
  const lamps=[],temp=new T.Object3D();
  function bulb(p,w,h,tint,power) {
    temp.position.fromArray(p);temp.scale.set(w,h,w);temp.updateMatrix();
    lamps.push([temp.matrix.clone(),new T.Color(tint).multiplyScalar(power)]);
  }
  function face(pos,angle,first) {
    const slab=(u,y,z,w,h,d,c,tilt=0)=>ctx.box(...pos(u,y,z),w,h,d,c,angle,tilt);
    const lit=(u,y,z,w,h,d,c,power=1.8)=>ctx.glow(...pos(u,y,z),w,h,d,c,power,angle);
    const rod=(a,b,w,c)=>ctx.beam(...pos(...a),...pos(...b),w,c);
    const panel=(u,y,z,w,h)=>[pos(u-w*.5,y-h*.5,z),pos(u+w*.5,y-h*.5,z),
      pos(u+w*.5,y+h*.5,z),pos(u-w*.5,y+h*.5,z)];
    const poster=(u,y,z,index)=>{
      const u0=(index+.016)*.25,u1=u0+.242;
      slab(u,y,z-.059,1.7,2.46,.125,brass);
      art.quad(panel(u,y,z+.01,1.61,2.35),0xffffff,1.42,[u0,.006,u1,.006,u1,.494,u0,.494]);
    };
    function canopy(u,stripe,rounded) {
      const count=rounded?15:11,width=7.31/count,depth=rounded?1.94:2.24;
      const curvature=rounded?7:2;
      const point=(x,t)=>pos(x,4.07-(rounded?.81*(1-Math.cos(t*Math.PI*.5)):.73*t),
        16.16+depth*(rounded?Math.sin(t*Math.PI*.5):t));
      const hem=rounded?3.26:3.34;
      for(let k=0;k<count;k++) {
        const x=u-3.655+k*width,c=k%2?stripe:0xd7bc93;
        for(let j=0;j<curvature;j++){
          const t=j/curvature,t1=(j+1)/curvature;
          cloth.quad([point(x,t),point(x+width,t),point(x+width,t1),point(x,t1)],c,1.15-.25*t);
        }
        const arc=t=>pos(x+t*width,hem-.19-.098*Math.sin(t*Math.PI),16.16+depth);
        for(let j=0;j<4;j++){
          const t=j*.25;
          cloth.quad([arc(t),arc(t+.25),point(x+(t+.25)*width,1),point(x+t*width,1)],c,.95);
        }
      }
      for(const s of [-1,1]) {
        const a=u+s*3.61;
        rod([a,2.89,16.27],[a,hem-.08,16.16+depth],.077,chrome);
        rod([a,3.99,16.29],[a,hem-.08,16.16+depth],.092,steel);
      }
      lit(u,hem-.1,16.04+depth,7.16,.051,.082,0xffcb8c,1.76);
    }
    function marquee(u,key) {
      slab(u,3.88,17.28,7.46,.46,2.46,0x452127);
      for(const y of [3.64,4.1]) {
        slab(u,y,17.36,7.58,.084,2.53,brass);
        lit(u,y,18.65,7.61,.057,.072,key,1.34);
      }
      for(let i=0;i<23;i++) {
        const x=u+(i-11)*.319;
        bulb(pos(x,3.88,18.54),.142,.14,i%4?key:0xffb048,2.78);
        if(i%4===3)lit(x,3.57,17.42,.094,.05,1.71,key,1.85);
      }
      for(const s of [-1,1]) {
        const a=u+s*3.59;
        rod([a,4.1,18.37],[a,5.93,16.08],.069,brass);
        for(let n=0;n<4;n++)slab(a+s*.16,3.87,16.56+n*.55,.077,.46,.22,brass);
        lit(a,2.29,16.86,.11,2.51,.068,key,1.09);
      }
      ctx.flare(...pos(u,3.59,18.44),3.4,key,.16);
    }
    function noren(u,key) {
      slab(u,4.02,17.21,7.39,.19,2.34,0x4f2822,.081);
      slab(u,3.93,18.36,7.45,.35,.14,wood);
      for(let j=0;j<11;j++){
        const x=u+(j-5)*.663,h=.52+.092*r();
        cloth.quad([pos(x-.29,3.78-h,18.36),pos(x+.3,3.76-h,18.33),
          pos(x+.32,3.78,18.37),pos(x-.32,3.78,18.37)],j%3?0x9e2921:0x77271f);
        lit(x,3.78-h+.08,18.38,.52,.031,.031,0xffcc7c,.46);
      }
      for(const s of [-1,1]){
        const a=u+s*2.91;
        slab(a,3.59,18.59,.062,.81,.062,iron);
        slab(a,3.36,18.5,.29,.1,.42,iron);
        bulb(pos(a,2.99,18.56),.53,.73,0xff5217,1.96);
        slab(a,2.61,18.56,.23,.095,.21,brass);
        lit(a,2.5,18.56,.064,.18,.083,key,.98);
        ctx.flare(...pos(a,2.97,18.71),2.3,0xff5e27,.32);
        rod([a,3.66,16.08],[a,3.95,18.58],.13,wood);
        for(let q=0;q<8;q++)slab(u+s*(1.1+.34*q),2.11,16.79,.081,2.35,.13,wood);
      }
      for(const s of [-1,1]) {
        slab(u+s*2.26,1.06,16.94,2.58,.17,.67,0x9b7350);
        lit(u+s*2.26,.92,17.07,2.47,.071,.102,key,1.53);
      }
      for(const s of [-1,1])for(let i=0;i<2;i++){
        const a=u+s*(1.46+i*1.15);
        slab(a,.47,17.71,.15,.65,.15,steel);
        slab(a,.75,17.71,.54,.14,.51,0x881f20);
      }
    }
    function upper(u,k,key,trim) {
      if((k%4)===1||k===10||k===14) {
        slab(u,5.63,16.82,7.81,.31,1.79,iron);
        slab(u,5.78,17.68,7.86,.14,.17,trim);
        slab(u,6.8,17.69,7.84,.09,.1,trim);
        slab(u,6.27,17.69,7.84,.061,.104,steel);
        for(let i=-6;i<=6;i++)slab(u+i*.63,6.25,17.69,.054,1.12,.072,steel);
        for(const s of [-1,1]){
          const a=u+s*3.77;
          slab(a,6.78,16.89,.14,2.34,.15,steel);
          slab(a,6.8,16.83,.08,.09,1.62,trim);
          rod([a,5.99,16.26],[a,5.57,17.68],.112,trim);
        }
        lit(u,5.48,17.39,7.24,.053,.095,key,1.11);
        for(const s of [-1,1]){
          const a=u+s*2.45;
          slab(a,7.7,16.79,.056,.69,.056,iron);
          bulb(pos(a,7.23,16.79),.31,.42,key,1.85);
          slab(a,7.44,16.79,.34,.087,.33,trim);
        }
      }else if(k%3===0||k===4){
        const t=pick([-1,1]);
        for(let n=0;n<3;n++){
          const a=u+t*(3.46-.19*n);
          slab(a,6.72,16.42,.096,2.68,.122,n===2?brass:chrome);
          slab(a-t*.64,6.15+n*.22,16.42,1.33,.11,.086,steel);
        }
        const a=u+t*1.41;
        slab(a,6.04,16.72,2.62,.16,1.61,iron);
        slab(a,6.71,16.65,2.28,1.21,1.04,0x71828c);
        slab(a,6.68,17.21,2.09,.96,.092,ebony);
        for(let n=0;n<6;n++)slab(a,6.29+.15*n,17.26,1.93,.04,.098,chrome);
        lit(a+.91,7.14,17.28,.12,.062,.04,0xff5023,1.97);
        for(const s of [-1,1])rod([a+s*1.08,5.46,16.09],[a+s*1.08,5.96,17.41],.115,steel);
        for(let j=0;j<6;j++)slab(u-t*(.93+j*.51),6.72,16.31,.14,2.36,.44,steel);
      }else {
        slab(u,7.87,16.69,7.83,.14,1.49,trim);
        for(let i=-4;i<=4;i++)
          slab(u+i*.91,6.69,16.21,.083,2.38,.41,steel);
        for(let i=-2;i<3;i++)lit(u+i*1.51,7.74,16.8,.65,.069,.16,key,1.26);
      }
    }
    for(let i=0;i<4;i++){
      const u=-12+i*8,k=(first+i*5)%16,key=accents[k];
      const cinema=k===5||k===15, cafe=k===0||k===10, food=[3,6,9].includes(k);
      const trim=cinema||cafe||food?brass:chrome;
      const shell=cafe||food?wood:cinema?0x572633:iron;
      const u0=(k%4+.007)*.25,u1=u0+.2465,v1=1-(k>>2)*.125-.003,v0=v1-.119;
      slab(u,4.73,16.29,7.73,1.41,.66,shell);
      art.quad(panel(u,4.73,16.65,7.5,1.25),0xffffff,1.9,[u0,v0,u1,v0,u1,v1,u0,v1]);
      for(const s of [-1,1]){
        slab(u+s*3.75,2.43,16.34,.25,4.37,.78,trim);
        slab(u+s*3.75,1.98,16.76,.11,3.34,.11,iron);
        slab(u+s*2.29,.52,16.39,2.76,.7,.84,shell);
        slab(u+s*2.29,.9,16.51,2.78,.11,.95,trim);
        slab(u+s*.9,1.97,16.39,.15,3.54,.89,trim);
        slab(u+s*.15,1.42,16.13,.047,.73,.09,chrome);
        glass.quad(panel(u+s*2.28,2.18,16.71,2.55,2.48),k%2?0x74a4aa:0xb2c0cf);
      }
      slab(u,.27,16.33,1.81,.18,.79,0x74767a);
      slab(u,.253,16.84,2.02,.094,.32,steel);
      slab(u,3.31,16.34,1.75,.34,.72,iron);
      slab(u,1.67,16.054,.052,2.84,.084,shell);
      lit(u,3.12,16.51,1.62,.056,.064,key,2.03);
      if(cinema)marquee(u,key);
      else if(cafe||k===2||k===12)canopy(u,cafe?0x852729:0x136056,cafe);
      else if(food)noren(u,key);
      else{
        const reach=k===14?2.43:1.67;
        slab(u,3.95,16+reach*.5,7.68,.33,reach,iron);
        lit(u,3.88,16+reach,7.57,.075,.084,key,1.98);
        for(let n=-3;n<=3;n++){
          slab(u+n*1.09,4.14,16+reach*.5,.083,.09,reach-.074,trim);
          if(n%2)lit(u+n*1.09,3.75,16+reach*.5,.11,.067,reach*.7,key,1.81);
        }
        if(k===4){
          for(const s of [-1,1])lit(u-2.33+s*.3825,2.74,16.86,.405,.36,.16,key,1.49);
          lit(u-2.33,2.74,16.86,.36,1.17,.16,key,1.49);
        }
      }
      upper(u,k,key,trim);
      for(const s of [-1,1]) {
        if(cinema||k===13||(cafe&&s<0)){
          poster(u+s*2.26,2.17,16.81,cinema?(k===5?0:2):cafe?1:3);
          lit(u+s*2.26,3.48,16.87,1.6,.071,.24,key,1.76);
        }else {
          slab(u+s*2.32,2.18,16.72,.066,2.43,.083,shell);
          for(const h of [1.37,1.91,2.54]){
            slab(u+s*2.26,h,16.41,2.57,.074,.51,iron);
            lit(u+s*2.26,h-.051,16.53,2.48,.03,.044,key,.84);
          }
        }
      }
      ctx.paint?.(...pos(u,3.9,16.94),key,5.7,.42);
    }
  }
  function finish(){
    art.add(ctx.scene,new T.MeshBasicMaterial({map:shopLetters(),vertexColors:true}),'Cinema posters and shop lettering');
    glass.add(ctx.scene,new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.19,
      depthWrite:false,metalness:.74,roughness:.12,envMapIntensity:2.6}),'Display windows');
    cloth.add(ctx.scene,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
      metalness:.17,roughness:.48}),'Scalloped awnings');
    if(!lamps.length)return;
    const m=new T.InstancedMesh(new T.SphereGeometry(.5,8,5),new T.MeshBasicMaterial(),lamps.length);
    lamps.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
    m.name='Marquee bulbs and lanterns';ctx.scene.add(m);
  }
  return {face,finish};
}

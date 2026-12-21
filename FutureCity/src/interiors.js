import * as T from 'three';
import {canvas,rng,texture} from './batches.js';

// Tangent convention: +X right, +Y up, +Z into the room. A cube contains
// six orthographic elevations. Separate depth planes hold occluding furniture.
const schemes=[
  ['Atelier','#526578','#bcc7cb','#27343e','#91dfff','#e9fcff','#374756'],
  ['Apartment','#735249','#dec293','#563527','#ffbc69','#fff2c9','#512d24'],
  ['Exchange','#344855','#818c92','#1c2b39','#38d9f1','#f4fcff','#182832'],
  ['Sky lounge','#483044','#ac7769','#2b1823','#ffad64','#ffebbc','#372334'],
  ['Tea house','#802e1e','#e7ad69','#351411','#ff581f','#fff4b5','#441d15']
];
export const cache=new Map();
export function roomMaps(kind){
  if(cache.has(kind))return cache.get(kind);
  const [name,wall,light,deep,accent,bulb,floor]=schemes[kind];
  const apartment=kind===1,lab=kind===2,lounge=kind===3,tea=kind===4,office=kind===0;
  const r=rng(4583+kind*41),choose=a=>a[(r()*a.length)|0];
  const ink='#121525',slate='#25303a',gold='#ce9d63',brass='#885633';
  let g;
  function fill(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function grad(x,y,w,h,c,d,horizontal=false){
    const p=g.createLinearGradient(x,y,x+(horizontal?w:0),y+(horizontal?0:h));
    p.addColorStop(0,c);p.addColorStop(1,d);fill(p,x,y,w,h);
  }
  function oval(c,x,y,w,h,angle=0){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fill();
  }
  function pad(c,x,y,w,h,a){
    g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,a);g.fill();
  }
  function line(c,x,y,X,Y,w=1){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
  }
  function glow(c,x,y,w,h,alpha=1){
    g.save();g.globalAlpha=alpha;
    g.translate(x,y);g.scale(w,h);
    const p=g.createRadialGradient(0,0,.02,0,0,1);
    p.addColorStop(0,c);p.addColorStop(.53,c+'63');p.addColorStop(1,c+'00');fill(p,-1,-1,2,2);g.restore();
  }
  function wood(x,y,w,h,step=36){
    grad(x,y,w,h,wall,deep);
    for(let i=x;i<x+w;i+=step){
      fill('#11080c6f',i,y,2,h);fill('#ffd69430',i+2,y,.85,h);
      for(let a=0;a<8;a++)fill('#0a070b16',i+r()*(step-2),y+r()*h*.49,1+r()*2,h*.51);
    }
  }
  function books(x,y,w,h,count){
    fill(deep,x-6,y-6,w+12,h+12);grad(x,y,w,h,'#151016',floor);
    for(let i=0;i<count;i++){
      const Y=y+(i+1)*h/count;
      for(let u=x+4;u<x+w-9;){
        const bw=5+r()*9,bh=h/count*(.49+r()*.39);
        fill(choose(['#a74128','#aa997a','#525975','#a36943','#c4b395','#44656b','#353746']),u,Y-bh,bw,bh);
        fill('#fff3d2ad',u+2,Y-bh+5,bw-4,2);fill('#26216748',u,Y-bh,2,bh);
        if(r()>.7)fill('#ffeece91',u+1,Y-11,bw-2,2);
        u+=bw+1+r()**4*21;
      }
      fill(deep,x,Y-5,w,6);fill(gold,x,Y-5,w,1.4);
      grad(x,Y-h/count,w,15,'#0c091596','#10081000');
    }
  }
  function plant(x,y,s){
    g.save();g.translate(x,y);g.scale(s,s);
    for(let k=0;k<18;k++){
      const dx=(r()-.5)*89,dy=-44-r()*108;
      line('#314330',0,-29,dx,dy,2);
      oval(choose(['#142f2c','#335542','#3a5831','#637344','#233c2e']),dx,dy,6+r()*3,19+r()*9,dx*.023);
      line('#94a94b85',dx*.86,dy+11,dx,dy,1.2);
    }
    pad('#313039',-23,-42,46,42,7);grad(-20,-39,40,34,'#a57a57','#352633',true);
    fill('#d0b088',-24,-42,48,4);g.restore();
  }
  function landscape(x,y,w,h){
    fill('#181622',x-9,y-9,w+18,h+18);fill('#ddbf87',x-7,y-7,w+14,h+14);fill('#1d202d',x-5,y-5,w+10,h+10);
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    grad(x,y,w,h,tea?'#f4d59d':'#384d72','#ffad73');
    oval('#fff2cd',x+w*.67,y+h*.33,h*.17,h*.17);
    for(let k=0;k<4;k++){
      g.beginPath();g.moveTo(x,y+h);
      for(let i=0;i<=60;i++)g.lineTo(x+i*w/60,y+h*(.4+.145*k+Math.sin(i*.14+2*k)*.13+r()*.061));
      g.lineTo(x+w,y+h);g.fillStyle=['#a25d52','#774447','#3e3446','#201d36'][k];g.fill();
    }
    g.restore();
  }
  function display(x,y,w,h){
    glow(accent,x+w*.5,y+h*.5,w,.97*h,.43);
    pad('#0d121d',x-5,y-5,w+10,h+10,5);
    grad(x,y,w,h,'#294658','#152036');
    fill('#4fd8ff',x,y,w,4);
    for(let a=0;a<9;a++)fill(a%3?'#6db0ca':'#e7bb7a',x+6,y+9+h*.09*a,w*(.12+r()*.36),h*.035);
    for(let k=0;k<11;k++){
      const b=r()*h*.55;fill('#69deff',x+w*(.55+k*.037),y+.85*h-b,w*.023,b);
    }
    fill('#70e5e8',x+w-11,y+h+1,5,2);
  }
  function lights(x,y){
    glow(accent,x,y,119,178,.72);fill(brass,x-14,y-40,28,80);
    grad(x-11,y-37,22,74,light,bulb,true);fill('#fff8e5',x-5,y-36,4,72);
    glow(bulb,x,y,39,89,.53);
  }
  function rack(x,y,w,h){
    fill('#081423',x,y,w,h);
    for(let a=4;a<h-20;a+=21){
      grad(x+4,y+a,w-8,17,'#445363','#15232c');
      for(let k=0;k<12;k++)fill('#071321',x+9+4*k,y+a+4,2,9);
      for(let k=0;k<3;k++)fill(choose(['#ff6523','#65fbef','#b4e5ff','#354955']),x+w-29+k*8,y+a+7,4,4);
    }
    fill('#657886',x+1,y,2,h);fill('#536773',x+w-4,y,2,h);fill(accent,x+10,y+2,w-20,2);
  }
  function lattice(x,y,w,h){
    fill(deep,x-6,y-5,w+12,h+10);grad(x,y,w,h,'#75291d','#ffbd6e');
    for(let u=x;u<x+w;u+=w/8)fill(deep,u,y,4,h);
    for(let v=y;v<y+h;v+=h/5){
      fill(deep,x,v,w,5);fill('#8d4e2f',x,v+1,w,1);
      for(let i=0;i<4;i++){g.strokeStyle=deep;g.lineWidth=3;g.strokeRect(x+w*(i+.19)/4,v+7,w*.16,h/5-14)}
    }
  }
  function side(face,second){
    const far=face===4;
    grad(0,0,512,512,deep,wall);
    if(office){
      for(let u=0;u<512;u+=128){
        grad(u+2,27,124,436,'#aec5c5','#52606d',true);
        fill('#18293999',u+2,30,122,426);fill('#d8ebff',u+2,26,2,428);
        if(!far){
          for(let a=45;a<278;a+=12)fill('#151d2d69',u+1,a,123,4);
          fill('#c2eff6',u+4,281,117,2);
        }
      }
      if(far&&second){
        // Open studio with a pinboard and a low bank of filing cabinets.
        fill('#283b48',28,82,456,204);fill('#bcc9c7',33,87,446,193);
        for(let i=0;i<18;i++){
          const u=51+68*(i%6)+r()*5,v=101+57*(i/6|0)+r()*6;
          fill(choose(['#85a6b4','#617c97','#3390a3','#d78259','#ad8e68']),u,v,45,40);
          for(let j=0;j<3;j++)fill('#e1fcfc91',u+5,v+9*j+5,16+r()*17,2);
        }
        books(43,338,420,114,2);
        plant(76,331,.81);
      }else if(far){
        display(184,112,260,149);books(12,84,108,342,6);
        for(let k=0;k<5;k++){fill('#263239',137+72*k,322,69,127);fill('#84939c',145+72*k,335,47,3)}
        fill('#b8beb8',132,316,380,6);plant(465,312,.55);
      }else if(face===0)books(34,91,190,372,7);
      else {display(170,130,188,120);plant(60,480,1.46)}
    } else if(lab){
      for(let a=12;a<510;a+=102)rack(a,66,89,368);
      if(second){
        for(let k=0;k<4;k++){
          fill('#1e303e',82+94*k,38,34,411);
          grad(83+94*k,38,26,411,'#aeae98','#344456',true);
          for(let j=0;j<4;j++)fill('#152633',78+94*k,81+98*j,40,13);
        }
        display(133,144,267,135);
      }else if(far){display(90,119,330,126);fill('#8ff1fd',104,276,303,6)}
      for(let i=0;i<3;i++)fill(i===0?'#ff733b':'#647989',0,22+i*9,512,5);
    } else {
      wood(0,0,512,512,tea?32:lounge?19:72);
      if(tea){
        if(far&&second){lattice(28,50,455,380);lights(110,183);lights(407,183)}
        else if(far){lattice(22,61,119,353);lattice(371,61,119,353);landscape(171,80,172,230)}
        else lattice(30,69,452,317);
      }else if(second&&apartment&&far){
        // Kitchen, tiled backsplash, under-cabinet strip and hob.
        for(let i=0;i<7;i++){
          const a=i*73;
          grad(a,59,70,123,'#bc957a','#755646');fill(brass,a+55,149,3,19);
          fill('#55362b',a,316,70,146);fill('#a27a57',a+9,329,48,4);
        }
        for(let j=0;j<5;j++)for(let k=0;k<10;k++)
          fill(choose(['#d4c7ae','#bfb09c','#998783']),k*52,190+j*23,50,21);
        fill(bulb,12,183,488,5);fill('#d1b593',0,306,512,8);
        pad('#18151d',275,323,137,129,6);fill('#606069',282,350,122,5);
        plant(99,303,.49);fill('#392e2b',351,263,62,39);
        for(let k=0;k<4;k++)glow('#ffcb83',64+128*k,186,105,139,.58);
      }else if(second&&lounge&&far){
        books(20,60,126,355,6);books(366,60,126,355,6);
        grad(153,36,206,404,'#be9571','#653f36');
        oval('#322535',256,177,83,85);oval('#e5c287',256,177,79,81);
        oval('#251c26',256,177,74,76);glow('#ec9241',256,154,77,106,.62);
        for(let k=0;k<12;k++){
          const a=Math.PI*k/6;line(gold,256+53*Math.sin(a),177+53*Math.cos(a),256+68*Math.sin(a),177+68*Math.cos(a),4);
        }
        line(light,256,177,212,143,4);line(bulb,256,177,311,158,2);
      }else if(far){
        landscape(129,89,244,132);
        if(apartment){books(14,52,92,371,6);plant(457,443,1.56)}
        else{lights(63,178);lights(449,178);pad('#38232a',85,302,342,142,17)}
      }else if((face===0)!==second)books(54,74,284,351,6);
      else{landscape(80,102,190,135);lights(366,179)}
      fill(brass,0,34,512,5);fill('#fdbe72',0,40,512,2);
      for(const x of [120,390])glow(accent,x,30,187,259,.55);
    }
    fill('#171624',0,464,512,48);fill(light,0,466,512,2);
    for(const x of [0,512])grad(x,0,x?-54:54,512,'#00061581','#00061300',true);
    grad(0,395,512,117,'#01040e00','#040711a6');
    grad(0,0,512,49,'#050817a6','#01051000');
    if(office||lab)for(let i=0;i<3;i++)glow(accent,72+i*178,42,139,221,.39);
  }
  function slab(ceiling){
    if(ceiling){
      fill(lab?'#27313b':wall,0,0,512,512);
      for(let k=0;k<512;k+=64){
        fill('#100d1c4a',k,0,3,512);fill('#110f1f4a',0,k,512,3);
        if(lab)fill('#647585',k+8,0,8,512);
      }
      if(office||lab){
        for(const y of [141,393])for(const x of [114,395]){
          fill('#142235',x-51,y-26,102,52);fill(bulb,x-48,y-22,96,44);
          for(let i=-37;i<48;i+=14)fill('#8eadc7',x+i,y-22,1.5,44);
          glow(bulb,x,y,116,76,.6);
        }
      }else{
        for(const j of [20,47]){g.strokeStyle=j===20?deep:gold;g.lineWidth=j===20?17:6;g.strokeRect(j,j,512-j*2,512-j*2)}
        for(const x of [107,399])for(const y of [107,399]){oval(bulb,x,y,12,12);glow(accent,x,y,92,92,.78)}
      }
    }else{
      fill(floor,0,0,512,512);
      for(let j=0;j<512;j+=32){
        const k=lab||office?64:176;
        for(let i=-(j/32%2)*k/2;i<512;i+=k)fill('#ffeba3'+choose(['12','1a','26','36','29']),i+1,j+1,k-2,30);
      }
      if(apartment||tea||lounge){
        fill('#372537',58,75,386,347);g.strokeStyle='#985646';g.lineWidth=6;g.strokeRect(65,82,372,333);
        for(let x=77;x<435;x+=13)fill('#be784665',x,93,3,316);
      }
      glow(accent,211,303,292,232,.3);
      grad(0,0,512,137,'#060819d7','#02061800');grad(0,363,512,149,'#02061800','#091126ab');
    }
    grad(0,0,85,512,'#0508179e','#0e082000',true);
    grad(427,0,85,512,'#0e082000','#0508179e',true);
  }
  function cube(second){
    const faces=[];
    for(let i=0;i<6;i++){
      g=canvas(512);
      if(i===2||i===3)slab(i===2);
      else if(i===5){fill(deep,0,0,512,512);fill('#293745',26,42,460,395);fill('#121a22',251,36,10,412)}
      else side(i,second);
      for(let k=0;k<2100;k++)fill(k%2?'#ffffff10':'#00051925',r()*512,r()*512,r()*2+1,1.3);
      faces.push(g.canvas);
    }
    const env=new T.CubeTexture(faces);
    env.name=name+(second?' B':' A');env.colorSpace=T.SRGBColorSpace;env.flipY=false;
    env.minFilter=T.LinearMipmapLinearFilter;env.magFilter=T.LinearFilter;env.generateMipmaps=true;env.needsUpdate=true;
    return env;
  }
  const env=cube(false),alternate=cube(true);
  // Upper row of the atlas: workspaces, seating and pendants. Lower row:
  // plants, chairs and curtains, closer to the glazing.
  g=canvas(1024);
  for(let i=0;i<4;i++){
    const x=i%2*512,y=(i>>1)*512;
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,512,512);g.clip();
    const alt=i%2;
    if(i<2){
      if(office||lab){
        fill('#1f2733',53,330,405,26);fill('#bbad96',50,324,412,8);
        for(const x of [63,429])fill('#364047',x,349,18,163);
        for(let n=0;n<(alt||lab?2:1);n++){
          const a=117+n*149;
          display(a,211,alt||lab?132:174,84);
          fill('#101826',a+59,299,15,25);fill('#273644',a+32,319,72,6);
        }
        plant(415,324,.58);
        if(!alt)for(let k=0;k<5;k++)fill(k%2?gold:ink,62,316-k*7,53,7);
        if(lab)for(let k=0;k<3;k++)line('#0a101a',31+k*5,0,62+k*7,282,4);
      }else{
        const color=tea?'#712215':lounge?'#463046':alt?'#344550':'#853b29';
        pad('#231c27',61,336,390,165,24);pad(color,72,290,366,148,24);
        for(let j=0;j<3;j++){
          pad(color,77+j*119,297,113,111,19);
          grad(80+j*119,304,107,93,'#ffbd852e','#170e248d');
          pad('#bc966b',74+j*119,403,117,34,8);
        }
        pad(alt?'#d88653':'#ceac7a',99,349,78,60,8);
        pad('#5a4445',345,345,54,64,9);
        pad('#1e1d28',46,366,36,112,6);pad('#161622',430,365,36,112,6);
        const a=alt?377:140;
        line('#20141a',a,0,a,131,4);
        if(tea){
          oval('#eb4628',a,153,44,57);glow('#ffbd59',a,151,55,64);
          for(let h=-43;h<47;h+=8)fill('#67191c83',a-39,153+h,78,2);
          fill(gold,a-13,208,26,9);fill('#971b14',a-4,217,8,41);
        }else{
          pad('#30222b',a-48,104,96,47,12);
          fill(bulb,a-44,145,88,9);glow('#ffb665',a,158,96,99,.63);
        }
      }
    }else{
      if(!office&&!lab){
        for(let k=0;k<(alt?4:8);k++)grad(k*13,0,13,498,deep,wall,true);
        if(alt){fill('#35252b',114,383,309,14);for(let a of [135,383])fill('#1e191f',a,397,12,115);plant(331,383,.59)}
        else plant(427,499,1.49);
      }else{
        const x=alt?262:180;
        pad('#0b121b',x-60,294,120,138,24);pad('#29313c',x-54,301,108,114,19);
        for(let j=0;j<11;j++)fill('#12182699',x-51,319+8*j,103,4);
        fill('#141820',x-9,425,18,74);line(slate,x,477,x+71,503,8);line(slate,x,477,x-71,503,8);
        if(alt)plant(72,507,1.27);else plant(425,505,1.51);
      }
    }
    g.restore();
  }
  const props=texture(g);props.name=name+' / furniture and foreground';
  const maps={env,alternate,props};
  cache.set(kind,maps);
  return maps;
}

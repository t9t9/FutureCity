import * as T from 'three';
import {canvas,rng,texture} from './batches.js';

const C=128, pi=Math.PI, tau=pi*2;
const bronze=0xac6e36, brass=0xe1af58, jade=0x226362, ink=0x101925;
const timber=0x4b1c21, cedar=0x8d462a, iron=0x303842, cherry=0x94122c;

// One hand-drawn atlas for the gate enamel, inset fretwork, silk pennants,
// counter cards and screened doors. All glyphs come from local system fonts.
function crafts(random) {
  const c=canvas(2048,1024);
  const serif='Georgia,"Times New Roman",serif';
  function fill(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function line(x1,y1,x2,y2,color,w=2) {
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function frame(x,y,w,h,edge,t=3) {
    c.strokeStyle=edge;c.lineWidth=t;c.strokeRect(x,y,w,h);
  }
  function seal(x,y,r,ink,fillColor) {
    c.save();c.translate(x,y);c.fillStyle=fillColor;c.strokeStyle=ink;c.lineWidth=r*.061;
    c.beginPath();c.arc(0,0,r,0,tau);c.fill();c.stroke();
    for(let i=0;i<12;i++){
      c.rotate(pi/6);c.beginPath();c.ellipse(0,r*.49,r*.136,r*.38,0,0,tau);c.stroke();
    }
    c.beginPath();c.arc(0,0,r*.18,0,tau);c.fillStyle=ink;c.fill();c.restore();
  }
  function cloud(x,y,scale,flip) {
    c.save();c.translate(x,y);c.scale(flip*scale,scale);
    for(let i=0;i<3;i++){
      c.lineJoin='round';c.lineWidth=i===0?6:2;
      c.strokeStyle=i===0?'#cf8547':'#b57035';
      c.beginPath();c.moveTo(-78,15);c.bezierCurveTo(-52,0,-65,-34,-19,-23);
      c.bezierCurveTo(7,-84,71,-24,26,-14);
      c.bezierCurveTo(110,-26,75,45,43,21);
      c.bezierCurveTo(17,11,40,49,3,39);
      c.bezierCurveTo(-20,33,-33,6,-78,15);c.stroke();
      c.scale(.86,.77);
    }
    c.restore();
  }
  function fret(x,y,n,size) {
    for(let i=0;i<n;i++) {
      const a=x+i*size;
      c.beginPath();c.moveTo(a,y);c.lineTo(a,y+size*.7);c.lineTo(a+size*.69,y+size*.7);
      c.lineTo(a+size*.69,y+size*.25);c.lineTo(a+size*.28,y+size*.25);
      c.lineTo(a+size*.28,y+size*.44);c.strokeStyle='#d99652';c.lineWidth=size*.086;c.stroke();
    }
  }
  const bg=c.createLinearGradient(0,0,0,384);
  bg.addColorStop(0,'#652132');bg.addColorStop(.53,'#350713');bg.addColorStop(1,'#150c19');
  fill(0,0,1024,384,bg);
  for(let k=0;k<4;k++)frame(8+k*6,8+k*6,1008-k*12,368-k*12,k%2?'#df9e55':'#64362b',5);
  fret(36,34,34,28);fret(36,330,34,28);
  for(const s of [-1,1]){
    const x=512+s*377;
    seal(x,192,70,'#e19b44','#2e4241');
    cloud(x,107,.82,s);cloud(x,278,.82,-s);
    line(512+s*261,87,512+s*261,295,'#ce7c39',3);
  }
  c.textAlign='center';c.textBaseline='middle';c.font='900 121px '+serif;
  c.shadowBlur=25;c.shadowColor='#ff3b15';c.fillStyle='#ffd374';c.fillText('DRAGON',512,142,450);c.fillText('GATE',512,250,370);
  c.shadowBlur=0;
  fill(0,384,1024,256,'#142f37');
  for(let i=0;i<4;i++)frame(6+i*7,390+i*7,1012-i*14,244-i*14,i%2?'#721d22':'#c48b44',5);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)cloud(512+s*(194+i*129),509+(i%2?30:-26),1.03,s);
    seal(512+s*96,512,52,'#ce9646','#541822');
  }
  seal(512,512,88,'#e8b85f','#133335');
  fret(37,417,36,26);fret(37,586,36,26);
  // Lacquered doors, backlit muntins and a pair of bronze pulls.
  for(let i=0;i<2;i++){
    const y=i*512;
    fill(1024,y,512,512,i?'#0e2124':'#361318');
    for(let a=0;a<2;a++){
      const x=1024+a*256;
      frame(x+6,y+7,244,498,'#9c5a2c',6);
      fill(x+21,y+19,214,312,i?'#306c6d':'#ab5838');
      for(let k=0;k<8;k++)line(x+23+30*k,y+16,x+23+30*k,y+336,'#211324',8);
      for(let k=0;k<8;k++)line(x+18,y+26+43*k,x+240,y+26+43*k,'#23141b',7);
      for(let k=0;k<3;k++) {
        c.save();c.translate(x+128,y+90+86*k);c.rotate(pi/4);
        frame(-35,-35,70,70,'#391d19',12);frame(-34,-34,68,68,'#c98b4e',3);c.restore();
      }
      frame(x+19,y+355,218,130,'#b48345',3);cloud(x+127,y+421,.91,a===0?-1:1);
      seal(x+(a===0?224:32),y+345,16,'#ffbd59','#392312');
    }
  }
  for(let i=0;i<4;i++){
    const x=1536+i*128;
    const legend=['TEAS','MART','MEDS','FISH'][i];
    fill(x,0,128,640,['#9d1025','#0b484e','#c5905f','#611425'][i]);
    const color=i===2?'#471418':'#f6ce88';
    frame(x+8,9,112,621,color,3);seal(x+64,68,37,color,'#601e1b');
    c.font='900 93px '+serif;c.fillStyle=color;
    for(let k=0;k<4;k++)c.fillText(legend[k],x+64,178+k*106,102);
    line(x+18,559,x+110,559,color,3);line(x+18,579,x+110,579,color,3);
    fill(x,640,128,384,['#27191c','#9f2f1f','#173739','#8d5429'][i]);
    frame(x+5,647,118,370,color,3);
    c.font='bold 35px '+serif;c.fillStyle='#ffd786';
    c.fillText(['BAO','FRUIT','RAMEN','DINER'][i],x+64,680,111);
    c.font='bold 15px '+serif;
    for(let n=0;n<12;n++) {
      c.fillStyle=n%3?'#fbd8ac':'#fc7358';
      c.fillText(['BUNS','TEA','SOUP','COFFEE','GREEN TEA','DUMPLINGS'][n%6]+'   '+(n*7+12),x+64,721+n*24,106);
    }
  }
  // Fine horizontal grain, mottling and worn lacquer on the varnished signs.
  for(let i=0;i<18700;i++) {
    fill(random()*2048,random()*1024,.5+random()**4*76,.21+random()*1.6,
      i%3?'rgba(9,12,20,.18)':'rgba(255,184,97,.18)');
  }
  const map=texture(c);
  return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffd3a8,emissiveIntensity:.34,
    metalness:.21,roughness:.46,side:T.DoubleSide});
}

// Per-instance transforms retain a few reusable meshes for all the small hardware.
export function marketDetails(parent,ctx,clock) {
  const random=rng(7125), near=new T.Group(), fine=new T.Group();
  near.name='Market · carved lacquer and copper';fine.name='Market · stall fittings';
  parent.add(near);near.add(fine);
  const plain=new T.BoxGeometry(), pillar=new T.CylinderGeometry(1,1,1,9),
    ball=new T.IcosahedronGeometry(1,0), cone=new T.CylinderGeometry(.61,1,1,9);
  const mat=new T.MeshStandardMaterial({roughness:.39,metalness:.43,envMapIntensity:.78});
  const sets=new Map(), lights=[], tmp=new T.Object3D(),up=new T.Vector3(0,1,0),vec=new T.Vector3();
  const panelPos=[],panelUV=[],panelIndex=[],flutter=[];
  const atlas=crafts(random);
  let bucket=near;
  function add(geo,color){
    tmp.updateMatrix();
    if(!sets.has(bucket))sets.set(bucket,new Map());
    const list=sets.get(bucket);
    if(!list.has(geo))list.set(geo,[]);
    list.get(geo).push([tmp.matrix.clone(),new T.Color(color)]);
  }
  function part(x,y,z,w,h,d,color,geo=plain,rx=0,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz,'YXZ');
    add(geo,color);
  }
  function rod(ax,ay,az,bx,by,bz,r,color,geo=pillar) {
    vec.set(bx-ax,by-ay,bz-az);
    tmp.position.set((ax+bx)*.5,(ay+by)*.5,(az+bz)*.5);tmp.scale.set(r,vec.length(),r);
    tmp.quaternion.setFromUnitVectors(up,vec.normalize());add(geo,color);
  }
  function light(x,y,z,w,h,d,color,scale,ry=0) {
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,ry,0);tmp.updateMatrix();
    lights.push([tmp.matrix.clone(),new T.Color(color).multiplyScalar(scale)]);
  }
  // Curving scarf hems are actual cloth meshes. The free edge is animated in the shader.
  function panel(x,y,z,w,h,yaw,rect,cloth=false) {
    const nx=cloth?10:1, ny=cloth?12:1, base=panelPos.length/3;
    const [u0,v0,dw,dh]=rect;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny,off=(u-.5)*w;
      const fold=cloth?.044*Math.sin(19*u+v*.8)+.16*(1-v)**2:0;
      panelPos.push(x+Math.cos(yaw)*off+Math.sin(yaw)*fold,
        y+h*(v-.5)+(cloth?(1-v)**3*(.09*Math.sin(8*u)+.028*random()):0),
        z-Math.sin(yaw)*off+Math.cos(yaw)*fold);
      panelUV.push((u0+2+(dw-4)*u)/2048,1-(v0+2+(dh-4)*(1-v))/1024);
      flutter.push(cloth?(1-v)**2:0);
      if(i*j){
        const d=base+j*(nx+1)+i,a=d-nx-2;
        panelIndex.push(a,a+1,d,a,d,d-1);
      }
    }
  }

  function gate(z) {
    const plaquette=[0,0,1024,384],scroll=[0,384,1024,256];
    for(const s of [-1,1]){
      const yaw=s>0?0:pi;
      panel(C,8.59,z+s*1.208,4.98,2.08,yaw,plaquette);
      for(const d of [-1,1]) {
        const x=C+3.91*d;
        panel(x,8.52,z+.694*s,2.58,1.15,yaw,scroll);
        panel(C+7.76*d,6.035,z+.615*s,3.61,.84,yaw,scroll);
        if(d===1)for(const h of [7.42,9.76]) {
          part(C,h,z+s*1.039,5.62,.124,.29,h>8?timber:jade);
          part(C,h+.072,z+s*1.17,5.38,.034,.07,brass);
        }
        part(C+2.57*d,8.59,z+s*1.14,.15,2.25,.15,bronze);
        for(let j=0;j<5;j++) {
          const a=C+d*(2.7+j*.62);
          part(a,9.19,z+s*.89,.49,.23,.53,j%2?jade:timber);
          part(a,9.21,z+s*1.171,.16,.18,.052,brass,plain,0,0,pi/4);
        }
      }
      for(const h of [5.49,6.56]) {
        part(C+s*7.75,h,z+.584,4.42,.12,.18,timber);
        part(C+s*7.75,h+.063,z+.681,4.41,.037,.042,brass);
      }
      // Age-darkened inscribed footing, dowelled steel shoes and flared brackets.
      for(const outer of [true,false]){
        const x=C+s*(outer?10.1:5.3),r=outer?.34:.49;
        for(const [height,radius,thickness,color] of [
          [.77,1.48,.105,iron],[.89,1.39,.16,bronze],[.97,1.22,.088,ink],
          [1.13,1.13,.167,jade],[1.26,1.09,.038,brass],
          [4.97,1.032,.092,bronze],[5.12,1.047,.062,jade],
          [5.29,1.08,.09,brass],[5.4,1.23,.115,iron]]){
          part(x,height,z,r*radius,thickness,r*radius,color,pillar,0,pi/9);
        }
        for(let i=0;i<14;i++) {
          const angle=i*tau/14;
          part(x+Math.cos(angle)*r*1.37,.9,z+Math.sin(angle)*r*1.37,.05,.05,.05,brass,ball);
        }
        for(let i=0;i<3;i++){
          const y=5.27+i*.19,reach=.52+i*.37;
          part(x,y,z,reach*2,.19,1.32+i*.19,i%2?jade:timber);
          for(const d of [-1,1]) {
            part(x+reach*d,y+.09,z,.21,.29,1.56+i*.18,bronze);
            part(x+reach*d,y+.09,z+.811+i*.09,.143,.147,.034,jade);
          }
        }
      }
      for(let i=0;i<11;i++){
        const off=2.54+i*.248,curve=7.53-2.4*(off/5.3)**3.35;
        const h=7.37-curve;if(h<.15)continue;
        part(C+s*off,7.45-h*.5,z+.38,.099,h,.23,i%2?jade:bronze);
        part(C+s*off,curve+.23,z+.515,.098,.098,.03,brass,ball);
      }
      for(let i=0;i<4;i++) {
        const x=C+s*(2.95+i*.54);
        part(x,8.53,z+.766,.034,1.08,.045,bronze);
        part(x,8.53,z+.829,.068,.068,.042,brass,ball);
      }
    }
    // Ridge ornaments silhouette against the sky.
    for(let i=-4;i<=4;i++){
      const x=C+i*1.02,h=.28+.4*(i===0)+.16*(Math.abs(i)===4);
      part(x,12.92,z,.35,.22,.431,iron);
      part(x,13+h*.41,z,.17,h,.17,bronze,cone);
      part(x,13+h,z,.102,.102,.102,brass,ball);
    }
  }

  function hip(point,tileCount) {
    // Profile of each glazed corner terminates in an upturned finial and suspended bell.
    const [x,y,z]=point(0,0,0),p=point(.03,.1,0);
    const sx=Math.sign(x-p[0]),sz=Math.sign(z-p[2]);
    for(let j=0;j<8;j++){
      const a=point(0,j/8,-.05),b=point(0,(j+1)/8,-.05);
      rod(...a,...b,.1,j%2?bronze:jade);
    }
    for(let j=0;j<5;j++){
      const t=j/5,u=(j+1)/5;
      rod(x+sx*.4*t,y+t*t*.91,z+sz*.28*t,x+sx*.4*u,y+u*u*.91,z+sz*.28*u,
        .15*(1-.72*t),j===4?brass:bronze,cone);
    }
    rod(x,y-.1,z,x,y-.67,z,.023,bronze);
    part(x,y-.78,z,.19,.26,.19,bronze,cone);
    part(x,y-.96,z,.06,.075,.06,brass,ball);
    const n=Math.floor(tileCount*.5);
    for(let k=0;k<n;k++){
      const f=(k+.5)/n;
      const outer=point(f,0,.235),inner=point(f,.48,.34);
      rod(...outer,...inner,.12,k%3?timber:jade,plain);
      const [px,py,pz]=outer;
      part(px,py,pz,.082,.082,.082,bronze,ball);
    }
  }

  function banner(x,y,z,w,h,type,angle) {
    const a=.67*w*Math.cos(angle),b=-.67*w*Math.sin(angle);
    rod(x-a,y,z-b,x+a,y,z+b,.046,bronze);
    for(const d of [-1,1])part(x+d*a,y,z+d*b,.077,.077,.077,brass,ball);
    panel(x,y-h*.5,z,w,h,angle,[1536+128*type,0,128,640],true);
  }

  // A timber frame, a vendor at work, bowls, dumpling steamers and produce.
  // Each pitch has its own roof colour, stock, dimensions and orientation.
  function stall(x,z,angle,type,steam) {
    const cs=Math.cos(angle),sn=Math.sin(angle),w=type===1?3.2:2.88;
    const world=(u,y,v)=>[x+u*cs+v*sn,y,z-u*sn+v*cs];
    const place=(u,y,v,a,b,c,color,geo,rx=0,rz=0)=>
      part(...world(u,y,v),a,b,c,color,geo,rx,angle,rz);
    const stick=(a,b,r,c,g)=>rod(...world(...a),...world(...b),r,c,g);
    const canopy=[0x74332a,0x20504c,0x803d23,0x63152a][type];
    const h=2.53+random()*.3;
    place(0,.49,.52,w,.89,.7,timber);
    place(0,.96,.5,w+.16,.117,.83,cedar);
    place(0,.53,-.71,w,.99,.34,iron);
    for(let j=0;j<15;j++){
      const u=w*((j+.5)/15-.5);
      place(u,.49,.877,w/15-.015,.79,.037,j%3?cedar:timber);
    }
    for(const y of [.16,.78,.92])place(0,y,.908,w+.06,.055,.052,y>.8?brass:ink);
    for(const d of [-1,1]){
      for(const v of [-.74,.81]) {
        place(d*(w*.5-.041),h/2+.074,v,.091,h-.148,.09,bronze);
        place(d*(w*.5-.041),.13,v,.13,.26,.13,iron);
      }
      stick([d*w*.5,h-.43,.78],[d*w*.5,h+.04,.32],.035,iron);
      place(d*w*.5,h-.2,.03,.083,.081,1.89,ink);
    }
    for(let j=0;j<9;j++) {
      const u=(w+.46)*((j+.5)/9-.5);
      place(u,h,-.04,(w+.46)/9+.004,.047,2.42,j%2?canopy:timber,plain,.23);
      place(u,h-.37,1.12,(w+.46)/9-.012,.19+random()*.11,.042,canopy);
      place(u,h-.46,1.15,(w+.46)/9-.019,.027,.029,bronze);
    }
    light(...world(0,h-.312,.73),w-.36,.046,.086,0xffbe6a,1.03,angle);
    ctx.paint?.(...world(0,1.47,.57),0xff9741,4.15,.39);
    ctx.flare(...world(0,h-.38,.74),2.8,0xff7932,.13);
    const left=type%2===0?1:-1;
    place(left*(w*.5-.14),1.51,.92,.431,1.04,.083,ink);
    panel(...world(left*(w*.5-.14),1.51,.969),.383,.975,angle,[1536+type*128,640,128,384]);
    // Casually bent elbows and one hand reaching for the display.
    const host=-.42*left;
    place(host,1.24,-.19,.235,.577,.165,type%2?0x344956:0xe0bd96,cone,0,.11);
    place(host,1.21,-.026,.35,.46,.047,0x183644);
    place(host+.026,1.654,-.124,.142,.186,.155,0xd59b69,ball);
    place(host+.02,1.76,-.137,.167,.109,.175,ink,ball);
    place(host+.02,1.83,-.12,.163,.074,.168,type%2?cherry:0xd3cbab,pillar);
    for(const d of [-1,1]){
      const arm=host+.204*d,elbow=[arm+.085*d,1.18,.09],hand=[arm+.144*d,1.239,.41];
      stick([arm,1.461,-.19],elbow,.086,0x394656,cone);
      stick(elbow,hand,.055,0xc78559,cone);
      place(...hand,.067,.055,.073,0xe1ad7a,ball);
      place(host+.026+.061*d,1.676,.013,.016,.014,.019,ink,ball);
    }
    for(let j=0;j<3;j++){
      const u=(j-1)*.746;
      if(type%2===0&&j!==0){
        for(let k=0;k<2+(j===0);k++){
          place(u,1.092+k*.149,.504,.289,.138,.289,cedar,pillar);
          place(u,1.144+k*.149,.504,.296,.033,.296,brass,pillar);
        }
        for(let k=0;k<6;k++)place(u+.157*Math.sin(k*pi/3),1.353,.504+.157*Math.cos(k*pi/3),.084,.072,.084,0xffdeb7,ball);
        if(j===2)steam.push(world(u,1.34,.5));
      } else {
        place(u,1.066,.528,.661,.08,.57,timber);
        for(const d of [-1,1])place(u,1.117,.531+.261*d,.636,.092,.038,cedar);
        for(let k=0;k<19;k++){
          const off=k%5*.115-.222+random()*.029,v=.356+Math.floor(k/5)*.117;
          const fruit=[0xd5421c,0xbabc37,0xfb9418,0x94233a][(type+j)%4];
          place(u+off,1.155+random()*.066,v,.07,.079,.068,fruit,ball);
        }
      }
    }
    for(let i=0;i<4;i++){
      const r=.06+random()*.065;
      place(w*(i/5-.3),1.2,-.71,r,.33,r,i%2?jade:0xb8844b,pillar);
      place(w*(i/5-.3),1.41,-.71,r*.48,.105,r*.48,bronze,pillar);
    }
    const corner=.52*w*left;
    for(let j=0;j<2;j++){
      place(corner,.203+j*.36,.39,.53,.315,.52,iron);
      for(let n=0;n<3;n++)place(corner,.094+j*.36+n*.107,.661,.57,.085,.035,cedar);
    }
  }

  function arcade(s,steam) {
    const x=C+s*14.2;
    const wall=-13.92;
    // Hinged doors, illuminated door pulls, copper drainpipes and utility units.
    panel(x,1.58,wall,3.02,2.99,0,[1024,s===1?0:512,512,512]);
    for(let j=-1;j<=1;j++)part(x+j*1.53,1.65,wall+.075,.127,3.29,.137,timber);
    for(const d of [-1,1]){
      part(x+d*.125,1.239,wall+.151,.043,.633,.053,brass);
      part(x+d*.125,1.239,wall+.127,.1,.8,.07,bronze);
    }
    const tube=C+s*12.69;
    for(let j=0;j<3;j++){
      const px=tube+j*s*.267,r=j===0?.114:.056;
      const y=8.6+j*.48,mat=j===1?jade:bronze;
      rod(px,.16,-13.65,px,y,-13.65,r,mat);
      for(let k=1;k<12;k++)part(px,k*.69,-13.65,r+.021,.08,r+.021,iron,pillar);
      let a=[px,y,-13.65];
      for(let k=1;k<=5;k++){
        const angle=pi*k/10;
        const b=[px+.91*s*(1-Math.cos(angle)),y+.91*Math.sin(angle),-13.65];
        rod(...a,...b,r,mat);a=b;
      }
      rod(...a,px+s*3.74,y+.91,-13.65,r,mat);
    }
    const vent=C+s*12.13;
    for(let i=0;i<(s===1?2:1);i++){
      const py=5.24+i*1.11;
      part(vent,py,-14.01,1.42,.97,.86,iron);
      part(vent,py,-13.566,1.32,.87,.066,0x607075);
      part(vent-s*.21,py,-13.503,.384,.057,.384,ink,pillar,pi/2);
      for(let n=0;n<9;n++){
        const a=tau*n/9;
        part(vent-s*.21+Math.sin(a)*.18,py+Math.cos(a)*.18,-13.47,.092,.31,.028,0x46535a,plain,0,0,-a-.38);
      }
      for(let n=-4;n<=4;n++)part(vent,py+n*.09,-13.444,1.23,.025,.034,ink);
      part(vent-s*.21,py,-13.411,.078,.057,.078,bronze,pillar,pi/2);
    }
    banner(C+s*(s===1?11.41:15.89),s===1?8.72:7.31,-12.82,1.02,
      s===1?4.39:3.32,s===1?0:1,-s*.26);
    for(let k=0;k<4;k++){
      const z=-19.7-k*8.99;
      banner(C+s*(10.23-k*.18),6.98+(k%2)*.8,z+1.6,.83,3.33,(k+(s===1?2:0))%4,-s*.17);
      rod(C+s*12.44,6.98+(k%2)*.8,z+1.6,C+s*(10.23-k*.18),6.98+(k%2)*.8,z+1.6,.051,bronze);
      panel(C+s*11.68,1.725,z-2.1,2.64,3.1,-s*pi/2,[1024,k%2?0:512,512,512]);
    }
    stall(C+s*10.89,s===1?-12.44:-13.94,-s*.27,s===1?0:1,steam);
    stall(C+s*10.31,s===1?-24.3:-28.6,-s*pi/2,s===1?3:2,steam);
    stall(C+s*10.36,s===1?-39.3:-45.1,-s*pi/2,s===1?2:1,steam);
    stall(C+s*10.42,s===1?-83:-91,-s*pi/2,s===1?1:3,steam);

    // Narrow kerbs leave the central aisle and all six pedestrian lanes clear.
    for(let k=0;k<3;k++){
      const dz=-11.65-k*12.28,off=C+s*2.63;
      part(off,.388,dz,.128,.769,.128,ink,pillar);
      part(off,.123,dz,.203,.254,.203,iron,cone);
      part(off,.761,dz,.133,.104,.133,bronze,cone);
      light(off,.638,dz,.237,.039,.237,s===1?0xff801f:0x2befe1,.91);
      part(off,.016,dz,.318,.01,.318,ink,pillar);
    }
    for(let k=0;k<8;k++){
      const px=C+2.015*s,z=-7.88-5.74*k;
      part(px,.019,z,.44,.027,1.39,ink);
      for(const side of [-1,1])part(px+side*.222,.039,z,.039,.027,1.412,iron);
      for(let j=-7;j<=7;j++)part(px,.037,z+j*.091,.408,.022,.046,iron);
      for(let j=0;j<3;j++){
        const p=C+s*(2.31+random()*6.11);
        part(p,.026,z+.94+random(),.106,.011,.152,j%2?0x59372e:0x967a55,plain,0,random()*pi);
      }
    }
  }

  const roofRand=rng(8123);
  function planter(x,y,z,w,side=false) {
    const pot=(u,h,d,a,b,c,color,shape,rz=0)=>
      part(x+(side?d:u),y+h,z+(side?u:d),a,b,c,color,shape,0,side?pi/2:0,rz);
    pot(0,.22,0,w,.44,.49,jade);
    pot(0,.442,0,w+.071,.075,.57,bronze);
    for(let i=0;i<7;i++){
      const offset=(roofRand()-.5)*w*.9,sway=roofRand()-.5;
      const green=[0x2d704c,0x4d7744,0x336953,0x739247][i%4];
      const h=.17+roofRand()*.31;
      pot(offset,.42+h,roofRand()*.31-.16,.18,h+.069,.162,green,ball,sway*1.74);
      if(i%2)pot(offset,.58+h,.146,.217,.146,.23,green,ball);
    }
  }

  // Both galleries facing the main crossing open out into tea terraces.
  function veranda(x,z,y,w,level,lamp) {
    const s=x<C?1:-1,r=(w-2)/2;
    for(const alongZ of [false,true]){
      const at=(u,h,d)=>[x+(alongZ?s*d:u),y+h,z+(alongZ?u:d)];
      const fit=(u,h,d,a,b,c,col,g=plain)=>part(...at(u,h,d),a,b,c,col,g,0,alongZ?pi/2:0);
      // Gilded ears, transoms, knee braces and narrow balustrade spindles.
      for(const [h,depth,col] of [[.81,.109,bronze],[1.37,.076,jade],[3.97,.37,timber],[4.16,.42,bronze]])
          fit(0,h,r,alongZ?r*2-depth:r*2+.19,h>3?.143:.078,depth,col);
      for(let j=-8;j<=8;j++){
        const off=r*j/8.4;
        fit(off,1.064,r,.055,.716,.063,j%2?jade:bronze);
        if(j%2===0){
          fit(off,3.94,r+.41,.18,.29,1.04,j%4?jade:timber);
          fit(off,3.94,r+.95,.141,.206,.06,brass);
        }
      }
      for(const i of [-3,-1,1,3]){
        const u=i*r/3;
          if(!alongZ||i!==3){
            fit(u,3.64,r,.51,.296,.73,jade);
            fit(u,3.73,r,.89,.143,.87,bronze);
          }
        for(const d of [-1,1])rod(...at(u,3.08,r),...at(u+d*.63,3.89,r),.114,cedar,plain);
      }
      // The dining room wall is recessed behind the inner row of pillars.
      for(const d of [-1,1]){
        const a=d*r*.565;
        const yaw=alongZ?s*pi/2:0;
        panel(...at(a,2.199,r-1.514),1.966,3.132,yaw,[1024,level%2?0:512,512,512]);
        const pos=at(a,3.084,r+.23);
        rod(...at(a,4,r+.23),...at(a,3.58,r+.23),.027,bronze);
        lamp(...pos,.36,level%3===1&&d===-1);
        ctx.paint?.(...pos,0xff7338,3.41,.38);
      }
      if(level%2===0)planter(...at(r*.24,.504,r-.43),1.61,alongZ);
      const table=(level%2===1?.31:-.31)*r;
      fit(table,.942,r-.9,.082,.89,.082,bronze,pillar);
      fit(table,1.421,r-.9,.516,.083,.516,cedar,pillar);
      fit(table,1.58,r-.9,.09,.241,.09,jade,pillar);
      for(const d of [-1,1]){
        fit(table+d*.74,1.047,r-.93,.4,.946,.46,timber);
        fit(table+d*.87,1.618,r-.91,.084,.457,.43,bronze);
        fit(table+d*.29,1.527,r-.93,.069,.129,.069,0xcab286,pillar);
      }
      const p=at(0,3.78,r-1.22);
      light(...p,r*1.49,.043,.13,0xffa14c,1.05,alongZ?pi*.5:0);
      if(level===1||level===3){
        const a=at(-r*.136,.103,r+.027);
        panel(...a,3.51,.645,alongZ?s*pi/2:0,[0,384,1024,256]);
      }
    }
  }

  function rooftop(x,z,w,y,steam) {
    const span=Math.min(11,w),large=w>20;
    const plate=(a,h,b,sx,sy,sz,color,geo=plain,ry=0)=>part(x+a,y+h,z+b,sx,sy,sz,color,geo,0,ry);
    // Weatherproof utility cabinet with separate fan cowls, grated intake and a hot stack.
    plate(0,2.24,0,span+.11,.127,8.16,0x45565b);
    plate(0,.29,4.1,span+.32,.4,.21,iron);
    for(const d of [-1,1]){
      for(let j=0;j<6;j++)plate(span*d*.281,.69+j*.232,4.1,span*.342,.113,.174,j%3?0x424953:jade);
      plate(d*(span*.5+.047),1.14,0,.128,1.78,7.27,iron);
      for(let k=0;k<8;k++)plate(d*(span*.5+.112),.58+.17*k,0,.162,.059,6.9,0x637272);
      plate(d*span*.401,2.78,-3.01,.361,1.48,.361,bronze,pillar);
      plate(d*span*.401,3.331,-3.01,.492,.178,.492,ink,pillar);
      plate(d*span*.401,3.482,-3.01,.59,.131,.59,iron,cone);
      if(d===1)steam.push([x+d*span*.401,y+3.573,z-3.01]);
    }
    for(const j of [-1,0,1]){
      plate(j*3,2.874,0,1.099,.204,1.099,iron,pillar);
      plate(j*3,2.978,0,.911,.061,.911,ink,pillar);
      for(let n=0;n<6;n++){
        const a=n*pi/3;
        plate(j*3+.461*Math.sin(a),3.044,.461*Math.cos(a),.332,.049,.713,0x586464,plain,a+.37);
      }
      plate(j*3,3.09,0,.196,.13,.196,bronze,pillar);
    }
    for(let k=0;k<3;k++){
      const px=x+(k-1)*.43,py=y+2.46+k*.159;
      rod(px,py,z+1.47,px,py,z+4.453,.104,k===1?bronze:iron);
      rod(px,py,z+4.453,px,y+.219,z+4.453,.104,k===1?bronze:iron);
      rod(px,y+.219,z+4.453,px+.54*w*.76,y+.219,z+4.453,.104,k===1?bronze:iron);
    }
    for(const d of [-1,1]){
      for(const h of [.54,1.01]){
        plate(0,h,d*5.85,w,.054,.061,h>.9?bronze:iron);
        plate(d*(w*.5-.16),h,0,.059,.064,11.75,h>.9?bronze:iron);
      }
      for(let i=-3;i<=3;i++){
        plate(i*w*.16,.546,d*5.85,.086,1.12,.087,iron);
        plate(d*(w*.5-.16),.546,i*1.91,.086,1.12,.087,iron);
      }
    }
    // The broad southern podium has a separate restaurant deck surrounding
    // its plant room. The narrow rear service towers have only roof equipment.
    if(!large)return;
    for(const d of [-1,1]){
      const tx=x+d*8.68;
      for(let j=-6;j<=6;j++)
        plate(d*8.68,.049,j*.84,5.37,.102,.819,j%3?0x513231:0x343238);
      for(const b of [-1,1]){
        plate(d*8.68+b*1.962,1.43,-3.87,.113,2.78,.117,timber);
        plate(d*8.68+b*1.962,2.622,.048,.134,.112,7.98,bronze);
      }
      for(const h of [.56,.994])plate(d*8.68,h,4.07,4.41,.084,.084,bronze);
      for(let n=-2;n<=2;n++){
        const u=d*8.68+n*.981;
        plate(u,1.449,4.07,.074,2.782,.079,timber);
        plate(u,2.72,.07,.945,.091,8.091,n%2?0x72261e:0x682221);
        plate(u,2.59,4.072,.903,.244,.061,0x551f21);
        plate(u,2.439,4.072,.956,.047,.073,brass);
      }
      light(tx,y+2.451,z+3.89,4.62,.059,.097,0xff9d38,1.35);
      ctx.paint?.(tx,y+1.76,z+3.7,0xff8f36,4.12,.654);
      for(let j=-1;j<=1;j++){
        planter(tx+d*1.99,y+.114,z+2.81*j,1.895,true);
        plate(d*8.68,.57,2.81*j,.14,.947,.14,iron,pillar);
        plate(d*8.68,1.065,2.81*j,.71,.081,.71,cedar,pillar);
      }
    }
    // Climbing hot-water supply, maintenance ladders and residential extensions.
    for(const h of [4.09,8.31,12.53]){
      const edge=x+w/2+.72;
      part(edge,h,z,1.46,.205,11.41,iron);
      for(const rise of [.53,1.02])part(edge+.66,h+rise,z,.063,.078,11.41,bronze);
      for(let j=-4;j<=4;j++)part(edge+.66,h+.53,z+j*1.38,.073,1.032,.074,iron);
      planter(edge+.38,h+.16,z+(h>7?2.81:-2.81),2.18,true);
      for(let j=-2;j<=2;j++)rod(edge+.48,h-.1,z+j*2.63,edge-.72,h-1.05,z+j*2.63,.132,iron,plain);
    }
    for(const side of [-1,1]){
      const ax=x+side*(w/2-.854);
      rod(ax,.41,z+6.14,ax,y+.45,z+6.14,.161,bronze);
      for(let j=1;j<y;j+=2.41)part(ax,j,z+6.14,.21,.126,.21,iron,pillar);
    }
    const ladder=x+3.12;
    for(const d of [-1,1])part(ladder+.416*d,y*.5+.48,z+6.3,.063,y+.84,.083,0x626b76);
    for(let j=0;j<y+.43;j+=.42)part(ladder,j,z+6.3,.891,.058,.074,0x494d53);
    light(x,y-.26,z+5.997,w-.56,.082,.11,0xff611f,.91);
  }

  function windowDeck(x,z,w,y,dir,lamp) {
    const outer=z+1.12*dir;
    part(x,y,z+.61*dir,w,.223,1.24,0x292730);
    part(x,y+.149,outer,w-.082,.101,.093,bronze);
    part(x,y+1.12,outer,w,.091,.114,cherry);
    for(let j=-4;j<=4;j++)part(x+j*w*.117,y+.583,outer,.085,1.117,.085,j%2?iron:bronze);
    for(const d of [-1,1]){
      const edge=x+w*.403*d;
      part(edge,y+1.776,outer,.114,3.64,.104,timber);
      rod(edge,y+2.67,outer,edge-.56*d,y+3.491,outer,.139,bronze,plain);
      part(edge,y+3.474,outer,.46,.246,.41,jade);
    }
    part(x,y+3.67,outer,w+.42,.195,.38,timber);
    light(x,y+3.49,outer,w*.87,.071,.19,0xff9938,.92);
    if(dir>0){
      planter(x-.21*w,y+.152,z+.78,1.41);
      for(const d of [-1,1])lamp(x+d*w*.237,y+2.953,outer,.373,d===1);
    }
  }

  function finish(steam) {
    gate(-16.65);
    bucket=fine;
    for(const side of [-1,1])arcade(side,steam);
    for(const [root,list] of sets)for(const [geo,items] of list){
      const mesh=new T.InstancedMesh(geo,mat,items.length);
      items.forEach(([m,color],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color);});
      root.add(mesh);
    }
    const bulbs=new T.InstancedMesh(plain,new T.MeshBasicMaterial(),lights.length);
    lights.forEach(([m,color],i)=>{bulbs.setMatrixAt(i,m);bulbs.setColorAt(i,color);});
    fine.add(bulbs);
    const faces=new T.BufferGeometry();
    faces.setAttribute('position',new T.Float32BufferAttribute(panelPos,3));
    faces.setAttribute('uv',new T.Float32BufferAttribute(panelUV,2));
    faces.setAttribute('flutter',new T.Float32BufferAttribute(flutter,1));
    faces.setIndex(panelIndex);faces.computeVertexNormals();
    atlas.onBeforeCompile=shader=>{
      shader.uniforms.clothTime=clock;
      shader.vertexShader='attribute float flutter;uniform float clothTime;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          transformed.z+=flutter*.114*sin(position.y*1.82+position.x+clothTime*2.13);
          transformed.x+=flutter*.078*cos(position.z*.42+clothTime*1.7);
        `);
    };
    near.add(new T.Mesh(faces,atlas));
    return p=>{
      const d2=(p.x-C)**2+(p.z+39)**2+(p.y-6)**2;
      fine.visible=d2<93*93;
      near.visible=d2<163*163;
    };
  }
  return {hip,veranda,rooftop,windowDeck,finish};
}

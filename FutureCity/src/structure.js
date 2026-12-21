import * as T from 'three';
import {rng} from './batches.js';
import {viaduct} from './viaduct.js';

export function createSpans(ctx){
  const {scene,box,glow,beam,flare,sign}=ctx,r=rng(410);
  const routes={walk:[],roads:[],skywalks:[],stairs:[],lifts:[],balconies:[]};
  const gun=0x344553, trim=0x53697b,deck=0x14202b,white=0x96deff,amber=0xff8940,cyan=0x1cdfff;
  const tubes=[],glass=[];
  function axis(x,z,across){
    function pt(a,b,y){return across?[x+a,y,z+b]:[x+b,y,z+a]}
    function solid(a,b,y,l,w,h,col,light=0){(light?glow:box)(...pt(a,b,y),across?l:w,h,across?w:l,col,light||0)}
    function line(a,b,h,A,B,H,w,c,int=0){beam(...pt(a,b,h),...pt(A,B,H),w,c,int)}
    return {pt,solid,line};
  }
  // Vehicular skyways run in continuous lanes through the street grid.
  function freeway(x,z,across,y,length){
    const {pt,solid,line}=axis(x,z,across),w=10.6;
    const [x1,,z1]=pt(-length/2,0,y),[x2,,z2]=pt(length/2,0,y);
    routes.roads.push({x1,z1,x2,z2,y,width:9});
    ctx.obstacle(x,z,y-1.38,y,across?length:w,across?w:length);
    solid(0,0,y-.56,length,w,1.12,deck);
    for(let s of [-1,1]){
      solid(0,s*4.96,y+.24,length-.28,.48,.58,trim);
      solid(0,s*5.18,y+.56,length,.1,.09,s===1?amber:white,2);
      solid(0,s*5.3,y-.71,length-.31,.13,.2,cyan,1.25);
      solid(0,s*4.54,y+.011,length,.13,.016,0xb7cdd1);
      solid(0,s*3.8,y-1.38,length-.24,.42,.64,gun);
    }
    for(let a=-length/2+4;a<length/2;a+=8){
      solid(a,0,y+.012,3,.16,.016,0xece8cf);
      if((a+length/2-4)%32===0){
        solid(a,0,y-1.57,.6,w,.78,gun);
        for(const s of [-1,1]){
          solid(a,s*5.14,y,.68,.64,1.36,gun);
          solid(a,s*5.5,y+.21,.2,.1,.4,amber,2.8);
        }
      }
    }
    for(let a=-length/2+32;a<length/2;a+=64){
      for(const s of [-1,1]){
        line(a,s*4.7,y-1.76,a,s*16.3,y-7,.72,trim);
        line(a,s*4.7,y-1.76,a+3,s*16.3,y-7,.5,gun);
      }
    }
  }
  freeway(0,-64,true,61,1024);
  viaduct(ctx,routes);
  freeway(0,128,true,106,1024);
  freeway(192,0,false,54,1024);
  function bridge(x,z,across,y,type){
    const {pt,solid,line}=axis(x,z,across);
    const [x1,,z1]=pt(-15.73,0,y),[x2,,z2]=pt(15.73,0,y);
    const tube=type===2,w=tube?6.2:4.4,edge=w*.5;
    ctx.obstacle(x,z,y-1.26,y,across?32:w,across?w:32);
    routes.walk.push({x1,z1,x2,z2,y,width:w-.65});
    const light=r()>.4?white:amber;
    // The walking surface owns y. The old underframe ended at exactly
    // the same depth across the whole deck, including the glass tubes.
    solid(0,0,y-.39,33,w,.58,gun);
    solid(0,0,y-.05,32.68,w-.12,.1,0x596575);
    if(Math.abs(x)<97&&Math.abs(z)<178){
      for(let k=-15;k<=15;k+=2)solid(k,0,y+.006,.037,w-.83,.012,gun);
      for(const s of [-1,1]){
        solid(0,s*(edge-.36),y+.009,32,.081,.018,0xb2c5ba);
        for(let k=-14;k<=14;k+=4)solid(k,s*(edge-.36),y+.025,.46,.087,.028,white,1.46);
        for(const a of [-14,14]){
          solid(a,s*edge,y+1.56,.21,.23,3.1,gun);
          solid(a,s*edge,y+2.76,.22,.25,.52,light,2.4);
          line(a,s*edge,y-1.2,Math.sign(a)*16,s*edge,y-4,.36,trim);
        }
      }
    }
    for(let side of [-1,1]){
      const b=side*edge;
      solid(0,b,y-.21,32.6,.18,.44,deck);
      solid(0,b+side*.1,y-.135,32.46,.08,.08,light,2.65);
      solid(0,b,y+1.19,32.6,.12,.11,trim);
      solid(0,b,y+1.11,32.6,.054,.04,light,1.82);
      solid(0,b*.8,y-1.48,32.6,.29,.26,trim);
      if(type>0)solid(0,b,y+3.79,32.6,.21,.26,gun);
      for(let i=-16;i<16;i+=4){
        line(i,b*.8,y-.58,i+2,b*.8,y-1.51,.17,gun);
        line(i+2,b*.8,y-1.51,i+4,b*.8,y-.58,.17,gun);
        solid(i,b,y+.59,.115,.138,1.22,trim);
        solid(i+2,b,y+.59,.08,.08,1.22,trim);
        if(type===1){
          line(i,b,y,i+((i+16)%8===0?4:-4),b,y+3.75,.21,trim);
          solid(i,b,y+1.88,.16,.24,3.76,gun);
        }
      }
      if(type===0)glass.push([...pt(0,b,y+.5),across?32:.04,1,across?.04:32]);
      for(let a of [-13,13]){
        solid(a,b,y-.2,.65,.36,1.05,trim);
        flare(...pt(a,b+side*.5,y-.08),3.2,light,.35);
      }
    }
    for(let j=-16;j<=16;j+=8){
      solid(j,0,y-1.25,.26,w,.24,trim);
      solid(j,0,y-.7,.086,w-.5,.09,light,2.4);
    }
    if(type===1){
      solid(0,0,y+3.95,32,w+.42,.31,deck);
      for(let j=-14;j<16;j+=4)solid(j,0,y+3.74,.3,w-.38,.12,white,2.5);
    }
    if(tube){
      tubes.push([x,y+1.78,z,across]);
      for(let k=-16;k<=16;k+=4){
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6,b=a+Math.PI/6;
          line(k,Math.sin(a)*3.5,y+1.78+Math.cos(a)*3.5,k,Math.sin(b)*3.5,y+1.78+Math.cos(b)*3.5,.19,trim);
        }
        solid(k,0,y+4.62,.18,3.2,.09,white,2.4);
      }
      for(let s of [-1,1]){
        solid(0,s*3.5,y+1.8,32.29,.12,.2,gun);
        solid(0,s*2.46,y+4.27,31.76,.09,.09,light,1.9);
      }
    }
  }
  bridge(0,-35,true,21,0);bridge(0,-94,true,56,2);bridge(0,-163,true,99,1);
  bridge(0,-105,true,142,0);bridge(0,-214,true,18,1);bridge(0,28,true,71,2);
  bridge(0,96,true,25,0);bridge(-41.5,0,false,49,1);bridge(33,0,false,52,0);
  bridge(-64,-34,true,138,0);bridge(-64,-103,true,153,2);bridge(-64,30,true,25,1);
  bridge(-64,-151,true,105,1);bridge(-64,85,true,139,1);
  bridge(-98,-64,false,126,0);bridge(-30,-64,false,82,2);
  bridge(64,25,true,29,2);bridge(64,100,true,59,1);
  for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++){
    if(Math.abs(a)<=2&&Math.abs(b)<=2||r()<.36)continue;
    const across=r()<.5,x=a*64+(across?0:32),z=b*64+(across?32:0);
    bridge(x,z,across,[19,26,58,74,97,132,148][r()*7|0],r()<.45?0:1);
  }
  const glassMat=new T.MeshPhysicalMaterial({color:0x478fb2,transparent:true,metalness:.55,roughness:.18,
    opacity:.32,side:T.DoubleSide,forceSinglePass:true,depthWrite:false});
  const skylights=new T.InstancedMesh(new T.CylinderGeometry(3.46,3.46,32,24,1,true),glassMat,tubes.length);
  const o=new T.Object3D();
  tubes.forEach(([x,y,z,across],k)=>{
    o.position.set(x,y,z);o.rotation.set(across?0:Math.PI/2,0,across?Math.PI/2:0);
    o.updateMatrix();skylights.setMatrixAt(k,o.matrix);
  });
  scene.add(skylights);o.rotation.set(0,0,0);
  const handrails=new T.InstancedMesh(new T.BoxGeometry(),glassMat,glass.length);
  glass.forEach(([x,y,z,w,h,d],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.updateMatrix();handrails.setMatrixAt(i,o.matrix)});
  scene.add(handrails);
  // A diagonal glass passage cuts across the station canyon. Build every
  // hoop in the same basis as the cylinder and the pedestrian centreline.
  {
    const y=26.8,angle=-Math.atan(.41),s=Math.sin(angle),c=Math.cos(angle);
    const length=33.4/c;
    const at=(u,v,h)=>[c*u+s*v,y+h,-82-s*u+c*v];
    const tube=new T.Mesh(new T.CylinderGeometry(3.37,3.37,length,40,1,true),glassMat);
    tube.rotation.set(0,angle,Math.PI*.5,'YXZ');
    tube.position.set(...at(0,0,1.73));scene.add(tube);
    box(...at(0,0,-.27),length,.54,5.44,gun,angle);
    for(let k=0;k<=20;k++){
      const u=(k/20-.5)*length;
      ctx.obstacle(c*u,-82-s*u,y-1.71,y,3.88,6.1);
      for(let a=0;a<24;a++){
        const point=(j,t)=>at(j,3.41*Math.cos(t*Math.PI/12),1.73+3.41*Math.sin(t*Math.PI/12));
        beam(...point(u,a),...point(u,a+1),k%4?.062:.159,k%4?trim:gun);
        if(k===0)beam(...point(u,a),...point(-u,a),.096,trim);
      }
      for(const j of [-1,1]){
        box(...at(u,2.68*j,1.17),.092,2.43,.097,trim,angle);
        if(k%2===0)glow(...at(u,1.49*j,-.583),.146,.069,1.87,white,2.01,angle);
      }
    }
    for(const j of [-1,1]){
      box(...at(0,j*2.71,1.22),length,.13,.14,trim,angle);
      glow(...at(0,j*3.39,1.39),length,.066,.067,white,1.79,angle);
      glow(...at(0,j*2.64,3.64),length,.123,.157,0xffd48a,2.04,angle);
    }
    routes.skywalks.push({x1:-16,z1:-88.56,x2:16,z2:-75.44,y,width:4.58});
  }
  // Lane paint, pedestrian crossings, recessed studs.
  for(let a=-4;a<=4;a++)for(let b=-4;b<4;b++)for(let across of [true,false]){
    if(!across&&a===2&&(b===-1||b===-2))continue;
    const {solid}=axis(across?b*64+32:a*64,across?a*64:b*64+32,across);
    for(let s of [-1,1]){
      solid(0,s*.135,.007,40.56,.09,.012,0xe2ae63);
      solid(0,s*8.75,.007,42,.13,.012,0xbbc5cc);
      for(let j=-18;j<=18;j+=6){
        solid(j,s*4.5,.007,2.9,.12,.012,0xb8c2ce);
        solid(j,s*8.75,.016,.18,.1,.014,amber,1.3);
      }
      if(Math.abs(a)<=2&&Math.abs(b)<=2)for(let j=-8;j<=8;j++){
        solid(s*21.6,j,.008,2.55,.46,.014,0xa6b2bd);
      }
    }
  }
  // Suspended signal boxes, cable runs and service walkways on the lower decks.
  for(const [x,z] of [[0,0],[0,-64],[-64,0],[64,0],[0,64]]){
    for(const side of [-1,1]){
      const px=x+side*9.47,pz=z-side*9.88;
      box(px,3.02,pz,.18,6.1,.18,gun);
      box(px,.76,pz,.33,1.3,.33,deck);
      beam(px,5.95,pz,x+side*4.1,5.95,pz,.12,trim);
      beam(px,5.05,pz,x+side*7.76,5.95,pz,.09,trim);
      box(x+side*5.46,5.56,pz,2.34,.79,.39,deck);
      for(let k=-1;k<=1;k++){
        const lampX=x+side*5.46+k*.59;
        box(lampX,5.56,pz+.21,.47,.53,.19,gun);
        glow(lampX,5.56,pz+.325,.34,.37,.055,k===1?0x38ffda:0x26394b,k===1?2.82:.26);
      }
      flare(x+side*5.46+.59,5.56,pz+.4,2.1,0x39fcd6,.32);
    }
  }
  for(const [x,y,z,sag] of [[0,13,-43,2.5],[0,18,-47,3.4],[0,12,-91,3.9],[-64,126,-42,3.4],[-64,116,-95,6.4],[0,15,52,2.6]]){
    for(let j=0;j<3;j++){
      const anchor=u=>[x+32*u-16,y+2*u-4*u*(1-u)*(sag+j*.4),z+3*u+j*.33];
      for(let i=0;i<16;i++){
        const p=anchor(i/16);
        beam(...p,...anchor((i+1)/16),.049,deck);
        if(!j&&i%3===0)glow(...p,.095,.16,.14,amber,2.96);
      }
    }
  }
  return routes;
}

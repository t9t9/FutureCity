import * as T from 'three';
import {districtRandom} from './massing.js';

const midnight=0x192933, alloy=0x6b828f, trim=0x3f5565, pearl=0xc1e7ff;
const color=(hex,intensity=1)=>new T.Color(hex).multiplyScalar(intensity);
const plans={
  chamfer:[[-.75,1],[.75,1],[1,.75],[1,-.75],[.75,-1],[-.75,-1],[-1,-.75],[-1,.75]],
  cut:[[-.88,1],[.42,1],[1,.32],[1,-.87],[.87,-1],[-.5,-1],[-1,-.59],[-1,.88]],
  blade:[[-.8,.64],[.26,1],[.96,.36],[1,-.66],[.66,-1],[-.32,-.81],[-1,-.08],[-1,.47]]
};
for(const [key,count] of [['oval',18],['round',24]]) {
  plans[key]=Array.from({length:count},(_,i)=>[Math.sin(i*2*Math.PI/count),Math.cos(i*2*Math.PI/count)]);
}

const lerp=(a,b,t)=>a+(b-a)*t;
function contour(p,t,pad=0,elevation=0) {
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  const scale=lerp(1,p.end,t),w=p.w*.5*scale+pad,d=p.d*.5*scale+pad;
  return plans[p.shape].map(([a,b])=>{
    const h=lerp(p.lo,p.hi,t)+p.slope*t*(a+1)*.5;
    return [p.x+w*a*c+d*b*s,h+elevation,p.z-w*a*s+d*b*c];
  });
}

// A chain of convex storey sections is used both for cladding and collision.
// Narrow bars preserve the flight slot between paired towers.
function collision(p,obstacle,near) {
  const elliptical=p.shape==='oval'||p.shape==='round';
  if(!near||(!elliptical&&Math.abs(p.angle)<.18&&p.slope<.01)) {
    const mean=(2+p.end)/3;
    obstacle(p.x,p.z,p.lo,p.hi+p.slope*.51,p.ex*mean,p.ez*mean);
    return;
  }
  const clipped=contour(p,.36);
  const across=p.slope>0||p.ex>=p.ez;
  const k=across?0:2,j=2-k;
  const min=Math.min(...clipped.map(v=>v[k])),max=Math.max(...clipped.map(v=>v[k]));
  const splits=p.slope?4:3;
  for(let i=0;i<splits;i++){
    const a=lerp(min,max,i/splits),b=lerp(min,max,(i+1)/splits);
    const cross=(a+b)*.5,hits=[];
    for(let n=0;n<clipped.length;n++) {
      const u=clipped[n],v=clipped[(n+1)%clipped.length];
      if((u[k]>cross)===(v[k]>cross))continue;
      hits.push(lerp(u[j],v[j],(cross-u[k])/(v[k]-u[k])));
    }
    const center=(hits[0]+hits[1])*.5,w=Math.abs(hits[1]-hits[0]);
    obstacle(across?cross:center,across?center:cross,p.lo,p.hi+p.slope*(i+.58)/splits,
      across?b-a:w,across?w:b-a);
  }
}

function connector(p,q,level,height,depth,kit) {
  const {walls,metal,strip,beam,box,obstacle}=kit;
  const dx=q.gx-p.gx,dz=q.gz-p.gz,angle=Math.atan2(-dz,dx);
  const x=(p.gx+q.gx)*.5,z=(p.gz+q.gz)*.5;
  const pt=(u,h,v)=>[x+Math.cos(angle)*u+Math.sin(angle)*v,level+h,z-Math.sin(angle)*u+Math.cos(angle)*v];
  const A=34.8,B=depth*.5;
  for(const s of [-1,1]){
    const at=(u,h)=>pt(s*u,h,s*B);
    walls[p.style].face([at(-A,0),at(A,0),at(A,height),at(-A,height)],color(pearl,1.22),
      [0,0,3,0,3,height/124,0,height/124]);
    const end=(v,h)=>pt(s*A,h,-s*v);
    walls[q.style].face([end(-B,0),end(B,0),end(B,height),end(-B,height)],color(pearl),
      [0,0,depth/22,0,depth/22,height/124,0,height/124]);
    for(const dy of [.45,height-1.07]) {
      box(...pt(0,dy,s*B),2*A,1.14,.74,trim,angle);
      const a=pt(.12-A,dy-.25,s*(B+.4)),b=pt(A-.12,dy-.25,s*(B+.4));
      beam(...a,...b,.16,p.accent,2.12);
    }
    for(let k=-23;k<24;k+=4.6)
      beam(...pt(k,0,s*(B+.2)),...pt(k,height,s*(B+.2)),.46,alloy);
    for(const u of [-1,1]) {
      beam(...pt(u*24,-6,s*(B-1)),...pt(u*9,-.23,s*(B-1)),1.28,trim);
      beam(...pt(u*24,-3,s*(B-1)),...pt(u*9,-.23,s*(B-1)),.37,alloy);
    }
  }
  const deck=(h,r)=>[pt(-A,h,r),pt(A,h,r),pt(A,h,-r),pt(-A,h,-r)];
  metal.face(deck(height,B+.25),color(trim));metal.face(deck(0,B+.25).reverse(),color(midnight));
  for(const s of [-1,1]){
    box(...pt(0,height+.43,s*(B-.25)),2*A,.91,.33,alloy,angle);
    for(let i=-14;i<=14;i+=3.6)box(...pt(i,height+1.06,s*(B-1.8)),2.4,2.12,1.88,trim,angle);
  }
  strip.face(deck(height+.053,.28),color(0xffbd68,.67));
  obstacle(x,z,level,level+height,dx?2*A:depth,dx?depth:2*A);
}

// Major grouped developments join only above dedicated interchanges. Their
// occupied floors are in the gaps between the named air-traffic elevations.
export function groupedBuildings(sites,kit) {
  const map=new Map(sites.map(p=>[p.gx+','+p.gz,p]));
  for(const [x,z,X,Z,y,h,d] of [
    [-160,96,-96,96,197,19,14], [-160,-32,-160,32,201,16,18],
    [32,-160,32,-96,272,19,15.3], [-160,-96,-160,-32,259.8,25,16],
    [32,32,96,32,201,17,19], [-96,-96,-96,-32,202,16,14],
    [-224,-32,-160,-32,195,21,12], [-96,32,-96,96,191,14,11],
    [32,96,96,96,191,12,13]
  ]) {
    const a=map.get(x+','+z),b=map.get(X+','+Z);
    connector(a,b,y,h,d,kit);
  }
}

export function towerVolumes(p,kit) {
  const {walls,metal,strip,obstacle,box,beam,glow,lamp,mast,observationDeck,helipad,coolingBank}=kit;
  const {gx,gz,x,z,w,d,baseHeight,core,kind,accent}=p;
  const r=districtRandom(gx,gz,73019),near=Math.max(Math.abs(gx),Math.abs(gz))<=224;
  const brass=0xffbf7e;

  // Bridge bearings extend to the side of the actual parcel, including an
  // offset shaft when a narrow street frontage misses the landing centre.
  for(const {ax,sign,offset,y,width} of p.pins) {
    const mx=ax?gx:gz,mz=ax?gz:gx;
    const fx=ax?x:z,fz=ax?z:x;
    const extent=20.9-width*.5;
    const t=mz+T.MathUtils.clamp(offset,-extent,extent),corner=(ax?d:w)*.5;
    const hatch=Math.max(fz-corner+3,Math.min(fz+corner-3,t));
    // Landings outside the narrow side of the plot turn back into a lobby.
    const reach=Math.max(Math.abs(hatch-t)>.35?3.6:0,16-sign*(fx-mx)-(ax?w:d)*.5);
    if(reach<.24)continue;
    const span=width+Math.abs(hatch-t);
    const cx=mx+sign*(16-reach*.5),cz=(hatch+t)*.5;
    const at=(u,h,v)=>ax?[cx+u,y+h,cz+v]:[cz+v,y+h,cx+u];
    box(...at(0,1.34,0),ax?reach+.64:span,3.94,ax?span:reach+.64,trim);
    box(...at(0,3.44,0),ax?reach+.9:span+.36,.32,ax?span+.36:reach+.9,alloy);
    for(const s of [-1,1]){
      const v=s*span*.41;
      beam(...at(-reach*.5*sign,-2.9,v),...at(reach*.5*sign,-.68,v),.39,trim);
      beam(...at(-reach*.5*sign,2.78,s*span*.508),...at(reach*.5*sign,2.78,s*span*.508),.11,accent,1.69);
    }
    obstacle(ax?cx:cz,ax?cz:cx,y-.6,y+3.5,ax?reach:span,ax?span:reach);
  }

  const belt=(part,t,pad,height,lit=false)=>{
    const low=contour(part,t,pad,-height),high=contour(part,t,pad);
    for(let i=0;i<low.length;i++){
      const j=(i+1)%low.length;
      metal.face([low[i],low[j],high[j],high[i]],color(i%2?trim:alloy));
    }
    metal.face(high,color(0x596b79));metal.face(low.slice().reverse(),color(midnight));
    if(lit){
      const edge=contour(part,t,pad,.16);
      for(let i=0;i<high.length;i++){
        const j=(i+1)%high.length;
        strip.face([high[i],high[j],edge[j],edge[i]],color(lit===true?accent:lit,1.73));
      }
    }
  };
  for(const [index,part] of p.parts.entries()) {
    const bottom=contour(part,0),top=contour(part,1),height=part.hi-part.lo;
    const tint=color([0xcddeef,0xbac9da,0xa8c9ea,0xf0e0c4][part.style],.78+r()*.58);
    const pitch=[1.46,1.22,1.88,1.63][part.style]*(.86+r()*.29);
    const floors=height/(40*(2.74+r()*.72));
    const rounded=part.shape==='oval'||part.shape==='round';
    for(let i=0;i<bottom.length;i++) {
      const j=(i+1)%bottom.length,a=bottom[i],b=bottom[j];
      const u=Math.floor(r()*16)/16,v=Math.floor(r()*40)/40;
      const U=u+Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/pitch)/16;
      const V=t=>v+floors*(t[1]-part.lo)/height;
      walls[part.style].face([a,b,top[j],top[i]],tint,[u,v,U,v,U,V(top[j]),u,V(top[i])]);
      if((!rounded||i%3===0)&&near){
        const bright=(i+index)%4===1;
        beam(...a,...top[i],bright?.31:.57,bright?accent:0x688194,bright?2.2:0);
      }
    }
    metal.face(bottom.slice().reverse(),color(midnight));metal.face(top,color(trim));
    collision(part,obstacle,near);
    belt(part,1,.45,1.16,index===0||r()>.54);
    const interval=near ? (rounded?15:24)+r()*18 : 43+r()*33;
    for(let h=interval*.64;h<height-5;h+=interval)
      belt(part,h/height,.4+r()*.58,.6+r()*.94,r()<.37?brass:false);
    if(near && height>27 && (kind===7||kind===2||kind===1)) {
      // Vierendeel bracing follows a leaning face rather than a world axis.
      const count=Math.max(1,Math.round(height/24));
      for(let k=0;k<count;k++){
        const a=contour(part,k/count,.34),b=contour(part,(k+1)/count,.34);
        for(const f of [0,4]){
          beam(...a[f+k%2],...b[f+(k+1)%2],.47,0x798e98);
          if(kind===7)beam(...a[f+(k+1)%2],...b[f+k%2],.23,0x79919e);
        }
      }
    }
    // Reinforce overhanging masses with compression struts and a real soffit.
    if(part.lo===baseHeight&&near){
      for(let i=0;i<bottom.length;i+=rounded?3:1) {
        const [a,b,c]=bottom[i];
        const A=Math.max(x-w*.5+.48,Math.min(x+w*.5-.48,a));
        const C=Math.max(z-d*.5+.48,Math.min(z+d*.5-.48,c));
        if(Math.hypot(A-a,C-c)>1.08)beam(A,b-5.9,C,a,b+.48,c,.69,0x697b89);
      }
    }
    const {x:cx,z:cz,hi:y}=part;
    if(index===0&&kind===4) {
      helipad(cx,y+.23,cz);
      mast(cx-13,y,cz-9,12);
    }else if(index===1&&kind===6){
      observationDeck(cx,y-20,cz,accent);
      mast(cx,y+.17,cz,near?35:19);
    }else if(part.slope) {
      const high=top.reduce((a,b)=>a[1]>b[1]?a:b);
      mast(high[0],high[1]-.51,high[2],13.7);
    }else if(!(kind===1&&index===2)&&!p.parts.some(upper=>upper.lo===y)) {
      const summit=part.hi===p.cap;
      const mastHeight=summit?10+r()*21:5+r()*10;
      if(summit||near)mast(cx,y+.18,cz,mastHeight);
      if(near && part.w*part.end>17 && part.d*part.end>16 && index===p.parts.length-1)
        coolingBank(cx,y+.23,cz+4.7);
      if(near) {
        for(const s of [-1,1]) {
          const m=Math.min(3.1,part.w*part.end*.18);
          box(cx+m*s,y+1.08,cz-.93,1.34,2.16,3.71,trim);
          glow(cx+m*s,y+2.21,cz-.93,.28,.1,3.21,accent,1.56);
        }
      }
    }
    if(index===0)lamp(...top[0].map((q,i)=>i===1?q+.67:q));
  }
}

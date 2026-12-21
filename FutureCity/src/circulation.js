// Metres and seconds. Sample the same routes during live flight, time jumps
// and subframe film exposures. No animation depends on the previous frame.
const wrap=(x,n)=>x-n*Math.floor(x/n);
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const pi=Math.PI;

// Every element of a flight is a real tread or a level footfall on its rest.
// Concentric turns join the two lanes without exchanging sides at a landing.
export function stairLoop(flights){
  const feet=[],lane=.73;
  for(const direction of [1,-1]){
    for(let k=0;k<flights.length;k++){
      const which=direction>0?k:flights.length-1-k;
      const row=flights[which];
      const start=direction>0?row[0]:row.at(-1),end=direction>0?row.at(-1):row[0];
      const sign=Math.sign(end.x-start.x),dz=lane*sign;
      for(let j=0;j<row.length;j++){
        const p=row[direction>0?j:row.length-1-j];
        feet.push({x:p.x,y:p.y,z:p.z+dz});
      }
      const next=flights[which+direction];
      const tip=next?(direction>0?next[0]:next.at(-1)):end;
      const middle=(end.z+tip.z)/2,r=end.z+dz-middle;
      const n=next?Math.ceil(pi*Math.abs(r)/.45):6;
      for(let i=0;i<=n;i++){
        const a=pi*i/n;
        const h=direction>0?end.y:row.base;
        feet.push({x:end.x+sign*(.42+Math.abs(r)*Math.sin(a)),y:h,z:middle+r*Math.cos(a)});
      }
    }
  }
  for(let i=0;i<feet.length;i++){
    const p=feet[i],next=feet[(i+1)%feet.length],prev=feet[(i+feet.length-1)%feet.length];
    // Reserve room for each model's toe ahead of its ankle. On descent
    // the toe can overhang, but the heel stays in front of the last riser.
    p.riser=next.y>p.y?Math.abs(next.x-p.x)*.5:prev.y>p.y?0:-1;
  }
  // The loop has an even number of steps so the supporting leg alternates
  // through the wrap. The terminal arcs are symmetric.
  return feet;
}

export function stairPose(path,step,toe=.235){
  const n=path.length,q=wrap(step,n),i=Math.floor(q),u=q-i;
  const p=path[(i+n-1)%n],a=path[i],b=path[(i+1)%n];
  // Blend the two stride directions through each turn. Switching the
  // direction at a tread boundary would snap the hips on a tight arc.
  const dx=lerp(a.x-p.x,b.x-a.x,u),dz=lerp(a.z-p.z,b.z-a.z,u),length=Math.hypot(dx,dz);
  const sn=dx/length,cs=dz/length;
  const x=(a.x+lerp(p.x,b.x,u))*.5,z=(a.z+lerp(p.z,b.z,u))*.5;
  const y=(a.y+lerp(p.y,b.y,u))*.5;
  // The swinging sole clears the riser before going forward on ascent
  // and stays above the nosing until the last part of a descending step.
  const up=b.y-p.y,climb=up>0;
  const f=ease((u-.035)/.93);
  const raise=lerp(p.y,b.y,climb?ease(u/.53):ease((u-.47)/.53))+.081*Math.sin(pi*u);
  const bias=point=>point.riser<0?-.061:point.riser===0?0:Math.min(-.061,point.riser-toe-.009);
  const stance=(a.x-x)*sn+(a.z-z)*cs+bias(a);
  const progress=up===0?f:climb?ease((u-.217)/.769):ease((u-.014)/.769);
  const swing=(lerp(p.x,b.x,progress)-x)*sn+(lerp(p.z,b.z,progress)-z)*cs+lerp(bias(p),bias(b),progress);
  const foot=i%2?[swing,raise-y,stance,a.y-y]:[stance,a.y-y,swing,raise-y];
  return {x,y,z,sn,cs,foot,phase:pi*(i+u),slope:up/.36};
}

// The car and all five landings exchange one rider at each stop. Record
// that permutation once, including the return trips through intermediate
// floors. Nobody spawns when a door opens or changes clothes in transit.
export const stopSeconds=10.8;
const stops=[0,1,2,3,4,3,2,1],visits=[];
const waiting=[1,2,3,4,5];
let onboard=0;
do{
  for(const floor of stops){
    visits.push({floor,onboard,waiting:waiting.slice()});
    [onboard,waiting[floor]]=[waiting[floor],onboard];
  }
}while(onboard!==0||waiting.some((id,i)=>id!==i+1));

export function liftState(t,lift){
  const clock=wrap(t+lift.offset,visits.length*stopSeconds);
  const index=Math.floor(clock/stopSeconds),seconds=clock-index*stopSeconds;
  const visit=visits[index],floor=visit.floor,next=visits[(index+1)%visits.length].floor;
  const openness=ease((seconds-.12)/.79)*(1-ease((seconds-5.31)/.81));
  const u=clamp((seconds-6.32)/(stopSeconds-6.32));
  const travel=u*u*u*(10+u*(6*u-15));
  const y=lift.y+lift.rise*lerp(floor,next,travel);
  return {index,seconds,visit,y,floor,next,openness};
}

// A short walk around the waiting area. The exit is on the left, the
// queue is on the right. Points are local to the landing threshold.
const outPath=[
  [.95,.18,1.42],[1.65,-.31,.64],[2.65,-.42,-.98],[4.02,-.83,-2.91],
  [4.77,-.48,-3.61],[5.55,.51,-3.59],[6.38,.76,-2.73],[7.61,.43,-1.32]
];
const inPath=[[3,.43,-1.32],[4.23,.33,.38],[5.12,.18,1.42]];
function platformPose(path,t){
  let distance=0;
  for(let i=1;i<path.length;i++){
    const [a,x,z]=path[i-1],[b,X,Z]=path[i];
    const len=Math.hypot(X-x,Z-z);
    if(t<=b||i===path.length-1){
      let u=clamp((t-a)/(b-a));
      if(i===1)u=u*u*(2-u);
      if(i===path.length-1)u=u+u*u*(1-u);
      const forward=Math.atan2(X-x,Z-z);
      let angle=forward;
      if(i===1)angle=lerp(path===outPath?-pi:0,forward,ease((t-a+.32)/.72));
      if(i>1&&t<a+.29){
        const prev=path[i-2],prevAngle=Math.atan2(x-prev[1],z-prev[2]);
        angle=forward+(wrap(prevAngle-forward+pi,2*pi)-pi)*(1-ease((t-a)/.29));
      }
      if(i===path.length-1){
        const turn=ease((t-b+.14)/.97);
        angle=lerp(angle,path===inPath?-pi:0,turn);
      }
      const weight=ease((t-path[0][0])/.32)*(1-ease((t-path.at(-1)[0]+.38)/.38));
      return {x:lerp(x,X,u),z:lerp(z,Z,u),angle,distance:distance+len*u,weight};
    }
    distance+=len;
  }
}

export function passengers(lift,state,emit){
  const {seconds,visit,y,floor}=state;
  function place(id,p,h){
    emit(id,lift.x+p.x,h,lift.front+p.z,Math.sin(p.angle),Math.cos(p.angle),p.distance,p.weight);
  }
  for(let k=0;k<5;k++){
    if(k===floor){
      place(visit.waiting[k],platformPose(inPath,seconds),y);
      place(visit.onboard,platformPose(outPath,seconds),lift.y+k*lift.rise);
    }else{
      // A full trip always lasts longer than the walk back to the queue.
      place(visit.waiting[k],platformPose(outPath,stopSeconds),lift.y+k*lift.rise);
    }
  }
}

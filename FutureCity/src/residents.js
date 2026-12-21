import {rng} from './batches.js';
import {stairPose,liftState,passengers} from './circulation.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const smooth=u=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u)};
// Forward extents of the five Blender shoes below the ankle, in metres.
const toes=[.241,.219,.212,.2,.186];

export function residents(routes,coats,portrait,street,bound,frustum){
  const rand=rng(81325);
  function person(model){
    return {model,scale:.949+.105*rand(),tint:coats[Math.floor(rand()*coats.length)],
      seed:rand()*26,kind:0,weight:0,param:0};
  }
  for(const [i,lift] of routes.lifts.entries()){
    lift.riders=Array.from({length:6},(_,j)=>person((j*3+i)%5));
  }
  for(const stair of routes.stairs){
    stair.walkers=Array.from({length:stair.count},(_,i)=>{
      const actor=person((i*3+Math.floor(rand()*2))%5);
      actor.toe=toes[actor.model]*actor.scale*1.037;
      actor.offset=stair.path.length*(i+(.54*rand()-.27))/stair.count;
      return actor;
    });
  }
  for(const group of routes.balconies){
    const {yaw,x,z,wide}=group,s=Math.sin(yaw),c=Math.cos(yaw);
    const count=wide||rand()<.387?3:2,first=Math.floor(rand()*5);
    group.delay=rand()*21;
    group.phrase=3.11+rand()*1.51;
    const seats=count===3?[[-.91,.216],[.883,.184],[.046,wide?-.67:-.295]]:[[-.626,.09],[.659,-.076]];
    group.people=seats.map(([u,v],i)=>{
      const actor=person([0,2,4,1,3][(i+first)%5]);
      actor.x=x+c*u+s*v;actor.z=z-s*u+c*v;
      actor.angle=yaw+Math.atan2(-u,-v)+.15*(rand()-.5);
      return actor;
    });
  }

  return (t,eye)=>{
    function put(a,x,y,z,sn,cs,phase,kind,weight=0,param=0,foot=null){
      bound.center.set(x,y+.95,z);bound.radius=1.29;
      const d=eye.distanceToSquared(bound.center);
      if(d>114**2||!frustum.intersectsSphere(bound))return;
      a.time=t+a.seed;a.kind=kind;a.weight=weight;a.param=param;a.foot=foot;
      (d<13**2?portrait:street).put(x,y,z,sn,cs,a.scale,a.tint,phase,a);
    }
    for(const stair of routes.stairs){
      const anchor=stair.path[0];
      if(Math.abs(eye.x-anchor.x)>142||Math.abs(eye.z-anchor.z)>142)continue;
      for(const a of stair.walkers){
        // A bounded variation in cadence preserves spacing through the bends.
        const p=stairPose(stair.path,a.offset+1.776*t+.62*Math.sin(t*.46+a.seed),a.toe);
        put(a,p.x,p.y,p.z,p.sn,p.cs,p.phase,1,1,p.slope,p.foot);
      }
    }
    for(const lift of routes.lifts){
      const state=liftState(t,lift);
      lift.update(state);
      passengers(lift,state,(id,x,y,z,sn,cs,distance,weight)=>{
        const a=lift.riders[id];
        put(a,x,y,z,sn,cs,distance*4.87/a.scale,3,weight);
      });
    }
    for(const group of routes.balconies){
      if(group.entry&&!group.entry.visible)continue;
      const {people,y}=group;
      const clock=(t+group.delay)/group.phrase,n=people.length;
      const turn=Math.floor(clock),speaker=turn%n,u=clock-turn;
      for(let i=0;i<n;i++){
        const a=people[i],talk=i===speaker;
        // The speaker alternates eye contact. A listener turns toward
        // the next voice as the current gesture comes to rest.
        const toward=j=>wrap(Math.atan2(people[j].x-a.x,people[j].z-a.z)-a.angle);
        const gaze=j=>j===i?toward((i+1)%n):toward(j);
        const aim=talk?gaze(i)+(gaze((i+n-1)%n)-gaze(i))*smooth((u-.36)/.36):gaze(speaker);
        const last=(speaker+n-1)%n;
        const previous=last===i?gaze((i+n-1)%n):gaze(last);
        const angle=previous+(aim-previous)*smooth(u/.18);
        const yaw=a.angle+.31*angle+.024*Math.sin(.92*t+a.seed);
        const beat=talk?smooth(u/.17)*smooth((1-u)/.26)*(.84+.16*Math.sin(t*4.8+a.seed)):0;
        put(a,a.x,y,a.z,Math.sin(yaw),Math.cos(yaw),a.seed,2,beat,-.69*angle);
      }
    }
  };
}

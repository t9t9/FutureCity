import * as T from 'three';

// The transfer deck at the media crossing. The two lifted footways join
// the corner lobbies above the freight route and below the 84 m air lane.
export function concourse(ctx,routes){
  const {box,beam,glow,sign,flare,obstacle,paint}=ctx;
  const h=72.2,gun=0x293c50,al=0x93a4ad,night=0x101e2c,white=0xf8ebce;
  for(const [step,side] of [[1,0],[-1,1]]){
    const length=Math.hypot(33,41),angle=Math.atan2(-41*step,33);
    const c=Math.cos(angle),s=Math.sin(angle),stop=length*.5;
    const point=(u,v,y)=>[u*c+v*s,h+y,-u*s+v*c];
    const piece=(u,v,y,a,b,d,col,f=0)=>
      (f?glow:box)(...point(u,v,y),a,b,d,col,...(f?[f,angle]:[angle]));
    const [x1,,z1]=point(-stop+.44,0,0),[x2,,z2]=point(stop-.44,0,0);
    routes.walk.push({x1,x2,z1,z2,y:h,width:3.69});
    const tint=side?0x67c9ff:0xffbb61;
    for(let k=-13;k<=13;k++){
      const u=k*2;
      const [x,,z]=point(u,0,0);
      obstacle(x,z,h-1.2,h,4,4);
      if(side&&Math.abs(k)<=1)continue;
      piece(u,0,-.45,1.992,.724,4.63,gun);
      piece(u,0,-.044,1.98,.088,4.39,side?0x7f8892:0x9ba3a4);
      piece(u,.031,.008,1.9,.015,.051,0xffb847);
      piece(u,0,-.96,.152,.27,4.24,night);
      for(const j of [-1,1]){
        piece(u,1.65*j,.014,1.96,.016,.091,white,1.32);
        piece(u,2.25*j,-.58,2,.66,.19,al);
        piece(u,2.36*j,-.48,1.87,.1,.09,tint,2.71);
        piece(u,1.96*j,-1.159,2,.165,.183,al);
        beam(...point(u-1,1.96*j,k%2?-.66:-1.2),...point(u+1,1.96*j,k%2?-1.2:-.66),.107,gun);
        if(Math.abs(k)<2)continue;
        piece(u,2.14*j,.625,.078,1.25,.089,al);
        for(const y of [.4,.78,1.184])piece(u,2.14*j,y,2,.06,.079,al);
        if(k%5===2*j){
          piece(u,2*j,1.95,.094,3.95,.091,night);
          piece(u,1.706*j,3.993,.196,.162,.78,gun);
          piece(u,1.63*j,3.89,.141,.066,.605,white,4.1);
          flare(...point(u,1.63*j,3.81),1.93,white,.36);
          paint(...point(u,1.63*j,3.62),white,4.23,.36);
        }
        if(k%7===j*3){
          piece(u,1.86*j,.42,1.64,.732,.51,gun);
          piece(u,1.86*j,.81,1.62,.131,.56,al);
          for(let a=-2;a<=2;a++)piece(u+a*.298,1.86*j,.962,.292,.21+.19*Math.cos(a*32+k),.443,0x304d33);
        }
      }
    }
    for(const j of [-1,1]){
      piece(stop*j,0,1.74,1.98,3.5,4.15,night);
      piece((stop-1.1)*j,0,3.65,3.94,.28,5.38,al);
      piece((stop-1.25)*j,0,3.41,3.25,.086,4.9,tint,2.86);
      sign(...point((stop-2.51)*j,0,2.82),3.84,.79,angle-Math.PI*.5*j,side?'WEST  /  72':'EAST  /  72',tint,0);
    }
  }
  // One cap, rather than four rotated rectangles a millimetre apart.
  const joint=new T.Mesh(new T.CylinderGeometry(3.94,3.94,1,8,1,false,Math.PI/8),
    new T.MeshStandardMaterial({color:0x81909e,metalness:.49,roughness:.43}));
  joint.name='Transfer · octagonal landing';
  joint.position.set(0,h-.454,0);ctx.scene.add(joint);
  for(let k=0;k<4;k++){
    const angle=k*Math.PI*.25;
    for(const j of [-1,1]){
      const a=angle+(j===1?0:Math.PI);
      glow(Math.cos(a)*2.46,h+.056,Math.sin(a)*2.46,1.95,.02,.094,white,1.41,-a+Math.PI/2);
    }
  }
  // A covered entrance at the glass tube. The truss continues around the
  // end of the airlock and slender metal beads retain each curved panel.
  for(const [x,y,z] of [[0,56,-94],[0,71,28],[-64,153,-103],[64,29,25]]){
    for(let j=0;j<24;j++){
      const point=(dx,i,d=3.487)=>[x+dx,y+1.78+Math.cos(Math.PI*i/12)*d,z+Math.sin(Math.PI*i/12)*d];
      beam(...point(-16,j),...point(16,j),j%3?.043:.106,j%3?al:gun);
      for(let k=-15;k<=15;k+=2)beam(...point(k,j),...point(k,j+1),.043,al);
      for(const d of [-15.5,15.5]){
        beam(...point(d,j,3.72),...point(d,j+1,3.72),.63,gun);
        beam(...point(d*.97,j,3.69),...point(d*.97,j+1,3.69),.081,0xaee4ff,2.1);
      }
    }
  }
  // Each air route has a different elevation. Hang the smaller district
  // wayfinding signs tight to the vertical shafts, above street traffic.
  for(const [x,y,z,o,text,colour] of [
    [-78,84,-29,1,'SPARK',0xff7651],[-78,98,18,1,'NEON',0x72efff],
    [-50,85,-20,-1,'BANK',0xff6950],[-50,92,12,-1,'CLOUD',0xff68ad],
    [-50,108,-48,-1,'ASTRA',0x65f6fd],[-78,75,-103,1,'NOIR',0xffcac7],
    [-13.7,58,-83,1,'MART',0xffb658],[13.8,33,-72,-1,'SOLAR',0x72c8ff],
    [14,30,-93,-1,'HOTEL',0xff9d4e],[-14,23,-80,1,'RX 24',0x81ffb8],
    [50,42,83,1,'OCEAN',0x8dd9ff],[78,63,86,-1,'PLAZA',0xffcd91]
  ]){
    const px=x+o*.79;
    sign(px,y,z,2.51,11.6,0,text,colour,0);
    for(const j of [-1,1]){
      box(x-o*.72,y+j*4.85,z-.16,5.52,.147,.29,al);
      box(px+j*1.34,y,z-.09,.099,11.9,.28,night);
      glow(px+j*1.34,y,z+.08,.052,11.48,.08,colour,1.8);
    }
  }
}

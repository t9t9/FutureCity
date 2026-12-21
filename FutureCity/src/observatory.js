import * as T from 'three';
import {canvas,texture,rng} from './batches.js';

// The radio observatory sits on the north-west switch house over the night market.
// A cylindrical maintenance gallery transitions into the spherical receiver.
// Both skins share a UV atlas with painted panel seams and separate night lighting.
export function observatory(ctx){
  const {scene,box,glow,beam,flare,paint,obstacle}=ctx;
  const x=99,y=49,z=-84,R=12.6,tau=Math.PI*2,r=rng(510);
  const steel=0x364252,chrome=0x748797,gun=0x192638,red=0xff1944,ice=0xa4edff;
  const g=canvas(2048,1024),light=canvas(2048,1024);
  g.fillStyle='#0b1221';g.fillRect(0,0,2048,1024);
  light.fillStyle='#000';light.fillRect(0,0,2048,1024);
  for(let j=0;j<16;j++)for(let i=0;i<48;i++){
    const u=i*2048/48,v=j*64;
    const c=Math.floor(20+r()*41);
    g.fillStyle='rgb('+c+','+(c+14)+','+(c+23)+')';g.fillRect(u+1,v+.7,41,62);
    g.fillStyle='#76859a';g.fillRect(u+2,v+2,1,59);g.fillRect(u+2,v+2,38,1);
    g.fillStyle='#0c1521';
    for(let a=0;a<4;a++)g.fillRect(u+(a%2?35:4),v+(a>1?56:6),2.6,2.8);
    if(r()<.31)for(let a=0;a<5;a++)g.fillRect(u+7,v+10+a*4,26,2.2);
    if(r()<.52){
      const b=r()<.24?'#ff503b':r()<.72?'#b4ecff':'#ffdf9c';
      g.fillRect(u+4,v+38,34,13);
      for(let a=0;a<5;a++)if(r()>.17){
        light.fillStyle=b;light.fillRect(u+7+a*6,v+40,4,7.3);
      }
    }
    if(r()<.26){g.fillStyle='#ceb798';g.fillRect(u+6,v+53,9,1.6)}
  }
  const skin=new T.MeshStandardMaterial({map:texture(g),metalness:.64,roughness:.32,
    emissiveMap:texture(light),emissive:0xffffff,emissiveIntensity:2.7});
  const shell=new T.Mesh(new T.SphereGeometry(R,80,48),skin);
  shell.position.set(x,y,z);scene.add(shell);
  const mast=new T.Mesh(new T.CylinderGeometry(6.33,5.76,18,48,1),skin);
  mast.position.set(x,30,z);scene.add(mast);
  obstacle(x,z,18,40,12.4,12.4);
  for(let j=-3;j<=3;j++){
    const s=2*Math.sqrt(R*R-(j*3.55)**2);
    obstacle(x,z,y+j*3.55-1.78,y+j*3.55+1.78,s,s);
  }
  const point=(a,h,d)=>[x+d*Math.sin(a),h,z+d*Math.cos(a)];
  function rim(h,d,w,c,power=0,n=56){
    for(let i=0;i<n;i++)beam(...point(i*tau/n,h,d),...point((i+1)*tau/n,h,d),w,c,power);
  }
  for(const dy of [-10,-7,-6.6,-3,0,5,5.3,9,12]){
    rim(y+dy,Math.sqrt(R*R-dy*dy)+.17,dy===0?.24:.14,dy===-7||dy===5?chrome:steel);
  }
  for(const h of [23,26,34.5,35.2,38,38.6]){
    rim(h,6.72,.65,gun,0,40);rim(h+.27,6.98,.1,chrome,0,40);
    if(h===34.5||h===38.6)rim(h,7.15,.074,red,2.88,40);
  }
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    beam(...point(a,20,5.83),...point(a,36.5,6.46),.4,steel);
    beam(...point(a,35,6.8),...point(a,43,11.55),.31,chrome);
    for(let j=-4;j<6;j++){
      const pos=u=>point(a,y+(R+.23)*Math.sin(u*.236),(R+.23)*Math.cos(u*.236));
      beam(...pos(j),...pos(j+1),i%3?.076:.19,i%3?steel:chrome);
    }
    if(i%3===0){
      const [X,H,Z]=point(a,44,11.94);
      glow(X,H,Z,.15,2.51,.17,ice,3.6);
      flare(X,H,Z,2.91,ice,.33);
      const [A,B,C]=point(a,57,9.97);
      box(A,B,C,.26,5.22,.36,chrome);glow(A,59.69,C,.21,.22,.21,red,4);
    }
    if(i%6===0){
      // Swept cable looms running between the bearing and the service shaft.
      for(let l=0;l<3;l++){
        const cable=t=>point(a+l*.044+.19*t,41-13*Math.sin(t*1.57),10.42+1.97*Math.sin(t*4.2)-2.19*t);
        for(let k=0;k<14;k++)beam(...cable(k/14),...cable((k+1)/14),.17,gun);
      }
    }
  }
  // Raised optical sensor, two concentric gimbals and a red scanning bar.
  const tilt=.32,sin=Math.sin(tilt),cos=Math.cos(tilt);
  const p=(u,v,d)=>[x+cos*u+sin*d,y+1.26+v,z-sin*u+cos*d];
  function iris(rad,d,w,c,intensity){
    const q=t=>p(rad*Math.cos(t),rad*Math.sin(t),d);
    for(let i=0;i<64;i++)beam(...q(tau*i/64),...q(tau*(i+1)/64),w,c,intensity);
  }
  for(const [rad,d,w,c,l] of [[5,12.19,.53,gun,0],[4.59,12.45,.19,chrome,0],[4.23,12.63,.23,red,5.3],[4.02,12.61,.075,0xffddbe,3.2],[.59,12.9,.16,red,5.4]])iris(rad,d,w,c,l);
  for(let i=0;i<36;i++){
    const a=tau*i/36;
    const point=d=>p(d*Math.cos(a),d*Math.sin(a),12.71);
    beam(...point(4.57),...point(i%3?4.89:5.31),.09,i%3?chrome:ice,i%3?0:1.5);
    if(i%3===0)flare(...point(4.25),3.55,red,.39);
  }
  beam(...p(-7.2,-.56,12.82),...p(7.2,.56,12.82),.13,red,5.1);
  flare(...p(0,0,13),10,red,.83);paint(...p(0,0,13),red,13,.79);
  box(x,63.2,z,.22,4.8,.22,chrome);
  glow(x,65.81,z,.19,.27,.19,red,4.3);flare(x,65.97,z,4.6,red,.8);
}

import * as T from 'three';
import {passengerLift} from './elevator.js';
import {stairLoop} from './circulation.js';
import {canvas,texture,rng} from './batches.js';

// Serrated, shaded leaf clusters on crossed sprays. Their orientations, crown
// envelopes and branching angles are independent for each planter and tree.
function grove(ctx,r){
  const g=canvas(256);
  const leaves=[],blossoms=[],out=new T.Object3D();
  function spray(x,y,a,l,level){
    const X=x+l*Math.cos(a),Y=y+l*Math.sin(a);
    g.strokeStyle='#594c37';g.lineWidth=level+.5;
    g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
    if(level){
      for(let s of [-1,0,1])spray(X,Y,a+s*(.42+.42*r())+r()*.27-.12,l*.69,level-1);
    }else for(let i=0;i<8;i++){
      g.save();g.translate(X+r()*29-14,Y+r()*26-13);g.rotate(a+r()*3-1.5);
      g.fillStyle='hsl('+(67+67*r())+', '+(32+r()*41)+'%, '+(22+r()*35)+'%)';
      g.beginPath();g.moveTo(-9,0);g.quadraticCurveTo(-2,-11,15,0);g.quadraticCurveTo(3,9,-9,0);g.fill();g.restore();
    }
  }
  spray(124,227,-1.56,62,3);
  const tex=texture(g);
  function crown(x,y,z,scale,num=15,flowering=false){
    for(let k=0;k<num;k++){
      const a=r()*Math.PI*2,dist=scale*Math.sqrt(r());
      out.position.set(x+Math.cos(a)*dist,y+(.61-dist/scale)*scale*.61+r()*scale*.88,z+Math.sin(a)*dist);
      out.scale.setScalar(scale*(.81+r()*.78));out.rotation.set(r()*1.52-.76,a,r()*1.98-.99);
      out.updateMatrix();
      leaves.push([out.matrix.clone(),new T.Color(0xceedaa).multiplyScalar(.36+r()*.92)]);
      if(flowering && k%2===0){
        out.position.y+=scale*.13;
        out.scale.multiplyScalar(.71);
        out.updateMatrix();
        blossoms.push(out.matrix.clone());
      }
    }
  }
  function tree(x,y,z,s){
    ctx.beam(x,y,z,x+.13*s,y+2.72*s,z,.17*s,0x503628);
    for(let j=0;j<6;j++){
      const a=j*2.41,dx=Math.sin(a)*(.63+r()*.32)*s,dz=Math.cos(a)*.84*s;
      const h=(2.6+r()*1.3)*s;
      ctx.beam(x+.1*s,y+1.7*s,z,x+dx,y+h,z+dz,.073*s,0x564532);
      crown(x+dx,y+h-.06,z+dz,s*.85,13);
    }
    crown(x+.12*s,y+s*4.18,z,1.14*s,24);
  }
  function finish(){
    const m=new T.MeshStandardMaterial({map:tex,alphaTest:.41,alphaToCoverage:true,side:T.DoubleSide,roughness:.53,metalness:.14,emissiveMap:tex,emissive:0x639444,emissiveIntensity:.4});
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1.05),m,leaves.length);
    leaves.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.name='Terrace gardens';ctx.scene.add(mesh);
    const buds=canvas(128);
    for(let i=0;i<38;i++){
      const x=64+r()*96-48,y=24+r()*62;
      buds.fillStyle=i%2?'#ffacc9':'#ffded6';
      for(let j=0;j<5;j++){
        buds.beginPath();buds.arc(x+Math.cos(j*1.257)*2.7,y+Math.sin(j*1.257)*2.7,2,0,Math.PI*2);buds.fill();
      }
    }
    const flowers=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
      map:texture(buds),side:T.DoubleSide,alphaTest:.28,alphaToCoverage:true}),blossoms.length);
    blossoms.forEach((matrix,i)=>flowers.setMatrixAt(i,matrix));
    flowers.name='Planted skywalks · flowering shrubs';ctx.scene.add(flowers);
  }
  return {tree,crown,finish};
}

// A backlit tenant marquee with a folded, three-band skyline mark.
function residentialMarquee(ctx,x,y,z){
  const g=canvas(1536,320), wash=g.createLinearGradient(0,0,0,320);
  wash.addColorStop(0,'#143b73');wash.addColorStop(.53,'#092c61');wash.addColorStop(1,'#081730');
  g.fillStyle=wash;g.fillRect(0,0,1536,320);
  for(let u=0;u<1536;u+=32){
    g.fillStyle='rgba(120,171,225,.087)';g.fillRect(u,0,2,320);
    for(let v=0;v<320;v+=16)g.fillRect(u,v,32,1.25);
  }
  g.save();g.translate(182,154);g.shadowBlur=21;g.shadowColor='#1988ff';
  for(const [a,h] of [[-1,49],[0,100],[1,63]]){
    const u=a*64;
    g.beginPath();g.moveTo(u-24,73);g.lineTo(u-24,-h);
    g.lineTo(u+23,-h-28);g.lineTo(u+23,47);g.closePath();
    g.fillStyle=a===0?'#f0ffff':'#75bcff';g.fill();
    g.beginPath();g.moveTo(u-24,73);g.lineTo(u+23,47);g.lineTo(u+23,80);
    g.lineTo(u-24,104);g.closePath();g.fillStyle='#3c89ff';g.fill();
  }
  g.restore();
  g.shadowColor='#0c91ff';g.shadowBlur=16;g.fillStyle='#d9f5ff';
  g.font='bold 124px "Segoe UI",Arial';g.fillText('S O L A R A',372,164,737);
  g.font='500 52px "Segoe UI",Arial';g.fillStyle='#82c7ff';g.fillText('RESIDENTIAL  GARDENS',378,244,746);
  g.fillRect(1173,57,3,204);
  g.font='bold 177px Arial';g.fillStyle='#e3f7ff';g.fillText('14',1239,228,211);
  g.shadowBlur=0;g.strokeStyle='#317cc0';g.lineWidth=5;g.strokeRect(12,12,1512,296);
  const face=new T.Mesh(new T.PlaneGeometry(26.4,5.5),
    new T.MeshBasicMaterial({map:texture(g),color:new T.Color().setRGB(1.13,1.38,1.95)}));
  face.position.set(x,y,z);face.name='Solara · residential tower 14';ctx.scene.add(face);
  ctx.paint(x,y,z+.35,0x408bff,15,.74);
}

export function terraces(ctx,routes){
  const {box,sign,glow,beam,paint,flare}=ctx;
  const r=rng(1706),{tree,crown,finish}=grove(ctx,r);
  const edge=0xa8b3be,iron=0x223140,grey=0x42515e,coal=0x17212a;
  const straw=0xffb971,ice=0x9cecff;
  // Planted transit landings clasp the towers on both banks of each skywalk.
  function landing(x,z,y,side,depth,variant){
    const px=(offset)=>x+side*(16-offset);
    const w=variant?15.8:10.4;
    const deck=(b,h,a,d,dy,l,c,lux=0)=>(lux?glow:box)(px(b),y+h,z+a,d,dy,l,c,lux);
    deck(depth*.5,-.44,0,depth,.83,w,grey);
    deck(depth*.5,-.95,0,depth-.6,.53,w-.9,coal);
    ctx.obstacle(px(depth*.5),z,y-1.2,y,depth,w);
    deck(depth,-.08,0,.25,.39,w-.09,iron);
    const lamp=side>0?straw:ice;
    deck(depth+.15,-.154,0,.071,.085,w-.18,lamp,2.22);
    for(const s of [-1,1]){
      const end=s*(w*.5-.16);
      for(const a of [s*2.48,end]){
        beam(px(0),y-4.75,z+a,px(depth-.25),y-.91,z+a,.36,grey);
        beam(px(.08),y-2.3,z+a,px(depth*.59),y-1.23,z+a,.21,edge);
      }
      deck(depth*.5,1.22,end,depth,.083,.085,edge);
      deck(depth*.5,.55,end,depth,.061,.061,grey);
      for(let b=.11;b<depth;b+=1.1)deck(b,.59,end,.098,1.27,.096,iron);
      deck(depth,1.206,(end+2.18*s)*.5,.11,.09,Math.abs(end)-2.18,edge);
      for(let a=2.2;a<=w*.5;a+=1.09)deck(depth,.548,s*a,.17,1.19,.14,grey);
      deck(depth-.84,.32,s*(w*.25+1.01),1.36,.65,w*.5-2.28,iron);
      deck(depth-.84,.64,s*(w*.25+1.01),1.46,.1,w*.5-2.12,edge);
      for(let a=2.62;a<w*.5;a+=.92)crown(px(depth-.89),y+.8,z+s*a,.74,10);
      if(variant){
        tree(px(depth-1.27),y+.66,z+s*5.7,.82+r()*.31);
        deck(1.21,2.04,s*4.52,.24,4.09,.24,iron);
        deck(.8,4.07,s*4.65,2.13,.36,5.68,grey);
        deck(1.34,3.862,s*4.72,.18,.086,4.89,straw,2.39);
        for(let a=2.35;a<7.26;a+=.66)deck(.86,4.3,s*a,2.21,.12,.28,iron);
      }
      for(let b=0;b<depth;b+=.67)deck(b,-.36,end+s*.23,.063,.47,.054,edge);
      deck(.6,2.2,2.09*s,.37,4.41,.55,grey);
      deck(.81,2.19,1.9*s,.09,4.11,.053,lamp,1.9);
    }
    deck(.41,2.23,0,.8,4.34,4,coal);
    deck(.65,4.56,0,1.6,.38,5.28,grey);
    deck(.6,2,0,.53,3.93,3.6,0x31475c);
    for(const a of [-1.67,-.07,.07,1.67])deck(.92,1.83,a,.12,3.6,.091,iron);
    sign(px(1.49),y+3.86,z,3.91,.78,-side*Math.PI/2,'SKY  '+y,lamp,0);
    paint(px(2),y+2.17,z,lamp,6,.44);
  }
  for(const [x,z,y,type] of [[-64,-34,138,1],[0,-35,21,1],[0,-105,142,1],[-64,-151,105,0],[0,96,25,0],[64,100,59,0]])
    for(const s of [-1,1])landing(x,z,y,s,type?4.3:3,type);

  const panes=[],glassTransform=new T.Object3D();
  function pane(x,y,z,w,h,d,angle=0){
    glassTransform.position.set(x,y,z);glassTransform.scale.set(w,h,d);
    glassTransform.rotation.set(0,0,angle);glassTransform.updateMatrix();
    panes.push(glassTransform.matrix.clone());
  }

  // Four switchbacks, each split around a level rest. A pair of continuous
  // lift structures anchors the side galleries into the residential towers.
  function stairCourt(x,z,y,rise,primary){
    const span=10.27,stop=1.31,half=2.03,top=y+4*rise;
    const porcelain=0x84959f,blue=0x3b8cff;
    const obstacles=ctx.obstacle;
    const branch=primary?z-6.7:z-5.42;
    const pitch=4.24,flights=[];
    const count=primary?36:26;
    const landingDepth=primary?27:23;
    const front=branch+landingDepth/2;
    const back=branch-landingDepth/2;
    function bed(a,b,c,w,d,big){
      box(a,b+.29,c,w,.59,d,iron);
      box(a,b+.6,c,w+.074,.13,d+.07,porcelain);
      box(a,b+.67,c,w-.12,.05,d-.12,0x253222);
      const n=Math.ceil(Math.max(w,d)/.91);
      for(let i=0;i<n;i++){
        const u=(i+.5)/n-.5;
        crown(a+(w>d?u*w:0),b+.79,c+(d>w?u*d:0),.69+r()*.31,10,i%3===0);
      }
      if(big)tree(a,b+.63,c,1.06+r()*.25);
    }
    function sideDeck(k,s){
      const h=y+rise*k,cx=x+s*13.25,l=landingDepth;
      box(cx,h-.575,branch,6.08,.81,l,grey);
      box(cx,h-1.13,branch,5.67,.49,l-.41,iron);
      box(cx,h-.085,branch,5.96,.17,l,porcelain);
      obstacles(cx,branch,h-1.38,h,6.1,l);
      const inward=x+s*10.191;
      for(const height of [-.831,-.128])box(inward,h+height,branch,.165,.095,l-.12,edge);
      const dz=k===0?z:k===4?z-3*pitch:z-(k-.5)*pitch;
      const start=(k%2?1:-1)===s;
      // No railing across a stair mouth, lift door or connecting skywalk.
      for(let zz=back+.71;zz<front;zz+=1.48) {
        const crown=primary&&k===4&&zz>z-6.96;
        if((start&&Math.abs(zz-dz)<4.82)||(k===2&&zz<back+6.9)||crown)continue;
        box(inward,h+.61,zz-.716,.115,1.24,.106,iron);
        box(inward,h+1.22,zz,.093,.094,1.48,edge);
        pane(inward,h+.66,zz,.062,1.06,1.448);
      }
      for(const d of [-1,1]){
        const zz=branch+d*l*.5;
        if(primary&&d===1){
          // Leave a three metre opening centred on the external lift.
          for(const side of [-1,1]){
            const end=cx+side*3,post=x+s*12.68+side*1.53;
            const w=Math.abs(post-end),mid=(post+end)*.5;
            box(mid,h+1.16,zz,w,.131,.12,porcelain);
            pane(mid,h+.61,zz,w,1.09,.063);
            box(end,h+.61,zz,.104,1.22,.112,edge);
          }
        }else{
          box(cx,h+1.16,zz,6.01,.131,.12,porcelain);
          pane(cx,h+.61,zz,5.94,1.09,.063);
          for(let a=-2;a<=2;a++)box(cx+a*1.28,h+.61,zz,.104,1.22,.112,edge);
        }
        box(cx,h-.5,zz,6.17,.58,.27,edge);
        glow(cx,h-.443,zz+d*.157,4.92,.07,.048,ice,1.9);
      }
      for(let j=0;j<5;j++){
        const zz=back+1.18+j*(l-2.36)*.25;
        beam(x+s*15.91,h-4.82,zz,x+s*10.67,h-1.19,zz,.49,grey);
        beam(x+s*15.89,h-2.9,zz,x+s*12.61,h-1.29,zz,.27,porcelain);
        box(cx,h-1.37,zz,5.94,.33,.36,iron);
        glow(cx,h-1.553,zz,3.2,.061,.131,straw,1.98);
      }
      // Garden ends step out of the circulation path. The lower run opens
      // into the tree terrace instead of intersecting its planter.
      const garden=primary?front-3.17:front-2.24;
      const planterX=x+s*15.05;
      bed(planterX,h,garden,1.65,3.57,primary||k%2===0);
      if(primary&&k!==2&&k!==4)bed(x+s*11.51,h,back+2.373,1.42,3.83,k%2===1);
      if(primary){
        const portalX=x+s*15.79;
        const portalZ=branch-.27;
        box(portalX,h+2.39,portalZ,.71,4.76,6.7,iron);
        for(const d of [-1,1]){
          box(portalX-s*.39,h+1.86,portalZ+d*.92,.171,3.62,1.75,0x536f80);
          box(portalX-s*.44,h+2.086,portalZ+d*1.969,.123,3.99,.139,edge);
          glow(portalX-s*.531,h+2.09,portalZ+d*1.89,.047,3.87,.067,ice,1.34);
        }
        box(portalX-s*.74,h+4.27,portalZ,2.31,.36,6.91,grey);
        glow(portalX-s*1.67,h+4.051,portalZ,.17,.059,5.81,straw,2.27);
        sign(portalX-s*.587,h+3.84,portalZ,3.13,.63,-s*Math.PI/2,'LOBBY  '+(k+1),ice,0);
        paint(portalX-s*1.17,h+2.08,portalZ,ice,5.6,.38);
        if(!start&&k!==2)routes.balconies.push({x:x+s*11.39,y:h,z:z-1.24*pitch,yaw:-s*Math.PI/2,wide:true});
      }
    }
    function promenade(h,zz,depth,header){
      box(x,h-.54,zz,32.31,1.03,depth,grey);
      box(x,h-1.36,zz,30.17,.73,depth-.65,iron);
      obstacles(x,zz,h-1.81,h,32.3,depth);
      routes.walk.push({x1:x-14,x2:x+14,z1:zz,z2:zz,y:h,width:depth-2.61});
      for(const side of [-1,1]){
        const edgeZ=zz+side*(depth*.5-.097);
        box(x,h+1.237,edgeZ,31.66,.109,.121,edge);
        box(x,h-.49,edgeZ,31.96,.88,.327,porcelain);
        glow(x,h-.339,edgeZ+side*.202,29.76,.083,.061,blue,2.29);
        pane(x,h+.68,edgeZ,31.89,1.14,.081);
        for(let i=-7;i<=7;i++)box(x+i*2.14,h+.66,edgeZ,.077,1.29,.116,iron);
        for(const d of [-1,1]){
          const anchor=x+d*15.94,tip=x+d*7.47;
          beam(anchor,h-5.82,edgeZ,tip,h-1.41,edgeZ,.58,grey);
          beam(anchor,h-3.76,edgeZ,x+d*10.1,h-1.46,edgeZ,.21,edge);
        }
        if(!header||side>0)for(const i of [-1,1]){
          bed(x+i*7.48,h,edgeZ-side*.63,3.91,1.19,true);
          bed(x+i*2.27,h,edgeZ-side*.52,3.71,1.08,false);
        }
      }
      for(let i=-5;i<=5;i++){
        box(x+i*2.68,h-1.813,zz,.269,.291,depth-.28,grey);
        glow(x+i*2.68,h-1.972,zz,.106,.033,depth-2.13,i%2?straw:ice,1.76);
      }
      if(header){
        const f=zz+depth*.5,sy=h-3.52;
        box(x,sy,f+.23,27.76,6.17,.918,iron);
        box(x,sy,f+.682,26.97,5.83,.164,0x365b92);
        obstacles(x,f+.21,sy-3.17,sy+3.11,27.86,1.02);
        for(const i of [-1,1]){
          box(x,sy+i*2.99,f+.718,27.92,.153,.21,porcelain);
          glow(x,sy+i*2.91,f+.849,26.92,.043,.058,blue,1.87);
          box(x+i*13.62,sy,f+.747,.217,5.97,.302,grey);
        }
        for(let j=-4;j<=4;j++){
          beam(x+j*3.23,sy-2.65,f-.219,x+j*3.23,h-1.28,f-2.91,.246,iron);
          box(x+j*3.23,sy+3.24,f+.38,.51,.184,.86,grey);
        }
        residentialMarquee(ctx,x,sy,f+.813);
      }
    }
    function run(a,b,h,zz,steps) {
      const delta=b-a,dy=rise*.5,center=(a+b)/2;
      const theta=Math.atan(dy/delta),length=Math.hypot(delta,dy);
      const cross=(v,d,height,depth,color)=>
        box(center,h+dy*.5+v,zz+d,length,height,depth,color,0,0,theta);
      cross(-.86,0,.91,half*2+.09,grey);
      cross(-1.429,0,.18,half*2-.45,coal);
      for(const side of [-1,1]){
        const edgeZ=zz+side*half;
        cross(-.51,side*half,1.16,.317,porcelain);
        cross(-1.19,side*half,.247,.384,iron);
        cross(.26,side*half,.494,.26,grey);
        cross(1.31,side*half,.126,.139,edge);
        cross(-.274,side*(half+.168),.183,.103,iron);
        pane(center,h+dy*.5+.839,edgeZ,length,.76,.078,theta);
        beam(a,h+1.23,edgeZ,b,h+dy+1.23,edgeZ,.041,ice,2.54);
        beam(a,h-.283,edgeZ+side*.231,b,h+dy-.283,edgeZ+side*.231,.076,ice,1.39);
        for(let j=0;j<=6;j++){
          const u=j/6,px=a+delta*u,py=h+dy*u;
          box(px,py+.72,edgeZ,.102,1.32,.153,grey);
          box(px,py-.522,edgeZ+side*.172,.089,1.281,.082,iron);
          if(side===1){
            box(px,py-1.51,zz,.21,.259,3.96,grey);
            if(j%2)glow(px,py-1.661,zz,.116,.064,2.49,straw,1.88);
          }
        }
      }
      for(let i=0;i<count;i++){
        const u=(i+.5)/count,X=a+u*delta,Y=h+dy*(i+1)/count;
        steps.push({x:X,y:Y,z:zz});
        box(X,Y-.127,zz,Math.abs(delta)/count,.254,half*2-.19,i%2?edge:porcelain);
        if(i%6===0)glow(X,Y-.004,zz,.038,.02,half*2-.38,straw,1.43);
      }
      // Short boxes follow the rise rather than closing off the space below.
      for(let j=0;j<9;j++){
        const u=(j+.5)/9;
        obstacles(a+delta*u,zz,h+dy*j/9-1.52,h+dy*(j+1)/9,Math.abs(delta)/9+.01,half*2+.25);
      }
    }
    for(let k=0;k<=4;k++)for(const s of [-1,1])sideDeck(k,s);
    if(primary){
      for(const s of [-1,1])routes.lifts.push(passengerLift(ctx,x+s*12.68,front,y,rise,s>0));
      promenade(y+2*rise,back+3.63,5.76,false);
      promenade(top+9.68,z-3.2,7.41,true);
    }
    for(let k=0;k<4;k++){
      const h=y+rise*k,s=k%2?-1:1,zz=z-k*pitch;
      const mid=h+rise*.5,steps=[];
      steps.base=h;
      run(x-span*s,x-stop*s,h,zz,steps);
      for(let i=0;i<6;i++)steps.push({x:x+s*stop*((i+.5)/3-1),y:mid,z:zz});
      run(x+stop*s,x+span*s,mid,zz,steps);
      flights.push(steps);
      box(x,mid-.73,zz,stop*2,1.46,half*2+.146,grey);
      obstacles(x,zz,mid-1.48,mid,stop*2+.32,half*2+.16);
      for(const side of [-1,1]){
        const dz=zz+side*half;
        pane(x,mid+.683,dz,stop*2,1.24,.061);
        box(x,mid+1.314,dz,stop*2,.113,.123,edge);
        glow(x,mid+1.23,dz,stop*2-.14,.061,.079,ice,1.86);
        box(x,mid-.41,dz,stop*2+.17,.855,.238,porcelain);
      }
    }
    routes.stairs.push({path:stairLoop(flights),count:primary?38:26});
  }
  stairCourt(64,40,98,13,true);
  stairCourt(-128,-91,124,9,false);
  // The two lower conservatories occupy the gap between the 46 m and 84 m
  // air routes. Their crowns project past the edge of the concrete soffit.
  for(const [y,z] of [[55,37],[74,43]]){
    for(const s of [-1,1]){
      landing(64,z,y,s,5,1);
      const edge=64+10.8*s;
      for(let i=-2;i<3;i++){
        const xx=64+s*(9.7+i*1.81);
        box(xx,y-.31,z+7.3,1.8,.59,2.77,grey);
        glow(xx,y-.69,z+8.65,1.64,.04,.14,straw,1.57);
        crown(xx,y+.6,z+8.63,1.09,13,true);
        crown(xx,y-.17,z+8.85,.66,9);
      }
      tree(edge,y+.14,z+7.21,1.51);
      tree(edge-2.7*s,y+.09,z+7.26,.97);
      beam(64+s*16,y-3.36,z+7.1,64+s*5.5,y-.52,z+7.1,.34,grey);
      paint(edge,y+1.42,z+6.12,straw,9.5,.73);
    }
    const dz=z+1.19;
    box(64,y-.41,dz,24,.816,4.12,grey);
    ctx.obstacle(64,dz,y-1.16,y,24,4.14);
    for(const s of [-1,1]){
      pane(64,y+.65,dz+2.06*s,23.9,1.26,.088);
      box(64,y+1.31,dz+2.06*s,24,.121,.145,iron);
      glow(64,y-.254,dz+2.1*s,24,.085,.061,ice,1.83);
      for(let j=-7;j<=7;j++){
        box(64+j*1.5,y+.61,dz+2.06*s,.094,1.37,.16,grey);
        if(j%2===0){
          box(64+j*1.5,y-.89,dz+1.11*s,.38,.153,2.19,iron);
          glow(64+j*1.5,y-.982,dz+1.11*s,.104,.067,1.42,straw,1.93);
        }
      }
    }
    routes.skywalks.push({x1:48,z1:dz,x2:80,z2:dz,y,width:3.72});
  }
  const glass=new T.MeshStandardMaterial({color:0x478dba,roughness:.147,metalness:.49,
    opacity:.46,transparent:true,depthWrite:false,envMapIntensity:1.34});
  const skin=new T.InstancedMesh(new T.BoxGeometry(),glass,panes.length);
  panes.forEach((m,i)=>skin.setMatrixAt(i,m));
  skin.name='Garden court · laminated glass';ctx.scene.add(skin);
  // Sheltered stops along the commercial axis and its side streets.
  for(const side of [-1,1])for(const z of [-105,-80,-43,-22,20,43,79,105]){
    const x=side*9.97;
    box(x,.37,z,1.26,.51,2.13,grey);
    box(x,.62,z,1.31,.09,2.17,edge);
    tree(x,.62,z,.86+.41*r());
    glow(x-side*.67,.45,z,.06,.071,1.84,straw,1.94);
    paint(x,2.12,z,straw,4,.23);
    if(z!==20&&z!==-22)continue;
    const d=z>0?1:-1;
    box(x,3.25,z+d*5.9,1.68,.12,6.72,iron);
    for(let k=-3;k<4;k++)box(x,3.36,z+d*5.9+k,1.62,.064,.071,edge);
    for(const i of [-2.85,2.85]){
      box(x,1.68,z+d*5.9+i,.13,3.19,.13,edge);
      glow(x,2.15,z+d*5.9+i,.15,.95,.15,0xff6923,1.44);
    }
    box(x,1.1,z+d*5.9,.29,1.91,1.93,coal);
    sign(x-.177*side,1.46,z+d*5.9,1.74,2.42,-side*Math.PI/2,'NITE',ice);
    sign(x,2.94,z+d*5.9+2.96,1.72,.57,0,'14    BUS',straw,1);
    glow(x,3.14,z+d*5.9,.16,.1,6.12,ice,2.2);
  }

  // Flight-deck wayfinding and a second pair of thinner service walks.
  for(const [x,z,y] of [[-64,-87,106],[0,-53,93],[-64,-167,131],[0,-232,49]]){
    box(x,y-.24,z,32.55,.49,3.2,gunmetal());
    ctx.obstacle(x,z,y-.58,y,32,3.2);
    routes.walk.push({x1:x-15.8,x2:x+15.8,z1:z,z2:z,y,width:2.86});
    for(const s of [-1,1]){
      box(x,y+1.08,z+s*1.57,32,.069,.066,edge);
      glow(x,y-.22,z+s*1.62,32,.074,.046,ice,2.35);
      for(let i=-16;i<=16;i+=2)box(x+i,y+.55,z+s*1.57,.055,1.13,.065,grey);
      sign(x+8*s,y-.69,z+s*1.77,6.6,1.44,s>0?0:Math.PI,'METRO   →',s>0?ice:straw);
    }
  }
  function gunmetal(){return r()>.5?iron:grey}
  finish();
}

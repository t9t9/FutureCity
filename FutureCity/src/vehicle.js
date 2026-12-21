import { roadCar, cityBus } from './vehicleRoad.js';
import {veloce} from './vehiclePaint.js';
import * as T from 'three';

// Sections run aft to fore. The superellipse exponent varies between round
// intakes and flat vehicle sills. Normals are shared across each continuous
// pressed panel, with deliberate hard seams at the glazing and lights.
const TAU=Math.PI*2;
const finish=[0xffffff,.055,1,1], glass=[0x142935,.035,0,2];
const black=[0x0a1118,0,0,3], steel=[0x6b7883,0,0,4], alloy=[0x98a6b2,0,0,4];
const slate=[0x303e4a,.019,0,4], coal=[0x151b22,0,0,3];
const red=[0xff2209,6.8], orange=[0xff8b24,3.1], white=[0xc9f7ff,5], cyan=[0x52d8ff,3.7];
const pow=(n,p)=>Math.sign(n)*Math.pow(Math.abs(n),p);

function fitter(m) {
  function join(rings,material,cap=true) {
    const vertices=[],idx=[],N=rings[0].length;
    for(let j=0;j<rings.length;j++) {
      for(let i=0;i<N;i++) {
        const a=j*N+i,b=j*N+(i+1)%N;
        vertices.push(...rings[j][i]);
        if(j) idx.push(a-N,b-N,b,a-N,b,a);
      }
    }
    m.mesh(vertices,idx,material);
    if(cap) {
      m.face([...rings[0]].reverse(),material);
      m.face(rings.at(-1),material);
    }
  }
  function loft(rows,mat,segments=16,p=.65,axis='z') {
    const rings=[];
    for (const [z,w,lo,hi,cx=0] of rows) {
      const ring=[];
      for(let i=0;i<segments;i++) {
        const a=TAU*i/segments;
        const x=cx+w*pow(Math.cos(a),p),y=(lo+hi)/2+(hi-lo)/2*pow(Math.sin(a),p);
        ring.push(axis==='z'?[x,y,z]:axis==='y'?[x,z,-y]:[z,y,-x]);
      }
      rings.push(ring);
    }
    join(rings,mat);
  }
  function rail(coords,radius,mat,segments=6) {
    const path=coords.map(v=>new T.Vector3(...v)),rings=[];
    const tangent=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3();
    n.set(0,1,0);
    if(Math.abs(path[0].y-path[1].y)>path[0].distanceTo(path[1])*.93)n.set(1,0,0);
    path.forEach((p,j)=>{
      tangent.subVectors(path[Math.min(path.length-1,j+1)],path[Math.max(0,j-1)]).normalize();
      v.crossVectors(tangent,n).normalize();n.crossVectors(v,tangent).normalize();
      const ring=[];
      for(let i=0;i<segments;i++) {
        const a=i*TAU/segments;
        ring.push(p.clone().addScaledVector(n,Math.cos(a)*radius).addScaledVector(v,Math.sin(a)*radius).toArray());
      }
      rings.push(ring);
    });
    join(rings,mat);
  }
  function rim(cx,cy,cz,r,w,mat,axis='z',n=18) {
    const rings=[];
    for(let i=0;i<=n;i++) {
      const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a),ring=[];
      for(let j=0;j<6;j++) {
        const angle=j*TAU/6,d=r+w*Math.cos(angle),x=d*c,y=d*s,z=-w*Math.sin(angle);
        ring.push(axis==='z' ? [cx+x,cy+y,cz+z] : axis==='x' ? [cx+z,cy+y,cz-x] : [cx+x,cy+z,cz-y]);
      }
      rings.push(ring);
    }
    join(rings,mat,false);
  }
  return {loft,rail,rim};
}

export const sportsCar=(m,level)=>level?veloce(level):roadCar(m,fitter(m),0,true);
export const saloon=(m,detail)=>roadCar(m,fitter(m),Number(detail),false);
export const doubleDecker=(m,detail)=>cityBus(m,fitter(m),detail);

function turbine(m,fit,x,y,z,r,heavy=false) {
  const {loft,rim,rail}=fit;
  const n=heavy?30:12;
  const column=(profiles,color)=>loft(profiles.map(([d,k])=>[y+d*r,k*r,-z-r*k,-z+r*k,x]),color,n,1,'y');
  column([[-.4,.83],[-.3,.99],[.171,1],[.359,.87]],slate);
  column([[-.429,.787],[-.398,.794]],black);
  rim(x,y-.379*r,z,r*.839,r*.057,steel,'y',n);
  rim(x,y-.442*r,z,r*.656,r*.052,heavy?[0xff7821,4.5]:cyan,'y',n);
  column([[-.512,.21],[-.43,.363]],steel);
  if(!heavy) return;
  column([[-.516,.159],[-.51,.162]],[0xffc1a1,2.73]);
  rim(x,y-.44*r,z,r*.427,r*.016,orange,'y',30);
  for(let i=0;i<22;i++){
    const a=TAU*i/22,pt=(u,p,h)=>[x+r*u*Math.sin(a+p),y+r*h,z+r*u*Math.cos(a+p)];
    rail([pt(.321,0,-.454),pt(.719,.172,-.452)],r*.023,steel,4);
    rail([pt(.84,0,-.389),pt(1.004,0,-.292),pt(1.003,0,.141)],r*.015,alloy,4);
  }
}

export function spinner(m,model,detail) {
  const fit=fitter(m),{loft,rail,rim}=fit;
  const {box}=m, n=detail?16:8;
  const dart=model===0, taxi=model===1;
  const hull=dart ? [[-2.659,.56,.28,.63],[-1.921,.982,.121,.938],[-.78,1.012,.09,.922],
    [1.162,.907,.203,.752],[2.665,.462,.301,.541],[2.91,.244,.364,.467]]
    : taxi ? [[-2.883,.814,.212,.982],[-2.32,1.064,.126,1.072],[1.461,1.08,.114,1.01],
    [2.432,.97,.182,.882],[2.772,.68,.306,.688]]
    : [[-2.304,.761,.231,.652],[-1.449,1.131,.046,.951],[.738,1.177,.017,.899],
    [1.892,1.019,.099,.785],[2.461,.714,.249,.658]];
  loft(hull,finish,n,taxi?.57:.745);
  const cockpit=dart ? [[-1.794,.425,.753,1.022],[-.778,.717,.78,1.365],
    [-.083,.672,.746,1.335],[1.361,.642,.642,.865],[1.995,.371,.537,.693]]
    : taxi ? [[-2.644,.744,.819,1.241],[-2.02,.897,.857,1.682],[.744,.912,.776,1.67],
    [2.201,.827,.734,1.016]]
    : [[-1.627,.539,.784,.989],[-.311,.926,.739,1.413],[.88,.851,.7,1.321],[2.133,.641,.563,.728]];
  loft(cockpit,glass,n,taxi?.529:.882);
  if(taxi){
    loft([[-2.21,.519,1.464,1.621],[-1.897,.851,1.512,1.73],
      [.732,.819,1.542,1.739],[.994,.586,1.48,1.606]],finish,n,.636);
    box(0,1.768,-.433,.873,.139,.318,orange);
  }
  const end=hull[0][0],nose=hull.at(-1)[0];
  loft([[end-.04,.533,.386,.618],[end+.152,.623,.356,.655]],black,n,.6);
  box(0,.549,end-.054,1.173,detail?.033:.098,.061,red);
  for(const s of [-1,1]){
    if(dart){
      loft([[-2.842,.266,.307,.419,s*1.533],[-2.214,.787,.245,.541,s*1.345],
        [-1.122,.613,.237,.518,s*1.16],[1.246,.163,.36,.519,s*.848]],finish,n,.649);
      loft([[-3.07,.037,.474,1.21,s*1.831],[-2.742,.052,.449,1.33,s*1.79],
        [-1.706,.093,.375,.58,s*1.588]],slate,8,.64);
      box(s*1.815,1.192,-3.077,.084,.074,.102,red);
    } else {
      loft([[-2.556,.225,.28,.425,s*1.09],[-1.94,.534,.236,.493,s*1.257],
        [1.16,.506,.276,.557,s*1.253],[1.991,.201,.348,.51,s*1.103]],slate,n,.588);
    }
    const x=s*1.432;
    loft([[-2.731,.256,.213,.746,x],[-2.283,.319,.133,.838,x],[-1.429,.291,.146,.761,x],
      [dart?-.518:1.588,.141,.306,.531,1.231*s]],slate,n,.858);
    loft([[-2.792,.207,.261,.681,x],[-2.7,.242,.233,.711,x]],red,n,.743);
    if(detail) {
      rim(x,.473,-2.785,.22,.046,steel,'z');
      rim(x,.473,-2.796,.117,.048,[0xff7f42,4.3],'z');
      for(let j=0;j<6;j++){
        rail([[x+s*.172,.702,-2.43+j*.141],[x+s*.29,.571,-2.43+j*.141],
          [x+s*.29,.272,-2.43+j*.141]],.019,alloy,5);
      }
      turbine(m,fit,s*1.265,.191,-1.781,.362);
      if(!dart)turbine(m,fit,s*1.209,.263,1.232,.411);
      if(taxi)for(const v of [-1.98,-1.15,-.171,.734])box(.862*s,1.279,v,.103,.683,.061,steel);
      rail([[.819*s,.46,-1.916],[.963*s,.512,.514],[.754*s,.491,1.539]],.022,cyan);
      for(let j=0;j<4;j++)box(.62*s,.148,-1.272+j*.461,.081,.076,.325,black);
      for(let j=0;j<3;j++)box(.439*s,.105,-.652+j*.36,.057,.048,.168,cyan);
    }
    const lens=dart?2.48:taxi?2.631:2.36;
    box(s*(dart?.399:.632),dart?.455:.567,lens,.331,.085,.126,white);
    box(s*1.239,.29,-1.832,.345,.097,.39,cyan);
    if(!dart)box(s*1.387,.462,1.453,.155,.095,.297,orange);
  }
  if(detail){
    loft([[-2.203,.63,.138,.258],[-1.235,.768,-.031,.246],[.995,.78,.013,.255],[1.737,.527,.139,.293]],black,12,.48);
    for(let j=0;j<7;j++)box(0,-.018,-.853+j*.195,.713,.062,.049,steel);
  }
  return m.finish();
}

// Slow-moving freight carrier. A fully modelled underside is important:
// it spends most of its time being seen from sixty degrees below the bow.
export function carrier(m) {
  const fit=fitter(m),{loft,rim,rail}=fit;
  const {box}=m;
  const whiteSteel=[0x98afbc,.084,0,4],gear=[0x607386,.108,0,4];
  loft([[-9.31,1.714,-.968,1.066],[-8.55,2.606,-1.164,1.43],
    [-5.913,2.995,-1.509,1.693],[-1.778,3.18,-1.741,1.777],[1.733,3.065,-1.467,1.61],
    [4.544,2.443,-1.002,1.399],[7.27,1.583,-.481,1.103],[9.839,.84,.079,.913],[10.344,.361,.366,.704]],slate,32,.685);
  loft([[-7.938,1.326,-1.286,-.648],[-6.68,1.869,-1.816,-1.074],
    [-2.619,2.26,-2.236,-1.317],[.483,1.889,-2.174,-1.249],[3.849,1.206,-1.57,-.838],
    [5.859,.994,-.882,-.412]],black,24,.48);
  loft([[.856,1.094,1.296,1.746],[2.348,1.728,1.195,2.188],
    [4.039,1.495,1.191,2.059],[6.886,1.049,.839,1.173]],glass,24,.648);
  loft([[-6.42,1.498,1.291,1.85],[-4.56,1.616,1.522,2.168],[-1.925,1.326,1.449,2.033],
    [.992,1.201,1.54,1.818]],gear,16,.521);
  for(let j=0;j<13;j++) box(0,2.051,-4.44+j*.224,2.716,.186,.118,black);
  // Dorsal aerials, bottom loading ramp and pressure ribs.
  for(let i=0;i<3;i++) {
    const z=-4.726+i*.42;
    rail([[0,1.895,z],[0,2.882+i*.487,z-.661]],.041,steel);
    rail([[0,2.882+i*.487,z-.661],[0,3.141+i*.423,z-.774]],.037,red);
  }
  for(let i=0;i<2;i++)for(let j=0;j<13;j++){
    const x=i?-.699:.699,z=-5.317+j*.412;
    box(x,-2.079-(5.317+z)*.036,z,1.312,.116,.341,j%2?gear:slate);
    for(let k=0;k<3;k++)box(x-.291+k*.297,-2.141-(5.317+z)*.036,z,.117,.022,.04,coal);
  }
  for(const s of [-1,1]){
    // Wing root, swept outer canard and tandem engine housings.
    loft([[-8.716,.474,-.503,.291,s*2.918],[-7.222,1.544,-.727,.733,s*3.249],
      [-3.863,2.084,-.719,.762,s*3.476],[1.415,1.291,-.466,.697,s*3.179],
      [3.448,.513,-.352,.421,s*2.207]],gear,16,.493);
    loft([[-6.591,.611,-.56,1.389,s*4.461],[-5.516,.996,-.889,1.548,s*4.422],
      [-2.063,1.241,-.797,1.267,s*4.132],[.122,1.018,-.72,1.039,s*3.871],
      [1.516,.756,-.375,.617,s*3.521]],slate,24,.617);
    loft([[-8.487,.341,.38,2.031,s*2.419],[-7.65,.394,.481,2.52,s*2.353],
      [-6.421,.651,.482,2.239,s*2.087],[-3.941,.529,.894,1.782,s*1.786]],gear,14,.603);
    for(let i=0;i<2;i++){
      const x=s*(i?4.39:1.617),y=i?.296:.139,z=i?-6.657:-9.23,r=i?.704:.863;
      loft([[z-.532,r,y-r,y+r,x],[z-.141,r*1.148,y-r*1.149,y+r*1.149,x],
        [z+.549,r*1.17,y-r*1.17,y+r*1.17,x]],black,28,1);
      rim(x,y,z-.543,r,.114,steel);
      rim(x,y,z-.596,r*.719,.092,[0xff6d27,5.65]);
      rim(x,y,z-.588,r*.409,.041,red);
      for(let j=0;j<20;j++){
        const a=TAU*j/20;
        rail([[x+Math.cos(a)*r*1.03,y+Math.sin(a)*r*1.03,z-.546],
          [x+Math.cos(a)*r*1.156,y+Math.sin(a)*r*1.156,z+.119]],.027,gear,4);
      }
    }
    turbine(m,fit,s*4.213,-.891,-3.942,1.461,true);
    turbine(m,fit,s*3.107,-.865,1.344,1.071,true);
    turbine(m,fit,s*1.275,-.717,4.769,.637,true);
    for(let j=0;j<13;j++){
      const z=-5.516+j*.37;
      const x=s*(5.437-.026*(z+5.516));
      rail([[x-.699*s,1.301,z],[x-.096*s,.889,z],[x,.216,z],[x-.091*s,-.413,z]],.049,j%4===0?alloy:gear,5);
      box(x+s*.016,.582,z,.074,.077,.173,j%5===0?orange:black);
    }
    // The lower shoulder carries inspection lamps, air scoops and ribbed
    // plating, including the backlit service recesses between thrust pods.
    for(let j=0;j<9;j++){
      const z=-5.9+j*.519;
      const offset=5.494-.045*j;
      box(s*offset,.223,z,.116,.39,.465,coal);
      box(s*(offset+.072),.282,z,.058,.071,.309,j%4===0?orange:[0x9ab8cd,.84]);
      box(s*(offset+.074),.129,z,.043,.067,.314,j%3===0?black:gear);
    }
    rail([[s*2.657,-.411,3.915],[s*1.891,-.491,5.438],[s*1.38,-.366,6.918],
      [s*.945,.008,8.878]],.086,steel);
    rail([[s*2.451,-.663,3.87],[s*1.636,-.726,5.391],[s*1.05,-.541,6.8]],
      .024,[0xf2b37c,1.65]);
    for(let j=0;j<8;j++){
      const t=j/7,z=3.88+t*3.156,x=2.65-1.312*t;
      rail([[s*x,-.363,z],[s*(x-.346),-.619,z],[s*(x-.732),-.771,z]],.036,steel,4);
    }
    // Armour plates, running lights and cockpit observation strip.
    loft([[.427,.641,-.489,.853,s*2.484],[2.187,.725,-.737,1.055,s*2.347],
      [4.151,.578,-.358,.876,s*2.01],[6.993,.339,-.119,.751,s*1.433],
      [9.545,.206,.182,.707,s*.733]],gear,18,.513);
    const edge=[[s*3.124,.577,.529],[s*3.031,.598,2.291],[s*2.581,.613,4.187],
      [s*1.741,.566,6.934],[s*.901,.584,9.547]];
    rail(edge,.059,whiteSteel);
    rail(edge.map(([x,y,z])=>[x,y-.238,z]),.044,black);
    for(let j=0;j<19;j++){
      const t=j/19,z=2.4+6.42*t,x=s*(3.08-1.87*t);
      box(x,.368,z,.051,.079,.176,j%4===0?orange:cyan);
      if(j%3===0)rail([[x,.13,z],[x-.13*s,-.053,z+.149],[x-.47*s,-.209,z+.149]],.038,coal);
    }
    for(let j=0;j<9;j++){
      const x=s*(1.755-.06*j),z=2.6+.387*j;
      rail([[x,1.346-.024*j,z],[x*.866,1.68-.055*j,z],[x*.665,2.013-.083*j,z]],.037,steel);
      box(x,1.591-.047*j,z,.087,.07,.207,j%3?cyan:orange);
    }
    for(let j=0;j<9;j++){
      const z=-5.661+.593*j;
      box(s*1.867,-1.886,z,.305,.291,.531,j%3===0?gear:slate);
      box(s*1.87,-2.061,z,.149,.072,.271,j%4===0?orange:coal);
    }
    rail([[s*.684,.711,9.502],[s*.453,.692,10.208],[s*.076,.652,10.321]],.054,white);
    rail([[s*5.301,.482,-5.499],[s*5.537,.414,-6.033],[s*5.576,.399,-6.262]],.047,steel);
    box(s*5.557,.389,-6.295,.133,.166,.217,s>0?red:cyan);
  }
  return m.finish();
}

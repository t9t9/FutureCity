// Public street datum for the retail, media and tower passes. Each part of a
// building has a separate address-based stream, so adding an apartment balcony
// cannot move a different building or change the traffic simulation.
export function districtRandom(x,z,seed=41383){
  let n=(Math.imul(x+719,747796405)^Math.imul(z+541,2891336453)^seed)>>>0;
  return ()=>{
    n=(n+0x9e3779b9)>>>0;
    let v=n;
    v=Math.imul(v^v>>>16,0x21f0aaad);
    v=Math.imul(v^v>>>15,0x735a2d97);
    return ((v^v>>>15)>>>0)/4294967296;
  };
}

export function parcel(gx,gz,seed=41383) {
  const core=Math.max(Math.abs(gx),Math.abs(gz))<=96;
  const r=districtRandom(gx,gz,seed);
  if(core) {
    // The opera house, the stepped residential court, the two media banks,
    // and the three central bridge landings have purpose-built lower floors.
    const baseHeight=gx===-96&&gz===-32 ? 313 :
      gz===-96 ? 176 : gz===-32 ? 173 : gz===32 ? 166 : gx===32 ? 119 : 153;
    return {gx,gz,x:gx,z:gz,w:32,d:32,core,baseHeight};
  }
  const wide=r()<.5;
  let w=wide?27+9*r():17+12*r(),d=wide?17+r()*13:26+r()*10;
  const x=gx+(r()*2-1)*(18.14-w/2),z=gz+(r()*2-1)*(18.14-d/2);
  let baseHeight=20+Math.floor(r()*69);
  // Reserve real rooms for the second stepped courtyard and stairheads.
  if(gx===-160 && gz===-96) return {gx,gz,x:gx,z:gz,w:32,d:32,core,baseHeight:172};
  if(gz===-160&&Math.abs(gx)<=96)baseHeight=114;
  return {gx,gz,x,z,w,d,core,baseHeight};
}

// Addresses are in metres. Profiles are chosen for the important sight lines;
// each silhouette is built from occupied volumes, not a cosmetic roof outline.
const landmarks=new Map([
  ['-96,-32',[9,313,2]],    // radio terminal
  ['32,-96',[6,387,0]],     // spindle with an observation deck
  ['-32,-96',[4,239,1]],
  ['-32,-32',[1,295,0]],    // double pylon and the interlocking gallery
  ['32,-32',[5,278,3]],
  ['-32,32',[7,267,1]],
  ['32,32',[0,308,3]],
  ['-96,32',[5,217,2]],
  ['96,32',[3,247,1]],
  ['-96,96',[2,270,0]],
  ['-32,96',[3,205,1]],
  ['32,96',[4,211,1]],
  ['96,96',[8,299,3]],
  ['-96,-96',[8,276,0]],
  ['-160,-96',[1,356,1]],
  ['-160,-32',[0,314,3]],
  ['-160,32',[2,296,0]],
  ['-160,96',[7,322,0]],
  ['-160,160',[3,208,2]],
  ['-96,160',[4,197,2]],
  ['-32,160',[8,221,1]],
  ['32,160',[2,219,3]],
  ['96,160',[6,333,2]],
  ['-32,224',[3,194,0]],['32,224',[1,235,1]],
  ['32,-160',[1,323,0]],['-32,-160',[0,309,2]],
  ['96,-160',[2,361,2]],['-96,-160',[7,302,3]],
  ['-224,-96',[6,374,0]],['-224,-32',[3,236,3]],
  ['-160,-160',[5,230,2]],['160,32',[6,314,3]]
]);

// The existing transit system fixes the elevation of each doorway, not the
// shape of the block. Reserve a lobby only where a real landing arrives.
export function transitAnchors(walk=[]) {
  const map=new Map();
  function pin(x,z,ax,sign,offset,y,width=5) {
    const key=x+','+z;
    if(!map.has(key))map.set(key,[]);
    map.get(key).push({ax,sign,offset,y,width});
  }
  function pair(x,z,ax,y,width) {
    for(const side of [-1,1]){
      const u=ax?z:x,center=Math.floor(u/64)*64+32;
      pin(ax?x+side*32:center,ax?center:z+side*32,ax,-side,u-center,y,width);
    }
  }
  for(const {x1,z1,x2,z2,y,width} of walk)
    pair(Math.round(x1+x2)*.5,Math.round(z1+z2)*.5,Math.abs(x2-x1)>Math.abs(z2-z1),y,width+1.3);
  for(const [x,z,y] of [[-64,-87,106],[0,-53,93],[-64,-167,131],[0,-232,49]])pair(x,z,true,y,4);
  for(let n=-480;n<512;n+=64){
    pair(n,-64,false,55,5.3);pair(-64,n,true,62,5.3);
    pair(n,128,false,100,5.3);pair(192,n,true,48,5.3);
  }
  return map;
}

export function buildingPlan(gx,gz,pins=[],seed=41383) {
  const p=parcel(gx,gz,seed),r=districtRandom(gx,gz,seed^718921);
  const radius=Math.max(Math.abs(gx),Math.abs(gz));
  const low=Math.max(p.baseHeight,...pins.map(port=>port.y+8));
  const zone=.45+.17*Math.sin(gx*.029)+.26*Math.cos(gz*.022+gx*.014);
  const [kind,high,style]=landmarks.get(gx+','+gz) ??
    [Math.floor(r()*9),54+zone*169+r()*114+(radius<274?39:0),Math.floor(r()*4)];
  const cap=Math.max(low+26,high),rise=cap-low;
  const parts=[],s=r()<.5?-1:1,t=r()<.5?-1:1;
  const twist=(r()-.5)*.77;
  // Per-section dimensions are independent of the original retail parcel.
  // Every profile must remain outside the 10.8 m flight corridor either side
  // of a street; the broader shoulder floors use explicitly clear elevations.
  function part(a,b,x,z,w,d,shape='chamfer',angle=0,end=1,slope=0,skin=style) {
    const lo=low+a*rise,hi=low+b*rise;
    const radius=shape==='oval'||shape==='round';
    const sin=Math.abs(Math.sin(angle)),cos=Math.abs(Math.cos(angle));
    const ex=radius?Math.hypot(w*cos,d*sin):w*cos+d*sin;
    const ez=radius?Math.hypot(d*cos,w*sin):d*cos+w*sin;
    const limit=(lo>332?23:19.68)/Math.max(1,end);
    const fit=Math.min(1,2*(limit-Math.abs(x))/ex,2*(limit-Math.abs(z))/ez);
    const width=w*fit,depth=d*fit;
    parts.push({x:gx+x,z:gz+z,w:width,d:depth,lo,hi,shape,angle,end,slope,style:skin,
      ex:ex*fit,ez:ez*fit});
  }
  switch(kind) {
    case 0: // Aerodynamic, rounded plan, with an attached elevator core.
      part(0,.71,s*1.4,-t*1.9,34,37,'oval',-.42*s,.82);
      part(.71,1,s*1.4,-t*1.9,24,28,'oval',-.42*s,.63);
      part(0,.85,-13*s,6*t,9,16,'chamfer',.04,.73,0,(style+2)%4);
      break;
    case 1: // An open sky court. The upper link leaves a full-height slot.
      part(0,1,-11.65,1.3*t,13.1,31.5,'cut',.055*s,.89);
      part(0,.82,11.3,-1.45*t,13.4,29,'chamfer',-.053*s);
      part(.58,.696,0,t*2,15.6,17.2,'chamfer',0,1,0,3);
      break;
    case 2: // High diagonal ridge with a lower, offset rectilinear annex.
      part(0,.69,-2.5*s,.6,29,34,'blade',.14*s,.94,Math.min(43,rise*.31));
      part(0,.5,12.2*s,-5*t,11,23,'cut',0,.89,0,(style+1)%4);
      break;
    case 3: // Alternating terrace cuts open to different sides of a block.
      part(0,.34,0,0,35,32,'cut',0,.98);
      part(.34,.66,-4.2*s,3.9*t,26,29,'cut',-.1,.96);
      part(.66,1,-5.4*s,5.6*t,18.1,21,'chamfer',twist,.75,0,(style+1)%4);
      break;
    case 4: // Low aviation block with an active roof.
      part(0,1,0,0,32,31,'chamfer');
      break;
    case 5: // L-shaped development, planted terrace cut into the re-entrant.
      part(0,1,-s*9,.5,18.8,36,'cut',0,.94);
      part(0,.57,s*8.9,t*9,19.3,18.2,'chamfer',0,1,0,(style+2)%4);
      break;
    case 6: // Stepped neck and a flared terminal cap.
      part(0,.48,0,0,35,32,'chamfer',twist*.46,.71);
      part(.48,1,0,0,22.6,23.2,'round',0,.77);
      break;
    case 7: // A tapered, canted spindle in a triangulated outer cage.
      part(0,.58,0,0,36,26,'blade',.41*s,.66);
      part(.58,1,0,0,23.76,17.16,'blade',.41*s,1.23,0,3);
      break;
    case 8: // Cluster of neighbouring circular shafts, no common roof line.
      part(0,1,-8*s,-6*t,20.8,23.9,'round',0,.92);
      part(0,.69,8.71*s,-5*t,19,20,'round',0,1,0,(style+3)%4);
      part(0,.43,s*.18,9*t,26,17.3,'oval',.11,1,0,(style+1)%4);
      break;
  }
  return {...p,baseHeight:low,cap,kind,style,parts,pins};
}

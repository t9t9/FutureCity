// Vehicle coachwork uses a common XYZ convention: wheels rest at Y=0,
// car nose is +Z and the centreline is X=0. All dimensions are in metres.
import * as T from 'three';
import {addSaloonWheels} from './vehiclePaint.js';
const TAU=Math.PI*2;
const paint=[0xffffff,.025,1,1], metallic=[0x879197,.006,0,4], bright=[0xdbe3e7,.02,0,4];
const dark=[0x131c24,0,0,4], rubber=[0x12151a,0,0,3], black=[0x04070b,0,0,3], smoke=[0x18232c,0,0,2];
const leather=[0x332e2d,.018,0,3], glass=[0x18394a,.011,0,2], redLens=[0x710e10,.12,0,2];
const brake=[0xff1709,3.89], edgeLED=[0xff3924,1.18], ice=[0xe7fbff,4.16], amber=[0xff8518,1.48];
const runningLamp=[0xc9e6f2,.81,0,2], projector=[0xe3f5ff,1.48,0,2];
const mix=(a,b,t)=>a+(b-a)*t;
const signPow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);

// Hermite interpolation with limited tangents avoids faceted shoulders and
// avoids ringing at the abrupt crease between the boot lid and rear lamps.
function profile(knots,z,col) {
  const slope=i=>(knots[i+1][col]-knots[i][col])/(knots[i+1][0]-knots[i][0]);
  function tangent(i){
    if(i===0)return slope(i);
    if(i===knots.length-1)return slope(i-1);
    const a=slope(i-1),b=slope(i);
    return a*b<=0?0:2*a*b/(a+b);
  }
  let i=0;
  while(i<knots.length-2&&z>knots[i+1][0])i++;
  const a=knots[i],b=knots[i+1],d=b[0]-a[0],u=Math.max(0,Math.min(1,(z-a[0])/d));
  return mix(a[col],b[col],u*u*(3-2*u))+d*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+1));
}

function surface(m,rows,material,reverse=false) {
  const verts=[],tri=[],n=rows[0].length;
  for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
    const a=j*n+i;
    verts.push(...rows[j][i]);
    if(i&&j) {
      if(reverse)tri.push(a-n-1,a-n,a,a-n-1,a,a-1);
      else tri.push(a-n-1,a-1,a,a-n-1,a,a-n);
    }
  }
  m.mesh(verts,tri,material);
}

// The glass is drawn separately so seats, pillars and the dashboard remain
// visible behind its clearcoat. All windows reuse the vehicle transforms.
function paneBuilder(){
  const position=[],index=[];
  return {
    mesh(v,t){
      const base=position.length/3;
      position.push(...v);for(const i of t)index.push(i+base);
    },
    finish(g){
      if(position.length){
        const pane=new T.BufferGeometry();
        pane.setAttribute('position',new T.Float32BufferAttribute(position,3));
        pane.setIndex(index);pane.computeVertexNormals();
        g.userData.glass=pane;
      }
      return g;
    }
  };
}

function wheel(m,fit,s,z,width,quality,bus=false) {
  const {loft,rim,rail}=fit;
  const r=bus?.49:.352, outer=width-(bus?.026:.022), hero=quality===2;
  const n=hero?40:quality?20:8, tyre=bus?.296:.251,ratio=bus?.61:.718;
  const ring=(rows,material,count=n)=>{
    const p=rows.map(([u,q])=>[s*(outer-u),r*q,r-r*q,r+r*q,-z]);
    loft(s>0?p.reverse():p,material,count,1,'x');
  };
  m.joint(z);
  if(quality){
    ring([[0,.74],[.001,.853],[.009,.93],[.026,.986],[.052,1],[tyre-.037,1],
      [tyre-.014,.986],[tyre,.912]],rubber);
    ring([[-.004,ratio],[.02,ratio+.006]],metallic);
    ring([[-.007,ratio-.041],[.002,ratio-.041]],black);
    ring([[-.011,ratio*.719],[-.005,ratio*.721]],dark);
    ring([[-.016,ratio*.654],[-.009,ratio*.684]],metallic);
    if(hero){
      rim(s*(outer+.002),r,z,ratio*r,.0067,bright,'x',36);
      rim(s*(outer-.004),r,z,r*.902,.0021,dark,'x',36);
      for(let i=0;i<4;i++) {
        const at=outer-.054-i*.046;
        rim(s*at,r,z,r-.001,.0033,black,'x',38);
      }
      // Vent holes across the brake rotor sit behind the spokes.
      for(let j=0;j<19;j++) {
        const a=TAU*j/19;
        m.box(s*(outer+.017),r+.133*Math.cos(a),z+.133*Math.sin(a),.003,.008,.008,black);
      }
    }
    // Fixed red brake caliper. The wheel face turns in front of it.
    m.joint(0);
    m.box(s*(outer+.021),r+.026,z-.129,.019,.148,.054,bus?dark:[0x9e2315,.055]);
    m.joint(z);
    const spokeCount=bus?8:hero?10:7;
    for(let j=0;j<spokeCount;j++) {
      const a=TAU*j/spokeCount;
      const point=(rad,ang,off=.032)=>[s*(outer+off),r+Math.cos(a+ang)*rad,z+Math.sin(a+ang)*rad];
      const line=[point(.047,0,.042),point(.114,.027,.034),point(r*ratio*.983,.166,.013)];
      rail(line,bus?.021:hero?.011:.014,metallic,5);
      if(hero && j%2===0)rail([line[1],point(r*ratio*.984,-.124,.017)],.009,bright,4);
      if(hero&&j%2===0)m.box(...point(.037,.02,.054),.008,.007,.007,bright);
    }
    ring([[-.048,.176],[-.019,.205]],dark,hero?18:10);
    ring([[-.053,.078],[-.045,.104]],metallic,hero?16:8);
  }else{
    ring([[0,1],[tyre,1]],black);
    ring([[-.007,.592],[0,.592]],dark);
  }
  m.joint(0);
  if(quality) {
    // Upper strut and lower wishbone are behind the tyre, inside the arch.
    const anchor=s*(outer-tyre-.024);
    rail([[anchor,r-.047,z],[s*(width-.421),r+.372,z]],.032,dark);
    rail([[s*(width-.507),r-.161,z-.13],[anchor,r-.124,z],[s*(width-.507),r-.161,z+.13]],.026,dark);
    if(hero){
      const spring=[];
      for(let j=0;j<=36;j++)spring.push([anchor-s*.044+.074*Math.sin(j*.78),r+.064+j*.0071,z+.074*Math.cos(j*.78)]);
      rail(spring,.006,steelBlue,4);
    }
  }
}
const steelBlue=[0x587183,.05,0,4];

function plate(m,x,y,z,normal,style) {
  const frame=normal*.002;
  m.box(x,y,z,.491,.138,.023,dark);
  m.box(x,y,z+frame*6,.453,.11,.008,[0xbdbcae,.141]);
  // Compact stamped characters.
  const glyphs={
    F:[7,4,6,4,4],C:[7,4,4,4,7],N:[5,7,7,7,5],
    2:[7,1,7,4,7],3:[7,1,7,1,7],8:[7,5,7,5,7],1:[2,6,2,2,7],
    6:[7,4,7,5,7],4:[5,5,7,1,1],7:[7,1,2,2,2],9:[7,5,7,1,7]
  };
  const text=style==='sport'?'FC 2386':style==='sedan'?'NC 4617':'FC 1492';
  for(let i=0;i<text.length;i++) {
    const symbol=glyphs[text[i]];
    if(!symbol)continue;
    symbol.forEach((row,j)=>{
      for(let k=0;k<3;k++)if(row&(4>>k)){
        const a=x+normal*((i-3)*.053+(k-1)*.012);
        const b=y+(.026-j*.013),c=z+frame*9;
        const p=[[a-.006,b-.0065,c],[a+.006,b-.0065,c],[a+.006,b+.0065,c],[a-.006,b+.0065,c]];
        m.face(normal>0?p:p.reverse(),black);
      }
    });
  }
}

function bodywork(m,fit,sport,quality) {
  const {rail}=fit;
  const hero=quality===2, well=.393, axles=sport?[-1.427,1.428]:[-1.384,1.361];
  // z, half-width, centre height, shoulder, lower sill, side recess
  const knots=sport?[
    [-2.362,.814,.852,.804,.277,.023],[-2.293,.931,.855,.817,.186,.006],
    [-2.023,.996,.861,.858,.157,.013],[-1.492,1.023,.856,.916,.131,.01],
    [-1.147,1.005,.851,.885,.128,.018],[-.908,.967,.834,.821,.133,.026],
    [-.324,.939,.822,.79,.133,.057],[.573,.945,.811,.779,.135,.046],
    [1.017,.961,.759,.802,.139,.02],[1.417,.998,.692,.841,.141,.012],
    [1.84,.975,.632,.766,.15,.014],[2.12,.946,.552,.632,.162,.024],
    [2.293,.881,.491,.531,.167,.019],[2.36,.731,.474,.442,.193,.013]
  ]:[
    [-2.341,.796,.92,.911,.255,.02],[-2.274,.888,.949,.931,.19,.016],
    [-1.958,.913,.966,.949,.172,.016],[-1.419,.944,.966,.944,.164,.008],
    [-.876,.927,.941,.911,.164,.022],[-.133,.913,.927,.894,.167,.032],
    [.722,.916,.882,.869,.17,.031],[1.341,.934,.832,.887,.169,.015],
    [1.867,.921,.783,.826,.185,.015],[2.17,.89,.73,.775,.188,.012],
    [2.31,.805,.697,.702,.211,.017],[2.345,.719,.665,.667,.247,.027]
  ];
  const end=knots[0][0],nose=knots.at(-1)[0],width=z=>profile(knots,z,1);
  const sections=new Set(knots.map(p=>p[0]));
  if(hero)for(let j=0;j<knots.length-1;j++)for(const t of [.25,.5,.75]){
    sections.add(mix(knots[j][0],knots[j+1][0],t));
  }
  for(const z of axles){
    const count=hero?24:quality?10:4;
    for(let j=0;j<=count;j++)sections.add(z+well*Math.cos(j*Math.PI/count));
    sections.add(z-well-.026);sections.add(z+well+.026);
  }
  const sorted=[...sections].sort((a,b)=>a-b);
  function profileAt(z,s) {
    const w=width(z),top=profile(knots,z,2),belt=profile(knots,z,3);
    const bottom=profile(knots,z,4),scoop=profile(knots,z,5);
    const d=Math.min(...axles.map(a=>Math.abs(a-z)));
    const arch=d>well?.352*Math.max(0,1-(d-well)/.026):.352+Math.sqrt(Math.max(0,well*well-d*d));
    const base=Math.max(bottom,arch);
    const wheelLip=THREEClamp((base-.2)*5);
    const row=[[0,top],[w*.46,top-.011],[w*.681,mix(top,belt,.389)],[w*.827,belt+.006],
      [w*.922,mix(belt,base,.033)],[w*.981,mix(belt,base,.091)],[w,mix(belt,base,.166)],
      [w-.004,mix(belt,base,.229)],[w-scoop*.447,mix(belt,base,.448)],
      [w-scoop*(1-wheelLip),mix(belt,base,.749)],[w-.009+wheelLip*.014,base+.023],
      [w-.013+wheelLip*.016,base+.004],[w-.037,base]];
    // Wrap the last 36 cm of the sheet metal over the wheels. Keep the
    // bonnet proud of the bumper and pull the lower corners in at the lip.
    const t=THREEClamp((z-nose+.36)/.36),blend=t*t*(3-2*t);
    return row.map(([x,y])=>{
      const a=x/w,h=THREEClamp((y-base)/.166);
      return [x*s,y,z+blend*((sport?.058:.049)*(1-a*a)-.028*a**4-.043*(1-h)**2)];
    });
  }
  for(const s of [-1,1]) {
    const rows=sorted.map(z=>profileAt(z,s));
    surface(m,rows,paint,s<0);
    const liners=rows.map(row=>{
      const [x,y,z]=row.at(-1);
      const inner=Math.min(y+.007,profile(knots,z,2)+.026);
      return [[x,y,z],[x-s*.074,y+.007,z],[s*.708,inner,z],[s*.682,.148,z]];
    });
    surface(m,liners,black,s<0);
    if(quality){
      const sill=rows.filter(row=>row[0][2]>axles[0]+well && row[0][2]<axles[1]-well);
      rail(sill.map(row=>[row[11][0],row[11][1]+.015,row[11][2]]),.026,dark);
      const beltline=rows.filter(row=>row[0][2]>axles[0]+well+.035 && row[0][2]<axles[1]-well-.035);
      rail(beltline.map(row=>row[7]),hero?.0045:.006,steelBlue,4);
      const hood=rows.filter(row=>row[0][2]>.94 && row[0][2]<2.23);
      rail(hood.map(row=>row[2]),hero?.0031:.004,coalTrim,4);
      for(const axle of axles) {
        const lip=rows.filter(row=>Math.abs(row[0][2]-axle)<well+.015).map(row=>row[11]);
        rail(lip,.011,paint,5);
      }
      for(const z of sport?[-.779,.882]:[-.874,.045,.854]){
        const seam=profileAt(z,s).slice(4,11).map(([x,y,z])=>[x+s*.003,y,z]);
        rail(seam,.0055,black,4);
        if(z<.5){
          const q=profileAt(z+.147,s)[8];
          m.box(q[0],q[1]+.071,z+.147,.023,.035,.164,dark);
          m.box(q[0]+s*.008,q[1]+.067,z+.147,.022,.017,.147,metallic);
        }
      }
    }
    if(sport)for(const axle of axles)wheel(m,fit,s,axle,width(axle),quality);
  }
  if(!sport)addSaloonWheels(m);
  for(const z of [end,nose]){
    const half=profileAt(z,1);
    const shape=[...half,...profileAt(z,-1).slice(1).reverse()];
    const c=[0,(profile(knots,z,2)+profile(knots,z,4))*.5,z];
    if(z===nose){
      // Several rolled sections distribute the normals around the nose.
      // The grille backplate sits in the recessed middle section.
      const rings=[...shape,shape[0]];
      surface(m,[rings,...[.94,.82,.65,.33,.01,0].map(f=>rings.map(([x,y,d])=>{
        const p=mix(c[1],y,f);
        const crown=.033*Math.sin(f*Math.PI);
        return [x*f,p,mix(z-.023,d,f)+crown];
      }))],paint);
      continue;
    }
    for(let k=0;k<shape.length;k++){
      const a=shape[k],b=shape[(k+1)%shape.length];
      m.face(z<0?[a,b,c]:[b,a,c],paint);
    }
  }
  m.box(0,.178,0,1.166,.076,4.155,black);
}
const THREEClamp=x=>Math.max(0,Math.min(1,x));

function cabin(m,fit,pane,sport,quality){
  const {loft,rail,rim}=fit;
  const hero=quality===2,n=hero?18:quality?8:4,rows=hero?9:quality?5:2;
  const top=sport?1.298:1.476,ledge=sport?.797:.897;
  const column=(a,t)=>{
    const rear=mix(sport?-1.69:-1.73,sport?-.795:-.995,t);
    const front=mix(sport?1.146:1.261,sport?.166:.482,t);
    return [mix(sport?.823:.812,sport?.614:.668,t)+.026*Math.sin(Math.PI*t),
      ledge+mix(.037,-.024,a)+t*(top-ledge-.054)+.024*Math.sin(Math.PI*t),mix(rear,front,a)];
  };
  function windshield(side,b,t) {
    const [w,y,z]=column(side,t);
    return [b*w,y+(.012+.048*t)*(1-b*b),z+(side?1:-1)*(.119-.046*t)*(1-b*b)];
  }
  function door(s,a,t) {
    const [w,y,z]=column(a,t);
    return [(w+.029*Math.sin(a*Math.PI))*s,y+.011*Math.sin(a*Math.PI),z];
  }
  const panels=quality?pane:m;
  for(const side of [0,1]){
    const screen=[];
    for(let i=0;i<=rows;i++){
      const row=[];
      for(let j=0;j<=n;j++)row.push(windshield(side,-1+2*j/n,i/rows));
      screen.push(row);
    }
    surface(panels,screen,glass,!!side);
    rail(screen[0],quality?.019:.028,dark,quality?6:4);
    rail(screen.at(-1),.015,dark,quality?6:4);
    if(hero){
      for(const s of [-1,1]){
        const wiper=[windshield(side,s*.013,.076),windshield(side,s*.461,.067),windshield(side,s*.849,.049)];
        rail(wiper,.008,black,4);
      }
    }
  }
  const canopy=[];
  for(let j=0;j<=rows;j++) {
    const a=j/rows,row=[];
    for(let i=0;i<=n;i++){
      const b=2*i/n-1,rear=windshield(0,b,1),front=windshield(1,b,1);
      row.push([mix(rear[0],front[0],a)+b*.032*Math.sin(a*Math.PI),mix(rear[1],front[1],a)+.043*Math.sin(Math.PI*a),
        mix(rear[2],front[2],a)]);
    }
    canopy.push(row);
  }
  surface(m,canopy,paint);
  for(const side of [-1,1]) {
    const windowRows=[];
    for(let i=0;i<=rows;i++){
      const row=[];
      for(let j=0;j<=n;j++)row.push(door(side,j/n,i/rows));
      windowRows.push(row);
    }
    surface(panels,windowRows,glass,side<0);
    rail(windowRows[0],.032,dark,quality?6:4);
    rail(windowRows.at(-1),.029,paint,quality?8:4);
    for(const a of [0,sport?.374:.519,1]){
      const pillar=[];
      for(let i=0;i<=rows;i++)pillar.push(door(side,a,i/rows));
      rail(pillar,a===0?.039:a===1?.03:.026,a===1||a===0?paint:black,quality?7:4);
    }
    const shoulder=[];
    for(let i=0;i<=rows;i++){
      const t=i/rows;
      shoulder.push([windshield(0,side*.928,t),door(side,0,t),
        door(side,sport?.195-.115*t:.171-.085*t,t)]);
    }
    surface(m,shoulder,paint,side<0);
    if(!quality)continue;
    rail(windowRows[0].map(([x,y,z])=>[x+side*.021,y+.009,z]),.009,metallic,5);
    const mz=sport?.469:.679,my=ledge+.11;
    rail([[side*.821,my-.071,mz+.102],[side*.933,my-.012,mz+.02],[side*.972,my,mz]],.022,dark);
    loft([[mz-.089,.104,my-.048,my+.037,side*.991],[mz-.039,.128,my-.059,my+.068,side*.996],
      [mz+.081,.099,my-.039,my+.041,side*.996],[mz+.126,.061,my-.032,my+.024,side*.993]],paint,12,.77);
    loft([[mz-.091,.083,my-.036,my+.029,side*.991],[mz-.088,.091,my-.038,my+.027,side*.991]],smoke,10);
    rail([[side*1.112,my,mz-.06],[side*1.117,my,mz-.023],[side*1.094,my,mz+.071]],.006,amber,5);
  }
  if(!quality)return;
  // Raised dash and shelf below the glass, twin seats and head restraints.
  m.box(0,ledge+.024,-.199,1.575,.09,2.414,black);
  loft([[-1.569,.751,ledge,ledge+.1],[-.843,.719,ledge+.023,ledge+.123]],coalTrim,12,.652);
  loft([[.451,.722,ledge-.037,ledge+.051],[.743,.747,ledge+.002,ledge+.145],
    [1.149,.754,ledge-.045,ledge+.076]],coalTrim,14,.618);
  const sy=ledge+.037;
  for(const s of [-1,1]) {
    const x=s*.372;
    m.lathe([[sy,.242,.118,x,-.278],[sy+.223,.215,.101,x,-.351],
      [sy+.279,.174,.079,x,-.401]],10,leather);
    m.lathe([[sy+.242,.104,.052,x,-.409],[sy+.272,.135,.071,x,-.421],
      [sy+.363,.126,.082,x,-.424],[sy+.394,.091,.067,x,-.423]],10,dark);
    rail([[x-.174,sy+.141,-.284],[x-.096,sy+.261,-.315],[x+.096,sy+.261,-.315],
      [x+.174,sy+.141,-.284]],.006,metallic,4);
  }
  rim(.34,sy+.161,.39,.148,.018,black,'z',20);
  rail([[.202,sy+.168,.39],[.339,sy+.152,.39],[.489,sy+.174,.39]],.018,metallic,5);
  m.box(.333,sy+.158,.426,.117,.078,.13,black);
  // Seat the driver just behind the wheel. The glazing tints the cabin.
  m.lathe([[sy,.195,.123,.349,-.142],[sy+.17,.18,.117,.349,-.153],[sy+.218,.086,.071,.349,-.163]],9,dark);
  m.lathe([[sy+.201,.062,.073,.349,-.095],[sy+.295,.094,.103,.349,-.098],
    [sy+.363,.073,.087,.349,-.108]],10,[0x885b3e,.021]);
  m.lathe([[sy+.269,.096,.09,.349,-.133],[sy+.359,.098,.121,.349,-.116],
    [sy+.392,.059,.076,.349,-.125]],9,black);
  for(const s of [-1,1])rail([[.348+.156*s,sy+.15,-.136],[.348+.189*s,sy+.046,.096],
    [.348+.149*s,sy+.168,.381]],.046,coalTrim,6);
  m.box(0,sy+.142,.529,.235,.132,.039,black);
  m.box(0,sy+.142,.504,.205,.106,.009,[0x467997,.68]);
  rail([[-.638,sy+.101,.552],[-.308,sy+.113,.519],[.061,sy+.109,.546]],.005,[0xff7729,.816],4);
  m.box(0,top-.123,.391,.201,.061,.026,dark);
}
const coalTrim=[0x10161e,.021,0,3];

// Swept bumper returns around the central opening. The blades are forward
// of the dark radiator but sit behind the rolled edge of the painted panel.
function frontBumper(m,{loft,rail},sport,hero,front){
  const n=hero?40:20;
  const ring=(w,lo,hi,offset,round)=>Array.from({length:n+1},(_,i)=>{
    const a=TAU*i/n,v=signPow(Math.sin(a),.62);
    const x=w*signPow(Math.cos(a),.521)*(1-v*(sport?.109:-.083));
    return [x,mix(lo,hi,.5+.5*v),front+offset-round*x*x];
  });
  const w=sport?.442:.52, high=sport?.351:.492;
  const outer=ring(w+.075,.133,high+.055,.051,.098);
  const edge=ring(w+.019,.151,high+.016,.095,.128);
  const darkEdge=ring(w,.164,high,.098,.135);
  const throat=ring(w-.018,.175,high-.011,.086,.11);
  const core=ring(w-.044,.18,high-.019,.054,.086);
  surface(m,[outer,edge,darkEdge],paint,true);
  surface(m,[darkEdge,throat,core],rubber,true);
  m.face(core.slice(0,-1),black);
  const louvres=sport?4:7;
  for(let j=1;j<=louvres;j++){
    const u=j/(louvres+1),y=mix(.18,high-.019,u);
    const span=(w-.054)*(1+(1-u*2)*(sport?.109:-.083));
    const pts=Array.from({length:9},(_,i)=>{
      const x=(i/4-1)*span;
      return [x,y,front+.072-x*x*.097];
    });
    rail(pts,sport?.0042:.0057,j===louvres?metallic:steelBlue,4);
  }
  if(hero)for(let k=-10;k<=10;k++){
    const x=.037*k;
    m.box(x,.251,front+.063-x*x*.097,.004,.128,.007,dark);
  }
  const lip=(q,dy,dz)=>Array.from({length:21},(_,i)=>{
    const v=i/10-1;
    return [v*q,.141+.04*v**4+dy,front+dz-.078*v*v-.146*v**6];
  });
  surface(m,[lip(.898,.042,.00),lip(.921,.005,.098),lip(.913,-.021,.094),
    lip(.889,-.021,-.073)],coalTrim,true);
  rail(lip(.921,.006,.096),.0061,steelBlue,5);
  // Subtle crest and satin surround at the upper edge.
  if(sport){
    loft([[front+.032,.037,.399,.441],[front+.066,.032,.406,.437]],dark,12,.818);
    rail([[-.023,.43,front+.068],[0,.413,front+.069],[.023,.43,front+.068]],.0035,bright,4);
  }else{
    loft([[front+.008,.379,.497,.621],[front+.052,.395,.519,.603],
      [front+.059,.288,.539,.591]],smoke,16,.59);
    rail([[-.419,.597,front+.037],[-.233,.561,front+.061],[.233,.561,front+.061],
      [.419,.597,front+.037]],.0082,metallic,5);
    loft([[front+.048,.056,.519,.607],[front+.073,.049,.527,.601]],metallic,12,.711);
  }
  for(const s of [-1,1]){
    // The side vents splay outwards. Their upper edges follow the swept lamps.
    const low=sport?.193:.211,high=sport?.349:.425;
    const vent=(p,d)=>Array.from({length:17},(_,i)=>{
      const a=i*TAU/16,v=signPow(Math.sin(a),.509);
      const u=signPow(Math.cos(a),.608);
      const x=(sport?.676:.695)+p*(sport?.137:.105)*u-.016*v;
      return [s*x,(high+low)*.5+p*v*(high-low)*.5+.018*u,front+d-(x-.58)*.32-.548*(x-.65)**2];
    });
    const a=vent(1.42,.041),b=vent(1.13,.059),c=vent(1,.057),d=vent(.89,.03);
    surface(m,[a,b],paint,s>0);
    surface(m,[b,c,d],black,s>0);
    m.face((s>0?d:d.reverse()).slice(0,-1),coalTrim);
    for(let j=-1;j<=1;j++){
      const cy=(high+low)*.5+j*.038;
      rail([[s*(sport?.56:.61),cy-.013,front+.039],[s*.675,cy,front+.013],
        [s*.785,cy+.014,front-.029]],.0057,steelBlue,5);
    }
  }
}

function fascia(m,fit,sport,quality) {
  const {loft,rail}=fit, {box}=m;
  const hero=quality===2,n=hero?24:quality?12:8;
  const y=sport?.686:.776,h=sport?.827:.908;
  const back=sport?-2.362:-2.341;
  const lamp=quality?brake:[0xff2715,3.41];
  const toward=(q)=>back-q;
  const aft=(depth,w,lo,hi,x=0)=>[toward(depth),w,lo,hi,x];
  loft([aft(.049,.823,y-.089,h-.048),aft(.021,.897,y-.108,h-.031),
    aft(-.08,.943,y-.115,h-.01)],smoke,n,.498);
  // Painted rollover above the light bar, with integral lip spoiler.
  loft([aft(.046,.746,h-.039,h+.018),aft(.022,.82,h-.046,h+.043),
    aft(-.041,.864,h-.039,h+.047),aft(-.152,.905,h-.056,h+.029)],paint,n,.62);
  // Recessed rear valance. A smaller central opening is flanked by painted
  // bumper corners. Exhaust tips are inset in the diffuser, never hanging.
  loft([aft(.031,.708,.301,y-.082),aft(-.022,.858,.243,y-.064),aft(-.106,.843,.182,y-.054)],paint,n,.55);
  loft([aft(.043,.358,.355,.553),aft(.029,.456,.32,.571),aft(-.014,.483,.302,.586)],dark,n,.551);
  loft([aft(.059,.768,.149,.317),aft(.018,.865,.153,.359),aft(-.104,.922,.143,.342),
    aft(-.23,.892,.132,.266)],rubber,n,.555);
  const front=sport?2.36:2.345;
  const head=sport?.51:.655;
  frontBumper(m,fit,sport,hero,front);
  if(quality){
    plate(m,0,.464,toward(.047),-1,sport?'sport':'sedan');
    for(let j=-3;j<=3;j++)box(.106*j,.204,toward(.039),.02,.149,.131,dark);
    for(let j=-1;j<=1;j++) {
      const z=toward(.06);
      box(0,.561+j*.012,z,.862,.006,.01,black);
    }
  }
  for(const s of [-1,1]){
    const x=s*.654;
    loft([aft(.006,.142,.347,y-.083,x),aft(-.038,.239,.301,y-.052,s*.661),
      aft(-.191,.192,.199,y+.038,s*.77)],paint,n,.614);
    loft([aft(.063,.176,y-.04,y+.06,s*.621),aft(.052,.234,y-.077,y+.061,s*.591),
      aft(-.091,.171,y-.081,y+.087,s*.751)],redLens,n,.49);
    if(sport){
      rail([[s*.497,y+.02,toward(.076)],[s*.703,y+.021,toward(.077)],
        [s*.764,y+.006,toward(.076)],[s*.839,y-.079,toward(.069)],
        [s*.87,y-.156,toward(.036)]],quality?.016:.026,lamp,hero?10:5);
      if(quality){
        rail([[s*.519,y-.013,toward(.073)],[s*.709,y-.013,toward(.075)],
          [s*.769,y-.046,toward(.06)]],.007,edgeLED,6);
        for(let j=0;j<7;j++)box(s*(.547+.021*j),y+.002,toward(.064),.008,.037,.011,redLens);
      }
    } else {
      rail([[s*.217,y+.009,toward(.061)],[s*.729,y+.006,toward(.065)],
        [s*.836,y-.022,toward(.014)],[s*.902,y-.024,toward(-.139)]],quality?.019:.037,lamp);
      if(quality)rail([[s*.54,y-.031,toward(.07)],[s*.746,y-.032,toward(.062)]],.009,edgeLED);
    }
    if(quality){
      // Satin lip and inset black core produce depth in the two outlets.
      const r=sport?.119:.105;
      for(const [w,v,offset,mat] of [[r,.057,.071,metallic],[r-.012,.046,.074,black],[r-.038,.022,.076,rubber]]){
        loft([aft(offset,w,.249-v,.249+v,s*.611),aft(offset-.034,w+.012,.244-v,.249+v,s*.611)],mat,14,.669);
      }
      rail([[s*.738,.411,toward(.025)],[s*.829,.416,toward(-.009)],
        [s*.887,.436,toward(-.058)]],.008,redLens);
      loft([aft(.045,.132,.408,.542,s*.593),aft(.034,.152,.391,.557,s*.599),
        aft(.001,.179,.381,.56,s*.596)],black,12,.61);
      for(let k=-4;k<=4;k++)box(s*(.592+.024*k),.476,toward(.048),.006,.116,.009,dark);
      box(s*.368,y+.007,toward(.058),.029,.018,.008,edgeLED);
      box(s*.139,.536,toward(.064),.096,.01,.009,[0xffecd2,.91]);
    }
    // Smoked headlight housing, projector lenses and a wrap-around DRL.
    const lens=[[s*.394,head-.063,front+.051],[s*.636,head-.048,front+.026],
      [s*.749,head-.036,front+.001],[s*.849,head-.006,front-.051],
      [s*.922,head+.036,front-.126],[s*(sport?.955:.923),head+.069,front-.215]];
    const bands=[[-.066,-.074],[-.066,-.018],[-.059,-.004],[-.024,.004],[.021,.005],
      [.034,-.003],[.041,-.066]];
    const shell=bands.map(([dy,dz])=>lens.map(([x,y,z],i)=>{
      const a=[0,.03,.22,.61,1.12,1.51][i];
      return [x+s*dz*Math.sin(a),y+dy,z+dz*Math.cos(a)];
    }));
    surface(m,shell,smoke,s>0);
    rail(lens.map(([x,y,z],i)=>[x+s*.006*i/5,y+.018,z+.008]),sport?.008:.009,runningLamp,6);
    if(quality) {
      for(const p of [.541,.68]){
        const q=front+.049-(p-.541)*.148;
        loft([[q-.017,.041,head-.109,head-.031,s*p],
          [q,.034,head-.105,head-.034,s*p]],steelBlue,12);
        loft([[q+.001,.027,head-.094,head-.045,s*p],[q+.005,.021,head-.091,head-.049,s*p]],projector,10);
      }
      rail([[s*.891,head-.026,front-.075],[s*(sport?.95:.931),head+.018,front-.158]],.007,amber);
    }
  }
  if(sport)rail([[-.499,y+.018,toward(.064)],[-.296,y+.022,toward(.063)],
    [.296,y+.022,toward(.063)],[.499,y+.018,toward(.064)]],quality?.006:.014,edgeLED);
  if(quality) {
    rail([[-.061,y+.019,toward(.075)],[0,y-.011,toward(.075)],[.061,y+.019,toward(.075)]],.009,bright,6);
    if(sport) {
      // Thermal slots sit flush on the rear deck. They leave a full glass
      // aperture between the rear pillars, including the high stop lamp.
      for(let j=0;j<5;j++) {
        const z=-2.212+j*.067;
        loft([[z,.532,.85,.86],[z+.023,.548,.855,.87],[z+.051,.512,.852,.858]],coalTrim,8,.5);
      }
      box(0,1.211,-.963,.519,.014,.032,redLens);
    }
  }
}

export function roadCar(m,fit,quality,sport) {
  if(!quality)return fleetSilhouette(m,fit,sport);
  const pane=paneBuilder();
  bodywork(m,fit,sport,quality);
  cabin(m,fit,pane,sport,quality);
  fascia(m,fit,sport,quality);
  return pane.finish(m.finish());
}

// Beyond the detailed range the arch lip is sub-pixel. Preserve the axle
// spacing, roof profile and matching lamps without rendering hidden interiors.
function fleetSilhouette(m,{loft},sport){
  const shoulder=sport?.807:.93,roof=sport?1.157:1.489,w=sport?.994:.913;
  const aft=sport?-2.362:-2.341,nose=sport?2.36:2.345;
  const frontLight=sport?.467:.61,backLight=sport?.684:.775;
  loft([[aft,.828,.263,shoulder],[aft+.217,w,.17,shoulder+.053],
    [-1.36,w+.025,.149,shoulder+.07],[-.42,w-.019,.144,shoulder],
    [.833,w,.145,shoulder-.047],[1.44,w+.021,.168,shoulder-.053],
    [nose-.27,w,.204,frontLight+.204],[nose,.759,.207,frontLight+.023]],paint,8,.446);
  loft([[-1.736,.754,shoulder-.031,shoulder+.067],[-.946,.792,shoulder-.052,roof-.072],
    [-.613,.812,shoulder-.089,roof],[sport?.178:.488,.813,shoulder-.077,roof-.018],
    [1.26,.753,shoulder-.121,shoulder+.014]],glass,8,.519);
  loft([[-.85,.587,roof-.097,roof-.031],[-.54,.631,roof-.069,roof+.022],
    [sport?.18:.44,.597,roof-.063,roof-.002],[sport?.278:.563,.56,roof-.119,roof-.061]],paint,8,.62);
  m.box(0,frontLight-.134,nose+.016,1.115,.137,.052,black);
  m.box(0,.267,aft-.017,1.512,.148,.047,black);
  for(const side of [-1,1]){
    for(const axle of sport?[-1.427,1.428]:[-1.384,1.361]){
      const x=side*(w-.035);
      m.lathe([[x-.103,.352,.352,.352,-axle],[x+.103,.352,.352,.352,-axle]],8,black,true);
    }
    m.box(side*.638,frontLight,nose+.015,.313,.041,.067,projector);
    if(sport)m.box(side*.784,backLight-.039,aft-.021,.059,.182,.159,brake);
    else m.box(side*.657,backLight,aft-.021,.326,.067,.057,brake);
  }
  return m.finish();
}

export function cityBus(m,fit,detail) {
  const {loft,rail}=fit,{box}=m,pane=paneBuilder();
  const warm=[0xffd3a2,.78],ivory=[0xdddecb,.13,0,1];
  const centers=[-3.31,2.92];
  function band(slices,mat,target=m) {
    const rows=slices.map(([y,w,l])=>{
      const pts=[];
      for(let side=0;side<4;side++) {
        const x=(side===0 || side===3)?1:-1,z=side<2?1:-1;
        const rounds=detail?5:2;
        for(let i=0;i<=rounds;i++){
          const a=Math.PI/2*(side+i/rounds),r=.273;
          pts.push([x*(w-r)+r*Math.cos(a),y,z*(l-r)+r*Math.sin(a)]);
        }
      }
      pts.push(pts[0]);
      return pts;
    });
    surface(target,rows,mat);
  }
  // Continuous curved glazing around the upper and lower decks.
  band([[1.052,1.258,4.907],[1.149,1.276,4.926],[2.346,1.272,4.909]],glass,detail?pane:m);
  band([[2.766,1.268,4.89],[3.871,1.251,4.816],[3.979,1.226,4.757]],glass,detail?pane:m);
  band([[2.269,1.283,4.927],[2.327,1.302,4.944],[2.681,1.303,4.903],[2.787,1.271,4.891]],paint);
  band([[3.936,1.242,4.787],[4.035,1.227,4.751],[4.118,1.146,4.682],[4.171,1.036,4.574]],paint);
  band([[2.298,1.292,4.944],[2.358,1.307,4.964]],metallic);
  band([[3.932,1.248,4.797],[3.985,1.245,4.798]],coalTrim);
  box(0,.561,0,1.702,.6,9.676,black);
  box(0,1.096,0,2.456,.101,9.494,coalTrim);
  box(0,2.531,0,2.49,.351,9.582,dark);
  box(0,4.081,0,2.144,.183,9.202,paint);
  loft([[-4.274,.778,4.106,4.199],[-4.011,.925,4.124,4.327],[.241,.918,4.109,4.312],
    [.671,.82,4.106,4.184]],steelBlue,detail?16:8,.518);
  if(detail) for(let i=0;i<12;i++)box(0,4.319,-3.819+i*.255,1.154,.013,.181,dark);
  for(const s of [-1,1]){
    const zList=[-4.65,4.65];
    for(const axle of centers) {
      zList.push(axle-.57,axle+.57);
      const count=detail?18:6;
      for(let i=0;i<=count;i++)zList.push(axle+.552*Math.cos(i*Math.PI/count));
      wheel(m,fit,s,axle,1.295,detail?1:0,true);
    }
    const apron=zList.sort((a,b)=>a-b).map(z=>{
      const d=Math.min(Math.abs(z-centers[0]),Math.abs(z-centers[1]));
      const y=d<.55201?.49+Math.sqrt(Math.max(0,.552**2-d*d)):.232;
      return [[s*1.269,1.175,z],[s*1.297,1.11,z],[s*1.297,y+.021,z],[s*1.267,y,z]];
    });
    surface(m,apron,paint,s<0);
    const backs=apron.map(r=>[r.at(-1),[s*.823,r.at(-1)[1],r[0][2]]]);
    surface(m,backs,black,s<0);
    for(const sign of [-1,1]) {
      rail([[1.224*s,1.059,sign*4.767],[1.227*s,2.637,sign*4.711],
        [1.191*s,3.974,sign*4.626]],.084,dark,6);
    }
    for(let j=-4;j<=4;j++){
      const z=j*1.114;
      box(s*1.269,1.692,z,.049,1.21,.066,black);
      box(s*1.264,3.38,z,.061,1.233,.066,black);
    }
    for(const y of [1.15,2.803]){
      if(!detail)continue;
      box(1.121*s,y+1.035,0,.046,.034,8.914,warm);
      box(1.27*s,y+.825,0,.021,.025,9.128,steelBlue);
      for(let j=0;j<10;j++) {
        const z=-4.06+j*.857,x=.873*s;
        box(x,y+.273,z,.496,.476,.123,[0x283745,.096]);
        if((j+2*s+Math.round(y))%4===0)continue;
        m.lathe([[y+.279,.173,.093,x,z+.145],[y+.574,.212,.101,x,z+.145],
          [y+.652,.088,.073,x,z+.155]],5,(j%2)?dark:leather);
        m.lathe([[y+.592,.074,.081,x,z+.18],[y+.717,.109,.124,x,z+.17],
          [y+.81,.074,.091,x,z+.181]],6,coalTrim);
      }
    }
    if(s===-1)for(const z of [-.46,3.94]) {
      box(s*1.303,1.274,z,.04,2.029,1.153,black);
      for(const j of [-1,1]){
        box(s*1.329,1.331,z+j*.274,.02,1.798,.463,smoke);
        if(detail){
          box(s*1.352,1.221,z+j*.127,.033,.643,.026,amber);
          box(s*1.349,.719,z+j*.265,.026,.031,.441,steelBlue);
        }
      }
      box(s*1.351,.298,z,.03,.047,1.183,warm);
    }
    if(detail){
      rail([[s*1.186,2.247,4.716],[s*1.396,2.302,4.721],[s*1.412,2.172,4.696]],.033,black);
      box(s*1.409,2.021,4.689,.146,.452,.109,black);
      for(const v of [-2.483,-1.356,.401,1.747,3.869])box(s*1.31,.368,v,.019,.062,.125,amber);
      for(const v of [-2.656,-1.543,.185,1.391,2.247,3.565,4.231])box(s*1.303,.709,v,.013,.756,.015,steelBlue);
    }
    box(0,.654,s*4.745,2.089,.961,.29,paint);
    box(0,.288,s*4.802,2.195,.139,.261,dark);
    for(const flank of [-1,1]){
      const rows=[];
      for(const y of [.227,.999,1.171]) {
        const points=[];
        for(let j=0;j<=7;j++){
          const a=j/7*Math.PI/2;
          points.push([flank*(1.044+.253*Math.cos(a)),y,s*(4.65+.257*Math.sin(a))]);
        }
        rows.push(points);
      }
      surface(m,rows,paint,s!==flank);
    }
    box(.956*s,.732,4.909,.431,.21,.048,smoke);
    box(.926*s,.748,4.941,.334,.037,.036,ice);
    box(1.067*s,.691,4.942,.116,.062,.031,ice);
    box(1.017*s,.807,-4.917,.149,.642,.052,redLens);
    box(1.024*s,.817,-4.948,.069,.521,.017,brake);
    if(detail) {
      rail([[s*.426,1.194,4.951],[s*.146,1.866,4.937]],.016,black);
      rail([[s*.212,1.637,4.946],[s*.675,1.721,4.937]],.011,dark);
    }
  }
  box(0,1.707,4.927,.052,1.174,.041,black);
  box(0,2.566,4.935,2.007,.402,.042,black);
  box(0,.687,4.916,1.197,.347,.059,coalTrim);
  if(detail){
    for(let j=0;j<5;j++)box(0,.564+j*.051,4.954,1.131,.018,.013,steelBlue);
    for(let j=0;j<7;j++)box(0,.558+j*.065,-4.918,1.429,.039,.074,black);
    plate(m,0,.405,-4.939,-1,'bus');
    // Amber LED destination display.
    const glyphs={1:[2,6,2,2,7],4:[5,5,7,1,1],C:[7,4,4,4,7],I:[7,2,2,2,7],
      T:[7,2,2,2,2],Y:[5,5,2,2,2],L:[4,4,4,4,7],N:[5,7,7,7,5],E:[7,4,6,4,7]};
    [...'14  CITY LINE'].forEach((g,i)=>{
      glyphs[g]?.forEach((bits,y)=>{
        for(let x=0;x<3;x++)if(bits&(4>>x)){
          const a=(i-6)*.143+(x-1)*.031,b=2.563+(.054*(2-y)),c=4.964;
          m.face([[a-.013,b-.022,c],[a+.013,b-.022,c],[a+.013,b+.022,c],[a-.013,b+.022,c]],amber);
        }
      });
    });
  }
  return pane.finish(m.finish());
}

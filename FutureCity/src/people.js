import * as T from 'three';

// Each pedestrian is a single skinned-by-shader draw instance. All three
// detail levels use the same landmarks, dress palette and stride length.
const PI=Math.PI, TAU=PI*2;
const BASE=0, COAT=1, TROUSER=2, SKIN=3, HAIR=4, SHOE=5, METAL=6, KNIT=7, BAG=8, SILK=9;
const LAPEL=10, INNER=11, TRIM=12, ZIP=13, TRACK=14, IRIS=15, POPPER=16, RIB=17;
const BODY=0, LEG=1, FOOT=2, ARM=3, HEAD=4, FRINGE=5, PACK=6, SCARF=7, HOOD=8, POLE=9, TIE=10, GLASSES=11, BEANIE=12;
const RAINHOOD=13;
const white=0xffffff,navy=0x182533,coal=0x141a20;
const clamp=(t,a=0,b=1)=>Math.max(a,Math.min(b,t));
const gauss=(x,w)=>Math.exp(-x*x/(w*w));

function tailor(){
  const pos=[],tone=[],tags=[],index=[];
  const shade=new T.Color();
  function vertex(p,tag){
    const [bone,fabric,hex=white,light=0]=tag;
    const [x,y,z,value=1]=p;
    shade.setHex(hex).multiplyScalar(value);
    pos.push(x,y,z);tone.push(shade.r,shade.g,shade.b);
    tags.push(bone,fabric,light);
  }
  // Wrapping the last vertex onto the first shares the normal across seams.
  function patch(nx,ny,point,tag,loop=false,flip=false){
    const off=pos.length/3, width=loop?nx:nx+1;
    for(let v=0;v<=ny;v++)for(let u=0;u<width;u++){
      vertex(point(u/nx,v/ny,v),tag);
      if(!v||(!loop&&u===nx))continue;
      const a=off+(v-1)*width+u,b=off+(v-1)*width+(u+1)%width;
      if(flip)index.push(a,b+width,b,a,a+width,b+width);
      else index.push(a,b,b+width,a,b+width,a+width);
    }
  }
  function ring(rows,n,tag,fold=0) {
    patch(n,rows.length-1,(u,v,i)=>{
      const [y,rx,rz,x=0,z=0,ao=1]=rows[i],a=TAU*u;
      const ripple=fold*(Math.cos(a*5+y*17)+.6*Math.sin(a*8-y*13));
      return [x+Math.sin(a)*rx*(1+ripple),y,z+Math.cos(a)*rz*(1+ripple),ao*(1+ripple*3)];
    },tag,true);
  }
  function oval(x,y,z,a,b,c,n,tag,m=5){
    patch(n,m,(u,v)=>{
      const s=Math.sin(PI*v);
      return [x+a*s*Math.sin(TAU*u),y-b*Math.cos(PI*v),z+c*s*Math.cos(TAU*u),.71+.29*v];
    },tag,true);
  }
  function thread(pts,r,tag,n=4) {
    const p=pts.map(([x,y,z])=>new T.Vector3(x,y,z));
    const tangents=p.map((_,i)=>p[Math.min(p.length-1,i+1)].clone().sub(p[Math.max(0,i-1)]).normalize());
    const right=new T.Vector3(0,0,1);
    const frames=tangents.map(t=>{
      if(Math.abs(right.dot(t))>.92)right.set(1,0,0);
      right.addScaledVector(t,-right.dot(t)).normalize();
      return [right.clone(),new T.Vector3().crossVectors(t,right)];
    });
    patch(n,p.length-1,(u,v,i)=>{
      const rad=Array.isArray(r)?r[i]:r;
      return p[i].clone().addScaledVector(frames[i][0],Math.cos(TAU*u)*rad)
        .addScaledVector(frames[i][1],Math.sin(TAU*u)*rad).toArray();
    },tag,true);
  }
  function finish(){
    const geo=new T.BufferGeometry();
    for(const [key,a] of [['position',pos],['color',tone],['personData',tags]])
      geo.setAttribute(key,new T.Float32BufferAttribute(a,3));
    geo.setIndex(index);geo.computeVertexNormals();
    return geo;
  }
  return {patch,ring,oval,thread,finish};
}

// Skull cross-sections: chin, mandible, cheek, socket, brow, temple, crown.
// Nose bridge, philtrum, brow ridge and orbital recess are continuous with the
// face surface. Features sample that same surface to keep their depth aligned.
function head(m,near,high){
  const skin=[HEAD,SKIN],hair=[FRINGE,HAIR];
  const skull=[
    [1.526,.014,.015,.099],[1.532,.026,.033,.090],[1.543,.041,.054,.078],
    [1.556,.054,.069,.061],[1.572,.063,.083,.048],[1.592,.069,.091,.039],
    [1.609,.074,.096,.035],[1.623,.077,.099,.034],[1.639,.076,.102,.033],
    [1.652,.078,.105,.032],[1.668,.081,.107,.030],[1.684,.082,.105,.028],
    [1.702,.078,.098,.026],[1.723,.069,.085,.024],[1.744,.049,.064,.023],
    [1.757,.022,.034,.021],[1.761,.001,.001,.021]
  ];
  function row(y){
    let i=1;while(i<skull.length-1&&skull[i][0]<y)i++;
    const a=skull[i-1],b=skull[i],t=clamp((y-a[0])/(b[0]-a[0]));
    return a.map((v,j)=>v+(b[j]-v)*t);
  }
  function relief(x,y){
    const side=Math.abs(x);
    return .017*gauss(x,.011)*gauss(y-1.622,.032)
      +.018*gauss(x,.014)*gauss(y-1.598,.011)
      +.011*gauss(side-.013,.007)*gauss(y-1.594,.0063)
      +.0064*gauss(side-.033,.025)*gauss(y-1.648,.009)
      -.009*gauss(side-.032,.022)*gauss(y-1.632,.012)
      +.004*gauss(side-.043,.022)*gauss(y-1.611,.016)
      +.005*gauss(x,.026)*gauss(y-1.572,.011)
      -.002*gauss(x,.003)*gauss(y-1.584,.006);
  }
  function face(x,y,d=0){
    const [,a,b,c]=row(y);
    return [x,y,c+b*Math.pow(clamp(1-x*x/(a*a)),.37)+relief(x,y)+d];
  }
  const levels=high?48:near?11:5;
  m.patch(high?58:near?14:7,levels,(u,v)=>{
    const a=TAU*u,t=Math.cos(a),y=1.526+.235*v,[,rx,rz,z]=row(y);
    const x=rx*Math.sin(a),eye=gauss(Math.abs(x)-.032,.022)*gauss(y-1.634,.013);
    const underNose=gauss(x,.019)*gauss(y-1.59,.004);
    const ao=t>0?.97-.35*eye-.21*underNose-.21*gauss(y-1.531,.007):.64;
    return [x,y,z+(t<0?t*rz:Math.pow(t,.74)*rz+relief(x,y)),ao];
  },skin,true);
  m.ring([[1.411,.064,.066,0,.006,.46],[1.488,.054,.055,0,.011,.64],
    [1.556,.049,.053,0,.021,.49],[1.61,.052,.049,0,.027,.66]],near?10:5,skin);
  if(near)for(const s of [-1,1]){
    m.oval(s*.076,1.611,.027,.014,.028,.016,high?11:6,[HEAD,SKIN,0xe6c3bd],high?7:3);
    if(!high)continue;
    m.oval(s*.087,1.613,.031,.004,.015,.009,7,[HEAD,SKIN,0xba958f]);
    m.oval(s*.081,1.587,.03,.003,.004,.003,5,[HEAD,METAL,0xe6bb81]);
    m.oval(...face(s*.009,1.594,.0001),.0029,.0014,.0014,7,[HEAD,BASE,0x4c241b],3);
  }
  if(high) {
    for(const side of [-1,1]){
      // Almond-shaped, tightly inset eyes. Iris and lid follow the slant of the eye.
      const eye=(u,v,d)=>{
        const q=2*u-1,x=.032*side+.0147*q;
        const y=1.6308+q*side*.0018+v*.00446*(1-q*q);
        return face(x,y,d+.00235*(1-q*q));
      };
      m.patch(14,4,(u,v)=>eye(u,v*2-1,.0013),[HEAD,BASE,0x9e9287]);
      m.patch(9,5,(u,v)=>{
        const q=2*u-1;
        return eye(.5+.183*q,(2*v-1)*Math.sqrt(clamp(1-q*q)),.0018);
      },[HEAD,IRIS,0x30211b]);
      m.oval(...eye(.5,.05,.0021),.0029,.00346,.0011,7,[HEAD,IRIS,0x100f12]);
      m.oval(...eye(.59,.42,.003),.001,.001,.0008,5,[HEAD,IRIS,0xd7e2f1,.19],3);
      m.patch(13,1,(u,v)=>eye(u,1.03-v*.41,.00241),[HEAD,HAIR,0x766660]);
      m.patch(13,1,(u,v)=>eye(u,-1.13+v*.29,.00192),[HEAD,SKIN,0xdcb5a8]);
      m.patch(11,1,(u,v)=>eye(u,1.54+v*.35,.00173),[HEAD,SKIN,0xbe9b8a]);
      m.patch(14,2,(u,v)=>{
        const x=side*.032+(u-.5)*.044;
        const y=1.642+.0052*Math.sin(u*PI)+.002*(u-.5)*side+.004*v*(1-(2*u-1)**4);
        return face(x,y,.00097);
      },[HEAD,HAIR,0xa79288]);
    }
    for(const s of [-1,1])m.patch(18,3,(u,v)=>{
      const x=(2*u-1)*.024,bulge=1-(x/.024)**2;
      const y=1.5706+.0019*gauss(x,.005)+s*v*(s===1?.0037:.0059)*bulge;
      const p=face(x,y,.00139+.0024*bulge*Math.sin(v*PI));
      return [...p,.49+.41*Math.sin(v*PI)];
    },[HEAD,SKIN,s===1?0xd28892:0xf1a09e],false,s===-1);
  }else if(near) {
    for(const s of [-1,1])m.oval(...face(.031*s,1.632,.003),.0121,.003,.002,5,[HEAD,HAIR],3);
    m.oval(...face(0,1.571,.001),.018,.0028,.002,5,[HEAD,SKIN,0xb07774],3);
  }
  // Construct the hairline around the forehead and ears, with an asymmetrical part.
  function cap(a,v){
    const f=Math.cos(a),front=clamp((f-.13)*1.32);
    const edge=1.585+.032*f+.063*front+.006*Math.sin(4*a-.22)+.003*Math.sin(8*a);
    const y=edge+(1.777-edge)*Math.sin(v*PI*.5);
    const [,w,d,z]=row(edge+(1.76-edge)*Math.sin(v*PI*.5));
    const wave=.0019*Math.sin(a*6+v*4)+.00097*Math.sin(a*12-v*9);
    const extra=(.004+.009*Math.sin(v*PI)+wave)*Math.min(1,14*(1-v));
    return [Math.sin(a)*(w+extra)-.011*v*v,y,z+f*(d+extra+.004),
      .86+.112*Math.cos(8*a+v*7)+.059*Math.sin(21*a+v*4.1)];
  }
  m.patch(high?56:near?15:7,high?12:near?5:3,(u,v)=>cap(u*TAU,v),hair,true);
  if(near){
    m.oval(0,1.716,-.080,.053,.054,.059,high?12:7,[TIE,HAIR]);
    for(const s of [-1,1]){
      const frame=[];
      for(let i=0;i<=18;i++){
        const a=TAU*i/18,x=s*(.036+.027*Math.cos(a));
        frame.push([x,1.629+.018*Math.sin(a)+.002*Math.cos(a*2),.152-.013*Math.cos(a)]);
      }
      m.thread(frame,.00168,[GLASSES,BASE,0x201a18]);
      m.thread([[.065*s,1.635,.139],[.081*s,1.634,.089],[.078*s,1.631,.031]],.00172,[GLASSES,METAL,0x685549]);
    }
    m.thread([[-.011,1.635,.163],[0,1.639,.165],[.011,1.635,.163]],.0018,[GLASSES,BASE,0x201a18]);
    m.ring([[1.652,.089,.11,0,.023],[1.662,.095,.121,0,.02],
      [1.687,.096,.121,0,.02],[1.692,.091,.116,0,.02],[1.731,.089,.112,0,.013],
      [1.761,.071,.088,0,.004],[1.779,.045,.052,0,-.011],[1.789,.002,.003,0,-.02]],
      high?24:10,[BEANIE,COAT,0xabafb6],.016);
    // The waterproof hood folds backwards into the shoulders. Keep the rim
    // open at the face and turn it into the collar below the chin.
    const hood=[
      [1.411,.127,.147,-.016,.52],[1.457,.147,.15,-.003,.34],
      [1.496,.125,.149,.003,.27],[1.536,.115,.144,.013,.54],
      [1.588,.114,.157,.019,.76],[1.683,.114,.152,.022,.759],
      [1.725,.111,.149,.025,.566],[1.761,.093,.135,.018,.297],
      [1.785,.069,.091,-.008,.054],[1.803,.031,.048,-.026,0],
      [1.811,.002,.003,-.022,0]
    ];
    function surface(u,i){
      const [y,w,d,z,o]=hood[i],a=o+u*(TAU-2*o);
      return [w*Math.sin(a),y+.006*Math.cos(6*a+17*y),z+d*Math.cos(a),.9+.11*Math.cos(4*a+19*y)];
    }
    m.patch(high?22:11,hood.length-1,(u,v,i)=>surface(u,i),[RAINHOOD,COAT,0xd0d9de]);
    if(high)for(const u of [0,1])
      m.thread(hood.slice(0,9).map((_,i)=>surface(u,i)),.007,[RAINHOOD,COAT,0x939ba4]);
  }
}

function clothes(m,near,high) {
  const n=high?24:near?12:7;
  const coat=[BODY,COAT],rib=[BODY,COAT,0x87949e];
  const shape=[
    [.82,.193,.139,0,-.01,.55],[.837,.196,.14,0,-.011,.96],[.865,.191,.141,0,-.008],
    [.931,.189,.134,0,-.006],[.986,.177,.123,0,-.004,.83],[1.044,.168,.119,0,0],
    [1.083,.168,.123,0,0,.81],[1.112,.164,.117,0,.001,.85],[1.178,.17,.12,0,.009],
    [1.238,.182,.135,0,.011],[1.312,.193,.139,0,.014],[1.37,.202,.129,0,.012],
    [1.409,.207,.12,0,.01],[1.439,.196,.101,0,.014],[1.455,.158,.089,0,.017,.81],
    [1.477,.093,.071,0,.017,.72],[1.485,.045,.046,0,.016,.54]
  ];
  m.ring(high?shape:near?[shape[0],shape[3],shape[7],shape[10],shape[13],shape[15],shape[16]]:
    [shape[0],shape[7],shape[11],shape[15]],n,coat,.014);
  if(!near)return;
  m.ring([[1.423,.103,.109,0,.011],[1.466,.098,.099,0,.015],[1.501,.093,.097,0,.011],
    [1.503,.067,.069,0,.01,.53]],n,[BODY,RIB,0x9ba6af],.021);
  m.ring([[1.419,.122,.106,0,.021],[1.467,.119,.108,0,.023],
    [1.505,.111,.105,0,.021],[1.511,.094,.097,0,.019]],n,[SCARF,KNIT],.036);
  const zip=shape.slice(1,16).map(([y,,r,,z])=>[0,y,z+r*1.024+.002]);
  m.thread(zip,.0036,[BODY,ZIP,0x78828c],4);
  // Two overlapping lapels and the V of the knit jumper inside.
  const openings=[[1.198,.001,.144],[1.308,.035,.166],[1.383,.049,.151],
    [1.438,.065,.127],[1.474,.053,.096]];
  m.patch(6,4,(u,v,i)=>{
    const [y,x,z]=openings[i];return [x*(2*u-1),y,z-.014*(2*u-1)**2];
  },[BODY,INNER]);
  for(const s of [-1,1]){
    const lapel=[[1.11,.006,.004,.131],[1.232,.014,.061,.156],
      [1.354,.042,.119,.162],[1.382,.046,.091,.155],
      [1.4,.051,.114,.144],[1.459,.058,.095,.117],[1.485,.057,.071,.088]];
    m.patch(4,6,(u,v,i)=>{
      const [y,x,end,z]=lapel[i];
      return [s*(x+u*(end-x)),y+.009*u,z+.004-.031*u*u,.88+.12*u];
    },[BODY,LAPEL,0xb1b4b9],false,s<0);
    m.thread([[s*.052,1.43,.125],[s*.048,1.359,.161],[s*.054,1.273,.157]],
      .0031,[BODY,TRIM,0xb8b6ac]);
    m.thread([[s*.017,1.372,.151],[s*.092,1.362,.149],[s*.142,1.352,.12],
      [s*.185,1.354,.079]],.009,[BODY,TRACK]);
  }
  m.ring([[1.016,.112,.043,0,-.151],[1.042,.141,.066,0,-.162,.5],
    [1.215,.15,.076,0,-.164],[1.363,.134,.072,0,-.132],[1.402,.099,.046,0,-.121],
    [1.408,.01,.014,0,-.113]],near?10:6,[PACK,BAG],.013);
  if(high){
    m.oval(.007,1.37,.151,.006,.021,.004,5,[BODY,ZIP,0xa1a8ad]);
    for(const [y,z] of [[.95,.129],[1.036,.127],[1.124,.126],[1.212,.145]])
      m.oval(-.019,y,z,.009,.009,.004,6,[BODY,POPPER,0x54483e],4);
    for(const s of [-1,1]){
      m.thread([[s*.134,.907,.096],[s*.116,.989,.098],[s*.088,1.039,.104]],.0095,rib);
      m.thread([[s*.097,1.4,-.124],[s*.137,1.446,-.023],[s*.123,1.429,.09],
        [s*.112,1.356,.131],[s*.112,1.32,.131],[s*.121,1.213,.105],[s*.158,1.156,.078],
        [s*.174,1.118,.011],[s*.157,1.13,-.089],[s*.128,1.155,-.143]],
        .017,[PACK,BAG],6);
      m.oval(s*.113,1.314,.151,.019,.013,.006,6,[PACK,METAL,0x66727a]);
    }
    for(const yy of [1.106,1.306])
      m.thread([[-.133,yy,-.191],[0,yy,-.249],[.133,yy,-.191]],.004,[PACK,METAL,0x68808a]);
    m.thread([[-.058,1.173,-.244],[.058,1.173,-.244]],.005,[PACK,BASE,0x67ceea,.68]);
    m.patch(7,16,(u,v)=>{
      const x=.028+.031*v+.072*(u-.5),y=1.139+.321*v;
      return [x,y,.135+.033*Math.sin(v*PI)-.031*v+.004*Math.sin(13*u)];
    },[SCARF,KNIT]);
  }
  // Folded waterproof hood and shoulder yoke.
  m.ring([[1.291,.091,.048,0,-.123],[1.328,.136,.064,0,-.114],
    [1.409,.153,.088,0,-.086],[1.472,.113,.061,0,-.054],[1.479,.058,.034,0,-.058]],
    high?18:9,[HOOD,COAT,0x969faa],.037);
}

function legs(m,s,near,high){
  const x=s*.092,tag=[s*LEG,TROUSER],shoe=[s*FOOT,SHOE],n=high?13:near?8:5;
  const slices=[[.121,.056,.058,x,0,.47],[.158,.06,.061,x,.002],[.177,.054,.063,x,.009,.71],
    [.20,.057,.06,x,.006],[.343,.063,.073,x,-.006],[.438,.054,.062,x,.004,.83],
    [.464,.065,.064,x,.007],[.498,.063,.069,x,.011],[.524,.064,.067,x,.006,.84],
    [.556,.068,.073,x,.001],[.684,.079,.085,x,-.005],[.781,.089,.097,x,-.011],
    [.855,.091,.108,s*.086,-.012],[.936,.082,.098,s*.08,-.013,.45]];
  m.ring(high?slices:near?[slices[0],slices[3],slices[4],slices[7],slices[10],slices[12],slices[13]]:
    [slices[0],slices[7],slices[12],slices[13]],n,tag,.024);
  m.ring([[.009,.053,.128,x,.048,.63],[.038,.057,.133,x,.049],[.066,.054,.125,x,.047],
    [.092,.049,.085,x,.009],[.142,.047,.059,x,0],[.148,.038,.049,x,0,.43]],near?n:5,shoe);
  if(high){
    m.ring([[.003,.051,.127,x,.046,.51],[.013,.057,.135,x,.049],[.029,.057,.134,x,.049]],n,[s*FOOT,BASE,0x50555c]);
    for(let i=0;i<4;i++){
      const y=.083+i*.009,z=.106-i*.014;
      m.thread([[x-.029,y-.003,z],[x,y+.004,z+.002],[x+.029,y-.003,z]],.0027,[s*FOOT,BASE,0x83878a]);
    }
  }
}

function arm(m,s,raised,near,high){
  const bone=raised?POLE:s*ARM,tag=[bone,COAT],skin=[bone,SKIN],n=high?12:near?8:5;
  const elbow=[1.122,.055,.061,s*.235,-.041],cap=[1.433,.037,.045,s*.179,.003];
  const sleeve=[[.883,.045,.05,s*.223,.022,.66],[.907,.048,.053,s*.223,.016],
    [.925,.044,.048,s*.224,.011,.81],[.988,.051,.057,s*.231,-.007],
    [1.063,.057,.064,s*.234,-.027],[1.097,.055,.059,s*.235,-.031,.68],elbow,
    [1.149,.059,.065,s*.234,-.031],[1.229,.064,.073,s*.226,-.014],
    [1.314,.072,.077,s*.218,.004],[1.369,.074,.079,s*.205,.013],
    [1.406,.066,.069,s*.197,.013],cap,[1.441,.008,.01,s*.172,.003,.8]];
  const pieces=high?sleeve:near?[sleeve[0],sleeve[3],elbow,sleeve[8],sleeve[10],cap,sleeve[13]]:
    [sleeve[0],elbow,sleeve[10],cap];
  m.ring(raised?pieces.slice(pieces.indexOf(elbow)):pieces,n,tag,.028);
  if(raised){
    m.thread([[.236,1.122,-.045],[.246,1.117,.034],[.231,1.158,.141],[.209,1.209,.214]],
      [.063,.061,.053,.046],tag,n);
    m.oval(.204,1.229,.251,.041,.057,.048,n,skin);
    if(high)for(let j=0;j<4;j++)m.oval(.189,1.193+j*.021,.279,.026,.012,.019,6,skin);
    return;
  }
  m.oval(s*.222,.846,.038,.025,.059,.042,n,skin,near?5:3);
  if(!near)return;
  m.ring([[.866,.026,.034,s*.224,.027],[.868,.043,.046,s*.224,.027],
    [.889,.044,.048,s*.224,.019],[.906,.042,.046,s*.224,.017]],n,[bone,COAT,0x7e8895]);
  m.oval(s*.207,.832,.072,.013,.034,.014,6,skin);
  if(high){
    for(let i=0;i<4;i++){
      const z=.012+.017*i;
      m.thread([[s*.224,.821,z],[s*.22,.788,z+.006],[s*.208,.763+Math.abs(i-1.7)*.008,z+.013]],
        [.0101,.0091,.0058],skin,5);
    }
  }
}

function parasol(m,near,high){
  const shaft=[POLE,METAL,0x9ea7a4];
  m.thread([[.243,1.125,.262],[.214,1.089,.262],[.197,1.127,.262],[.197,1.309,.262]],.013,[POLE,BASE,coal],6);
  m.thread([[.197,1.113,.262],[.197,1.266,.262],[.09,2.147,.08]],.0098,shaft,near?7:4);
  const shape=(u,v)=>{
    const a=u*TAU,r=.671*v*(1-.029*Math.sin(u*10*PI)**2);
    return [.09+r*Math.sin(a),2.119-.229*v*v-.056*v**5+.018*v*v*Math.cos(a*10),.08+r*Math.cos(a)];
  };
  m.patch(high?60:near?30:10,high?9:near?4:2,shape,[POLE,SILK,0xc6d1df,.056],true,true);
  m.patch(near?40:10,1,(u,v)=>{
    const p=shape(u,1);p[1]-=.008*(1-v);return p;
  },[POLE,SILK,0xffffff,1.47],true);
  if(!near)return;
  m.oval(.09,2.13,.08,.019,.03,.019,7,[POLE,BASE,navy]);
  if(high)for(let j=0;j<10;j++){
    const points=[];
    for(let i=0;i<=8;i++){const p=shape(j/10,i/8);p[1]-=.002;points.push(p);}
    m.thread(points,.0038,shaft,4);
    m.thread([[.143,1.84,.131],points[4]],.0032,shaft,4);
  }
}

export function walker(umbrella,tier){
  const near=!!tier,high=tier===2,m=tailor();
  clothes(m,near,high);
  head(m,near,high);
  for(const s of [-1,1]){
    legs(m,s,near,high);
    arm(m,s,umbrella&&s===1,near,high);
  }
  if(umbrella)parasol(m,near,high);
  return m.finish();
}

const skeleton=`
  attribute vec4 variant;
  attribute vec3 personData;
  varying vec3 citizenGlow;
  varying vec4 citizenSurface;
  mat2 rotate2D(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  mat2 alignBone(vec2 delta){
    vec2 d=normalize(delta);return mat2(d.x,d.y,-d.y,d.x);
  }
  // The transform scale, stable over the whole route and across mesh swaps,
  // provides independent physique, outfit, skin and hairstyle choices.
  vec4 choices(){
    float h=instanceMatrix[1].y;
    return fract(vec4(27.139,82.831,314.327,181.743)*h);
  }
  float outfit(){return floor(fract(instanceMatrix[1].y*53.448)*5.);}
  vec3 dye(float fabric,vec4 choice){
    if(fabric<.5)return vec3(1.);
    if(fabric<1.5 || fabric==10. || fabric==17.)return variant.rgb;
    if(fabric==11.)return mix(vec3(.042,.036,.031),vec3(.72,.688,.611),choice.z);
    if(fabric==14.)return mix(vec3(.13,.172,.202),vec3(.687,.741,.76),choice.w);
    if(fabric>9.5)return vec3(1.);
    if(fabric<2.5)return mix(vec3(.009,.013,.022),vec3(.074,.09,.122),choice.w*choice.w);
    if(fabric<3.5){
      vec3 tint=mix(vec3(.131,.053,.033),vec3(.546,.267,.159),smoothstep(.01,.58,choice.y));
      return mix(tint,vec3(.79,.488,.34),smoothstep(.52,1.,choice.y));
    }
    if(fabric<4.5){
      vec3 tint=mix(vec3(.009,.005,.006),vec3(.099,.042,.017),choice.z*choice.z);
      return mix(tint,vec3(.392,.244,.125),smoothstep(.804,.99,choice.z));
    }
    if(fabric<5.5)return mix(vec3(.017,.014,.017),vec3(.257,.249,.211),step(.87,choice.z));
    if(fabric<6.5)return vec3(1.);
    if(fabric<7.5)return mix(vec3(.11,.039,.016),vec3(.46,.063,.068),choice.x);
    if(fabric<8.5)return mix(vec3(.009,.013,.017),vec3(.051,.041,.027),choice.w);
    return variant.rgb;
  }
  void pose(inout vec3 p,inout vec3 n){
    float bone=abs(personData.x),s=sign(personData.x);
    float gait=mod(variant.w,6.2831853);
    vec4 q=choices();
    float recovery=sin(gait);
    float mass=q.x;
    float shape=step(.49,q.w);
    float style=outfit(),fabric=personData.y;
    bool tailored=style==1.;
    bool hooded=style==3.;
    bool bomber=style==0.||style==4.;
    float width=mix(.845,1.052,mass);
    float shoulders=width*(.976-.087*shape);
    float fall=tailored?.75+.25*q.z:bomber?.032:.12+.45*q.z;
    float swing=sin(gait-.28);
    float twist=.106*cos(gait-.32);
    float bob=-.043*pow(abs(cos(gait-.18)),2.)-.009;
    float sway=.026*swing;
    if(bone>.5&&bone<2.5){
      // The supporting foot stays planted as the hip advances. The other
      // leg bends through a two-link IK solve with a heel-up swing phase.
      float t=fract(gait*.159154943+(s<0.?.5:0.));
      float air=clamp((t-.565)/.435,0.,1.);
      float z=.365-1.29018*t+1.29018*smoothstep(0.,1.,air);
      float lift=.112*pow(max(0.,sin(air*3.14159)),1.44);
      float toe=.55*smoothstep(.408,.595,t)*(1.-smoothstep(.6,.83,t));
      float heel=.144*(1.-smoothstep(.0,.112,t))+.144*smoothstep(.88,1.,t);
      vec2 ankle=vec2(.086+lift+.139*toe+.074*heel,z);
      vec2 hip=vec2(.924+bob,.026*cos(6.2831853*t));
      vec2 axis=hip-ankle;float l=max(length(axis),.001);
      vec2 knee=.5*(ankle+hip)+vec2(-axis.y,axis.x)/l*sqrt(max(.000014,.438*.438-.25*l*l));
      if(bone>1.5){
        mat2 r=rotate2D(toe-heel);
        p.yz=ankle+r*(p.yz-vec2(.086,0.));n.yz=r*n.yz;
      }else{
        float blend=smoothstep(.423,.556,p.y);
        // Narrow the hidden upper thigh towards its pivot inside the coat.
        // Keeping the silhouette in knee space prevents the rising thigh
        // cutting through the lap of a long jacket during the swing.
        float covered=smoothstep(.778-.16*fall,.928,p.y);
        p.z*=1.-.69*covered;
        p.x*=1.-.204*covered;
        mat2 thigh=alignBone(hip-knee),shin=alignBone(knee-ankle);
        vec2 upper=knee+thigh*(p.yz-vec2(.49,0.));
        vec2 lower=ankle+shin*(p.yz-vec2(.086,0.))*(length(knee-ankle)/.404);
        p.yz=mix(lower,upper,blend);
        float lined=smoothstep(.828-.176*fall,.914-.129*fall,p.y-bob);
        p.z=mix(p.z,.015,lined*.82);
        n.yz=mix(shin*n.yz,thigh*n.yz,blend);
      }
      p.x*=.837+.174*mass+.021*shape;
      p.x+=sway*smoothstep(.12,.917,p.y);
      return;
    }
    if(bone>2.5&&bone<3.5){
      float centre=.236-.036*smoothstep(1.16,1.4,p.y);
      p.x=s*centre+(p.x-s*centre)*(.78+.18*mass);
      p.z*=.84+.133*mass;
      float bend=(-.088-.131*(1.-s*cos(gait+.06)))*smoothstep(-1.174,-1.063,-p.y);
      mat2 elbow=rotate2D(bend);
      p.yz=vec2(1.122,-.041)+elbow*(p.yz-vec2(1.122,-.041));n.yz=elbow*n.yz;
      mat2 arm=rotate2D(.322*s*cos(gait+.06));
      p.yz=vec2(1.378,.012)+arm*(p.yz-vec2(1.378,.012));n.yz=arm*n.yz;
      p.x+=s*(shoulders-1.)*.204;
    }else if((bone>3.5&&bone<5.5)||bone>9.5){
      if((bone==10.&&!(shape>.5&&q.z>.61&&q.x>.24&&!hooded))
          ||(bone==11.&&q.x<.744)||(bone==12.&&(q.x>.156||hooded))
          ||(bone==13.&&!hooded))p=vec3(0.,1.67,0.);
      if(bone>4.5&&bone<5.5){
        float fringe=(1.-smoothstep(1.594,1.712,p.y))*(1.-smoothstep(.006,.072,p.z));
        float lengthFactor=shape>.5?mix(.42,1.16,q.x):.036;
        if(q.z>.61||hooded)lengthFactor*=.165;
        if(q.x<.156)lengthFactor=.04;
        p.y-=.207*lengthFactor*fringe;
        p.z-=.044*lengthFactor*fringe;
        p.x*=1.+.16*lengthFactor*fringe;
        float front=smoothstep(.021,.109,p.z)*(1.-smoothstep(1.682,1.779,p.y));
        p.y+=front*((1.-shape)*.012+smoothstep(.2,.62,q.z)*p.x*.22-.015*shape);
        if(q.w<.24){
          p.y+=front*(.012+.021*smoothstep(.006,.053,abs(p.x)));
          p.y-=.013*smoothstep(1.735,1.785,p.y);
          p.z-=.014*front;
        }
        else if(q.w>.79){p.x+=.014*front;p.z+=.01*front;}
        if(hooded||q.x<.156){
          float underHat=smoothstep(1.631,1.686,p.y);
          p.y-=.02;
          p.x*=.961-.153*underHat;
          p.z*=.959-.154*underHat;
        }
      }
      if(fabric==15.){
        p.x+=.00181*sin(variant.w*.245+q.y*17.);
        p.y+=.00052*cos(variant.w*.358+q.x*8.);
      }
      float jaw=1.-smoothstep(1.542,1.62,p.y);
      p.x*=.904+.149*q.x+(.262*(.52-shape)+.092*(q.y-.5))*jaw;
      p.y+=(.49-q.z)*.092*(p.y-1.641);
      p.y+=jaw*(.007*shape-.012*q.y);
      p.z+=(q.y-.5)*.023*jaw;
      p.z+=(q.x-.47)*.014*smoothstep(.112,.151,p.z)*(1.-smoothstep(.013,.035,abs(p.x)));
      p.y+=shape*.004-.014;
      mat2 turn=rotate2D(.261*sin(variant.w*.152+q.z*16.)+.041*recovery);
      p.xz=vec2(0.,.029)+turn*(p.xz-vec2(0.,.029));n.xz=turn*n.xz;
      mat2 nod=rotate2D(.037+.068*q.y+.022*sin(2.*gait));
      p.yz=vec2(1.504,.02)+nod*(p.yz-vec2(1.504,.02));n.yz=nod*n.yz;
    }else if(bone<.5){
      if(((fabric==10.||fabric==11.||fabric==16.)&&!tailored)||
          (fabric==12.&&!hooded)||(fabric==14.&&style!=4.)||
          ((fabric==13.||fabric==17.)&&tailored))p=vec3(0.,1.28,0.);
      float hem=1.-smoothstep(.837,.99,p.y);
      p.y-=hem*(.192*fall-.044);
      if(fabric==17.&&!hooded)p.y-=.018*smoothstep(1.42,1.503,p.y);
      p.x*=mix(.882+.089*mass+.034*shape,shoulders,smoothstep(.941,1.381,p.y))*(1.+.12*hem*fall);
      p.x*=1.-(.054*shape+.059*float(tailored))*exp(-pow(abs(p.y-1.1)*8.,2.));
      p.z*=.834+.209*mass+.062*shape*smoothstep(1.21,1.327,p.y);
      float skirt=1.-smoothstep(.81,1.036,position.y);
      float lead=cos(gait-.09)*smoothstep(-.087,.087,position.x)*2.-cos(gait-.09);
      float hemLine=smoothstep(-.037,.037,position.z)*2.-1.;
      p.z+=skirt*(.052+.112*fall)*(lead*.34+hemLine*.65);
      p.z+=skirt*(.021+.013*sin(2.*gait));
    }else if(bone>8.5){
      p.x+=.208*(shoulders-1.);
      p.y-=.081*smoothstep(1.26,2.06,p.y);
    }else{
      if((bone<6.5&&(q.y>.36||tailored))
        ||(bone>6.5&&bone<7.5&&(q.y<.69||hooded||tailored))
        ||(bone>7.5&&(q.y<.36||q.y>.69||tailored||hooded||style==4.)))p=vec3(0.,1.344,0.);
      p.x*=shoulders;
      p.z*=.858+.209*mass+.046*shape;
    }
    // Lower the acromion relative to the collar. Send the sleeve and the
    // shoulder through the same transform so they meet through the gait.
    float outside=smoothstep(.083,.237,abs(p.x));
    p.y-=(.016+.022*q.y)*outside*smoothstep(1.16,1.4,p.y)*(1.-smoothstep(1.44,1.55,p.y));
    float torsion=(bone>2.5&&bone<3.5)?1.:smoothstep(.82,1.32,p.y);
    mat2 r=rotate2D(twist*mix(-.48,1.,torsion));
    p.xz=r*p.xz;n.xz=r*n.xz;
    p.y+=bob;p.x+=sway;
    p.z+=(.013+.042*q.z)*smoothstep(.91,1.64,p.y);
  }
`;

function skinVertex(shader,lit){
  shader.vertexShader=skeleton+shader.vertexShader;
  if(lit){
    shader.vertexShader=shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 posedPosition=position;
        pose(posedPosition,objectNormal);
      `).replace('#include <begin_vertex>','vec3 transformed=posedPosition;');
  }else shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 poseNormal=normal;pose(transformed,poseNormal);
    `);
}

export function walkerSurface(lit){
  const mat=lit?new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.018,side:T.DoubleSide})
    :new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  mat.customProgramCacheKey=()=> 'market-clothing-'+ +lit;
  mat.onBeforeCompile=shader=>{
    skinVertex(shader,lit);
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vColor*=dye(personData.y,choices());
      vec4 look=choices();
      if(personData.y==3.&&personData.x==4.&&look.w<.49){
        float beard=(1.-smoothstep(1.565,1.607-abs(position.x)*.29,position.y))*
                    smoothstep(1.511,1.548,position.y)*smoothstep(.12,.43,look.x);
        vColor*=1.-.7*beard;
      }
      citizenSurface=vec4(position,personData.y);
      citizenGlow=vColor*personData.z;
      ${lit?'':'vColor=vColor*(.29+.26*normal.y)+citizenGlow;'}
    `);
    if(!lit)return;
    shader.fragmentShader='varying vec3 citizenGlow; varying vec4 citizenSurface;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float region=citizenSurface.w;
        bool skinFace=abs(region-3.)<.4;
        bool metal=abs(region-6.)<.4;
        bool hair=abs(region-4.)<.4;
        bool jacket=abs(region-1.)<.4;
        float scale=length(fwidth(citizenSurface.xyz));
        vec3 grain=fract(citizenSurface.xyz*vec3(251.1,125.3,391.5));
        grain+=dot(grain,grain.yzx+33.33);
        float fleck=fract((grain.x+grain.y)*grain.z)-.5;
        float detail=1.-smoothstep(.001,.008,scale);
        roughnessFactor=skinFace?.57:metal?.32:hair?.52:jacket?.56:.76;
        roughnessFactor+=fleck*detail*.087;
        float weave=sin(citizenSurface.y*571.+sin(citizenSurface.z*16.)*5.);
        diffuseColor.rgb*=1.+(.08*fleck+.022*weave)*detail;
        float relief=0.;
        if(jacket||abs(region-2.)<.4){
          vec3 p=citizenSurface.xyz;
          float wrinkle=cos(p.y*112.+5.1*sin(p.x*18.+p.z*15.)+p.x*29.);
          float folds=exp(-pow(abs(p.y-.47)*8.,2.))+exp(-pow(abs(p.y-1.09)*8.,2.));
          float pleat=sin(p.y*58.+p.z*36.+sin(p.x*33.)*2.);
          relief=(.47*wrinkle+pleat)*(.11+.89*folds);
          diffuseColor.rgb*=1.+relief*.161;
          roughnessFactor+=wrinkle*(.012+.036*folds);
        }
        if(hair){
          vec3 hp=citizenSurface.xyz;
          float flow=atan(hp.x,hp.z-.019)+2.88*hp.y+.098*sin(hp.y*22.1);
          float strand=sin(flow*75.)*.056+sin(flow*148.+.21)*.026;
          diffuseColor.rgb*=1.+detail*strand;
          roughnessFactor+=detail*strand*.49;
        }
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        if(metal)metalnessFactor=.46;
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Cloth relief uses screen derivatives of the rest-pose pattern.
        // It stays attached to the cloth as the elbows and knees bend.
        vec3 vdx=dFdx(vViewPosition),vdy=dFdy(vViewPosition);
        vec3 ru=cross(vdy,normal),rv=cross(normal,vdx);
        float det=dot(vdx,ru);
        vec3 grad=ru*dFdx(relief)+rv*dFdy(relief);
        normal=normalize(normal+.00156*sign(det)*grad/max(1.e-8,abs(det)));
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=citizenGlow;
      `).replace('#include <opaque_fragment>',`
        float rim=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),3.);
        if(skinFace){
          float wrap=.12+.077*max(.0,normal.y)+.07*rim;
          outgoingLight+=diffuseColor.rgb*vec3(.94,.71,.56)*wrap;
        }
        if(jacket||hair||skinFace){
          vec3 spill=mix(vec3(.025,.093,.157),vec3(.183,.055,.024),smoothstep(-.74,.73,normal.x));
          outgoingLight+=rim*spill*(.38+.62*smoothstep(-.33,.69,normal.y));
        }
        #include <opaque_fragment>
      `);
  };
  return mat;
}

export function walkerDepth(){
  const mat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  mat.customProgramCacheKey=()=> 'animated-pedestrian-depth';
  mat.onBeforeCompile=shader=>skinVertex(shader,false);
  return mat;
}

// The ground needs two moving penumbrae, not a dark pad under the entire
// pedestrian. Their opacity follows the same stance phase as the ankle IK.
export function walkerContacts(variants,capacity,activity,feet){
  const g=new T.BufferGeometry(),v=[],index=[];
  for(const side of [-1,0,1]){
    const i=v.length/3;
    for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])v.push(x,side,z);
    index.push(i,i+2,i+1,i,i+3,i+2);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('variant',variants);
  if(activity){
    g.setAttribute('activity',activity);
    g.setAttribute('footfalls',feet);
  }
  g.setIndex(index);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    defines:activity?{RESIDENT_CONTACT:1}:{},
    vertexShader:`
      attribute vec4 variant;
      #ifdef RESIDENT_CONTACT
        attribute vec4 activity,footfalls;
      #endif
      varying vec2 offset;
      varying float opacity;
      void main(){
        offset=position.xz;
        float s=position.y;
        float t=fract(variant.w*.159154943+(s<0.?.5:0.));
        float air=clamp((t-.565)/.435,0.,1.);
        float z=.365-1.29018*t+1.29018*smoothstep(0.,1.,air);
        float lift=sin(air*3.14159);
        vec2 ground=vec2(s*.094,z+.054)+offset*vec2(.151,.255);
        opacity=.44-.37*lift;
        if(s==0.){
          ground=offset*vec2(.37,.437);
          opacity=.134;
        }
        float level=.009;
        #ifdef RESIDENT_CONTACT
          if(activity.x==1.){
            vec2 sole=s>0.?footfalls.xy:footfalls.zw;
            ground=vec2(s*.094,sole.x+.043)+offset*vec2(.137,.149);
            level+=sole.y;
            bool planted=(mod(floor(variant.w/3.14159265),2.)<1.)==(s>0.);
            opacity=planted?.46:0.;
          }else if(activity.x>1.&&s!=0.){
            float weight=activity.x==2.?0.:activity.z;
            ground.y+=((s*.042)-z)*(1.-weight);
            opacity=mix(.429,opacity,weight);
          }
        #endif
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(ground.x,level,ground.y,1.);
        opacity*=1.-smoothstep(23.,57.,-mv.z);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying float opacity;
      void main(){
        float r=dot(offset,offset);
        float a=opacity*exp(-3.9*r)*(1.-smoothstep(.72,1.,r));
        gl_FragColor=vec4(.002,.004,.008,a);
      }`
  });
  return new T.InstancedMesh(g,mat,capacity);
}

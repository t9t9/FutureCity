// Quantized Blender models. Texture data is embedded by the offline packer.
import * as T from 'three';
import {walkerContacts} from './people.js';
import Bomber from '../Models/People/Bomber.bin';
import BomberStreet from '../Models/People/BomberStreet.bin';
import BomberColor from '../Models/People/BomberColor.jpg';
import BomberNormal from '../Models/People/BomberNormal.jpg';
import BomberRough from '../Models/People/BomberRough.jpg';
import Knit from '../Models/People/Knit.bin';
import KnitStreet from '../Models/People/KnitStreet.bin';
import KnitColor from '../Models/People/KnitColor.jpg';
import KnitNormal from '../Models/People/KnitNormal.jpg';
import KnitRough from '../Models/People/KnitRough.jpg';
import Shell from '../Models/People/Shell.bin';
import ShellStreet from '../Models/People/ShellStreet.bin';
import ShellColor from '../Models/People/ShellColor.jpg';
import ShellNormal from '../Models/People/ShellNormal.jpg';
import ShellRough from '../Models/People/ShellRough.jpg';
import Denim from '../Models/People/Denim.bin';
import DenimStreet from '../Models/People/DenimStreet.bin';
import DenimColor from '../Models/People/DenimColor.jpg';
import DenimNormal from '../Models/People/DenimNormal.jpg';
import DenimRough from '../Models/People/DenimRough.jpg';
import Frog from '../Models/People/Frog.bin';
import FrogStreet from '../Models/People/FrogStreet.bin';
import FrogColor from '../Models/People/FrogColor.jpg';
import FrogNormal from '../Models/People/FrogNormal.jpg';
import FrogRough from '../Models/People/FrogRough.jpg';
import Trench from '../Models/People/Trench.bin';
import TrenchStreet from '../Models/People/TrenchStreet.bin';
import TrenchColor from '../Models/People/TrenchColor.jpg';
import TrenchNormal from '../Models/People/TrenchNormal.jpg';
import TrenchRough from '../Models/People/TrenchRough.jpg';

const actors=[
  ['Bomber',Bomber,BomberStreet,BomberColor,BomberNormal,BomberRough,1.787],
  ['Knit',Knit,KnitStreet,KnitColor,KnitNormal,KnitRough,1.67],
  ['Shell',Shell,ShellStreet,ShellColor,ShellNormal,ShellRough,1.802],
  ['Denim',Denim,DenimStreet,DenimColor,DenimNormal,DenimRough,1.708],
  ['Frog',Frog,FrogStreet,FrogColor,FrogNormal,FrogRough,1.749],
  ['Trench',Trench,TrenchStreet,TrenchColor,TrenchNormal,TrenchRough,1.786]
];

function meshData(bytes){
  const b=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const vertices=b.getUint32(0,true),indices=b.getUint32(4,true);
  if(8+vertices*16+indices*2!==bytes.length)throw Error('Incomplete pedestrian mesh');
  const pos=new Float32Array(vertices*3),normal=new Int8Array(vertices*3);
  const binding=new Int8Array(vertices*3),uv=new Uint16Array(vertices*2);
  for(let i=0,j=8;i<vertices;i++,j+=16){
    for(let k=0;k<3;k++){
      pos[i*3+k]=b.getInt16(j+k*2,true)/13500;
      normal[i*3+k]=b.getInt8(j+6+k);
      binding[i*3+k]=b.getInt8(j+9+k);
    }
    uv[i*2]=b.getUint16(j+12,true);uv[i*2+1]=b.getUint16(j+14,true);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
  geo.setAttribute('binding',new T.BufferAttribute(binding,3,true));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2,true));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,bytes.byteOffset+8+vertices*16,indices),1));
  return geo;
}

// Bindings are independent skin weights on the Blender mesh. Their signs
// identify left and right. Body motion is shared by every garment and prop.
const pose=`
  uniform vec2 citizen;
  attribute vec3 binding;
  attribute vec4 variant;
  attribute vec4 activity,footfalls;
  varying vec4 tailoring;
  centroid varying vec4 surfacePart;
  mat2 rotation2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  mat2 alignJoint(vec2 d){d=normalize(d);return mat2(d.x,d.y,-d.y,d.x);}
  void streetPose(inout vec3 p,inout vec3 n){
    float height=citizen.x,id=citizen.y,h=p.y/height;
    float phase=variant.w,cycle=mod(phase,6.2831853);
    bool stairs=activity.x==1.,chat=activity.x==2.;
    float walk=activity.x==3.?activity.z:chat?0.:1.;
    float time=activity.y,speech=chat?activity.z:0.;
    float seed=fract(instanceMatrix[1].y*157.41);
    float side=sign(binding.y);
    float air=fract(cycle*.159154943+(side<0.?.5:0.));
    float lift=clamp((air-.565)/.435,0.,1.);
    float body=-.023*pow(abs(cos(cycle-.18)),2.)*walk-.002;
    float hipShift=.022*sin(cycle-.28)*walk+.012*sin(1.26*time)*(1.-walk);
    float waist=smoothstep(.43,.73,h);
    float twist=.122*cos(cycle-.27)*walk+(.045+.086*speech)*sin(time*1.46)*(1.-walk);
    if(stairs){
      float slope=abs(activity.w);
      body=-.022-.068*slope-.016*cos(2.*cycle);
      hipShift=.031*sin(cycle);
      twist*=.67;
    }
    // Width and stature are separate even when two walkers share an outfit.
    p.x*=mix(.932,1.068,seed);
    p.z*=.97+.067*seed;
    vec3 rest=p;
    mat2 spin=rotation2(twist*mix(-.52,.94,waist));
    p.xz=spin*p.xz;n.xz=spin*n.xz;
    p.x+=hipShift;p.y+=body;
    if(abs(binding.y)>.001){
      float z=.365-1.29018*air+1.29018*smoothstep(0.,1.,lift);
      float raised=.052*pow(max(0.,sin(lift*3.14159)),1.41);
      float toes=.37*smoothstep(.438,.61,air)*(1.-smoothstep(.611,.79,air));
      float heel=.079*(1.-smoothstep(0.,.113,air))+.079*smoothstep(.88,1.,air);
      if(stairs){
        vec2 target=side>0.?footfalls.xy:footfalls.zw;
        z=target.x;raised=target.y;toes=0.;heel=0.;
      }else if(walk<1.){
        z=mix(side*.042,z,walk);raised*=walk;toes*=walk;heel*=walk;
      }
      float hipY=height*.521,kneeY=height*.279,ankleY=height*.048;
      vec2 ankle=vec2(ankleY+raised+.15*toes+.071*heel,z);
      vec2 hip=vec2(hipY+body,.029*cos(6.283185*air));
      vec2 axis=hip-ankle;
      float upperLen=hipY-kneeY,lowerLen=kneeY-ankleY;
      float d=max(.001,length(axis));
      float mid=.5*(d+(lowerLen*lowerLen-upperLen*upperLen)/d);
      vec2 knee=ankle+normalize(axis)*mid+vec2(-axis.y,axis.x)/d*sqrt(max(.00002,lowerLen*lowerLen-mid*mid));
      mat2 shin=alignJoint(knee-ankle),thigh=alignJoint(hip-knee),shoe=rotation2(toes-heel);
      vec2 foot=ankle+shoe*(rest.yz-vec2(ankleY,0.));
      vec2 calf=ankle+shin*(rest.yz-vec2(ankleY,0.))*(length(knee-ankle)/lowerLen);
      vec2 top=knee+thigh*(rest.yz-vec2(kneeY,0.))*(length(hip-knee)/upperLen);
      float f=smoothstep(.043,.101,h),q=smoothstep(.229,.321,h);
      mat2 r=(shoe*(1.-f)+shin*f)*(1.-q)+thigh*q;
      float influence=abs(binding.y);
      p.yz=mix(p.yz,mix(mix(foot,calf,f),top,q),influence);
      p.x=mix(p.x,rest.x+hipShift*smoothstep(.065,.521,h),influence);
      n.yz=mix(n.yz,r*normal.yz,influence);
    }
    if(abs(binding.x)>.001){
      float a=sign(binding.x),w=abs(binding.x);
      bool cart=id==3.||id==1.;
      float tilt=cos(cycle+.06)*a*walk*(stairs?.66:1.);
      // Leave the carrying hand low. The other arm leads a phrase
      // from the shoulder, with a second beat from the forearm.
      float lead=(seed<.5||cart)?1.:-1.;
      float beat=speech*(a==lead?.89+.11*sin(4.7*time):.21+.1*cos(3.8*time));
      if(id==3.)beat*=.12;
      float bend=(cart?-.035:-.124+.072*tilt)-beat*(.95+.16*sin(3.8*time));
      mat2 elbow=rotation2(bend*smoothstep(-.683,-.593,-h));
      mat2 shoulder=rotation2((cart?.059:.256+.063*seed)*tilt-.32*beat);
      vec2 arm=vec2(.627*height,-.023)+elbow*(rest.yz-vec2(.627*height,-.023));
      arm=vec2(.792*height,.01)+shoulder*(arm-vec2(.792*height,.01));
      p.yz=mix(p.yz,arm+vec2(body,-twist*rest.x),w);
      n.yz=mix(n.yz,shoulder*elbow*normal.yz,w);
    }
    if(stairs||walk<1.){
      float lean=stairs?.102*max(0.,activity.w)+.034:.013+.036*speech;
      mat2 spine=rotation2(lean*smoothstep(.45,.63,h));
      p.yz=vec2(.51*height,0.)+spine*(p.yz-vec2(.51*height,0.));n.yz=spine*n.yz;
      p.y+=.005*sin(time*2.26)*waist*(1.-walk);
    }
    if(id==1.&&binding.z<-.14&&seed<.50)p=vec3(0.,1.54,.018);
    if(id!=5.&&(binding.z>=0.||id==1.)){
      float yaw=.23*sin(phase*.184+seed*14.)+.057*sin(phase*.435);
      if(stairs)yaw*=.38;
      if(chat)yaw=activity.w+.062*sin(time*1.64);
      if(activity.x==3.)yaw=mix(.138*sin(.87*time),yaw,walk);
      mat2 look=rotation2(yaw*smoothstep(.816,.908,h));
      p.xz=look*p.xz;n.xz=look*n.xz;
      float tilt=.036+.043*seed+.012*sin(cycle*2.);
      if(stairs)tilt+=.118-.092*activity.w;
      if(chat)tilt=.024+.036*speech*sin(time*5.2)+.099*(1.-speech)*pow(max(0.,sin(2.86*time)),4.);
      mat2 nod=rotation2(tilt*smoothstep(.825,.909,h));
      p.yz=vec2(.835*height,0.)+nod*(p.yz-vec2(.835*height,0.));n.yz=nod*n.yz;
    }
    tailoring=vec4(variant.rgb,seed);
    surfacePart=vec4(binding.z,h,rest.x,rest.z);
    n=normalize(n);
  }
`;
const textureLibrary=[];
function finishMaterial(idx,high,depth=false){
  const [label,,,color,normal,rough,height]=actors[idx];
  if(!textureLibrary[idx]){
    const loader=new T.TextureLoader();
    const read=(url,srgb,channel)=>{
      const t=loader.load(url);if(srgb)t.colorSpace=T.SRGBColorSpace;
      t.name=label+' / '+channel;t.anisotropy=4; return t;
    };
    textureLibrary[idx]=[read(color,true,'fabric'),read(normal,false,'normal'),read(rough,false,'roughness')];
  }
  const [map,normalMap,roughnessMap]=textureLibrary[idx];
  const mat=depth ? new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
    : new T.MeshStandardMaterial({map,normalMap:high?normalMap:null,roughnessMap,
      roughness:1,metalness:.025,normalScale:new T.Vector2(.74,.74),side:T.DoubleSide});
  mat.name=label+(depth?' / cast':' / woven');
  mat.customProgramCacheKey=()=> 'woven-citizen-'+Number(depth)+'-'+Number(high);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.citizen={value:new T.Vector2(height,idx)};
    shader.vertexShader=pose+shader.vertexShader;
    if(depth){
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 transformed=position,shadeNormal=normal;
        streetPose(transformed,shadeNormal);
      `);
      return;
    }
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      vec3 placed=position;
      streetPose(placed,objectNormal);
    `).replace('#include <begin_vertex>','vec3 transformed=placed;');
    shader.fragmentShader='varying vec4 tailoring; centroid varying vec4 surfacePart; uniform vec2 citizen;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float h=surfacePart.y,id=citizen.y;
        float lum=dot(diffuseColor.rgb,vec3(.24,.68,.08));
        float element=surfacePart.x,dye=max(0.,element);
        float cloth=smoothstep(.02,.116,lum);
        vec3 ink=tailoring.rgb/(.051+max(max(tailoring.r,tailoring.g),tailoring.b));
        ink=(.027+ink)*(.118+.42*tailoring.a);
        if(id==0.||id==1.)ink*=.52;
        if(id==4.)ink*=1.6;
        if(id==5.)ink*=.68;
        vec3 source=diffuseColor.rgb;
        float warmth=smoothstep(.069,.192,source.r-source.g)*smoothstep(.013,.094,source.g-source.b);
        float skin=smoothstep(.803,.866,h)*smoothstep(.081,.261,lum);
        if(id==5.)skin*=1.-smoothstep(.951,1.016,h);
        if(id==5.){
          // Distinguish the tan epaulettes from the hand and the collar.
          float head=smoothstep(.848,.893,h)*(1.-smoothstep(.081,.127,abs(surfacePart.z)))*smoothstep(-.103,.014,surfacePart.w);
          float hand=smoothstep(.092,.119,abs(surfacePart.z))*(1.-smoothstep(.649,.786,h));
          float grip=hand*(1.-smoothstep(.065,.091,abs(h-.665)))*smoothstep(.126,.176,surfacePart.w);
          float jacket=smoothstep(.28,.302,h)*(1.-head)*(1.-grip);
          dye=mix(jacket,1.,smoothstep(.996,1.032,h));
          skin=max(skin*head,grip);
        }else if(id==4.){
          dye=smoothstep(.021,.091,source.r-source.g)*(1.-smoothstep(.021,.105,source.g));
          skin=max(skin,smoothstep(.058,.183,lum)*(1.-smoothstep(.081,.126,abs(h-.592))));
        }else if(id==2.){
          dye=1.-smoothstep(-.015,.012,source.r-source.g);
          skin=max(skin,warmth);
        }else if(id==1.||id==0.){
          float head=smoothstep(.826,.872,h)*(1.-smoothstep(.067,.124,abs(surfacePart.z)));
          float hand=smoothstep(.154,.208,abs(surfacePart.z))*(1.-smoothstep(.412,.451,h));
          skin=max(skin,warmth*hand);
          dye=smoothstep(.404,.428,h)*(1.-head)*(1.-hand);
          if(id==1.)dye*=smoothstep(-.05,.016,source.r-source.b);
        }
        vec3 stained=lum*ink;
        diffuseColor.rgb=mix(diffuseColor.rgb,stained,dye*cloth*.959);
        if(id==1.&&h<.55){
          float jeans=smoothstep(.018,.145,source.b-source.r);
          diffuseColor.rgb*=1.-jeans*(.29+.49*tailoring.a);
        }
        diffuseColor.rgb*=1.-(.16+.47*(1.-tailoring.a))*skin;
        if(element<-.131){
          float part=floor(-element*4.+.5);
          diffuseColor.rgb=part==1.?vec3(.017,.021,.029):part==2.?vec3(.04,.054,.059):part==3.?vec3(.185,.22,.23):vec3(.31,.53,.61);
          if(id==1.)diffuseColor.rgb=vec3(.019,.032,.044)+.33*tailoring.rgb;
          skin=0.;
        }
        float sampleSize=length(fwidth(surfacePart.yzw));
        vec3 grain=fract(surfacePart.yzw*vec3(317.7,151.6,151.9));
        grain+=dot(grain,grain.yzx+13.31);
        float micro=fract((grain.y+grain.z)*grain.x)-.5;
        float closeCloth=1.-smoothstep(.001,.009,sampleSize);
        float stitch=sin(surfacePart.y*1590.+cos(surfacePart.z*53.)*6.);
        diffuseColor.rgb*=1.+(micro*.204+stitch*.033)*closeCloth;
        diffuseColor.rgb*=1.-.29*(1.-smoothstep(.013,.127,h));
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor*.72+.118,.37,.84);
        roughnessFactor=mix(roughnessFactor,.57,skin)+micro*closeCloth*.104;
        if(element<-.131)roughnessFactor=element<-.6?.34:.62;
      `).replace('#include <opaque_fragment>',`
        float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        vec3 evening=mix(vec3(.017,.124,.231),vec3(.26,.068,.018),smoothstep(-.46,.76,normal.x));
        outgoingLight+=rim*evening*(.24+.67*smoothstep(-.42,.52,normal.y));
        outgoingLight+=diffuseColor.rgb*(vec3(.056,.067,.079)+vec3(.129,.079,.037)*skin);
        if(element<-.92)outgoingLight+=vec3(.119,.321,.397);
        #include <opaque_fragment>
      `);
  };
  return mat;
}

function pool(scene,idx,high){
  const capacity=high?96:384;
  const geo=meshData(actors[idx][high?1:2]);
  function channel(name){
    const attr=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
    attr.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,attr);return attr;
  }
  const variants=channel('variant'),activity=channel('activity'),feet=channel('footfalls');
  const mesh=new T.InstancedMesh(geo,finishMaterial(idx,high),capacity);
  mesh.name=actors[idx][0]+' / '+(high?'portrait':'street');
  mesh.customDepthMaterial=finishMaterial(idx,high,true);
  const contact=walkerContacts(variants,capacity,activity,feet);
  contact.name=mesh.name+' / contact';
  contact.instanceMatrix=mesh.instanceMatrix;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for(const obj of [mesh,contact]){
    obj.frustumCulled=false;obj.matrixAutoUpdate=false;scene.add(obj);
  }
  let count=0;
  function put(x,y,z,sn,cs,scale,c,step,motion){
    if(count>=capacity)return;
    const a=mesh.instanceMatrix.array,j=count*16;
    a[j]=cs*scale;a[j+2]=-sn*scale;a[j+5]=scale;
    a[j+8]=sn*scale;a[j+10]=cs*scale;a[j+12]=x;a[j+13]=y;a[j+14]=z;
    if(motion){
      activity.setXYZW(count,motion.kind,motion.time,motion.weight,motion.param);
      const f=motion.foot;
      if(f)feet.setXYZW(count,f[0]/scale,f[1]/scale,f[2]/scale,f[3]/scale);
    }else activity.setXYZW(count,0,0,0,0);
    variants.setXYZW(count++,c.r,c.g,c.b,step);
  }
  function flush(){
    mesh.count=contact.count=count;
    mesh.visible=contact.visible=!!count;
    if(count)for(const attr of [mesh.instanceMatrix,variants,activity,feet]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;
    }
    count=0;
  }
  return {put,flush};
}
export function citizenBatch(scene,umbrella,high){
  const roster=(umbrella?[5]:[0,1,2,3,4]).map(idx=>pool(scene,idx,high));
  return {
    put(x,y,z,sn,cs,scale,c,step,motion){
      const v=scale*417.89+c.r*7.627+c.b*73.07,q=v-Math.floor(v);
      const idx=umbrella?0:q<.306?0:q<.517?1:q<.763?2:q<.953?3:4;
      roster[motion?.model??idx].put(x,y,z,sn,cs,scale,c,step,motion);
    },
    flush(){for(const p of roster)p.flush()}
  };
}

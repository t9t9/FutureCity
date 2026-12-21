import * as THREE from 'three';
import {walker,walkerSurface,walkerDepth,walkerContacts} from './people.js';
import {citizenBatch} from './citizens.js';
import {residents} from './residents.js';
import {bend,tangent} from './viaduct.js';
import { sportsCar,spinner,carrier,saloon,doubleDecker } from './vehicle.js';

// All models point down local +Z. A whole vehicle or person is one indexed
// geometry. Surface flags select tint, radiance and the articulated limb.
const TAU = Math.PI * 2;

function model() {
  const xyz = [], rgb = [], flags = [], indices = [], coating = [];
  const color = new THREE.Color();
  let limb = 0;

  function mesh(vertices, tris, material) {
    const [hex, light = 0, tint = 0, skin = 0] = Array.isArray(material) ? material : [material];
    color.setHex(hex);
    const start = xyz.length / 3;
    xyz.push(...vertices);
    for (let i=0;i<vertices.length;i+=3) {
      rgb.push(color.r, color.g, color.b);
      flags.push(tint, light, limb);
      coating.push(skin);
    }
    for(const i of tris) indices.push(start+i);
  }
  function face(points, material) {
    const tris=[];
    for (let i = 2; i < points.length; ++i) tris.push(0, i - 1, i);
    mesh(points.flat(),tris,material);
  }

  // Cross-sections are [z, bottom radius, bottom y, top radius, top y, dx].
  function shell(slices, material) {
    let prev;
    for (const [z, b, y, w, h, x = 0] of slices) {
      const a = [[x-b,y,z], [x+b,y,z], [x+w,h,z], [x-w,h,z]];
      if (prev) {
        for (let j = 0; j < 4; ++j) {
          const k = (j + 1) % 4;
          face([prev[j], prev[k], a[k], a[j]], material);
        }
      } else face([...a].reverse(), material);
      prev = a;
    }
    face(prev, material);
  }

  function box(x, y, z, w, h, d, m) {
    const b = w / 2, lo = y - h / 2, hi = y + h / 2;
    shell([[z-d/2,b,lo,b,hi,x], [z+d/2,b,lo,b,hi,x]], m);
  }
  // A lathe also supports offset, elliptical rings for clothing and tyres.
  function lathe(slices, n, m, axle = false) {
    // Continuous rings share normals along the fabric, skin and tyre tread.
    // End caps get their own vertices to retain a clean edge.
    const [hex, light = 0, tint = 0] = Array.isArray(m) ? m : [m];
    color.setHex(hex);
    let prev = -1, ring;
    for (const [y, rx, rz = rx, x = 0, z = 0] of slices) {
      ring = [];
      const start = xyz.length/3;
      for (let i = 0; i < n; ++i) {
        const a = TAU * i / n, u = x + rx * Math.cos(a), v = z + rz * Math.sin(a);
        const point = axle ? [y,u,-v] : [u,y,v];
        ring.push(point);
        xyz.push(...point);
        rgb.push(color.r,color.g,color.b);
        coating.push(0);
        flags.push(tint,light,limb);
      }
      if (prev >= 0) {
        for (let j = 0; j < n; j++) {
          const k = (j + 1) % n;
          indices.push(prev+j,start+j,start+k,prev+j,start+k,prev+k);
        }
      } else face(ring, m);
      prev = start;
    }
    face(ring.reverse(), m);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    g.setAttribute('trim', new THREE.Float32BufferAttribute(flags, 3));
    g.setAttribute('coating',new THREE.Float32BufferAttribute(coating,1));
    g.computeVertexNormals();
    return g;
  }
  return { shell, box, lathe, face, mesh, finish, joint: index => { limb = index; } };
}


// PBR glass and bodywork up close. Distant models use a cheap baked sky
// gradient. Both levels share the same per-instance tint and stride phase.
function surfaces(close, walking) {
  const mat = close
    ? new THREE.MeshStandardMaterial({ vertexColors:true, roughness:walking ? .61 : .28, metalness:walking ? .09 : .54 })
    : new THREE.MeshBasicMaterial({ vertexColors:true });
  mat.customProgramCacheKey = () => 'city-mobility-' + Number(close) + Number(walking);
  mat.onBeforeCompile = shader => {
    shader.vertexShader = `
      attribute vec3 trim;
      attribute vec4 variant;
      attribute float coating;
      varying vec4 vShell;
      varying vec3 vLamp;
      mat2 swing(float a) {
        float c=cos(a),s=sin(a);
        return mat2(c,-s,s,c);
      }
    ` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader
      .replace('#include <color_vertex>', `
        #include <color_vertex>
        vShell=vec4(position,coating);
        vColor *= mix(vec3(1.), variant.rgb, trim.x);
        vLamp = vColor * trim.y;
        ${close ? '' : 'vColor = vColor * (.23 + .29 * max(0., normal.y)) + vLamp;'}
      `);
    if(!walking && close) {
      // trim.z stores the axle position for rotating parts only. The fixed
      // calipers, springs and wheel-arch liners share the body transform.
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float radius=abs(trim.z)>2.5?.49:.352;
        mat2 rolling=swing(-variant.w/radius);
        if(abs(trim.z)>.5)objectNormal.yz=rolling*objectNormal.yz;
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if(abs(trim.z)>.5){
          vec2 hub=vec2(radius,trim.z);
          transformed.yz=hub+rolling*(transformed.yz-hub);
        }
      `);
    }
    if (close) {
      shader.fragmentShader = 'varying vec3 vLamp; varying vec4 vShell;\n' + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += vLamp;'
      );
      if(!walking) shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float enamel = 1.-step(.3,abs(vShell.w-1.));
        float glazing = 1.-step(.3,abs(vShell.w-2.));
        float tyre = 1.-step(.3,abs(vShell.w-3.));
        float brushed = 1.-step(.3,abs(vShell.w-4.));
        float tread = 1.-step(.3,abs(vShell.w-5.));
        float grille = 1.-step(.3,abs(vShell.w-6.));
        float carbon = 1.-step(.3,abs(vShell.w-7.));
        vec3 grain = fract(vShell.xyz*vec3(112.29,123.71,140.37));
        grain += dot(grain,grain.yzx+33.33);
        float flake=fract((grain.x+grain.y)*grain.z);
        float damp=smoothstep(.003,.032,length(fwidth(vShell.xyz)));
        roughnessFactor += -.123*enamel-.151*glazing+.447*tyre+.027*brushed+.34*tread+.14*grille;
        roughnessFactor += (1.-damp)*.039*flake;
        diffuseColor.rgb *= 1.+(flake-.5)*(1.-damp)*(.19*enamel+.16*brushed);
        // Staggered perforations, carbon twill and longitudinal tyre channels
        // use the local panel coordinates, including during wheel rotation.
        if(grille>.5){
          vec2 point=vec2(vShell.x+.56*vShell.z,vShell.y)*65.;
          vec2 tile=vec2(1.,1.732051);
          vec2 a=mod(point,tile)-.5*tile, b=mod(point-.5*tile,tile)-.5*tile;
          vec2 cell=abs(dot(a,a)<dot(b,b)?a:b);
          float hole=smoothstep(.318,.446,max(dot(cell,vec2(.5,.866025)),cell.x));
          diffuseColor.rgb*=mix(.36,.054+1.394*hole,1.-damp);
          roughnessFactor+=.23*(1.-hole);
        }
        if(carbon>.5){
          vec2 ply=vec2(vShell.x+.73*vShell.z,vShell.y+.53*vShell.z)*544.;
          float weave=sin(1.6*ply.x+1.6*ply.y)*cos(3.2*ply.x-3.2*ply.y);
          diffuseColor.rgb*=1.+.46*(1.-damp)*weave;
        }
        if(tread>.5){
          float x=abs(vShell.x);
          float d=abs(fract((x-.019)*24.)-.5);
          vec2 p=vShell.yz-vec2(.352,vShell.z>0.?1.428:-1.427);
          float cut=smoothstep(.35,.46,d)*smoothstep(.342,.349,length(p));
          float sipes=sin(66.*atan(p.x,p.y)+153.*abs(x-.852));
          diffuseColor.rgb*=1.-(1.-damp)*(.82*cut+.44*smoothstep(.83,.96,sipes)*smoothstep(.326,.357,length(p)));
        }
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor += -.177*enamel+.15*glazing-.52*(tyre+tread)+.207*brushed;
      `).replace('#include <opaque_fragment>',`
        // Long strips of reflected shop lighting move with viewing angle.
        vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float fresnel=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        float clearcoat=(.32+.68*fresnel)*(.79*enamel+.8*glazing+.37*brushed+.31*carbon);
        vec2 wall = ray.yz / (.48+abs(ray.x));
        float warm=exp(-abs(wall.x-.241+.04*wall.y)*75.);
        float cool=exp(-abs(wall.x-.63-.11*wall.y)*52.)+.36*exp(-abs(wall.x+.057)*135.);
        outgoingLight+=clearcoat*(warm*vec3(1.8,.839,.379)+cool*vec3(.29,.99,1.85))
          *(.26+.74*abs(ray.x)) * (1.-.65*damp);
        // Broken warm marquee and opposite cool shopfront, reflected in the
        // upper lacquer. The side lobes are broader than the sharp lamps.
        vec2 alley=ray.yz/max(.15,abs(ray.x));
        float band=exp(-24.*abs(alley.x-.321+.024*alley.y));
        float bars=smoothstep(.34,.46,abs(fract(alley.y*3.8)-.5));
        float light=exp(-8.*abs(alley.x-.56-.049*alley.y));
        outgoingLight+=clearcoat*(band*(.18+1.46*bars)+light*.42)*
          mix(vec3(.37,.688,1.),vec3(1.8,1.18,.57),step(.0,ray.x))*(1.-.91*damp);
        outgoingLight+=diffuseColor.rgb*(.071*brushed+.113*tread+.071*carbon+.049*grille);
        #include <opaque_fragment>
      `);
    }
  };
  return mat;
}

const CAR=0, BUS=1, SPINNER=2, PERSON=3, PARASOL=4, TAXI=5, SHUTTLE=6, HERO=7, CARRIER=8, SALOON=9;
const walkingType=type=>type===PERSON||type===PARASOL;
const flyingType=type=>type===SPINNER||type===TAXI||type===SHUTTLE;

// A single premultiplied pass handles soft contact shadows, lamps, wet
// pavement spill and exhaust trails with the body's instance transforms.
function opticalGeometry(type) {
  const pos = [], props = [], indices = [];
  function patch(x,y,z,w,h,kind,end=0) {
    const i = pos.length/3;
    for (const [u,v] of [[-1,-1], [1,-1], [1,1], [-1,1]]) {
      pos.push(x + (kind === 1 ? 0 : u*w), y + (kind === 3 ? v*h : 0),
        z + (kind === 0 || kind === 2 ? v*h : 0));
      props.push(u,v,kind,end);
    }
    indices.push(i, i+1, i+2, i, i+2, i+3);
  }
  const bus = type === BUS, flying = flyingType(type);
  if (type===CARRIER){
    for(const s of [-1,1]){
      patch(s*4.213,-1.63,-3.942,0,0,4,-1);
      patch(s*3.107,-1.463,1.344,0,0,4,-1);
      patch(s*1.275,-1.063,4.769,0,0,4,-1);
      patch(s*1.617,.14,-9.865,0,0,1,-1);
      patch(s*4.39,.296,-7.24,0,0,1,-1);
      patch(s*.322,.686,10.351,0,0,1,1);
    }
  }
  else {
    if (!flying) {
      patch(0,.032,0,bus ? 1.91 : 1.36,bus ? 6.4 : 3.14,0);
      for(const side of [-1,1]) for(const axle of bus ? [-3.31,2.92] :
            type===SALOON ? [-1.384,1.361] : [-1.427,1.428]){
        patch(side*(bus?1.167:.846),.033,axle,bus?.394:.293,bus?.509:.323,0);
      }
    }
    for (const s of [-1,1]) {
      const x = bus ? .951 : type===SPINNER?.399:.66, z = bus ? 5.01 : type===TAXI?2.729:2.423;
      patch(s*x,bus ? .744 : type===SALOON?.599:.447,z,0,0,1,flying?1:bus?.38:.205);
      patch(s*(flying ? 1.43 : bus||type===SALOON?x:.773),flying ? .485 : bus ? .834 : type===SALOON?.765:.669,
        flying ? -2.815 : bus?-z:-2.448,0,0,1,flying?-1:-.46);
      if (flying) {
        const i = pos.length/3;
        for (const [u,v] of [[-1,-1], [1,-1], [1,1], [-1,1]]) {
          pos.push(s*1.43, .485 + u*.113, -2.706 - (v+1)*3.3);
          props.push(u,v,3,-1);
        }
        indices.push(i,i+1,i+2,i,i+2,i+3);
      } else {
        patch(s*x,.036,z+2.27,1.18,2.8,2,1);
        if(type===HERO)patch(s*.879,.036,-4.12,.672,2.33,2,-2);
        else patch(s*x,.036,-z-1.66,.671,2.1,2,-1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('patchInfo',new THREE.Float32BufferAttribute(props,4));
  return g;
}

function opticalMaterial(scene) {
  return new THREE.ShaderMaterial({
    depthWrite:false, transparent:true, side:THREE.DoubleSide, forceSinglePass:true,
    blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor,
    uniforms:{haze:{value:scene.fog?.density ?? .0035}},
    vertexShader:`
      attribute vec4 patchInfo;
      varying vec4 vPatch;
      varying float brightness;
      uniform float haze;
      void main() {
        vec4 world = instanceMatrix * vec4(position,1.);
        vec4 mv = viewMatrix * world;
        vPatch = patchInfo;
        float depth = max(0.,-mv.z);
        brightness = exp(-depth*depth*haze*haze);
        if (patchInfo.z == 4.) {
          brightness*=smoothstep(-.17,.44,normalize(world.xyz-cameraPosition).y);
          mv.xy+=patchInfo.xy*2.16;
        } else if (patchInfo.z == 1.) {
          float angle = dot(normalize(cameraPosition-world.xyz),normalize(instanceMatrix[2].xyz));
          brightness *= smoothstep(-.06,.86,angle*sign(patchInfo.w))*abs(patchInfo.w);
          mv.xy += patchInfo.xy * (.4+.392*abs(patchInfo.w) + min(1.5,depth*.005));
        } else if (patchInfo.z == 3.) {
          // A ribbon with its thin edge always turned towards the eye.
          vec3 horizon = normalize(cross(instanceMatrix[2].xyz, cameraPosition-world.xyz));
          world.y -= .113 * patchInfo.x;
          world.xyz += horizon * patchInfo.x * .135;
          mv = viewMatrix * world;
        }
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader:`
      varying vec4 vPatch;
      varying float brightness;
      float grit(vec2 p){
        vec3 c=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        c+=dot(c,c.yzx+33.33);
        return fract((c.x+c.y)*c.z);
      }
      void main(){
        vec2 p = vPatch.xy;
        vec3 lamp = vPatch.w < 0. ? vec3(1.,.032,.008) : vec3(.385,.781,1.);
        float rr = dot(p,p);
        float k = vPatch.z;
        if (k < .5) {
          float shadow=dot(p*p,p*p);
          gl_FragColor = vec4(0.,0.,0.,(1.-smoothstep(.13,.97,shadow)) * brightness * .89);
        } else {
          float f;
          if (k < 1.5) f = .46 * exp(-7.5*rr) + 1.23*exp(-42.*rr);
          else if (k < 2.5) {
            float d = p.y * sign(vPatch.w);
            float r = p.x / (.88+.31*d);
            f = .186 * exp(-r*r*3.3) * (1.-smoothstep(-.93,.94,d)) * smoothstep(-1.,-.73,d);
            float pool=grit(floor(p*vec2(7.,58.)));
            float wet=grit(floor(p*vec2(83.,215.)));
            f *= .44+.36*pool+.32*wet+.113*sin(44.*d+cos(11.*p.x)+wet);
            if(vPatch.w<-1.5) {
              vec2 track = vec2(p.x,d);
              float spread=grit(floor(track*vec2(8.,64.)));
              float rough=grit(floor(track*vec2(129.,731.)));
              float ripple=grit(floor(track*vec2(24.,208.)));
              float x=track.x+.095*(ripple-.5)+.13*(spread-.5);
              float strength=smoothstep(-1.,-.688,d)*(1.-smoothstep(-.71,.9,d));
              f = strength*(.159*exp(-3.*x*x)+exp(-18.*x*x)
                *(.286+1.24*ripple*ripple+.82*rough+.74*spread));
              lamp = mix(vec3(1.,.052,.009),vec3(1.,.311,.067),rough*ripple);
            }
          } else if(k<3.5) f = 1.74 * exp(-4.*p.x*p.x) * pow(max(.0,.5 - .5*p.y),2.);
          else {lamp=vec3(1.,.287,.062); f=.75*exp(-4.1*rr)+.69*exp(-13.*rr);}
          gl_FragColor = vec4(lamp * brightness * f,0.);
        }
      }`
  });
}

function batch(scene, type, close, optics, body) {
  if(close && walkingType(type)) return citizenBatch(scene,type===PARASOL,close===2);
  const capacity = type===CARRIER ? 2 : type===HERO ? 40 : close ? 768 : 1536;
  const g = walkingType(type) ? walker(type===PARASOL,close)
    : type===BUS ? doubleDecker(model(),close) : type===CARRIER ? carrier(model()) : type===SALOON ? saloon(model(),close) :
      flyingType(type) ? spinner(model(),type===SPINNER?0:type===TAXI?1:2,close)
      : sportsCar(model(),type===HERO?2:close?1:0);
  const variants = new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4);
  variants.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('variant',variants);
  const mesh = new THREE.InstancedMesh(g,body,capacity);
  if(walkingType(type))mesh.customDepthMaterial=walkerDepth();
  mesh.name = ['Coupe','Citybus 14','Interceptor','Walker','Umbrella','Air taxi','Shuttle','Veloce','Freight carrier','Saloon'][type]+(close ? ' / near' : ' / far');
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const fx = walkingType(type) ? walkerContacts(variants,capacity) :
    new THREE.InstancedMesh(opticalGeometry(type),optics,capacity);
  fx.name = mesh.name + ' / lights';
  fx.instanceMatrix = mesh.instanceMatrix;
  const windows=g.userData.glass ? new THREE.InstancedMesh(g.userData.glass,
    new THREE.MeshPhysicalMaterial({
      color:0x10212e,metalness:.21,roughness:.113,clearcoat:1,clearcoatRoughness:.082,
      transparent:true,opacity:.72,depthWrite:false,envMapIntensity:1.52
    }),capacity) : null;
  if(windows){
    windows.name=mesh.name+' / glazing';
    windows.material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,scene.userData.probes.uniforms);
      shader.fragmentShader='uniform samplerCube downtown,market; uniform bool localGlass;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 pane=ray.yz/max(.16,abs(ray.x));
        float sun=exp(-9.*abs(pane.x-.33-.12*pane.y));
        float bars=1.-smoothstep(.42,.49,abs(fract(pane.y*2.86)-.5));
        float band=exp(-37.*abs(pane.x-.712-.19*pane.y));
        float index=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.);
        float near=1.-smoothstep(8.,32.,length(vViewPosition));
        // The solar coating limits narrow specular peaks in the reflected HDR
        // city; without it, one bright texel blooms across the rear screen.
        float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        outgoingLight*=1./(1.+peak*1.75);
        outgoingLight+=near*(.26+.74*index)*(sun*bars+.79*band)*
          mix(vec3(.18,.49,.78),vec3(.81,.548,.23),step(.0,ray.x));
        if(localGlass&&near>0.){
          vec3 wp=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;
          float district=smoothstep(24.,108.,wp.x);
          vec3 through=transpose(mat3(viewMatrix))*refract(-normalize(vViewPosition),normal,1./1.49);
          vec3 reflected=mix(textureLod(downtown,ray,1.).rgb,textureLod(market,ray,1.).rgb,district);
          vec3 transmitted=mix(textureLod(downtown,through,2.).rgb,textureLod(market,through,2.).rgb,district);
          outgoingLight+=near*min(vec3(.37),reflected*(.08+.22*index)+transmitted*vec3(.024,.046,.06)*(1.-index));
        }
        diffuseColor.a+=.21*index;
        #include <opaque_fragment>
      `);
    };
    windows.instanceMatrix=mesh.instanceMatrix;
    windows.frustumCulled=false;
    windows.matrixAutoUpdate=false;
    scene.add(windows);
  }
  for (const obj of [mesh,fx]) {
    obj.frustumCulled = false;
    obj.matrixAutoUpdate = false;
    scene.add(obj);
  }
  let count = 0;
  function put(x,y,z,sn,cs,scale,c,phase) {
    if (count >= capacity) return;
    const a = mesh.instanceMatrix.array, k = count*16;
    a[k] = cs*scale; a[k+2] = -sn*scale;
    a[k+5] = scale;
    a[k+8] = sn*scale; a[k+10] = cs*scale;
    a[k+12] = x; a[k+13] = y; a[k+14] = z;
    variants.setXYZW(count++,c.r,c.g,c.b,phase);
  }
  function flush() {
    mesh.count = fx.count = count;
    mesh.visible = fx.visible = count>0;
    if(windows){windows.count=count;windows.visible=count>0;}
    if (count) {
      for (const attr of [mesh.instanceMatrix,variants]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,count*attr.itemSize);
        attr.needsUpdate = true;
      }
    }
    count = 0;
  }
  return {put,flush};
}

export function createTraffic({scene,random}, routes) {
  const optics = opticalMaterial(scene), pools = [];
  const nearClothes=walkerSurface(true);
  const closest=[PERSON,PARASOL].map(type=>batch(scene,type,2,optics,nearClothes));
  for (const close of [false,true]) {
    const body = surfaces(close,false), clothes = close ? nearClothes : walkerSurface(false);
    for (let type=0;type<(close?9:7);type++) {
      pools.push(batch(scene,type,close,optics,walkingType(type) ? clothes : body));
    }
  }
  for(const close of [false,true]) pools.push(batch(scene,SALOON,close,optics,surfaces(close,false)));
  const palette = colors => colors.map(hex => new THREE.Color(hex));
  const cars = palette([0x7c1d37,0xb31829,0x2f556e,0x506175,0x141626,0xd6e7ec,0x293543,
    0xc79239,0x188796,0xaab4c0,0x1a243a,0x10161e,0x826497,0xbac5ca,0x516f8f]);
  const buses = palette([0xdc252b,0xe73b19,0x1758be]);
  const amberBody=new THREE.Color(0xff7307),hullColor=new THREE.Color(0x91a4b5);
  const coats = palette([0x171e27,0x15273b,0x85372e,0x294859,0x326977,0x634833,0x1a2331,
    0x572d43,0x20202c,0x0f1720,0x1a2a3b,0x7d8186,0x3d4559,0x947143,0x283347,0x121925,
    0x4c4241,0x383444,0x385252,0x2a3642,0x272534,0x1e2738,0x243e42,0x233242]);
  const umbrellas = palette([0xae3c37,0x3787a5,0x956237,0x265077,0x43477c,0xa9476d,0x477d7b]);
  const pick = a => a[Math.floor(random()*a.length)];
  const lanes = [];
  // Parameterize by actual distance so cadence and vehicle speed survive
  // arbitrary segment lengths, including the short elevated crossings.
  function lane(x1,z1,x2,z2,y,speed,reverses=false) {
    const length = Math.hypot(x2-x1,z2-z1);
    const route = {x1,z1,y,speed,length,reverses,dx:(x2-x1)/length,dz:(z2-z1)/length,units:[]};
    lanes.push(route);
    return route;
  }
  function add(route,type,offset,scale=1) {
    const palette = type===PERSON ? coats : type===PARASOL ? umbrellas : type===BUS ? buses : cars;
    route.units.push({type,offset,scale,color:pick(palette),phase:TAU*random()});
  }

  // Orthogonal convoys cross half a block apart. Double slots are reserved
  // for the inner lanes so turning across the wide outer lanes stays clear.
  const heights = [38,46,84,92,116,124,170,185,230,256,310,325];
  for (const alongX of [false,true]) {
    for (let i=-7;i<=7;i++) {
      const center = i*64;
      const arterial = Math.abs(i)<=2;
      for (const dir of [-1,1]) {
        for (const offset of [2.25,6.75]) {
          if (!alongX && i===2) continue; // The continuous pedestrian axis.
          const mid = center + offset*dir*(alongX ? 1 : -1);
          const r = alongX ? lane(-512*dir,mid,512*dir,mid,0,11.6)
                           : lane(mid,-512*dir,mid,512*dir,0,11.6);
          for (let block=0; block<16; block++) {
            if (random() > (arterial ? .89 : .43)) continue;
            const phase = block*64 + (alongX ? 32 : 0) + 20;
            if (offset > 5 && random() < .16) add(r,BUS,phase+random()-.5);
            else if (arterial && offset < 5 && random() < .69) {
              add(r,CAR,phase-4.15,.96+random()*.098);
              add(r,CAR,phase+4.15,.96+random()*.098);
            } else add(r,CAR,phase-2.1+random()*4.2,.95+random()*.105);
          }
        }
      }
      for (let level=0;level<heights.length;level++) {
        // Orthogonal air routes have separate flight levels.
        if (Boolean(level%2)!==alongX) continue;
        // The stepped garden atrium spans this 64 m vertical corridor.
        if (!alongX && i===1 && heights[level]>=95 && heights[level]<=143) continue;
        const dir = ((level>>1)+i)%2===0 ? 1 : -1;
        const mid = center + dir*(4+random()*5.3);
        const speed = 23 + 18*random();
        // Give the underside of the 126 m bridge at (-98, -64) clearance.
        const height = alongX && i===-1 && heights[level]===124 ? 120 : heights[level];
        const r = alongX ? lane(-512*dir,mid,512*dir,mid,height,speed)
                         : lane(mid,-512*dir,mid,512*dir,height,speed);
        const count = i===0 ? 18 : arterial ? 11 : 6;
        for (let j=0;j<count;j++) {
          const type=pick([SPINNER,SPINNER,TAXI,SHUTTLE]);
          add(r,type,(j+random()*.65)*1024/count,.91+random()*.531);
          if(type===TAXI)r.units.at(-1).color=pick([amberBody,cars[5],cars[7],cars[3]]);
        }
      }
    }
  }
  for (const {x1,z1,x2,z2,y,width,curve} of routes.roads) {
    const len = Math.hypot(x2-x1,z2-z1);
    const x = (z1-z2)*width*.25/len, z = (x2-x1)*width*.25/len;
    for (const dir of [-1,1]) {
      const r = dir===1 ? lane(x1+x,z1+z,x2+x,z2+z,y,12+random()*3)
                        : lane(x2-x,z2-z,x1-x,z1-z,y,12+random()*3);
      r.curve=curve;
      const count = Math.max(1,Math.round(len/(14+random()*8)));
      const shift = random()*.6;
      for (let k=0;k<count;k++) add(r,CAR,(k+shift+.26*random())*len/count);
    }
  }

  function pedestrians(route, count, chance) {
    const distance = route.length * (route.reverses ? 2 : 1);
    const shift = random();
    for (let j=0;j<count;j++) {
      const d = (j+shift+random()*.53)*distance/count;
      add(route,random()<chance ? PARASOL : PERSON,d,.898 + .197*random());
    }
  }
  for (const {x1,z1,x2,z2,y,width} of routes.walk) {
    const length = Math.hypot(x2-x1,z2-z1);
    const x = (z1-z2)*width*.18/length, z = (x2-x1)*width*.18/length;
    const count = Math.max(2,Math.floor(length/(4.3+random()*3)));
    pedestrians(lane(x1+x,z1+z,x2+x,z2+z,y,1+random()*.48),count,.06);
    pedestrians(lane(x2-x,z2-z,x1-x,z1-z,y,1+random()*.48),count,.06);
  }
  // Each pair of pavement streams describes a narrow racetrack. At the
  // kerb a walker makes a half-turn, never respawning in the street.
  for (const alongX of [false,true]) {
    for (let i=-4;i<=4;i++) for (let j=-5;j<=4;j++) {
      const dense = i===0 && Math.abs(j)<=2;
      if (!alongX && i===2 && (j===-1 || j===-2)) continue;
      if (!dense && Math.abs(i)>1 && random()<.4) continue;
      for (const s of [-1,1]) for (let strip=0; strip<(dense ? 2 : 1); strip++) {
        const p = i*64 + s*(11.18 + strip*1.32);
        const a = j*64+11.4, b = j*64+52.6, speed=1+random()*.539;
        const r = alongX ? lane(a,p,b,p,.18,speed,true) : lane(p,a,p,b,.18,speed,true);
        pedestrians(r,dense ? 19 : 5 + Math.floor(6*random()),dense ? .223 : .13);
      }
    }
  }
  for (const s of [-1,1]) for (const off of [3.63,6.79,8.3]) {
    const x = 128+off*s;
    for (const [a,b] of [[-9.6,-52.7],[-75.1,-118.4]]) {
      pedestrians(lane(x,a,x,b,0,1.01+.41*random(),true),22,.19);
    }
  }

  for(const {x1,z1,x2,z2,y,width} of routes.skywalks){
    for(const side of [-1,1]){
      const off=side*width*.186;
      const r=side===1?lane(x1,z1+off,x2,z2+off,y,1.37):lane(x2,z2+off,x1,z1+off,y,1.12);
      pedestrians(r,7,.03);
    }
  }
  const frustum = new THREE.Frustum(), clip = new THREE.Matrix4(), bound = new THREE.Sphere();
  const neighbors=residents(routes,coats,closest[0],pools[PERSON+7],bound,frustum);
  const ranges = [300,360,440,138,150,440,440], near = [61,77,66,27,31,66,66];
  const radius = [4,7,6,1.3,1.7,6,6];
  // The renderer drops offscreen meshes, but a car approaching from behind
  // should already be audible. Reuse the same records and identities per lane.
  const ears={vehicles:[],camera:null,t:0};
  const parked={kind:'idle',x:7.78,y:.56,z:31,vx:0,vz:0,phase:2};
  return function updateTraffic(t,camera,shot) {
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip);
    optics.uniforms.haze.value = scene.fog?.density ?? .0035;
    const eye = camera.position;
    function focal(type,x,y,z,heading,r,scale,c) {
      bound.center.set(x,y,z);bound.radius=r;
      if(bound.center.distanceToSquared(eye)<(type===CARRIER?430:195)**2 && frustum.intersectsSphere(bound)){
        pools[type+7].put(x,y,z,Math.sin(heading),Math.cos(heading),scale,c,0);
      }
    }
    focal(HERO,7.78,0,31,Math.PI+.033,4,1.035,amberBody);
    focal(CARRIER,-8.5*Math.sin(t*.108-.15),25.28+.284*Math.sin(t*.671),-1.8,
      -1.373+.038*Math.sin(t*.213),12,1,hullColor);
    focal(CARRIER,-33+38*Math.sin(t*.1),294+.435*Math.sin(t*.588),128,
      1.643,16,1.316,hullColor);
    ears.camera=camera;ears.t=t;ears.vehicles.length=0;
    parked.d2=(parked.x-eye.x)**2+(parked.y-eye.y)**2+(parked.z-eye.z)**2;
    if(parked.d2<22*22)ears.vehicles.push(parked);
    for (const r of lanes) {
      const stride = t*r.speed;
      const cycle = r.reverses ? 2*r.length : r.length;
      const pedestrian = walkingType(r.units[0]?.type);
      const range = pedestrian ? 158 : 445;
      if (Math.abs(eye.y-r.y)>range || (r.dx===0 && Math.abs(r.x1-eye.x)>range)
          || (r.dz===0 && Math.abs(r.z1-eye.z)>range)) continue;
      for (const actor of r.units) {
        const {type,offset,scale,color,phase} = actor;
        // Reserve a dolly track in the kerb lane for the whole reverse
        // angle. Hold the vehicle at dispatch, never cull it mid-shot.
        if(shot?.index===3&&r.x1===6.75&&r.dz===-1&&r.y===0){
          const start=r.z1-(offset+shot.cue*r.speed)%cycle;
          if(start>=17&&start-4.8*r.speed<38)continue;
        }
        const travel = pedestrian ? stride+.347*Math.sin(.749*t+phase) : stride;
        let d = (offset+travel)%cycle;
        if(d<0)d+=cycle;
        const back = d>r.length;
        if (back) d = cycle-d;
        const dir = back ? -1 : 1;
        let x=r.x1+r.dx*d, z=r.z1+r.dz*d, y=r.y;
        let sn=r.dx*dir,cs=r.dz*dir;
        if(r.curve){
          const slope=tangent(z);
          x+=bend(z);cs/=Math.hypot(1,slope);sn=cs*slope;
        }
        if (r.reverses) {
          const turn=Math.min(1,d/.71,(r.length-d)/.71);
          const side=Math.sqrt(1-turn*turn)*(d>r.length/2?-1:1);
          sn=sn*turn-r.dz*side;cs=cs*turn+r.dx*side;
          let shift = (dir*.388+.141*Math.sin(.529*t+phase)) * turn;
          if (r.y===0 && Math.abs(r.x1-128)<4.6) {
            // Eddies around the market entrance loosen the stream into
            // small knots of shoppers. Keep both gateway jambs clear.
            shift+=Math.sign(128-r.x1)*(.78+.63*Math.sin(phase*3.7+t*.175))*
              THREE.MathUtils.smoothstep(Math.abs(z+15),2,8);
          }
          x -= shift*r.dz; z += shift*r.dx;
        }
        if((r.x1===6.75||r.x1===2.25) && r.dz===-1 && y===0) {
          // Both lanes ease around the loading bay. Align the car with the
          // path tangent instead of sliding it sideways across the asphalt.
          const inset=r.x1===6.75 ? 1.871 : .49;
          const q=THREE.MathUtils.clamp((Math.abs(z-31)-9)/18,0,1);
          x-=inset*(1-q*q*(3-2*q));
          const slope=-Math.sign(z-31)*inset*q*(1-q)/3;
          cs=-1/Math.hypot(1,slope);sn=-cs*slope;
        }
        const d2 = (x-eye.x)**2 + (z-eye.z)**2 + (y-eye.y)**2;
        if (d2 > ranges[type]**2) continue;
        if (flyingType(type)) {
          y += .294 * Math.sin(2.84*t+phase) + .258*Math.sin(.83*t+phase);
        }
        if(!pedestrian&&d2<55*55){
          const v=actor.emitter??={kind:type===BUS?'bus':type===CAR?'drive':'turbine',phase};
          v.x=x;v.y=y+.6;v.z=z;v.vx=sn*r.speed;v.vz=cs*r.speed;v.d2=d2;
          ears.vehicles.push(v);
        }
        bound.center.set(x,y+1,z);
        bound.radius=radius[type];
        if (!frustum.intersectsSphere(bound)) continue;
        if (pedestrian && d2<9.5*9.5) {
          closest[type-PERSON].put(x,y,z,sn,cs,scale,color,phase+travel*4.87/scale);
          continue;
        }
        const close = d2 < near[type]**2;
        const group = type===CAR && (phase>1.577 || (r.x1>0 && r.x1<7 && r.dz===-1)) ? 16+Number(close)
                    : type + (close ? 7 : 0);
        const cyclePhase=(type===CAR || type===BUS) ? travel/scale : phase + travel*4.87/scale;
        pools[group].put(x,y,z,sn,cs,scale,color,cyclePhase);
      }
    }
    neighbors(t,eye);
    for (const pool of pools) pool.flush();
    for (const batch of closest) batch.flush();
    return ears;
  };
}

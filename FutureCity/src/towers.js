import * as THREE from 'three';
import {roomShader,roomUniforms} from './roomShader.js';
import {highriseDetails} from './highrise.js';
import {rng} from './batches.js';

const COLS = 16, FLOORS = 40, BAY = 32, LEVEL = 48;

// One high-frequency sheet for all buildings. It tiles independently of the
// floor atlas, so droplets and water tracks never move with the room parallax.
let surfaceFilm;
function glassFilm(){
  if(surfaceFilm)return surfaceFilm;
  const c=document.createElement('canvas'),r=rng(12121);
  c.width=c.height=768;
  const ctx=c.getContext('2d',{alpha:false});
  ctx.fillStyle='#800000';ctx.fillRect(0,0,768,768);
  for(let i=0;i<2200;i++){
    ctx.fillStyle=r()<.5?'#00000019':'#ff000019';
    ctx.fillRect(r()*768,r()*768,1.+r()*3,6+r()*135);
  }
  for(let i=0;i<4100;i++){
    const x=r()*768,y=r()*768,w=.5+Math.pow(r(),6)*2.2;
    if(w>1.9&&r()<.36){
      const top=y-r()*130;
      const streak=ctx.createLinearGradient(x,top,x,y);
      streak.addColorStop(0,'#80384400');streak.addColorStop(1,'#80537699');
      ctx.fillStyle=streak;ctx.fillRect(x-w*.67,top,w*1.33,y-top);
    }
    ctx.fillStyle='#8205d8b0';ctx.beginPath();ctx.ellipse(x,y,w,w*1.24,0,0,6.284);ctx.fill();
    ctx.fillStyle='#80f422';ctx.fillRect(x-w*.6,y+w*.21,w*1.1,w*.67);
  }
  surfaceFilm=new THREE.CanvasTexture(c);
  surfaceFilm.wrapS=surfaceFilm.wrapT=THREE.RepeatWrapping;
  return surfaceFilm;
}

// R in the packed material map identifies panes. Only their interiors shift
// with the observer. G and B hold roughness and metalness, respectively.
function curtainWall(style, rand) {
  const sheet = () => {
    const canvas = document.createElement('canvas');
    canvas.width = COLS * BAY;
    canvas.height = FLOORS * LEVEL;
    return canvas.getContext('2d', {alpha: false});
  };
  const stone = sheet(), light = sheet(), finish = sheet();
  const rect = (c, color, x, y, w, h) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const pick = a => a[Math.floor(rand() * a.length)];
  const steel = ['#24374b', '#354351', '#24323d', '#213744'][style];
  const glass = ['#1b2e44', '#132536', '#172537', '#192f40'][style];
  const white = ['#ffd598', '#ecf5ff', '#9bdcfc', '#9bbddd', '#ffaf67', '#fff2bf', '#83aadd'];
  const width = stone.canvas.width, height = stone.canvas.height;
  rect(stone, steel, 0, 0, width, height);
  rect(finish, '#00a699', 0, 0, width, height);
  const habitat = style === 1, fins = style === 2;
  for (let row = 0; row < FLOORS; ++row) {
    const y = LEVEL * row;
    const service = row % [13, 11, 9, 8][style] === 3;
    const ledge = [7, 12, 15, 6][style] + (row%7===0 ? 4 : 0);
    const base = y + LEVEL - ledge;
    rect(stone, '#111a26', 0, y, width, 4);
    rect(stone, '#536170', 0, base, width, 2);
    rect(stone, '#0a1828', 0, base + 2, width, 2);
    if (service) {
      rect(stone, '#0e1b29', 0, y + 4, width, LEVEL - 10);
      for (let j = 5; j < LEVEL - 6; j += 4)
        rect(stone, '#374355', 0, y + j, width, 1);
      for (let x = 1; x < width; x += 16) {
        rect(stone, '#536273', x, y + 4, 1, LEVEL - 10);
        rect(stone, '#111e32', x + 1, y + 4, 2, LEVEL - 10);
        if (rand() < .32) rect(light, pick(white), x + 3, base - 2, 9, 1);
      }
      continue;
    }
    const openPlan = rand() < [.085, .01, .045, .17][style];
    const shift = pick(white);
    let occupied = false, tint;
    for (let col = 0; col < COLS; ++col) {
      if (col === 0 || rand() < [.72,.81,.9,.46][style]) {
        occupied = rand() < [.41, .44, .28, .32][style];
        tint = rand() < .45 ? shift : pick(white);
      }
      const edge = fins && col % 4 === 0 ? 11 : habitat ? 4 : 2;
      const fx = col * BAY, x = fx + edge, top = y + (habitat ? 8 : fins ? 9 : 4);
      const w = BAY - edge - (habitat ? 4 : 1), h = base - top - 1;
      rect(stone, '#627384', fx, y, 1, LEVEL);
      rect(stone, '#0e1d28', fx + 1, y, edge, LEVEL - 1);
      if (fins && edge > 1) {
        rect(stone, '#4b5969', fx + 2, y, 4, LEVEL);
        rect(stone, '#323749', fx + 3, y, 1, LEVEL);
      }
      // Occasional blind bays have exposed air conditioning boxes and vents.
      if (habitat && rand() < .17) {
        rect(stone, '#1b232d', x, top, w, h);
        rect(stone, '#697078', x + 1, top + 10, w - 2, 14);
        for (let j = 0; j < 6; j++) rect(stone, '#293746', x + 3, top + 11 + j * 2, 15, 1);
        rect(stone, '#545c62', x + 19, top - 8, 2, 18);
        rect(light, '#ff7339', x + 19, top + 21, 2, 1);
        continue;
      }
      rect(stone, glass, x, top, w, h);
      rect(stone, 'rgba(115,169,207,.17)', x, top + 1, w, 4);
      rect(stone, 'rgba(5,10,22,.35)', x, top + h - 6, w, 6);
      // Pack occupancy into the glass mask. Keep the distance atlas's exact
      // occupancy pattern when switching from actual interiors to far windows.
      const coat=pick(['36bf','41af','4da5','34a6']);
      rect(finish,'#60'+coat,x,top,w,h);
      if (openPlan || occupied || rand() < .04) {
        const bright = .12 + rand() * .78;
        rect(finish,'#'+Math.round(158+97*bright).toString(16)+coat,x,top,w,h);
        light.globalAlpha = bright;
        rect(light, tint, x, top, w, h);
        light.globalAlpha = 1;
        rect(light, 'rgba(20,33,48,.18)', x, top + 6, w, h - 6);
        rect(light, 'rgba(0,18,36,.3)', x, top + h * .6, w, h * .4);
        if (rand() < .78)
          rect(light, tint, x + 4, top + 3, w - 8, 2);
        if (rand() < .55) {
          const n = 4 + Math.floor(rand() * (h - 5));
          rect(light, 'rgba(0,5,15,.28)', x, top, w, n);
          for (let k = 0; k < n; k += 3)
            rect(light, 'rgba(9,14,23,.53)', x, top + k, w, 1);
        }
        if (rand() < .65) {
          const n = Math.floor(3 + rand() * 9);
          rect(light, '#081221', x + 2, top + h - n, 6 + rand() * 8, n);
          rect(light, '#0b1622', x + w - 7, top + h - n - 3, 5, n + 3);
        }
      } else if (rand() < .49) {
        rect(light, pick(['#222f41','#111630','#2c3e55']), x, top+1, w, h*.72);
        rect(light, '#13263a', x+3, top+h*.7, 6, 3);
        if(rand()<.22) rect(light, pick(white),x+4,top+2,6,2);
      }
      // Dark window joints remain stationary as the eye moves.
      if (habitat || style === 3) {
        rect(stone, '#111f29', x + Math.floor(w / 2), top, 2, h);
        rect(finish, '#008e77', x + Math.floor(w / 2), top, 2, h);
        rect(light, '#000', x + Math.floor(w / 2), top, 2, h);
      }
      if (rand() < .32) rect(stone, 'rgba(148,160,176,.12)', fx, y, BAY, LEVEL);
    }
    if (row%4===1 || style===2) {
      for(let x=2;x<width;x+=BAY*2) {
        const y0=base+4;
        rect(stone, '#526879', x, y0, BAY*2-4, 1);
        rect(stone, '#424f5f', x+4, y0+2, 5, ledge-6);
        if(rand()<.28) rect(light,pick(['#66869d','#667f9e','#fbc071']),x+9,y0,15+rand()*25,1);
      }
    }
    if (habitat) {
      rect(stone, '#0a1520', 0, base + 7, width, 4);
      for (let j = 0; j < width; j += 8)
        rect(stone, '#526171', j, base + 6, 1, 6);
    }
  }
  // Vertical dirt above sills and the fine joints between floor slabs.
  for (let n = 0; n < 1800; n++)
    rect(stone, 'rgba(3,11,20,.13)', Math.floor(rand() * width), rand() * height, 1, 24 + rand() * 80);
  // Glazing gaskets, transoms, pin lights, desk screens and stained sills.
  // Use a separate seed so changes in finish don't relocate the rest of town.
  let s=1942+style;
  const jitter=()=>((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
  for(let row=0;row<FLOORS;row++)for(let column=0;column<COLS;column++) {
    const x=column*BAY,y=row*LEVEL;
    rect(stone,'#09111d',x+1,y+1,1,46);
    rect(stone,'rgba(155,190,220,.35)',x+2,y+1,1,46);
    rect(stone,'#5c6b79',x+4,y+3,23,1);
    rect(stone,'rgba(10,15,24,.52)',x+4,y+4,23,4);
    if(jitter()<.51) {
      rect(stone,'#1c2532',x+3,y+16,27,1);
      rect(light,'rgba(5,15,22,.69)',x+3,y+16,27,1);
    }
    if(jitter()<.3){
      const ink=['#ffcf80','#caedff','#ffd7af','#a2d3e7'][jitter()*4|0];
      rect(light,ink,x+6,y+6,3+Math.floor(jitter()*11),1);
      if(jitter()<.52)rect(light,ink,x+23,y+6,2,1);
      if(jitter()<.28)rect(light,'#87c9ed',x+15,y+26,4,2);
    }
    if(jitter()<.13) {
      const k=Math.floor(jitter()*19);
      rect(stone,'#43566c',x+k,y+37,12,8);
      rect(stone,'#101721',x+k+1,y+38,9,5);
      for(let a=0;a<3;a++)rect(stone,'#607184',x+k+1,y+38+a*2,8,1);
      rect(light,'#fe644c',x+k+10,y+39,1,1);
    }
  }
  const texture = (c, srgb) => {
    const t = new THREE.CanvasTexture(c.canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const packed = texture(finish, false);
  const mat = new THREE.MeshStandardMaterial({
    map: texture(stone, true), emissiveMap: texture(light, true),
    emissive: 0xffffff, emissiveIntensity: 2.74,
    roughnessMap: packed, metalnessMap: packed, roughness: 1, metalness: 1,
    envMapIntensity: .78, vertexColors: true
  });
  mat.name=['Studio glass','Apartment windows','Service glazing','Lounge glass'][style];
  const maps=roomUniforms(style);
  maps.filmMap={value:glassFilm()};
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,maps);
    const varyings='centroid varying vec3 vEyeInWall, vFacadePosition;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vFacadePosition = position;
      vec3 eye = cameraPosition - position;
      vec3 right=normalize(vec3(normal.z,0.,-normal.x)+vec3(1.e-7,0.,0.));
      vEyeInWall=vec3(dot(eye,right),dot(eye,cross(normal,right)),dot(eye,normal));
    `);
    shader.fragmentShader = 'uniform sampler2D filmMap;\n' + varyings + roomShader + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
        vec3 pane = texture2D(roughnessMap, vRoughnessMapUv).rgb;
        float roughnessFactor = roughness * pane.g;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * pane.b;')
      .replace('#include <emissivemap_fragment>', `
        vec2 wallUV = vEmissiveMapUv;
        vec3 inside = texture2D(emissiveMap,wallUV).rgb;
        vec2 grid = vec2(${COLS}.0,${FLOORS}.0);
        vec2 cell = floor(wallUV*grid);
        vec2 pixel = fract(wallUV*grid);
        float tenant=fract(52.982*fract(dot(cell+vColor.xy*.83,vec2(.06711,.00584))));
        float elevation=length(vEyeInWall);
        float nearMix=1.-smoothstep(42.,158.,elevation);
        float glazing=smoothstep(.14,.34,pane.r);
        float grazing=1.-clamp(vEyeInWall.z/max(.01,elevation),0.,1.);
        float row=39.-mod(cell.y,40.);
        float left=${fins?'(mod(cell.x,4.)==0.?11.:2.)':habitat?'4.':'2.'};
        float lower=${[8,13,16,7][style]}.+4.*(1.-step(.5,mod(row,7.)));
        vec2 span=vec2(${habitat?'28.':'31.'}-left,${habitat?'40.':fins?'39.':'44.'}-lower);
        vec2 opening=(pixel*vec2(32.,48.)-vec2(left,lower))/span;
        float lod=roomMip(wallUV*grid*vec2(1.19,1.55));
        float occupancy=.33+1.53*tenant*tenant;
        vec3 emitted=inside*vColor.rgb*occupancy;
        if(nearMix>0.&&glazing>.001){
          vec2 extent=vec2(${['1.58,1.05','1.35,1.17','1.19,1.11','1.56,1.18'][style]});
          vec3 room=interiorBox(opening,vEyeInWall,extent*(.71+fract(tenant*17.32)*.49),tenant,lod);
          float lit=smoothstep(.47,.61,pane.r);
          vec3 tint=mix(vec3(.54,.76,1.),vec3(1.,.72,.47),fract(tenant*37.1));
          vec3 radiance=mix(room*vec3(.043,.07,.13),room*tint*(.53+1.39*tenant)*pane.r,lit);
          float shade=fract(tenant*27.3);
          float cover=step(.65,shade)*step(1.33-shade,opening.y);
          float slats=1.-smoothstep(.04,.21,abs(fract(opening.y*26.)-.5));
          cover*=mix(.29,slats,1.-smoothstep(3.3,5.9,lod));
          radiance=mix(radiance,vec3(.052,.079,.083)*(.32+lit),cover*.72);
          emitted=mix(emitted,radiance*(1.-.66*grazing),nearMix*glazing);
          diffuseColor.rgb*=1.-.37*glazing*nearMix;
        }
        // Signed distances to mullions, sill cap, rubber seal and the outer
        // edge of the aluminium extrusion, in the native window grid.
        float detail=1.-smoothstep(2.7,4.95,lod);
        if(detail>.001){
          vec3 film=textureLod(filmMap,wallUV*grid*vec2(.51,.78),max(0.,lod-.46)).rgb;
          float bay=textureLod(roughnessMap,(cell+vec2(.58,.54))/grid,0.).r;
          vec2 frame=min(opening,1.-opening)*span;
          float border=min(frame.x,frame.y);
          ${habitat||style===3?'border=min(border,abs(pixel.x*32.-(left+floor(span.x*.5)+1.))-1.);':''}
          float aa=.025*exp2(lod);
          float bevel=1.-smoothstep(.025,.045+aa,abs(border+.37));
          float seal=smoothstep(-.82-aa,-.68+aa,border)*(1.-smoothstep(.04,.21+aa,border));
          float recess=smoothstep(-1.18,-.79,border)*(1.-smoothstep(-.07,.49,border));
          float seam=1.-smoothstep(.05,.11+aa,abs(pixel.y*48.-lower+1.73));
          float cap=(1.-smoothstep(.065,.14+aa,abs(pixel.y*48.-lower+1.46)));
          float profile=mix(.16,1.,smoothstep(.0,.2,bay))*detail;
          float water=film.b*glazing;
          vec3 metal=vec3(.031,.045,.062)*(1.+.49*sin(wallUV.x*632.));
          emitted*=1.-.981*max(recess,seam)*profile;
          diffuseColor.rgb*=1.-.81*max(seal,seam)*profile;
          emitted+=metal*(bevel+.8*cap)*profile;
          emitted*=1.+detail*(.59*(film.r-.5)-.66*water);
          emitted+=film.g*detail*glazing*vec3(.11,.147,.185);
          roughnessFactor=mix(roughnessFactor,.28,profile*seal);
        }
        vec2 across=wallUV-vEyeInWall.xy*vec2(.65,.12)/max(7.,vEyeInWall.z);
        across+=.00098*vec2(tenant,fract(tenant*31.));
        vec3 reflected=texture2D(emissiveMap,across).rgb;
        totalEmissiveRadiance*=emitted;
        totalEmissiveRadiance+=reflected*vec3(.12,.18,.26)*glazing*(.22+1.59*grazing);
        // Indirect, coloured light spilling up from the commercial levels.
        vec3 p = vFacadePosition;
        float bounce = exp(-.029 * p.y) * (.33 + .67 * pane.r);
        float wave = .5 + .5*sin(dot(p.xz,vec2(.23,.17)) + .043*p.y);
        totalEmissiveRadiance += bounce * mix(vec3(.052,.006,.036),vec3(.003,.038,.083),wave);
      `);
  };
  return mat;
}

// Panel seams, slotted service grilles, drain channels and faded safety bars.
// Map in metres so crowns and broad roofs keep the same texel density.
function roofMetal() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=768;
  const c=canvas.getContext('2d',{alpha:false});
  let state=24;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  const rect=(color,x,y,w,h)=>{ c.fillStyle=color; c.fillRect(x,y,w,h); };
  rect('#18222c',0,0,768,768);
  for(let x=0;x<768;x+=96)for(let y=0;y<768;y+=48) {
    const shade=115+Math.floor(rand()*87);
    rect('rgb('+shade+','+(shade+7)+','+(shade+11)+')',x+1,y+1,94,46);
    rect('#eaeff1',x+1,y+1,93,1);
    rect('#6e7781',x+1,y+44,93,2);
    for(const i of [4,89])for(const j of [4,41])rect('#384049',x+i,y+j,2,2);
    if(rand()<.17) {
      rect('#242934',x+7,y+7,78,34);
      for(let j=0;j<7;j++)rect('#78838c',x+8,y+8+5*j,76,2);
    }
  }
  for(const x of [3,385,394,672]){
    rect('#223748',x,0,10,768);
    rect('#cdd3dc',x+2,0,4,768);
    for(let y=0;y<768;y+=31)rect('#666e76',x-1,y,12,4);
  }
  for(let y=0;y<769;y+=384) {
    rect('#596369',0,y,768,10);
    for(let x=0;x<768;x+=21)rect('#e4ac54',x,y+2,14,6);
  }
  for(let n=0;n<3500;n++)rect('rgba(32,40,46,.14)',768*rand(),768*rand(),rand()*4,rand()*29);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.68, metalness:.48, envMapIntensity:.92,
    map:texture, roughnessMap:texture
  });
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 deckUV=abs(normal.y)>.38 ? position.xz : vec2(position.x+position.z,position.y);
      vMapUv=deckUV/16.;
      vRoughnessMapUv=vMapUv;
    `);
  };
  return material;
}

// The roof, wall and light surfaces are grouped by material, independent of
// the number of towers. A face owns its normals for hard folds and ridges.
function batch() {
  const xyz = [], rgb = [], uv = [], indices = [];
  function face(points, color, coords) {
    const base = xyz.length / 3;
    for (let i = 0; i < points.length; ++i) {
      xyz.push(...points[i]);
      rgb.push(color.r, color.g, color.b);
      if (coords) uv.push(coords[i * 2], coords[i * 2 + 1]);
      if (i > 1) indices.push(base, base + i - 1, base + i);
    }
  }
  function add(scene, material, name) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    if (uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    scene.add(mesh);
  }
  return {face, add};
}

function warningLights(scene, lights, phases) {
  const points = new THREE.BufferGeometry();
  points.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3));
  points.setAttribute('phase', new THREE.Float32BufferAttribute(phases, 1));
  const uniforms = {tick: {value: 0}, mist: {value: scene.fog?.density || .003}};
  const mat = new THREE.ShaderMaterial({
    uniforms, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    vertexShader: `
      attribute float phase;
      varying float power;
      uniform float tick, mist;
      void main(){
        vec4 eye = modelViewMatrix * vec4(position,1.);
        float d = max(1.,-eye.z);
        gl_Position = projectionMatrix*eye;
        gl_PointSize = clamp(4350. / d,4.,64.);
        float q = fract(.52*tick+phase);
        float blink = smoothstep(.03,.09,q)*(1. - smoothstep(.15,.41,q));
        power = (.05 + 1.25*blink)*exp(-.55*d*d*mist*mist);
      }`,
    fragmentShader: `
      varying float power;
      void main(){
        vec2 xy = gl_PointCoord - .5;
        float r = dot(xy,xy);
        gl_FragColor = vec4(vec3(1.,.018,.009)*(6.*exp(-r*510.) + .66*exp(-r*22.)),power);
      }`
  });
  const beacons = new THREE.Points(points,mat);
  beacons.name = 'Aviation strobes';
  scene.add(beacons);
  return time => {
    uniforms.tick.value = time;
    if (scene.fog?.density != null) uniforms.mist.value = scene.fog.density;
  };
}

import {buildingPlan,districtRandom,transitAnchors} from './massing.js';
import {towerVolumes,groupedBuildings} from './towerVolumes.js';

export function createTowers({scene, box, glow, beam, obstacle, walkAnchors, facade}) {
  // Independent of traffic, shops and weather. One stream per address.
  let rand=districtRandom(0,0,17219);
  const walls = [batch(), batch(), batch(), batch()], metal = batch(), strip = batch();
  const lights = [], phases = [];
  const lamp = (x,y,z) => {
    lights.push(x,y,z);
    phases.push(rand());
  };
  const pick = items => items[Math.floor(rand()*items.length)];
  const ink = hex => new THREE.Color(hex);
  const slate = ink(0x3a4b59), zinc = ink(0x607488), soot = ink(0x16212c);
  const accents = [0x76dcff, 0x9bf8fc, 0x69a9ff, 0xfbb681, 0xff6259, 0x7faeff];
  const tints = [0xaedcff, 0xf1ebde, 0xcedff8, 0xcadfff, 0xffe1bd, 0xace8f1];
  const floorHeights = [3.24, 2.89, 3.86, 3.31];
  const bayWidths = [1.42, 1.67, 2.38, 1.82];

  function outline(x, z, y, w, d, bevel=0, slope=0) {
    const a = w/2, b = d/2, e = bevel;
    const plan = e ?
      [[-a+e,b],[a-e,b],[a,b-e],[a,-b+e],[a-e,-b],[-a+e,-b],[-a,-b+e],[-a,b-e]] :
      [[-a,b],[a,b],[a,-b],[-a,-b]];
    return plan.map(([i,j])=>[x+i, y + (i/w+.5)*slope, z+j]);
  }

  function shell(x,z,bottom,top,w,d,style,bevel=0,slope=0,taper=1) {
    obstacle?.(x,z,bottom===8 ? 0 : bottom,top+.5*slope,w,d);
    const low = bevel<0 ? ring(x,bottom,z,w/2,16) : outline(x,z,bottom,w,d,bevel);
    const high = bevel<0 ? ring(x,top,z,w*taper/2,16) :
      outline(x,z,top,w*taper,d*taper,bevel*taper,slope);
    const color = ink(pick(tints)).multiplyScalar(.64 + rand()*.64);
    const scale = floorHeights[style] * (.88 + rand()*.21);
    const bay = bayWidths[style]*(.88+rand()*.23);
    const stories = FLOORS*scale;
    if(bottom===8&&Math.max(Math.abs(x),Math.abs(z))<=96)
      facade.floorBay(x,z,top,style,scale,w,d);
    for (let i=0; i<low.length; i++) {
      const j = (i+1)%low.length, a=low[i], b=low[j];
      const length = Math.hypot(b[0]-a[0],b[2]-a[2]);
      const u = Math.floor(rand()*COLS)/COLS;
      const v = Math.floor(rand()*FLOORS)/FLOORS;
      const end = u + Math.max(1,Math.round(length/bay))/COLS;
      const yi = v + (high[i][1]-bottom)/stories;
      const yj = v + (high[j][1]-bottom)/stories;
      walls[style].face([a,b,high[j],high[i]], color, [u,v,end,v,end,yj,u,yi]);
    }
    metal.face(high, slate);
    return high;
  }

  function ring(x,y,z,radius,segments=24) {
    return Array.from({length:segments}, (_,i) => {
      const angle = i*2*Math.PI/segments;
      return [x+Math.sin(angle)*radius,y,z+Math.cos(angle)*radius];
    });
  }
  const join = (target,lower,upper,color) => {
    for(let i=0; i<lower.length; i++) {
      const j=(i+1)%lower.length;
      target.face([lower[i],lower[j],upper[j],upper[i]],color);
    }
  };

  // Mechanical floors with recessed luminous seams. The underside matters
  // as much as the roof on a street-level camera.
  function belt(x,y,z,w,d,depth,bevel,accent) {
    if(Math.max(Math.abs(x),Math.abs(z))<=96)facade.belts.push({x,y,z,w,d,h:depth+(accent?.17:0)});
    const a = outline(x,z,y,w,d,bevel);
    const b = outline(x,z,y+depth,w,d,bevel);
    metal.face([...a].reverse(),soot);
    join(metal,a,b,slate);
    if (accent) {
      const c = outline(x,z,y+depth+.17,w,d,bevel);
      join(strip,b,c,ink(accent).multiplyScalar(1.65));
      metal.face(c,zinc);
    } else metal.face(b,zinc);
  }

  function mast(x,y,z,h) {
    box(x,y+h*.16,z,1.9,h*.32,1.9,0x3b4651);
    box(x,y+h*.54,z,.82,h*.52,.82,0x233141);
    box(x,y+h*.85,z,.2,h*.3,.2,0x8192a2);
    glow(x,y+h*.79,z,.84,.36,.84,0xff3b27,2.1);
    lamp(x,y+h+.16,z);
    if (h>28) {
      for(const side of [-1,1])
        beam(x,y+h*.58,z,x+side*3.8,y,z+side*2.1,.12,0x5c6d79);
      for (const t of [.38,.56,.62]) box(x,y+h*t,z,2.7,.19,1.4,0x697888);
    }
    if(Math.abs(x)<175 && Math.abs(z)<240 && h>14) {
      for(let i=0;i<3;i++) {
        const a=i*Math.PI*2/3,dx=Math.cos(a),dz=Math.sin(a);
        beam(x+dx*2.3,y,z+dz*2.3,x+dx*.39,y+h*.62,z+dz*.39,.22,0x687489);
        box(x+dx*1.75,y+1.75,z+dz*1.75,.95,3.5,.95,0x738694);
        box(x+dx*1.08,y+h*.44,z+dz*1.08,.84,h*.14,.41,0x93a1ab,-a);
      }
      for(const k of [.21,.34,.53]) {
        const r=2.35-k*2.2;
        const lip=ring(x,y+h*k,z,r,8);
        metal.face(lip,zinc);
        join(metal,ring(x,y+h*k-.48,z,r,8),lip,slate);
      }
      glow(x+.43,y+h*.47,z,.08,h*.26,.21,0xff7443,1.7);
    }
  }

  function helipad(x,y,z) {
    const lower = ring(x,y,z,11), upper=ring(x,y+.74,z,11);
    join(metal,lower,upper,soot);
    metal.face(upper, slate);
    join(strip,ring(x,y+.74,z,11),ring(x,y+.92,z,11),ink(0x75cfe0));
    join(strip,ring(x,y+.84,z,8.7),ring(x,y+.84,z,8.34),ink(0xffcf8c));
    const marking = (cx,cz,w,d) => strip.face(outline(cx, z+cz,y+.84,w,d),ink(0xc2e6f8));
    marking(x-2.35,0,1.22,9);
    marking(x+2.35,0,1.22,9);
    marking(x,0,3.5,1.15);
    const nearby=Math.abs(x)<175&&Math.abs(z)<232;
    for(let i=0;i<24;i++) {
      const p=upper[i];
      if(i%4===0) lamp(p[0],p[1]+.38,p[2]);
      if(!nearby) continue;
      const a=i*Math.PI/12;
      const px=x+Math.sin(a)*9.95, pz=z+Math.cos(a)*9.95;
      glow(px,y+.84,pz,i%3===0?1.85:.75,.09,.21,i%3===0 ? 0xffbe69 : 0x8bd5e9,1.53,a);
      if(i%3===0) {
        box(p[0],y+.92,p[2],.31,.61,.31,0x394e60);
        glow(p[0],y+1.29,p[2],.3,.16,.3,0xff4241,2.6);
      }
    }
    if(nearby) {
      coolingBank(x+6,y,z-12.5);
      for(const v of [-1,1]) {
        box(x+13,y+.9,z+v*8,2.46,1.8,7.14,0x46586b);
        for(let j=0;j<3;j++)box(x+12.1+j*.81,y+1.98,z+v*8,.45,.3,6.45,0x1c2c38);
        glow(x+13,y+.16,z+v*3.39,2.8,.12,.19,0xff9e53,1.29);
      }
    }
  }

  function observationDeck(x,y,z,accent) {
    const lower = ring(x,y-1,z,10), lip=ring(x,y+3,z,18.7);
    const deck = ring(x,y+3.6,z,18.7), frame = ring(x,y+6.7,z,18.7);
    join(metal,lower,lip,soot);
    join(strip,lip,deck,ink(accent).multiplyScalar(2.2));
    join(metal,deck,frame,soot);
    if(Math.abs(x)<180&&Math.abs(z)<180) {
      const sill=ring(x,y+4.15,z,18.73), lintel=ring(x,y+6.1,z,18.73);
      for(let i=0;i<24;i++) {
        const j=(i+1)%24;
        walls[3].face([sill[i],sill[j],lintel[j],lintel[i]],ink(0xffe3bc),[i*.25,.31,(i+1)*.25,.31,(i+1)*.25,.33,i*.25,.33]);
        beam(...deck[i],...frame[i],.28,0x77879b);
      }
    }
    join(strip,frame,ring(x,y+6.92,z,18.7),ink(0xfbd5b5));
    metal.face(ring(x,y+6.92,z,18.7),slate);
    for(let i=0;i<24;i+=2) {
      beam(...lower[i],...lip[i],.43,0x68798b);
      if(i%6===0) lamp(...frame[i]);
    }
  }

  function coolingBank(x,y,z) {
    box(x,y+.62,z,10,1.24,5.4,0x354655);
    for(const j of [-2.35,2.35]) {
      const a = ring(x+j,y+1.24,z,2.2,10), b = ring(x+j,y+2.05,z,2.2,10);
      join(metal,a,b,zinc);
      metal.face(b,soot);
      join(metal,ring(x+j,y+2.1,z,1.92,10),ring(x+j,y+2.1,z,1.62,10),zinc);
      for(let k=0;k<5;k++) {
        const a = b[k], c = b[k+5];
        const dx = (c[2]-a[2])*.025, dz = (a[0]-c[0])*.025;
        metal.face([a,c,[c[0]+dx,y+2.08,c[2]+dz],[a[0]+dx,y+2.08,a[2]+dz]],zinc);
      }
    }
  }

  function parapet(x,y,z,w,d,accent) {
    // The edge rail and its inset service stripe follow the four roof sides.
    for(let i=0;i<4;i++){
      const a=Math.PI*.5*i,nx=Math.sin(a),nz=Math.cos(a);
      const span=(i%2 ? d : w),depth=(i%2 ? w : d)*.5-.3;
      const at=(u,h,v)=>[x+u*nz+v*nx,y+h,z-u*nx+v*nz];
      box(...at(0,.39,depth),span-(i%2?.94:.26),.81,.34,0x384959,a);
      box(...at(0,.87,depth),span-(i%2?1.02:.18),.17,.42,0x768896,a);
      for(const side of [-1,1]) {
        glow(...at(side*span*.333,.76,depth+.18),span*.21,.09,.14,accent,1.8,a);
        if(i%2===0)box(...at(side*(span*.5-.3),.72,depth),.84,1.43,.84,0x324351,a);
      }
    }
  }

  // A series of small maintenance galleries, cabinets, warning lamps and
  // triangular wall brackets on the corners around the main junction.
  function cornerGalleries(x,z,accent) {
    for(const axis of [0,1]) {
      const side=axis ? -Math.sign(x) : -Math.sign(z);
      const face=axis ? side*Math.PI/2 : (side<0 ? Math.PI : 0);
      const facing=axis ? -Math.sign(z) : -Math.sign(x);
      const center=facing*13.67;
      const at=(u,y,v)=>axis ? [x+side*v,y,z+center+u] : [x+center+u,y,z+side*v];
      for(const s of [-1,1]){
        box(...at(s*1.45,50.4,16.18),.3,82,.43,0x506275,face);
        box(...at(s*1.17,50.4,16.15),.16,82,.32,0x263842,face);
      }
      for(const y of [11.2,18.4,30.6,43.1,62.7,84.5]) {
        if(!axis&&x===-32&&z===-32&&y<48)continue;
        box(...at(0,y,16.85),3.92,.36,1.83,0x45576a,face);
        box(...at(0,y+1.18,17.71),3.94,.09,.12,0x8a9ba9,face);
        box(...at(0,y+.76,17.71),3.84,.065,.1,0x738598,face);
        for(const s of [-1,1]) {
          beam(...at(s*1.39,y-1.44,16),...at(s*1.39,y-.15,17.62),.2,0x41556a);
          box(...at(s*1.83,y+.68,17.71),.11,1.13,.14,0x5b7483,face);
        }
        box(...at(.47,y+1.24,16.61),1.82,2.18,1.11,0x536371,face);
        box(...at(.47,y+1.38,17.19),1.62,1.56,.11,0x15212e,face);
        for(let j=0;j<5;j++)
          box(...at(.47,y+.76+j*.29,17.26),1.56,.093,.13,0x82959f,face);
        glow(...at(-.66,y-.13,17.8),1.63,.103,.089,y<26?0xffc37b:accent,1.94,face);
        glow(...at(-.18,y+2.08,17.29),.17,.082,.074,0xff4a24,3,face);
      }
    }
  }

  function facadeDetails(x,z,top,style,accent,near,media,width,depth) {
    const first = media ? 84 : 9;
    const h = top-first;
    const upright = style===2 ? 1.45 : .68;
    const sides = [-1,1];
    for(const sx of sides) for (const sz of sides) {
      box(x+sx*(width*.5-.18),first+h*.5,z+sz*(depth*.5-.18),upright,h,upright,0x30404e);
      if (rand()<.34) {
        const middle = first + h*.63;
        glow(x+sx*(width*.5-.16+upright*.5),middle,z+sz*(depth*.5-.18),.09,h*.63,.18,accent,1.85);
      }
    }
    const start = first + 14 + rand()*12;
    const pitch = style===1 ? 25 : 41;
    for(let y=start; y<top-4; y+=pitch) {
      const lip=[1.6,2.1,.75,1.84][style];
      belt(x,y,z,width+lip,depth+lip,style===1?.95:1.63,.71,rand()<.28 ? accent : null);
    }
    if(!near) return;
    // Ribbed service shafts and rows of habitable projecting terraces,
    // concentrated on the façades overlooking the central avenues.
    for(const axis of [0,1]) {
      const sign = axis===0 ? -Math.sign(z) : -Math.sign(x);
      const at = (offset,y,depth,w,h,d,color,lum=0) => {
        const px = x+(axis ? sign*depth : offset), pz = z+(axis ? offset : sign*depth);
        if(lum) glow(px,y,pz,axis?d:w,h,axis?w:d,color,lum);
        else box(px,y,pz,axis?d:w,h,axis?w:d,color);
      };
      const center = pick([-1,1]) * (7+rand()*6);
      at(center,first+h*.5,16.29,2,h,.82,0x253844);
      for(const i of [-1,0,1])
        at(center+i*.68,first+h*.5,16.71,.18,h-.24,.21,0x607180);
      for(let y=first+7;y<top-1;y+=21.3) {
        at(center,y,16.7,2.62,.36,.65,0x526677);
        if(rand()<.46) at(center,y+.35,16.83,1.2,.2,.1,accent,2.1);
      }
      for(let y=first+4; y<Math.min(164,top-12); y+=32+rand()*12) {
        const dy = floorHeights[style];
        const width = 6.8+rand()*6;
        const local = -center*.66;
        for(let j=0;j<3;j++) {
          const cy = y+dy*j;
          at(local,cy,16.7,width,.35,1.74,0x344251);
          at(local,cy+.65,17.48,width,.87,.12,0x253747);
          at(local,cy+1.18,17.48,width,.095,.16,0x738899);
          if(rand()<.34) at(local,cy-.17,17.34,width*.88,.09,.12,pick([accent,0xffd5a8]),1.36);
        }
        for (const i of [-1,1])
          at(local+i*(width/2-.08),y+dy,17.5,.15,dy*2.42,.21,0x637589);
      }
    }
  }

  const sites=[],anchors=transitAnchors(walkAnchors);
  const kit={walls,metal,strip,box,glow,beam,lamp,obstacle,mast,helipad,coolingBank,observationDeck};
  for(let i=-8;i<8;i++)for(let j=-8;j<8;j++) {
    if ((i===1||i===2)&&(j===-1||j===-2))continue;
    const gx=i*64+32,gz=j*64+32;
    sites.push(buildingPlan(gx,gz,anchors.get(gx+','+gz)));
  }
  sites.sort((a,b)=>Math.hypot(a.gx,a.gz)-Math.hypot(b.gx,b.gz));
  for(const p of sites) {
    const {x,z,w,d,gx,gz,baseHeight:h,style,core}=p;
    rand=districtRandom(gx,gz,690047);
    const accent=p.accent=pick(accents);
    const media=Math.abs(gx)===32&&gz===-32 || gx===32&&gz===32;
    shell(x,z,8,h,w,d,style,core?0:.61);
    // Only the inset opaque center of a straight, closed tower shaft.
    if(h>24&&w>8&&d>8)scene.userData.occluders.push(new THREE.Box3(
      new THREE.Vector3(x-w*.34,10,z-d*.34),new THREE.Vector3(x+w*.34,h-2,z+d*.34)));
    facadeDetails(x,z,h,style,accent,core,media,w,d);
    if(Math.abs(gx)===32&&gz>=-96&&gz<=32)cornerGalleries(gx,gz,accent);
    belt(x,h-.74,z,w+.81,d+.81,.74,core?0:.71,rand()<.42?accent:null);
    if(core)parapet(x,h,z,w+.68,d+.68,accent);
    if(p.kind===9) {
      const y=h+.16,shoulder=y+22,slope=52;
      const roof = shell(x,z,y,shoulder,29,30,style,0,slope);
      for(let k=0;k<4;k++) {
        beam(...roof[k],...roof[(k+1)%4],.65,accent,1.68);
      }
      for(let dx=-12;dx<14;dx+=4.8) {
        const height = shoulder + slope*(.5+dx/29);
        beam(x+dx,y,z+15.13,x+dx,height,z+15.13,.57,0x596976);
        beam(x+dx,height+.2,z-15,x+dx,height+.2,z+15,.22,0x435662);
      }
      {
        for(const dz of [-14,-7,0,7,14]){
          beam(x-14.5,shoulder+.6,z+dz,x+14.5,shoulder+slope+.6,z+dz,.48,0x657283);
          beam(x+14.7,y,z+dz,x+14.7,shoulder+slope,z+dz,.48,0x7688a2);
        }
        for(const s of [-1,1]){
          beam(x+15,y,z+s*14.9,x+15,shoulder+slope,z+s*14.9,.23,accent,2);
          beam(x-13.5,y+1,z+s*15.4,x+12,shoulder,z+s*15.4,.95,0x5b6f7d);
          beam(x-12,shoulder,z+s*15.4,x+12,y+1,z+s*15.4,.72,0x495f71);
        }
      }
      mast(x+13,shoulder+slope-3,z-4,21);
    }
    towerVolumes(p,kit);
  }
  groupedBuildings(sites,kit);

  // Beyond the navigable district the mountain of glass breaks into offset
  // groups of high-rise estates and isolated shafts at the waterline.
  rand=districtRandom(0,0,87136);
  for(let i=-12; i<12; i++) for(let j=-12; j<12; j++) {
    if(i>=-8 && i<8 && j>=-8 && j<8) continue;
    const x = i*71+35 + rand()*37-18, z = j*71+35 + rand()*37-18;
    const top=52+rand()*239+41*Math.sin(.023*x+.011*z);
    shell(x,z,-1,top,18+rand()*44,16+rand()*44,Math.floor(rand()*4),1+rand()*4,rand()*21,.67+rand()*.33);
    if(rand()<.37) {
      shell(x,z,top,top+33,20,20,2);
      lamp(x,top+34,z);
    }
  }
  const lod=highriseDetails(scene,sites.filter(site=>site.core),walls,metal,strip,obstacle);
  walls.forEach((group,i) => group.add(scene,curtainWall(i,rand),'Envelope / '+i));
  metal.add(scene,roofMetal(),'Roof decks and mechanical floors');
  strip.add(scene,new THREE.MeshBasicMaterial({vertexColors:true}),'Terrace lighting');
  const beacons=warningLights(scene,lights,phases);
  return (t,camera)=>{beacons(t);lod(camera)};
}

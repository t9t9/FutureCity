// Bake a static 3-D field in two dispatches. Distances are expressed in cells.
// RGB stores sqrt(energy / 4), alpha stores hemispherical sky access.
struct Lamp { center:vec4f, energy:vec4f }
@group(0) @binding(0) var<storage, read> geometry:array<u32>;
@group(0) @binding(1) var<storage, read> lamps:array<Lamp>;
@group(0) @binding(2) var<storage, read> table:array<u32>;
@group(0) @binding(3) var<storage, read_write> outgoing:array<u32>;
@group(0) @binding(4) var<storage, read_write> probes:array<u32>;
override W:u32;
override H:u32;
override D:u32;
override RAYS:u32;

fn linear(p:vec3u)->u32 { return p.x+W*(p.y+H*p.z); }
fn outside(v:vec3f)->bool {
  return any(v<vec3f(0.0)) || any(v>=vec3f(f32(W),f32(H),f32(D)));
}
fn through(a:vec3f, delta:vec3f, distance:f32)->f32 {
  // Leave half a cell of clearance at the light itself.
  let step=delta/max(distance,0.001);
  for(var j=1.16; j<distance-0.93; j+=0.88){
    let v=a+step*j;
    if(outside(v)){break;}
    if(geometry[linear(vec3u(v))]!=0u){return 0.028;}
  }
  return 1.0;
}

@compute @workgroup_size(8,4,4)
fn lightSurfaces(@builtin(global_invocation_id) p:vec3u){
  if(any(p>=vec3u(W,H,D))){return;}
  let i=linear(p);
  let bits=geometry[i];
  if(bits==0u){outgoing[i]=0u;return;}
  let rgba=unpack4x8unorm(bits);
  if(rgba.a>0.5){outgoing[i]=bits;return;}
  let b=p/vec3u(8,4,8);
  let cell=b.x+(W+7u)/8u*(b.y+(H+3u)/4u*b.z);
  let center=vec3f(p)+0.5;
  var incident=vec3f(0.);
  for(var j=table[cell];j<table[cell+1u];j++){
    let lamp=lamps[table[j]];
    let delta=lamp.center.xyz-center;
    let d2=dot(delta,delta);
    let f=1.-d2/(lamp.center.w*lamp.center.w);
    if(f>0.){
      incident+=lamp.energy.rgb*(f*f*through(center,delta,sqrt(d2))/(0.72+d2*lamp.energy.w));
    }
  }
  let reflected=rgba.rgb*rgba.rgb*incident;
  outgoing[i]=pack4x8unorm(vec4f(sqrt(reflected*.25),1.));
}

@compute @workgroup_size(8,4,4)
fn traceProbes(@builtin(global_invocation_id) p:vec3u){
  if(any(p>=vec3u(W,H,D))){return;}
  let idx=linear(p);
  let center=vec3f(p)+0.5;
  var radiance=vec3f(0.);
  var visibility=0.;
  // A constant Fibonacci sphere gives adjacent probes correlated directions.
  // No per-frame random seeds, accumulation or temporal shimmer.
  for(var k=0u;k<RAYS;k++){
    let y=(f32(k)+.5)*2./f32(RAYS)-1.;
    let radius=sqrt(max(0.,1.-y*y));
    let phi=f32(k)*2.39996323;
    let dir=vec3f(radius*cos(phi),y,radius*sin(phi));
    let weight=max(y,0.);
    var sky=1.;
    var t=.83;
    for(var j=0u;j<21u;j++){
      let v=center+dir*t;
      if(outside(v)){break;}
      let value=outgoing[linear(vec3u(v))];
      if(value!=0u){
        let rgb=unpack4x8unorm(value).rgb;
        radiance+=4.*rgb*rgb/(1.+.019*t*t);
        sky=.17*smoothstep(3.,29.,t);
        break;
      }
      t+=max(.9,t*.21);
    }
    visibility+=sky*weight;
  }
  let avg=radiance/f32(RAYS);
  probes[idx]=pack4x8unorm(vec4f(sqrt(max(avg*.25,vec3f(0.))),visibility*4./f32(RAYS)));
}

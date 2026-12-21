import {bakeVolume} from '../../Engine/Render/web/volume.mjs';
import {traceField,diffuseField} from '../../Engine/Render/web/radiance.mjs';
import {materialGrid,combineProbes} from '../../Engine/Render/web/transport-grid.mjs';
import kernel from '../../Engine/Render/web/radiance.wgsl';
import * as T from 'three';
// Low-frequency light spill from baked signs. A single trilinear lookup per
// fragment also illuminates moving vehicles and people without extra draw calls.
export function lightVolume(mobile=false){
  const dims=[96,40,96],scale=mobile?1:2;
  const [nx,ny,nz]=dims.map(n=>n*scale);
  const lights=[];
  let data;
  function paint(x,y,z,color,radius,power){
    x=(x+193)*scale/4-.5;y=(y+1)*scale/4-.5;z=(z+193)*scale/4-.5;radius*=scale/4;
    const c=new T.Color(color),energy=power*255;
    if(radius>0&&x+radius>=0&&y+radius>=0&&z+radius>=0&&x-radius<nx&&y-radius<ny&&z-radius<nz)
      lights.push(x,y,z,radius,c.r*energy,c.g*energy,c.b*energy,0);
  }
  function raster(x,y,z,radius,r,g,b){
    for(let k=Math.max(0,Math.floor(z-radius));k<=Math.min(nz-1,z+radius);k++)
      for(let j=Math.max(0,Math.floor(y-radius));j<=Math.min(ny-1,y+radius);j++)
        for(let i=Math.max(0,Math.floor(x-radius));i<=Math.min(nx-1,x+radius);i++){
          const falloff=1-((i-x)**2+(j-y)**2+(k-z)**2)/(radius*radius);
          if(falloff<=0)continue;
          const light=falloff**3,at=(i+nx*(j+ny*k))*4;
          data[at]=Math.min(255,data[at]+light*r);
          data[at+1]=Math.min(255,data[at+1]+light*g);
          data[at+2]=Math.min(255,data[at+2]+light*b);
        }
  }
  async function finish(scene,boxes=[]){
    const backend=scene.userData.backend;
    const lamps=new Float32Array(lights);
    for(let i=0;i<lamps.length;i+=8){
      for(let k=0;k<3;k++){
        lamps[i+k]=(lamps[i+k]+.5)/scale;
        lamps[i+k+4]/=255;
      }
      lamps[i+3]/=scale;lamps[i+7]=.38;
    }
    const field=materialGrid(dims,[-193,-1,-193],4,boxes,lamps);
    const transport=scene.userData.transport={bytes:nx*ny*nz*4,lamps:lamps.length/8,boxes:boxes.length/6};
    const rays=mobile?12:32;
    data=await backend.execute({
      async webgpu(device){
        const result=await bakeVolume(device,new Float32Array(lights),nx,ny,nz);
        scene.userData.bake='WebGPU';
        return result;
      },
      webgl2(){
        scene.userData.bake='CPU';
        data=new Uint8Array(nx*ny*nz*4);
        for(let i=0;i<lights.length;i+=8)raster(...lights.slice(i,i+7));
        return data;
      }
    });
    lights.length=0;
    const bounce=await backend.execute({
      async webgpu(device){
        const probes=await traceField(device,kernel,field,lamps,dims,rays);
        transport.source='WebGPU';transport.rays=rays;
        return probes;
      },
      webgl2(){
        transport.source='CPU';transport.rays=0;
        return diffuseField(field,dims);
      }
    });
    combineProbes(data,bounce,dims,scale);
    const tex=new T.Data3DTexture(data,nx,ny,nz);
    scene.userData.illumination=tex;
    tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
    const done=new Set();
    scene.traverse(o=>{
      const mat=o.material;
      if(!mat?.isMeshStandardMaterial||done.has(mat))return;
      done.add(mat);
      const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
      mat.customProgramCacheKey=()=>key+' litVolume1';
      mat.onBeforeCompile=(shader,renderer)=>{
        prior.call(mat,shader,renderer);
        shader.vertexShader='varying vec3 bouncePosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          vec4 coord4=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            coord4=instanceMatrix*coord4;
          #endif
          bouncePosition=(modelMatrix*coord4).xyz;
        `);
        shader.fragmentShader='uniform highp sampler3D volume; varying vec3 bouncePosition;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 localLight=(bouncePosition+vec3(193.,1.,193.))/vec3(384.,160.,384.);
          vec4 cityField=texture(volume,localLight);
          vec3 bleed=cityField.rgb;
          vec3 fade=smoothstep(vec3(.0),vec3(.064),1.-abs(localLight*2.-1.));
          float edge=fade.x*fade.z*(1.-smoothstep(.87,1.,localLight.y));
          vec3 keyLight=bleed*(.016+sqrt(max(vec3(.0),diffuseColor.rgb))*.36);
          // Shade ambient light under decks without dimming neon or headlights.
          outgoingLight+=edge*(keyLight-.39*(1.-cityField.a)*reflectedLight.indirectDiffuse);
          #include <opaque_fragment>
        `);
        shader.uniforms.volume={value:tex};
      };
    });
  }
  return {paint,finish};
}

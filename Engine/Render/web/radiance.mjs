import {clusters} from './volume.mjs'

// The WGSL kernel receives material bytes, not renderer or scene references.
// RGBA = sqrt(albedo) / occupancy, or sqrt(emission / 4) / 255 for luminous surfaces.
export async function traceField(device,code,materials,lamps,dims,rays=32){
  const [W,H,D]=dims,bytes=W*H*D*4
  if(bytes!==materials.byteLength||!lamps.length||lamps.length%8||rays<1)throw Error('Invalid radiance inputs')
  const table=clusters(lamps,W,H,D)
  if(device.limits.maxStorageBuffersPerShaderStage<5||
     Math.max(bytes,lamps.byteLength,table.byteLength)>device.limits.maxStorageBufferBindingSize)
    throw Error('Light field exceeds device limits')
  const storage=GPUBufferUsage.STORAGE,allocations=[]
  function create(usage,data=null){
    const buffer=device.createBuffer({size:data?.byteLength??bytes,usage,mappedAtCreation:!!data})
    allocations.push(buffer)
    if(data){
      new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength))
      buffer.unmap()
    }
    return buffer
  }
  device.pushErrorScope('validation')
  try{
    const module=device.createShaderModule({code,label:'Static surface light transport'})
    const types=['read-only-storage','read-only-storage','read-only-storage','storage','storage']
    const layout=device.createBindGroupLayout({entries:types.map((type,binding)=>({
      binding,visibility:GPUShaderStage.COMPUTE,buffer:{type}
    }))})
    const bindLayout=device.createPipelineLayout({bindGroupLayouts:[layout]})
    const passes=await Promise.all(['lightSurfaces','traceProbes'].map(entryPoint=>
      device.createComputePipelineAsync({layout:bindLayout,compute:{module,entryPoint,constants:{W,H,D,RAYS:rays}}})))
    const output=create(storage|GPUBufferUsage.COPY_SRC)
    const stage=create(GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ)
    const buffers=[create(storage,materials),create(storage,lamps),create(storage,table),create(storage),output]
    const bindings=device.createBindGroup({layout,entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))})
    const cmd=device.createCommandEncoder()
    for(const pipeline of passes){
      const pass=cmd.beginComputePass()
      pass.setPipeline(pipeline);pass.setBindGroup(0,bindings)
      pass.dispatchWorkgroups(Math.ceil(W/8),Math.ceil(H/4),Math.ceil(D/4))
      pass.end()
    }
    cmd.copyBufferToBuffer(output,0,stage,0,bytes)
    device.queue.submit([cmd.finish()])
    await stage.mapAsync(GPUMapMode.READ)
    const result=new Uint8Array(stage.getMappedRange()).slice()
    stage.unmap()
    return result
  }finally{
    allocations.forEach(b=>b.destroy())
    const error=await device.popErrorScope()
    if(error)throw Error(error.message)
  }
}

// CPU fallback. Diffuse sky irradiance downwards, and scatter emissive
// surfaces to their neighbours with successive separable filters.
export function diffuseField(materials,[w,h,d]){
  const grid=new Uint8Array(materials.length),stride=w*h*4
  if(![w,h,d].every(n=>Number.isInteger(n)&&n>0)||grid.length!==stride*d)throw Error('Invalid light grid length')
  for(let y=h-1;y>=0;y--)for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    const i=stride*z+4*(x+w*y),above=i+4*w+3
    const sky=y===h-1||x===0||x===w-1||z===0||z===d-1?255:
      (4*grid[above]+grid[above+4]+grid[above-4]+grid[above-stride]+grid[above+stride]+4)>>3
    grid[i+3]=materials[i+3]?sky*.24:sky
    if(materials[i+3]===255)for(let j=0;j<3;j++)grid[i+j]=materials[i+j]
  }
  const tmp=new Uint8Array(grid.length)
  let src=grid,dst=tmp
  // Clamp each filter to its own row, column or slice. Linear offsets
  // alone would send the last lamp of one street to the next row.
  for(const radius of [1,2])for(const [step,count] of [[4,w],[4*w,h],[stride,d]]){
    const block=step*count
    for(let start=0;start<grid.length;start+=block){
      for(let j=0;j<count;j++){
        const offset=start+j*step,low=Math.min(radius,j)*step,high=Math.min(radius,count-j-1)*step
        for(let i=offset;i<offset+step;i+=4){
          for(let c=i;c<i+3;c++)dst[c]=(2*src[c]+src[c-low]+src[c+high]+2)>>2
        }
      }
    }
    ;[src,dst]=[dst,src]
  }
  return grid
}

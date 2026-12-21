import * as T from 'three';
import hero from '../Models/Vehicles/Veloce.bin';
import nearby from '../Models/Vehicles/VeloceTraffic.bin';
import wheel from '../Models/Vehicles/SaloonWheel.bin';

// Packed Blender surface data. Positions resolve 0.1 mm, retaining shut lines,
// etched lamps and brake ducts. Axle indexes are baked by the authoring file.
export function veloce(detail){
  return unpack(detail===2?hero:nearby);
}

function unpack(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(0)!==0x56475431)throw new Error('Invalid Veloce mesh');
  let offset=4;
  const u32=()=>{offset+=4;return view.getUint32(offset-4,true)};
  const materials=[];
  const count=u32();
  for(let i=0;i<count;i++,offset+=8){
    const color=new T.Color(view.getUint32(offset)>>>8);
    materials.push([color.r,color.g,color.b,bytes[offset+3],view.getFloat32(offset+4,true)]);
  }
  function surface(){
    const n=u32(),k=u32(),g=new T.BufferGeometry();
    const xyz=new Float32Array(n*3),normals=new Int8Array(n*3),rgb=new Float32Array(n*3);
    const trim=new Float32Array(n*3),coat=new Uint8Array(n),uv=new Uint8Array(n*2);
    for(let i=0;i<n;i++,offset+=14){
      const [r,g,b,kind,light]=materials[bytes[offset+9]];
      const j=i*3;
      xyz[j]=view.getInt16(offset,true)*.0001;xyz[j+1]=view.getInt16(offset+2,true)*.0001;xyz[j+2]=view.getInt16(offset+4,true)*.0001;
      normals[j]=view.getInt8(offset+6);normals[j+1]=view.getInt8(offset+7);normals[j+2]=view.getInt8(offset+8);
      rgb[j]=r;rgb[j+1]=g;rgb[j+2]=b;
      trim[j]=Number(kind===1);trim[j+1]=light;
      const axle=view.getInt8(offset+10);
      trim[j+2]=axle<0?-1.427:axle>0?1.428:0;
      coat[i]=kind;uv[i*2]=bytes[offset+12];uv[i*2+1]=bytes[offset+13];
    }
    const index=n<65536?new Uint16Array(k):new Uint32Array(k);
    new Uint8Array(index.buffer).set(bytes.subarray(offset,offset+index.byteLength));offset+=index.byteLength;
    g.setIndex(new T.BufferAttribute(index,1));
    g.setAttribute('position',new T.BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.setAttribute('coating',new T.BufferAttribute(coat,1));
    g.setAttribute('trim',new T.BufferAttribute(trim,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
    return g;
  }
  const body=surface();body.userData.glass=surface();
  if(offset!==bytes.length)throw new Error('Unexpected Veloce data length');
  return body;
}

// Share a complete Blender wheel corner across the four stations of the
// narrower saloon. Preserve winding, stationary calipers and rotating discs.
export function addSaloonWheels(m){
  const g=unpack(wheel);
  const {position,trim,color,coating}=g.attributes;
  for(const s of [-1,1])for(const z of [-1.384,1.361]){
    const groups=new Map();
    for(let j=0;j<g.index.count;j+=3){
      const a=g.index.getX(j),key=coating.getX(a)+','+color.getX(a)+','+trim.getZ(a);
      if(!groups.has(key))groups.set(key,{indices:[],xyz:[],lut:new Map(),a});
      const {indices,xyz,lut}=groups.get(key);
      for(const k of s>0?[0,1,2]:[0,2,1]){
        const v=g.index.getX(j+k);
        if(!lut.has(v)){
          lut.set(v,xyz.length/3);
          xyz.push(s*(position.getX(v)-.084),position.getY(v),z+position.getZ(v)+1.427);
        }
        indices.push(lut.get(v));
      }
    }
    for(const {xyz,indices,a} of groups.values()){
      const tint=new T.Color().fromBufferAttribute(color,a);
      m.joint(trim.getZ(a)?z:0);
      m.mesh(xyz,indices,[tint.getHex(),trim.getY(a),0,coating.getX(a)]);
    }
  }
  m.joint(0);
}

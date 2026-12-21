import {unpack} from './instances.mjs';
self.onmessage=({data:{id,records,lod}})=>{
  const result=unpack(records,lod);
  self.postMessage({id,result},[result.matrices.buffer,result.colors.buffer]);
};

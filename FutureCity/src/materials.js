import * as T from 'three';
import roadImage from '../Materials/wet-Diffuse.webp';
import roadBumps from '../Materials/wet-nor_gl.webp';
import roadARM from '../Materials/wet-arm.webp';
import precast from '../Materials/concrete-Diffuse.jpg';
import blockNormal from '../Materials/concrete-nor_gl.jpg';
import blockARM from '../Materials/concrete-arm.jpg';

import {streamedMap} from '../../Engine/Render/web/textures.mjs';
const pages=[];
function load(url,color=false,repeat=1) {
  const map=new T.Texture();
  if(color)map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  map.repeat.set(repeat,repeat);
  pages.push(streamedMap(map,url));
  return map;
}
export const asphalt={color:load(roadImage,true),normal:load(roadBumps,false,812),arm:load(roadARM)};
export const concrete={color:load(precast,true),normal:load(blockNormal),arm:load(blockARM)};
export async function loadMaps(size){
  await Promise.all(pages.map(page=>page.resize(size)));
  return pages.reduce((n,page)=>n+page.bytes,0);
}

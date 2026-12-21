import {paintAtlas} from './signCards.js';
self.onmessage=({data:{labels,limit}})=>{
  try{
    const bitmap=paintAtlas(labels,limit,true);
    self.postMessage(bitmap,[bitmap]);
  }catch{self.postMessage(null)}
};

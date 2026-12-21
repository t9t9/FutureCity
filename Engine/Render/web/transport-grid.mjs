// Sparse city inputs, dense low-frequency probes. Boxes are in world metres,
// lamps are [x,y,z,radius,linear R,G,B,attenuation] in cell units.
export function materialGrid([w,h,d], origin, pitch, boxes, lamps){
  if(![w,h,d].every(n=>Number.isInteger(n)&&n>0)||!(pitch>0)||boxes.length%6||lamps.length%8)
    throw Error('Invalid transport grid');
  const map=new Uint8Array(w*h*d*4);
  const encode=v=>Math.round(255*Math.sqrt(Math.min(1,Math.max(v,0))));
  const fill=(x,y,z,r,g,b,a)=>{
    const i=4*(x+w*(y+h*z));
    map[i]=r;map[i+1]=g;map[i+2]=b;map[i+3]=a;
  };
  // A dark diffuse base catches light from ground-level lamps.
  for(let z=0;z<d;z++)for(let x=0;x<w;x++)fill(x,0,z,76,79,86,1);
  for(let i=0;i<boxes.length;i+=6){
    const lo=[],hi=[];
    for(let k=0;k<3;k++){
      const a=(boxes[i+k]-origin[k])/pitch,b=(boxes[i+k+3]-origin[k])/pitch;
      lo[k]=Math.ceil(a-.5);hi[k]=Math.floor(b-.5);
      // A thin deck can straddle a cell boundary. Keep the nearest slice.
      if(k===1&&hi[k]<lo[k]&&b>a)lo[k]=hi[k]=Math.floor((a+b)*.5);
    }
    for(let z=Math.max(0,lo[2]);z<=Math.min(hi[2],d-1);z++)
      for(let y=Math.max(0,lo[1]);y<=Math.min(hi[1],h-1);y++)
        for(let x=Math.max(0,lo[0]);x<=Math.min(hi[0],w-1);x++)
          fill(x,y,z,104,111,125,1);
  }
  for(let i=0;i<lamps.length;i+=8){
    const x=Math.floor(lamps[i]),y=Math.floor(lamps[i+1]),z=Math.floor(lamps[i+2]);
    if(x<0||x>=w||y<0||y>=h||z<0||z>=d)continue;
    // Radiant occupancy is a fraction of a cell, even on large signs.
    const spread=Math.min(.48,lamps[i+3]*.105);
    fill(x,y,z,encode(lamps[i+4]*spread),encode(lamps[i+5]*spread),encode(lamps[i+6]*spread),255);
  }
  return map;
}

// Reuse the alpha channel of the direct-light volume for sky visibility.
// Combine in linear space before uploading, using one sampler even on mobile.
export function combineProbes(direct,probes,[w,h,d],scale){
  if(probes.length!==w*h*d*4||![1,2].includes(scale)||direct.length!==probes.length*scale**3)
    throw Error('Light field size mismatch');
  const width=w*scale,stride=width*h*scale;
  for(let z=0;z<d;z++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(x+w*(y+h*z)),sky=probes[i+3];
    const r=probes[i]**2/100,g=probes[i+1]**2/100,b=probes[i+2]**2/100;
    const first=(x+width*y+stride*z)*scale;
    for(let dz=0;dz<scale;dz++)for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){
      const j=4*(first+dx+width*dy+stride*dz);
      direct[j]=Math.min(255,direct[j]+r);
      direct[j+1]=Math.min(255,direct[j+1]+g);
      direct[j+2]=Math.min(255,direct[j+2]+b);
      direct[j+3]=sky;
    }
  }
  return direct;
}

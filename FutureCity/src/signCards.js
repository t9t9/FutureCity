const font='"Arial Black",Arial,sans-serif';
export function paintAtlas(labels,limit,offscreen=false){
  const n=Math.ceil(Math.sqrt(labels.size)), size=Math.max(1,Math.min(384,Math.floor(limit/n)));
  const sheet=offscreen?new OffscreenCanvas(n*size,n*size):document.createElement('canvas');
  sheet.width=sheet.height=n*size;
  const g=sheet.getContext('2d');
  // Transferred ImageBitmaps ignore WebGL's UNPACK_FLIP_Y setting.
  if(offscreen){g.translate(0,sheet.height);g.scale(1,-1)}
  let seed=630;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  let k=0;
  for(const l of labels.values()){
    const {text,color,vertical,style}=l;
    const x=k%n,y=Math.floor(k/n); k++;
    l.uv=[(x+.012)/n,1-(y+.988)/n,.976/n,.976/n];
    const ink='#'+color;
    const w=vertical?160:640,h=vertical?640:160;
    g.save();g.translate(x*size,y*size); g.scale(size/w,size/h);g.beginPath();g.rect(0,0,w,h);g.clip();
    g.fillStyle='#050c1b';g.fillRect(0,0,w,h);
    const filled=style===1;
    const family=Array.from(text).reduce((a,b)=>(a*19+b.codePointAt(0))%2039,0)%6;
    g.fillStyle=ink;g.globalAlpha=filled?.76:family===3?.17:.065;g.fillRect(4,4,w-8,h-8);g.globalAlpha=1;
    const glass=g.createLinearGradient(0,0,w*.4,h);
    glass.addColorStop(0,'#e3ebff35');glass.addColorStop(.19,'#ffffff03');
    glass.addColorStop(.53,'#050a1e43');glass.addColorStop(.97,'#131a2d36');
    g.fillStyle=glass;g.fillRect(0,0,w,h);
    const line=filled?'#f6fcff':ink;
    if(style!==2){
      g.lineWidth=3;g.strokeStyle=line;g.shadowColor=ink;g.shadowBlur=9;
      if(family<4){
        const radius=family===2?58:random()>.46?30:4;
        g.beginPath();g.roundRect(10,10,w-20,h-20,radius);g.stroke();
        g.lineWidth=1.6;g.beginPath();g.roundRect(17,17,w-34,h-34,Math.max(0,radius-7));g.stroke();
      }else if(family===4){
        g.fillStyle=ink;
        for(let u=10;u<640;u+=17)for(const v of [11,149]){
          g.fillRect(vertical?v:u,vertical?u:v,4,4);
        }
      }else{
        g.lineWidth=5;
        for(const s of [10,147]){
          g.beginPath();g.moveTo(vertical?s:15,vertical?15:s);g.lineTo(vertical?s:625,vertical?625:s);g.stroke();
        }
      }
    }
    g.fillStyle=line;g.textAlign='center';g.textBaseline='middle';
    g.shadowBlur=filled?1:10;g.shadowColor=ink;
    if(vertical){
      let chars=Array.from(text.replace(/ /g,'')),s=Math.min(112,500/chars.length);
      g.font=(family===2||family===5?'500 ':'800 ')+s+'px '+font;
      for(let a=0;a<chars.length;a++)g.fillText(chars[a],80,308+(a-(chars.length-1)/2)*Math.min(144,500/chars.length),126);
      g.font='bold 16px Arial'; g.fillText(['◈  '+String(k).padStart(3,'0')+'  ◈','OPEN LATE','CENTRAL','F C — 2 4','24 / 7','E A S T'][family],80,584);
      if(family%2){
        g.lineWidth=3;g.beginPath();g.arc(80,54,19,0,Math.PI*2);g.stroke();
        for(let a=-2;a<=2;a++)g.fillRect(63+Math.abs(a)*3,54+a*5,34-6*Math.abs(a),2);
      }else g.fillRect(40,47,80,3);
    }else{
      g.font='900 99px '+font;g.fillText(text,320,76,560); g.font='bold 13px Arial';
      g.fillText(['24 / 7   •   O P E N','N E O   /   M E T R O','F C   •   2 1 8 6','★    ★    ★'][k%4],320,134,500);
    }
    g.shadowBlur=0; g.fillStyle='rgba(1,4,9,.18)';for(let a=0;a<h;a+=5)g.fillRect(0,a,w,.9);
    g.fillStyle='#00081831';
    for(let i=128;i<640;i+=128)g.fillRect(vertical?0:i,vertical?i:0,vertical?w:1.5,vertical?1.5:h);
    for(const a of [8,w-12])for(const b of [7,h-11]){
      g.fillStyle='#111729';g.fillRect(a,b,5,5);g.fillStyle='#aebccc';g.fillRect(a,b,4,2);
    }
    g.restore();
  }
  return offscreen?sheet.transferToImageBitmap():sheet;
}

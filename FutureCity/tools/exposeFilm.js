// The build tool inserts this block only in the offline frame renderer.
app.quality(true);reflections.quality(true);
// The interactive Ultra mode caps the secondary street camera at Full HD.
// In the 4K print keep the mirror and primary camera at the same resolution.
if(screen.width>1920)scene.traverse(object=>{
  if(object.isReflector)object.getRenderTarget().setSize(screen.width,screen.height);
});
const frame=document.createElement('canvas'),filmContext=frame.getContext('2d',{alpha:false});
frame.width=screen.width;frame.height=screen.height;
window.take=(s,samples)=>{
  const w=frame.width,h=frame.height;
  for(let k=0;k<samples;k++){
    // Centre a 180-degree shutter on the frame, inside its own shot.
    const shot=playhead(camera,s+((k+.5)/samples-.5)/50);
    if(samples>1){
      const a=(k+.5)*Math.PI*2/samples+.87;
      camera.setViewOffset(w,h,.36*Math.sin(a),.36*Math.cos(a),w,h);
    }
    photograph(shot.time,1/(25*samples),shot);
    filmContext.globalAlpha=1/(k+1);
    filmContext.drawImage(screen,0,0);
    camera.clearViewOffset();
  }
  if(app.renderer.getContext().getError())throw Error('WebGL film error at '+s);
  return frame.toDataURL('image/jpeg',.975).split(',')[1];
};

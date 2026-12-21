import {roomMaps} from './interiors.js';

export function roomUniforms(kind){
  const {env,alternate,props}=roomMaps(kind);
  return {roomView:{value:env},roomAlternate:{value:alternate},roomLayers:{value:props}};
}

// Eye is expressed in the window's tangent basis, facing out. Sunken furniture
// planes are clipped against side walls before compositing, in far-to-near order.
export const roomShader=`
uniform samplerCube roomView, roomAlternate;
uniform sampler2D roomLayers;
float roomMip(vec2 coord){
  vec2 span=fwidth(coord);
  return clamp(log2(max(.001,512.*max(span.x,span.y)))-.56,0.,8.);
}
vec3 interiorBox(vec2 opening,vec3 eye,vec2 depthScale,float seed,float lod){
  vec2 q=clamp(opening,.005,.995);
  vec2 slope=-eye.xy/max(abs(eye.z),.005)*depthScale;
  float flip=step(.50,fract(seed*4.61));
  slope.x*=1.-2.*flip;q.x=mix(q.x,1.-q.x,flip);
  vec2 travel=mix(q,1.-q,step(vec2(0.),slope))/max(vec2(.00001),abs(slope));
  float last=clamp(min(travel.x,travel.y),0.,1.);
  vec3 hit=vec3(q+last*slope,last)*2.-1.;
  float type=fract(seed*21.312);
  vec3 room=type>.55?textureLod(roomAlternate,hit,lod).rgb:textureLod(roomView,hit,lod).rgb;
  float key=fract(seed*16.41);
  float rear=.62+.22*key,nearby=.2+.21*fract(seed*29.71);
  vec2 offset=vec2(step(.5,fract(seed*11.64)),step(.5,fract(seed*6.14)));
  float inset=min(.18,.0016*exp2(lod));
  if(last>rear&&type<.84){
    vec2 coord=clamp(q+rear*slope,inset,1.-inset);
    vec4 furniture=textureLod(roomLayers,.5*(coord+vec2(offset.x,1.)),lod).rgba;
    room=mix(room,furniture.rgb,furniture.a);
  }
  if(last>nearby&&fract(seed*45.33)>.23){
    vec2 coord=clamp(q+nearby*slope,inset,1.-inset);
    vec4 foreground=textureLod(roomLayers,.5*(coord+vec2(offset.y,0.)),lod).rgba;
    room=mix(room,foreground.rgb,foreground.a);
  }
  // Lintels and jambs occlude a little of the light behind the reveal.
  vec2 edge=min(opening,1.-opening);
  float reveal=smoothstep(.0,.065,min(edge.x,edge.y));
  room*=mix(.48,1.,reveal)*(.61+.39*smoothstep(.02,.39,last));
  return room;
}
`;

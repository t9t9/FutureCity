// Last Tram • 100 BPM • 32 bars. Credits and sources are in Audio/README.md.
// esbuild stores each Ogg Opus stream as bytes in the standalone game.
import street from '../Audio/street.ogg';
import sky from '../Audio/sky.ogg';
import rain from '../Audio/rain.ogg';
import market from '../Audio/market.ogg';
import drive from '../Audio/drive.ogg';
import idle from '../Audio/idle.ogg';
import bus from '../Audio/bus.ogg';
import turbine from '../Audio/turbine.ogg';
import spray from '../Audio/spray.ogg';
import peep from '../Audio/peep.ogg';
import honk from '../Audio/honk.ogg';
import double from '../Audio/double.ogg';

const recordings={street,sky,rain,market,drive,idle,bus,turbine,spray,peep,honk,double};
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>a+(b-a)*t;

export function createAudio(){
  const levels={music:.8,sfx:.8,ambience:.8,master:.9},channels={},clips={};
  const voices=new Map();
  const score={};
  let context,ready=false,muted=false,wet=true,layers,echo,wind;
  let lastTick=-1,nextHorn,previousHorn='',x0,y0,z0;
  const approach=(param,value,time=.05)=>param.setTargetAtTime(value,context.currentTime,time);
  function gain(value,to){
    const g=context.createGain();g.gain.value=value;g.connect(to);return g;
  }
  function filter(hz,to){
    const f=context.createBiquadFilter();
    f.frequency.value=hz;f.Q.value=-2;f.connect(to);return f;
  }
  function volume(channel,value){
    if(!(channel in levels)||!Number.isFinite(value))return;
    levels[channel]=clamp(value);
    if(channels[channel]){
      const silence=channel==='master'&&(muted||document.hidden);
      approach(channels[channel].gain,silence?0:levels[channel]**2,.028);
    }
  }
  function mute(value){
    muted=!!value;
    volume('master',levels.master);
  }
  function source(name,to,at,rate=1,loop=true,offset=0,end=0){
    const sample=context.createBufferSource();
    sample.buffer=clips[name];
    sample.loop=loop;sample.loopEnd=end;sample.playbackRate.value=rate;
    sample.connect(to);sample.start(at,offset);
    return sample;
  }
  function setup(){
    // Unity through the musical range with rounded overload protection. Unlike
    // dynamics compression this cannot lift the quiet passages or the noise bed.
    const ceiling=context.createWaveShaper();
    ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
      const x=i/2048-1;
      return Math.abs(x)<.55?x:Math.sign(x)*(.55+.31*Math.tanh((Math.abs(x)-.55)/.31));
    });
    ceiling.connect(context.destination);
    channels.master=gain(0,ceiling);
    for(const name of ['music','ambience','sfx'])channels[name]=gain(levels[name]**2,channels.master);
    volume('master',levels.master);
    document.addEventListener('visibilitychange',()=>{
      volume('master',levels.master);
      if(!document.hidden&&context.state==='suspended')context.resume().catch(()=>{});
    });
    // Short reflections from opposing building faces. The lowpassed returns
    // are independent of the direct sound's stereo position.
    echo=context.createGain();echo.gain.value=.38;
    for(const [time,pos] of [[.109,-.64],[.168,.68],[.301,-.3]]){
      const tap=context.createDelay(.5);
      tap.delayTime.value=time;echo.connect(tap);
      const side=context.createStereoPanner();side.pan.value=pos;side.connect(channels.sfx);
      tap.connect(filter(2500,gain(.55-time,side)));
    }
  }
  async function load(){
    await Promise.all(Object.entries(recordings).map(async([name,bytes])=>{
      try{clips[name]=await context.decodeAudioData(bytes.slice().buffer)}
      catch(e){console.warn('Audio unavailable',name,e.message)}
    }));
    // Chrome decodes both from identical sample counts. Correct a possible
    // single-sample resample mismatch by using one explicit loop end.
    const at=context.currentTime+.06;
    nextHorn=at+3.7;
    const beds=['street','sky','rain','market'];
    layers={};
    const end=Math.min(...['street','sky'].map(k=>clips[k]?.duration??Infinity));
    for(const k of beds){
      const song=k==='street'||k==='sky';
      layers[k]=gain(0,song?channels.music:channels.ambience);
      if(!clips[k])continue;
      const node=source(k,layers[k],at,1,true,0,song?end:0);
      if(song)score[k]=node;
      approach(layers[k].gain,({street:.59,sky:.62,rain:wet?.19:0,market:0})[k],.48);
    }
    wind=gain(0,channels.ambience);
    if(clips.spray)source('spray',filter(1110,wind),at,.58);
    ready=true;
  }
  function start(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    if(!context){
      context=new Audio({latencyHint:'interactive'});
      setup();load().catch(e=>console.warn('Could not initialise audio',e));
    }
    if(context.state==='suspended')context.resume().catch(()=>{});
  }
  function newVoice(v,now){
    const pan=context.createStereoPanner();
    pan.connect(channels.sfx);
    const shape=filter(1850,pan), level=gain(0,shape);
    const wheel=(v.kind==='drive'||v.kind==='bus')&&clips.spray;
    const hiss=wheel?gain(0,level):null;
    const body=source(v.kind,level,now,1,true,clips[v.kind].duration*(v.phase%1));
    const tyre=hiss?source('spray',hiss,now,1,true,v.phase%clips.spray.duration):null;
    return {body,shape,level,pan,hiss,tyre};
  }
  function retire(channel,now){
    approach(channel.level.gain,0,.048);
    channel.body.stop(now+.27);channel.tyre?.stop(now+.27);
    channel.body.onended=()=>channel.pan.disconnect();
  }
  function horn(v,voice,metres,now,ratio){
    // A single or double call from a *moving* road vehicle. Keep the direct
    // path on its own pan/filter so a turn after the beep moves its tail.
    const choice=previousHorn==='peep'?(Math.random()<.5?'honk':'double'):'peep';
    previousHorn=choice;
    nextHorn=now+10+Math.random()*13;
    if(!clips[choice])return;
    const out=gain((choice==='double'?.32:.375)*clamp(1-metres/49,.28,1),voice.shape);
    out.connect(echo);
    const base=(v.kind==='bus'?.74:.99)*ratio;
    const sound=source(choice,out,now+.01,base*(.935+Math.random()*.12),false);
    sound.onended=()=>out.disconnect();
  }
  function update(dt,raining,telemetry){
    wet=!!raining;
    if(!ready||context.state!=='running'||document.hidden||!telemetry?.camera)return;
    const now=context.currentTime;
    if(now-lastTick<.03)return;
    const seconds=now-lastTick;lastTick=now;
    const {vehicles,camera,t}=telemetry;
    const {x,y,z}=camera.position,basis=camera.matrixWorld.elements;
    let vx=(x-x0)/seconds,vy=(y-y0)/seconds,vz=(z-z0)/seconds;
    x0=x;y0=y;z0=z;
    const initialSpeed=Math.hypot(vx,vy,vz);
    if(!(initialSpeed<90)||seconds>.21)vx=vy=vz=0; // A jump between landmarks.
    const speed=Math.hypot(vx,vy,vz);
    const height=clamp((y-12)/132),boost=clamp(speed/45);
    const crowd=clamp(1-Math.abs(x-128)/34)*clamp((14-z)/18)*clamp((z+134)/22)*clamp(1-y/23);
    approach(layers.street.gain,.66-.431*height+.195*boost-.18*crowd,1.15);
    approach(layers.sky.gain,.615+.146*height-.061*boost,.92);
    approach(layers.market.gain,.72*crowd+.12*clamp(1-y/18),.36);
    approach(layers.rain.gain,wet?.215-.084*height:0,.27);
    approach(wind.gain,.14*height+.31*boost,.29);

    // Hysteresis protects an ongoing pass from swapping back and forth with
    // the car one lane over. A bounded six-voice mix includes rear traffic.
    vehicles.sort((a,b)=>a.d2*(voices.has(a)?.76:1)-b.d2*(voices.has(b)?.76:1));
    const n=Math.min(6,vehicles.length);
    for(const [actor,voice] of voices){
      const i=vehicles.indexOf(actor);
      if(i<0||i>=n){retire(voice,now);voices.delete(actor)}
    }
    for(let i=0;i<n;i++){
      const v=vehicles[i];
      if(!clips[v.kind])continue;
      let voice=voices.get(v);
      if(!voice){voice=newVoice(v,now);voices.set(v,voice)}
      const dx=v.x-x,dy=v.y-y,dz=v.z-z;
      const metres=Math.hypot(dx,dy,dz),r=Math.max(2,metres);
      const behind=clamp((dx*basis[8]+dy*basis[9]+dz*basis[10])/r);
      const horizontal=(dx*basis[0]+dy*basis[1]+dz*basis[2])/r;
      const closing=-(v.vx*dx+v.vz*dz)/r;
      const observer=(vx*dx+vy*dy+vz*dz)/r;
      const ratio=clamp((343+observer)/(343-closing),.74,1.32);
      const air=v.kind==='turbine',still=v.kind==='idle';
      const near=1/(1+(metres/(air?12:still?6:7))**1.8);
      const vol=still?.32:air?.54:.603;
      const rev=still?.92:air?.94:v.kind==='drive'?.78:1.24;
      const engine=rev+.137*Math.cos(v.phase*8)+.039*Math.sin(t*1.34+v.phase);
      approach(voice.body.playbackRate,engine*ratio,.071);
      approach(voice.level.gain,vol*near*(1-.18*behind),.065);
      approach(voice.shape.frequency,mix(1200,9200,Math.sqrt(near))*(1-.56*behind),.082);
      approach(voice.pan.pan,.93*clamp(horizontal,-1,1),.046);
      if(voice.tyre){
        approach(voice.tyre.playbackRate,ratio*(.97+.083*Math.sin(v.phase)),.062);
        approach(voice.hiss.gain,wet?.55:.21,.12);
        if(now>nextHorn&&closing>1.8&&metres<29&&metres>6&&!muted){
          horn(v,voice,metres,now,ratio);
        }
      }
    }
  }
  // Relaunch the two beds on the same audio sample at the first cut. Keep
  // motor and rain voices live so a visitor can retain their own mix.
  function cue(){
    start();
    if(!ready)return;
    const at=context.currentTime+.032;
    for(const [key,node] of Object.entries(score)){
      const layer=layers[key];
      layer.gain.cancelScheduledValues(context.currentTime);
      layer.gain.setValueAtTime(layer.gain.value,context.currentTime);
      layer.gain.linearRampToValueAtTime(0,at);
      node.stop(at);
      score[key]=source(key,layer,at,1,true,0,node.loopEnd);
    }
    lastTick=at;
    nextHorn=at+10.8;
  }
  return {start,cue,mute,update,volume};
}

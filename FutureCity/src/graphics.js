import {modes} from '../../Engine/Render/web/quality.mjs';
const $=id=>document.getElementById(id);

export function graphics(scene,app,quality){
  const panel=$('graphics'),button=$('perf'),select=$('tier'),toggle=$('quality');
  const data=scene.userData,{backend}=data;
  const open=flag=>{
    panel.hidden=!flag;button.setAttribute('aria-expanded',String(flag));
    if(flag)refresh();
  };
  const refresh=()=>{
    const {info,timer}=backend,{cache,decoder,signs}=data.streaming;
    const cpu=info.runs?info.meanMs.toFixed(2)+' ± '+info.sdMs.toFixed(2)+' ms':'Unavailable';
    const gpu=timer.ms==null?'Unavailable':timer.ms.toFixed(2)+' ms';
    const q=quality.current,canvas=app.renderer.domElement;
    const {temporal,samples,bytes}=app.graph.stats;
    const aa=[temporal?'TAA':'',samples?'MSAA '+samples+'×':''].filter(Boolean).join(' + ')||'FXAA';
    const mib=n=>(n/1048576).toFixed(1);
    $('temporalRow').hidden=!data.renderPlan.allowTAA;
    $('temporal').checked=app.options.temporal;
    toggle.querySelector('span').textContent=select.value=quality.mode;
    toggle.title='Cycle quality · '+quality.mode+' / '+q.tier+' · Select FPS for settings';
    $('mode').textContent=q.tier+'  ·  '+quality.score+' / 100';
    $('renderStats').textContent=[
      'WebGL2  ·  '+info.platform+'  ·  '+canvas.width+' × '+canvas.height,
      'Lighting  '+data.bake+'   |   Bounce  '+(data.transport?.source||'–'),
      (data.hdr?'HDR':'SDR')+'  ·  '+aa+'  ·  '+(data.pcss?'PCSS':'PCF'),
      'GPU  '+gpu+'   |   Frame  '+(data.frameMs?.toFixed(1)??'–')+' ms',
      'Benchmark  '+cpu+'  ('+info.runs+')',
      'DPR  '+info.dpr+'   |   Load level  '+q.stage+' / 4',
      'Targets (est.)  '+mib(bytes)+' MiB   |   PBR  '+mib(data.mapBytes)+' MiB',
      'Chunks  '+cache.items.size+'   |   est. '+mib(cache.bytes+signs.bytes)+' / '+q.streamMiB+' MiB',
      'Queued  '+(cache.busy+cache.queue.length+signs.busy+signs.queue.length)+'   |   '+(decoder.threaded?'Worker':'Main')+'   |   Evicted  '+(cache.evicted+signs.evicted),
    ].join('\n');
    $('adapter').textContent=[info.renderer,info.adapter,info.memory?info.memory+' GB RAM est.':'',
      backend.gpuError?'WebGPU unavailable':''].filter(Boolean).join(' · ');
  };
  button.onclick=()=>open(panel.hidden);
  $('graphicsClose').onclick=()=>open(false);
  window.addEventListener('pointerdown',e=>{if(!e.target.closest('#graphics,#perf'))open(false)});
  window.addEventListener('keydown',e=>{if(e.code==='Escape'||e.code==='KeyH')open(false)});
  toggle.onclick=()=>quality.set(modes[(modes.indexOf(quality.mode)+1)%modes.length]);
  select.onchange=()=>quality.set(select.value);
  $('temporal').onchange=e=>{app.options.temporal=e.target.checked;app.resize();refresh()};
  $('tone').onchange=e=>{app.options.tone=e.target.value};
  $('motion').onchange=e=>{app.options.motion=e.target.checked};
  $('dof').onchange=e=>{app.options.dof=e.target.checked};
  return refresh;
}

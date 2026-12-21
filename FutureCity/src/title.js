const $=id=>document.getElementById(id);
// Each establishing shot has a wide and a portrait target. The explorer
// starts at the corresponding collision-safe, orbitable camera preset.
const views=[
  {name:'Dragon Pavilion',jump:5,eye:[136.5,23.4,1],aim:[96,27.3,-33],portrait:[115.75,19.6,-32],fov:52},
  {name:'Downtown Core',jump:0,eye:[4,9,39],aim:[-25,19,-55],portrait:[-2,8,-40],fov:54},
  {name:'Chinatown Gate',jump:1,eye:[126.9,3.7,4],aim:[115,10.4,-28],portrait:[128,5,-23],fov:57},
  {name:'Upper Skyline',jump:3,eye:[7,331,207],aim:[-184,250,-36],portrait:[-85,210,-36],fov:65}
];
const two=n=>String(n).padStart(2,'0');
export function titleMenu(audio,skip){
  const home=$('home'),screen=$('city'),panel=$('homePanel'),enter=$('enterCity');
  const buttons=Array.from($('choices').children);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let camera,move,reset,elapsed=0,selection=0,saved,request,filmReturn=false;
  let loaded=false;
  const active=()=>!home.hidden;
  const options=$('homeOptions'),help=$('homeHelp');
  const count=()=>views.length+Number(!!saved);
  const choice=()=>views[selection-Number(!!saved)];
  function show(value){
    home.hidden=!value;
    document.body.classList.toggle('at-title',value);
    screen.inert=value;
    if(value)enter.focus({preventScroll:true});
    reset?.();
  }
  function announce(){
    const view=choice();
    $('pointName').textContent=view?.name||'Current position';
    $('pointNumber').textContent=two(selection+1);
    $('pointTotal').textContent=two(count());
    home.style.setProperty('--fraction',100*(selection+1)/count()+'%');
    enter.querySelector('span').textContent=view?'Enter City':'Resume';
  }
  function focusStep(items,delta){
    const index=items.indexOf(document.activeElement);
    if(items.length)items[index<0?0:(index+delta+items.length)%items.length].focus();
  }
  function change(delta){
    if(!loaded||panel.open)return;
    selection=(selection+count()+delta)%count();
    elapsed=0;announce();reset();
    if(!reduced.matches)screen.animate([{opacity:.18},{opacity:1}],{duration:380,easing:'ease-out'});
  }
  function restore(){
    camera.position.copy(saved.position);
    camera.quaternion.copy(saved.quaternion);
    camera.fov=saved.fov;
  }
  function preview(dt){
    const v=choice();
    if(!v)restore();
    else{
      const portrait=Math.min(1,Math.max(0,(1.7-camera.aspect)/1.15));
      const target=v.aim.map((f,i)=>f+portrait*(v.portrait[i]-f));
      const t=reduced.matches?0:elapsed;
      camera.position.set(v.eye[0]+.68*Math.sin(t*.19),v.eye[1]+.43*Math.sin(t*.27),v.eye[2]+1.04*Math.sin(t*.14));
      camera.lookAt(...target);
      camera.fov=v.fov+portrait*14;
      elapsed+=dt;
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function openMenu(){
    if(active()||!loaded||screen.dataset.cinema)return;
    move.releaseInputs();
    saved=camera.clone();selection=0;
    $('graphicsClose').click();$('mixclose').click();
    announce();show(true);
  }
  function enterWorld(){
    const view=choice();
    if(view)move.jump(view.jump);
    else{restore();camera.updateProjectionMatrix();camera.updateMatrixWorld()}
    saved=null;show(false);
  }
  // Use the same volume and graphics controls in both screens. The labels
  // keep their handlers, values and accessibility relationships when moved.
  const moved=[];
  function dialog(settings){
    options.hidden=!settings;help.hidden=settings;
    $('homeHeading').textContent=settings?'Settings':'Controls';
    if(settings){
      for(const input of [$('tier'),$('tone'),...document.querySelectorAll('#mixer input')]){
        const label=input.closest('label'),slot=document.createComment('menu setting');
        label.replaceWith(slot);options.append(label);moved.push([slot,label]);
      }
    }
    panel.showModal();
    (settings?$('tier'):$('homeBack')).focus({preventScroll:true});
  }
  function closeDialog(){
    for(const [slot,label] of moved)slot.replaceWith(label);
    moved.length=0;
    panel.close();
  }
  panel.oncancel=e=>{e.preventDefault();closeDialog()};
  panel.onclick=e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)closeDialog();
  };
  $('homeBack').onclick=closeDialog;
  function choose(action){
    if(panel.open||!active()||request)return;
    audio.start();
    if(!loaded&&action!=='help'){
      request=action;
      $('homeStatus').querySelector('span').textContent='Preparing city…';
      home.setAttribute('aria-busy','true');
      return;
    }
    if(action==='explore')enterWorld();
    else if(action==='cinema'){
      filmReturn=true;show(false);$('cinema').click();
    }else dialog(action==='settings');
  }
  enter.onclick=()=>choose('explore');
  $('introFilm').onclick=()=>choose('cinema');
  $('introOptions').onclick=()=>choose('settings');
  $('introHelp').onclick=()=>choose('help');
  $('prevView').onclick=()=>change(-1);
  $('nextView').onclick=()=>change(1);
  $('logo').onclick=openMenu;
  $('homeSound').onclick=()=>{audio.start();$('audio').click()};
  const full=$('fullScreen');
  full.hidden=!document.fullscreenEnabled;
  full.onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{full.hidden=true}
  };
  document.addEventListener('fullscreenchange',()=>{
    full.setAttribute('aria-pressed',String(!!document.fullscreenElement));
    full.setAttribute('aria-label',full.title=document.fullscreenElement?'Exit full screen':'Full screen');
  });

  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey){if(active())e.stopImmediatePropagation();return}
    if(!active()){
      if(e.key==='Escape'&&!e.repeat&&!screen.dataset.cinema&&$('graphics').hidden&&$('mixer').hidden){
        e.stopImmediatePropagation();openMenu();
      }
      return;
    }
    // Prevent camera shortcuts and the film director from handling menu keys.
    e.stopImmediatePropagation();
    if(panel.open)return;
    if(e.repeat&&['Enter',' ','Escape','c','C'].includes(e.key)){e.preventDefault();return}
    switch(e.code){
      case 'ArrowUp': case 'ArrowDown': {
        focusStep(buttons,e.code==='ArrowUp'?-1:1);
        break;
      }
      case 'ArrowLeft':change(-1);break;
      case 'ArrowRight':change(1);break;
      case 'KeyC':choose('cinema');break;
      case 'Escape':
        if(request){request=null;home.removeAttribute('aria-busy');$('homeStatus').querySelector('span').textContent='Loading city'}
        else if(saved){selection=0;enterWorld()}
        break;
      case 'Enter': case 'NumpadEnter':case 'Space':
        if(!home.contains(document.activeElement))choose('explore');
        else return;
        break;
      default:return;
    }
    e.preventDefault();
  },true);
  // Poll only connected standard pads. One action per press, including
  // the press that switches screens. The underlying flight rig stays idle.
  let padIndex=-1,held=new Set();
  window.addEventListener('gamepadconnected',e=>{
    if(e.gamepad.mapping==='standard'){padIndex=e.gamepad.index;held.clear()}
  });
  window.addEventListener('gamepaddisconnected',e=>{
    if(e.gamepad.index===padIndex)padIndex=-1;
  });
  function pollPad(){
    if(padIndex<0)return;
    const pad=navigator.getGamepads()[padIndex];
    if(!pad)return;
    const next=new Set(pad.buttons.flatMap((b,i)=>b.pressed?[i]:[]));
    if(Math.abs(pad.axes[1])>.65)next.add(pad.axes[1]<0?12:13);
    if(Math.abs(pad.axes[0])>.65)next.add(pad.axes[0]<0?14:15);
    const key=[...next].find(i=>!held.has(i));
    held=next;
    if(key===undefined)return;
    if(screen.dataset.cinema){
      if(key===1||key===9)$('city').dispatchEvent(new Event('endcinema'));
      return;
    }
    if(!active()){if(key===9)openMenu();return}
    const current=document.activeElement;
    if(key===1||key===9){
      if(panel.open)closeDialog();
      else if(saved){selection=0;enterWorld()}
    }else if(key===0&&current?.tagName==='BUTTON')current.click();
    else if(key===12||key===13){
      const choices=panel.open?[...panel.querySelectorAll('select,input,button')]:
        [...buttons,$('homeSound'),full].filter(b=>!b.hidden);
      focusStep(choices,key===12?-1:1);
    }else if(key===14||key===15){
      const delta=key===14?-1:1;
      if(!panel.open)change(delta);
      else if(current.tagName==='SELECT'){
        current.selectedIndex=(current.selectedIndex+delta+current.length)%current.length;
        current.dispatchEvent(new Event('change'));
      }else if(current.type==='range'){
        current.valueAsNumber+=5*delta;
        current.dispatchEvent(new Event('input'));current.dispatchEvent(new Event('change'));
      }
    }
  }
  show(!skip);
  return {
    get active(){return active()},
    attach(cam,flight,resetClock){camera=cam;move=flight;reset=resetClock},
    preview,pollPad,
    ready(){
      if(loaded)return;
      loaded=true;
      $('prevView').disabled=$('nextView').disabled=false;
      home.classList.add('ready');
      home.removeAttribute('aria-busy');
      if(request){const action=request;request=null;choose(action)}
    },
    afterFilm(){
      if(!filmReturn)return false;
      filmReturn=false;show(true);$('introFilm').focus({preventScroll:true});return true;
    },
    leave(){
      if(panel.open)closeDialog();
      filmReturn=false;request=null;saved=null;show(false);
    },
    fail(){
      if(panel.open)closeDialog();
      show(false);$('boot').hidden=false;
    }
  };
}
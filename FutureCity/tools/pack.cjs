const fs=require('fs'),path=require('path');
process.chdir(path.resolve(__dirname,'..'));
const paths=[process.cwd()];
const esbuild=require(require.resolve('esbuild',{paths}));
const deps=path.resolve(require.resolve('three',{paths}),'../../..');
const read=p=>fs.readFileSync(p,'utf8');
const wasm=fs.readFileSync(fs.existsSync('build/city.wasm')?'build/city.wasm':'prebuilt/city.wasm');
const lib=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
new Float32Array(lib.memory.buffer,lib.bounds_pointer(),6).set([3,-8,-8,5,8,8]);
const eye=new Float32Array(lib.memory.buffer,lib.eye_pointer(),3);
lib.slide(lib.eye_pointer(),20,1,4,1);
if(Math.abs(eye[0]-3)>.01||eye[1]!==1||eye[2]!==4)throw Error('Swept collision failed '+eye);
const rig=new Float32Array(lib.memory.buffer,lib.rig_pointer(),12);
for(let i=0;i<120;i++) lib.fly(lib.rig_pointer(),0,0,1,0,1,12,.45,.1,5,1/60);
if(Math.abs(rig[2]+22.59)>.05||Math.abs(rig[8]-5)>.001) throw Error('Camera movement test failed '+rig);
const pixels=new Uint8Array(lib.memory.buffer,lib.asphalt(147),512*512*4);
if(!pixels.some((v,i)=>i%4===3 && v===255)||!pixels.some((v,i)=>i%4===3 && v===0)) throw Error('Wet surface coverage');
const mist=new Uint8Array(lib.memory.buffer,lib.mist(457),96**3);
if(!mist.some(v=>v<16)||!mist.some(v=>v>239))throw Error('Cloud field lacks density range');
const scout=process.argv.includes('--scout');
const film=process.argv.includes('--film');
const source=film?read('src/main.js').replace('  function draw(now){',read('tools/exposeFilm.js')+'\n  return;\n  function draw(now){'):read('src/main.js');
const entry=scout ? source.replace('  function draw(now){',
  '  window.inspectCity={scene,camera,solids,app,spans,photograph,rig:new Float32Array(wasm.memory.buffer,wasm.rig_pointer(),12)};\n  function draw(now){')+
  '\nimport {cache as interiorSets} from "./interiors.js"; window.interiorSets=interiorSets;'+
  '\nwindow.scout=(p)=>{presets[0]=p;document.querySelector("nav button:not(#more)").click()};':source;
const signWorker=esbuild.buildSync({entryPoints:['src/signs.worker.js'],format:'iife',
  bundle:true,write:false,minify:true,target:'es2022'}).outputFiles[0].text;
const worker=esbuild.buildSync({entryPoints:['../Engine/Render/web/decode.worker.mjs'],format:'iife',
  bundle:true,write:false,minify:true,target:'es2022'}).outputFiles[0].text;
const loader={'.wgsl':'text','.bin':'binary','.hdr':'binary','.webp':'dataurl','.jpg':'dataurl','.ogg':'binary','.mp3':'binary'};
const out=esbuild.buildSync({stdin:{contents:entry,resolveDir:path.resolve('src')},loader,target:['chrome115','edge115','safari16.4'],format:'iife',bundle:true,write:false,minify:true,nodePaths:[deps],charset:'utf8',legalComments:'none',define:{CITY_SCOUT:JSON.stringify(scout),CITY_SIGNS:JSON.stringify(signWorker),CITY_FILM:JSON.stringify(film),CITY_WORKER:JSON.stringify(worker),CITY_WASM:JSON.stringify(wasm.toString('base64'))}});
const page=read('src/index.html').replace('/* STYLE */',()=>read('src/hud.css')+'\n'+read('src/title.css'))
.replace('<!-- TITLE -->',()=>read('src/title.html').replace('/* COVER */',fs.readFileSync('src/title.webp').toString('base64')))
.replace('/* APP */',()=>out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
.replace('<!-- LICENSE -->',()=> '<!--\n'+read(path.join(deps,'three/LICENSE'))+'\n-->');
const file=film?'build/film.html':scout?'build/scout.html':'FutureCity.html';
fs.writeFileSync(file,page);
console.log(file,Buffer.byteLength(page),'bytes');

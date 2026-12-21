// Exercise the published-format HTML with normal input and no external network.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
process.chdir(path.resolve(__dirname,'..'));
const {chromium}=require(require.resolve('playwright-core',{paths:[process.cwd()]}));
const file=path.resolve('FutureCity.html'),url=pathToFileURL(file).href;
const dir='build/title';
fs.mkdirSync(dir,{recursive:true});
assert.ok(!/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]/u.test(fs.readFileSync(file,'utf8')),'Untranslated text in the standalone file');
async function run(channel){
 const browser=await chromium.launch({channel,headless:true});
 const errors=[];
 async function page(opts){
   const p=await browser.newPage({offline:true,viewport:{width:1920,height:1080},...opts});
   p.setDefaultTimeout(75000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',e=>{if(e.type()==='error'||/GL_INVALID_|GL_OUT_OF_MEMORY/.test(e.text()))errors.push(e.text().slice(0,400))});
   p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
   return p;
 }
 function snap(p,n){return p.screenshot({path:dir+'/'+channel+'-'+n+'.jpg',quality:93})}
 async function check(p){
   const data=await p.evaluate(()=>{
     const buttons=[...document.querySelectorAll('#home button')].filter(b=>b.getClientRects().length);
     const off=buttons.filter(b=>{
       const r=b.getBoundingClientRect();
       return r.x<0||r.right>innerWidth+1||r.y<0||r.bottom>innerHeight+1||b.scrollWidth>b.clientWidth+1;
     }).map(b=>b.id);
     const overlap=buttons.filter(b=>{
       const r=b.getBoundingClientRect(),el=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
       return el?.closest('button')!==b;
     }).map(b=>b.id);
     return {off,overlap,lang:document.documentElement.lang,gl:document.querySelector('#city').getContext('webgl2').getError()};
   });
   assert.deepEqual(data,{off:[],overlap:[],lang:'en',gl:0});
 }
 try{
   const p=await page();
   const key=k=>p.keyboard.press(k),visible=q=>p.locator(q).isVisible();
   const focus=async id=>assert.equal(await p.evaluate(()=>document.activeElement.id),id);
   const pick=async name=>assert.equal(await p.textContent('#pointName'),name);
   await p.goto(url);
   await p.waitForSelector('#home.ready');
   await p.waitForTimeout(1380);
   await focus('enterCity');await pick('Dragon Pavilion');await check(p);
   assert.equal(await visible('#hud'),false);
   await snap(p,'Title');
   const a=await p.screenshot({clip:{x:1080,y:210,width:490,height:240}});
   await p.waitForTimeout(510);
   const b=await p.screenshot({clip:{x:1080,y:210,width:490,height:240}});
   assert.ok(!a.equals(b),'Live preview did not move');
   await key('ArrowUp');await focus('introHelp');await key('Enter');
   await p.waitForSelector('#homeHelp');await snap(p,'Controls');
   await key('Escape');await focus('introHelp');
   await key('ArrowUp');await focus('introOptions');await key('Enter');
   await p.waitForSelector('#homeOptions');await focus('tier');
   await p.selectOption('#tier','HIGH');await p.selectOption('#tone','AgX');
   await p.locator('[data-bus="music"]').press('ArrowLeft');
   assert.equal(await p.inputValue('[data-bus="music"]'),'79');
   await snap(p,'Settings');
   await key('Escape');await focus('introOptions');
   await p.click('#homeSound');
   assert.equal(await p.getAttribute('#audio','aria-pressed'),'false');
   await p.click('#homeSound');
   if(await visible('#fullScreen')){
     await p.click('#fullScreen');await p.waitForSelector('#fullScreen[aria-pressed="true"]');
     await p.click('#fullScreen');await p.waitForSelector('#fullScreen[aria-pressed="false"]');
   }
   for(const [name,n] of [['Downtown Core',2],['Chinatown Gate',3],['Upper Skyline',4],['Dragon Pavilion',1]]){
     await key('ArrowRight');await pick(name);await p.waitForTimeout(650);await snap(p,'View'+n);
   }
   await p.click('#introFilm');await p.waitForSelector('#city[data-cinema]');
   await p.waitForTimeout(1200);await snap(p,'Cinematic');await key('Escape');
   await p.waitForSelector('#home.ready');await focus('introFilm');
   await key('ArrowUp');await key('Enter');
   await p.waitForSelector('#hud');await p.waitForFunction(()=>document.querySelector('#district').textContent==='CHINATOWN');
   await p.click('#perf');
   assert.equal(await p.inputValue('#tone'),'AgX');assert.equal(await p.inputValue('#tier'),'HIGH');
   await key('Escape');assert.ok(await visible('#hud'));assert.ok(!(await visible('#graphics')));
   await p.click('#mix');assert.equal(await p.inputValue('#mixer [data-bus="music"]'),'79');
   await key('Escape');await key('4');
   await p.waitForFunction(()=>document.querySelector('#district').textContent==='UPPER SKYLINE');
   await p.waitForTimeout(550);
   const pos=await p.textContent('#alt');
   await key('Escape');await pick('Current position');
   await key('2');await key('w');await key('h');await key('Enter');
   await p.waitForSelector('#hud');await p.waitForTimeout(450);
   assert.equal(await p.textContent('#alt'),pos);
   assert.equal(await p.textContent('#district'),'UPPER SKYLINE');
   await p.click('#logo');await p.waitForSelector('#home');
   await p.click('#nextView');await p.click('#nextView');await pick('Downtown Core');
   await p.click('#enterCity');await p.waitForSelector('#hud');
   await p.waitForFunction(()=>document.querySelector('#district').textContent==='DOWNTOWN CORE');
   await p.waitForTimeout(450);await snap(p,'Explore');await key('Escape');
   for(const [width,height] of [[2560,1080],[1280,720],[1024,600]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(540);await check(p);await snap(p,'Desk'+width);
   }
   await p.close();console.log(channel,'English, live title, menus, keyboard, sound, cinematic, resume and view selection PASS');
   const m=await page({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,
     userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'});
   await m.goto(url+'?gpu=off');
   await m.waitForSelector('#home.ready');await m.waitForTimeout(1100);
   for(const [width,height] of [[390,844],[1080,2340],[320,568],[844,390],[568,320]]){
     await m.setViewportSize({width,height});await m.waitForTimeout(550);await check(m);await snap(m,'Phone'+width);
   }
   await m.tap('#introOptions');await m.waitForSelector('#homeOptions');await m.tap('#homeBack');
   await m.tap('#nextView');await m.tap('#enterCity');
   await m.waitForSelector('#hud');await m.tap('#logo');await m.waitForSelector('#home');await m.tap('#enterCity');
   await m.waitForSelector('#hud');await m.close();
   console.log(channel,'Touch emulation, portrait and landscape PASS');
   assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
run(process.argv[2]||'chrome').catch(e=>{console.error(e);process.exitCode=1});
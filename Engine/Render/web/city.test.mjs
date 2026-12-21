import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FramePacer,renderPlan,attachmentBytes} from './frame-policy.mjs'
import {AdaptiveQuality,profile} from './quality.mjs'
import {SectorTree,detailPolicy} from './visibility.mjs'
import {RenderGraph} from './graph.mjs'
import {textureLoader} from './textures.mjs'

const caps={float:true,msaa:true,highp:true,bc7:true,maxSize:8192}
const plan=(os,tier='ULTRA',stage=0,features=caps)=>renderPlan(profile(tier,os,stage),features,1920,1080)
test('caps bound post, depth and reflection allocations per platform',()=>{
  const p=plan('desktop')
  assert.ok(p.indirect&&p.pcss&&p.temporal&&p.compressed)
  assert.equal(p.samples,4)
  assert.equal(renderPlan(p,caps,3840,2160).samples,0)
  assert.equal(plan('ios').steps,14)
  assert.equal(plan('ios').mirror,640)
  assert.equal(plan('android').shadow,1536)
  assert.equal(plan('android','ULTRA',0,{...caps,limited:true}).shadow,1024)
  assert.equal(plan('android','PERF').hz,30)
  assert.equal(plan('desktop','ULTRA',3).temporal,false)
  const reduced=plan('desktop','ULTRA',0,{maxSize:1024})
  assert.equal(reduced.shadow,1024)
  assert.ok(!reduced.temporal&&!reduced.ssr&&!reduced.samples)
  assert.equal(attachmentBytes({w:8,h:8,mrt:true,samples:4,depth:true},true),64*16*5)
})

test('frame deadlines work with high refresh displays and after suspension',()=>{
  const pacer=new FramePacer()
  for(const rate of [60,30]){
    pacer.reset()
    let count=0
    for(let i=0;i<120;i++)if(pacer.accepts(1000*i/120,rate))count++
    assert.equal(count,rate)
  }
  assert.ok(pacer.accepts(61000,30))
  assert.ok(!pacer.accepts(61001,30))
  assert.ok(pacer.accepts(61002,0))
})

test('sustained GPU overload can lower AUTO before display intervals miss budget',()=>{
  const a=new AdaptiveQuality({platform:'desktop',width:1920,height:1080,dpr:1,meanMs:.1,sdMs:0})
  for(let i=0;i<270;i++)a.sample(16.7,20)
  assert.equal(a.stage,1)
  for(let i=0;i<500;i++)a.sample(16.7,5)
  assert.equal(a.stage,1)
  for(let i=0;i<300;i++)a.sample(16.7,5)
  assert.equal(a.stage,0)
})

test('sector hierarchy skips whole branches and protects nearby surfaces',()=>{
  class Box{
    constructor(x,x1=x+1){this.min={x,y:0,z:0};this.max={x:x1,y:1,z:1}}
    clone(){return new Box(this.min.x,this.max.x)}
    union(b){this.min.x=Math.min(this.min.x,b.min.x);this.max.x=Math.max(this.max.x,b.max.x)}
    distanceToPoint(p){return Math.max(this.min.x-p.x,0,p.x-this.max.x)}
  }
  const tree=new SectorTree(Array.from({length:128},(_,i)=>({id:i,box:new Box(i*4)})),3)
  const seen=[]
  const stats=tree.query({x:0},180,b=>b.min.x<80,b=>b.min.x>=40||b.max.x<10,e=>seen.push(e.id))
  assert.deepEqual(seen,[0,1,2,3,4,5,6,7,8,9])
  assert.ok(stats.pruned>0&&stats.leaves<32)
  assert.equal(new SectorTree([]).query(null,0).nodes,0)
  assert.throws(()=>new SectorTree([],0))
})

test('resident LOD has a separate exit distance and responds to lens zoom',()=>{
  const q=profile('ULTRA'),normal=detailPolicy(q,2,65,1080),zoom=detailPolicy(q,2,30,1080)
  assert.equal(normal.select(29,2,false),false)
  assert.equal(normal.select(29,2,true),true)
  assert.equal(zoom.select(42,2,false),true)
  assert.equal(normal.select(42,2,true),false)
})

test('graph recompile reuses exact targets and releases obsolete attachments once',()=>{
  let created=0,freed=0
  const graph=new RenderGraph(()=>({id:++created,dispose(){freed++}}))
  const setup=size=>{
    graph.nodes.clear()
    graph.pass('scene',[],{w:256},()=>{})
    graph.pass('bloom',['scene'],{w:size},()=>{})
    graph.pass('screen',['scene','bloom'],null,()=>{})
    graph.compile('screen',{reuse:true})
  }
  setup(128);setup(128)
  assert.equal(created,2);assert.equal(freed,0)
  setup(64);assert.equal(created,3);assert.equal(freed,1)
  graph.dispose();assert.equal(freed,3)
})

test('cancellation releases an already transcoded texture and skips fallback',async()=>{
  let disposed=false
  const ctl=new AbortController()
  const fake={setTranscoderPath(){return this},detectSupport(){return this},
    parse(buffer,done){ctl.abort();done({dispose(){disposed=true}})}}
  const codec=textureLoader({},{makeKTX2:()=>fake,transcoderPath:'basis/'})
  await assert.rejects(codec.load({ktx2:'data:application/octet-stream;base64,YQ==',
    fallback:()=>assert.fail('unexpected WebP load')},ctl.signal),{name:'AbortError'})
  assert.ok(disposed)
})

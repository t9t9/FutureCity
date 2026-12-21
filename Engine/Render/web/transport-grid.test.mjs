import {test} from 'node:test';
import assert from 'node:assert/strict';
import {materialGrid,combineProbes} from './transport-grid.mjs';
import {diffuseField} from './radiance.mjs';
import {instanceLevel,sectorLOD,unpack} from './instances.mjs';
import {RenderGraph} from './graph.mjs';

test('a thin bridge shadows the road and a red lamp scatters into the adjacent cell',()=>{
  const dims=[9,8,9],ix=(x,y,z)=>4*(x+9*(y+8*z));
  const materials=materialGrid(dims,[-9,0,-9],2,
    [-5,7.8,-5,5,8.2,5],[3,2,4,4,1,0,0,1, -1,3,4,3,0,1,0,1]);
  assert.equal(materials[ix(4,4,4)+3],1);
  assert.equal(materials[ix(4,3,4)+3],0);
  assert.equal(materials[ix(3,2,4)+3],255);
  assert.equal(materials[ix(8,2,4)+3],0);
  const f=diffuseField(materials,dims);
  assert.ok(f[ix(4,3,4)+3]<f[ix(4,5,4)+3]);
  assert.ok(f[ix(4,2,4)]>0);
  assert.equal(f[ix(4,2,4)+1],0);
  assert.throws(()=>materialGrid(dims,[0,0,0],1,[],[1]),/Invalid/);
});

test('transport combines into both volume resolutions without crossing row or layer boundaries',()=>{
  const probes=Uint8Array.from({length:32},(_,i)=>[20,100,0,Math.floor(i/4)+1][i%4]);
  for(const scale of [1,2]){
    const direct=new Uint8Array(probes.length*scale**3).fill(160);
    assert.equal(combineProbes(direct,probes,[2,2,2],scale),direct);
    for(let i=0;i<direct.length/4;i++){
      const n=2*scale;
      const sky=1+Math.floor(i%n/scale)+2*Math.floor(i/n%n/scale)+4*Math.floor(i/n/n/scale);
      assert.deepEqual([...direct.subarray(i*4,i*4+4)],[164,255,160,sky]);
    }
  }
  assert.throws(()=>combineProbes(new Uint8Array(10),probes,[2,2,2],1),/mismatch/);
});

test('sector hysteresis and instance reservations agree with worker unpacking',()=>{
  assert.equal(sectorLOD(89,3,0),0);
  assert.equal(sectorLOD(95,3,0),1);
  assert.equal(sectorLOD(150,1.9,1),1);
  assert.equal(sectorLOD(150,1.9,2),2);
  assert.equal(sectorLOD(150,5.2,2),0);
  const data=new Float32Array(3*19);
  for(const [i,s] of [.1,.5,1].entries()){
    data.set([s,0,0,0,0,s,0,0,0,0,s,0,0,400,0,1,i,0,0],i*19);
    assert.equal(instanceLevel(data,i*19),i);
  }
  for(const lod of [0,1,2]){
    const {matrices,colors}=unpack(data,lod);
    assert.equal(matrices.byteLength+colors.byteLength,(3-lod)*76);
    assert.equal(colors[0],lod);
  }
});

test('recompiling fewer passes preserves live targets and disposes the rest exactly once',()=>{
  let made=0,disposed=0;
  const g=new RenderGraph(()=>({id:++made,dispose(){disposed++}}));
  const build=extra=>{
    g.nodes.clear();
    g.pass('city',[],{w:20});
    if(extra)g.pass('resolve',['city'],{w:20});
    g.pass('screen',[extra?'resolve':'city'],null).compile('screen',{reuse:true});
  };
  build(true);
  assert.notEqual(g.steps[0].out,g.steps[1].out);
  const first=g.steps[0].out;
  build(false);
  assert.equal(g.steps[0].out,first);
  assert.deepEqual([made,disposed],[2,1]);
  build(true);
  g.dispose();
  assert.deepEqual([made,disposed],[3,3]);
});

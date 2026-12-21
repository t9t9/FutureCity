import test from 'node:test'
import assert from 'node:assert/strict'
import {diffuseField} from './radiance.mjs'

test('unobstructed sky, opaque canopy and no mutation',()=>{
  const src=new Uint8Array(4*5*5*5)
  const middle=4*(2+5*(3+5*2))
  src[middle+3]=63
  const saved=src.slice(),out=diffuseField(src,[5,5,5])
  assert.deepEqual(src,saved)
  assert.equal(out[middle+3+20],255)
  assert.ok(out[middle+3]<70)
  assert.ok(out[middle+3-20]<245)
  assert.equal(out[middle+1],0)
})
test('separable light propagation clamps across all three boundaries',()=>{
  const src=new Uint8Array(4*9**3)
  const cell=(x,y,z)=>4*(x+9*(y+9*z))
  src.set([255,120,30,255],cell(0,0,1))
  const out=diffuseField(src,[9,9,9])
  assert.ok(out[cell(1,1,1)]>0)
  assert.ok(out[cell(0,0,0)]>0)
  assert.equal(out[cell(8,0,1)],0)
  assert.equal(out[cell(8,8,0)],0)
  assert.equal(out[cell(0,8,0)],0)
  assert.equal(out[cell(0,0,8)],0)
})
test('tiny grids preserve a constant field and mismatches fail early',()=>{
  const src=new Uint8Array([70,11,81,255])
  assert.deepEqual(Array.from(diffuseField(src,[1,1,1])),[70,11,81,61])
  assert.throws(()=>diffuseField(src,[2,1,1]),/grid length/)
  assert.throws(()=>diffuseField(new Uint8Array(0),[0,1,1]),/grid length/)
})

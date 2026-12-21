// Median-split static hierarchy of Three-compatible bounding boxes. The
// occlusion predicate may reject a parent only if it covers the entire box.
export class SectorTree {
  constructor(entries,leafSize=6){
    if(!Number.isInteger(leafSize)||leafSize<1)throw Error('Invalid leaf size')
    const build=items=>{
      if(!items.length)return null
      const box=items[0].box.clone()
      for(let i=1;i<items.length;i++)box.union(items[i].box)
      if(items.length<=leafSize)return {box,items}
      const span=k=>box.max[k]-box.min[k]
      const axis=['x','y','z'].sort((a,b)=>span(b)-span(a))[0]
      const center=r=>r.box.min[axis]+r.box.max[axis]
      items.sort((a,b)=>center(a)-center(b))
      const mid=items.length>>1
      return {box,left:build(items.slice(0,mid)),right:build(items.slice(mid))}
    }
    this.root=build(entries.slice())
  }
  query(eye,range,intersects,hidden,visit){
    const stats={nodes:0,leaves:0,pruned:0}
    const accept=(b,d)=>d<=range && (d<=18||intersects(b)) && (d<=16||!hidden(b))
    function descend(node){
      stats.nodes++
      if(!accept(node.box,node.box.distanceToPoint(eye))){stats.pruned++;return}
      if(!node.items){descend(node.left);descend(node.right);return}
      for(const item of node.items){
        stats.leaves++
        const dist=item.box.distanceToPoint(eye)
        if(accept(item.box,dist))visit(item,dist)
      }
    }
    if(this.root)descend(this.root)
    return stats
  }
}

// LOD uses vertical focal length in pixels and the projected width of a
// characteristic feature. Keep a small exit band to avoid churn on borders.
export function detailPolicy(q,eyeY,fov,height){
  const ultra=q.tier==='ULTRA'&&q.os==='desktop'
  const focal=Math.max(1,height)*.5/Math.tan(Math.max(1,fov)*Math.PI/360)
  const baseline=1080*.5/Math.tan(65*Math.PI/360)
  const scale=Math.min(3.2,Math.max(.68,focal/baseline))*q.lod
  const medium=Math.max((ultra?68:48)*scale,ultra&&eyeY>40?232:0)
  const fine=(ultra?21:16)*scale
  return {
    max:medium*1.12,
    select(distance,level,resident){
      return distance<=(level===1?medium:fine)*(resident?1.12:1)
    }
  }
}

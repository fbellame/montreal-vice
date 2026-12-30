import test from 'node:test'
import assert from 'node:assert/strict'
import {roads,along,beyond,quartiers} from '../src/jeu/city.js'
import {water} from '../src/jeu/eau.js'

// Whatever sinks a car must look like water, even where the district that
// brought the river is not loaded.
test('all the water is painted before any district is loaded',async()=>{
  const pen=new Proxy(()=>{},{get:(_,k)=>k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):()=>({width:0,data:[]}),set:()=>true})
  globalThis.document={createElement:()=>({getContext:()=>pen,style:{}}),createElementNS:()=>({style:{}})}
  const {land}=await import('../src/jeu/ground.js'),meshes=[]
  assert.ok(quartiers.every(q=>q.state==='away'))
  land({add:m=>meshes.push(m)})
  const sea=meshes.find(m=>m.renderOrder===-7.95),p=sea.geometry.attributes.position.array,idx=sea.geometry.index.array,cells=new Map(),S=400
  for(let i=0;i<idx.length;i+=3){
    const t=[0,1,2].map(k=>[p[idx[i+k]*3],p[idx[i+k]*3+2]]),lo=k=>Math.max(-60,Math.floor(Math.min(...t.map(o=>o[k]))/S)),hi=k=>Math.min(60,Math.floor(Math.max(...t.map(o=>o[k]))/S))
    for(let a=lo(0);a<=hi(0);a++)for(let b=lo(1);b<=hi(1);b++){const k=a+','+b;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(t)}
  }
  const side=(a,b,x,z)=>(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]),holds=([a,b,c],x,z)=>{const s=[side(a,b,x,z),side(b,c,x,z),side(c,a,x,z)];return s.every(v=>v>=0)||s.every(v=>v<=0)}
  let wet=0,wrong=0
  for(const r of roads)if(r.cls<5)for(const o of [-90,-45,45,90]){
    const q=along(r,r.length/2,1,o);if(beyond(q.x,q.z)>100)continue
    const w=water(q.x,q.z),blue=(cells.get(Math.floor(q.x/S)+','+Math.floor(q.z/S))||[]).some(t=>holds(t,q.x,q.z));wet+=w;if(w!==blue)wrong++
  }
  assert.ok(wet>300,wet+' points');assert.ok(wrong<=wet*.01,wrong+' points sur '+wet+' : la peinture et l’eau ne concordent pas')
})

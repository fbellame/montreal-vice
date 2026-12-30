// Guard rails wherever a sidewalk runs beside water, bridges included. They
// stop people and cars alike, and open where a path or another street goes on.
import {roads,quartierAt,distanceTo,roadsNear,nearestOn,along,walls,onArrival} from './city.js'
import {onPass} from './levels.js'
import {water,wet,shoreline} from './eau.js'

// From the kerb: the rail, and how far beyond it water still counts as beside. On
// a bridge, a bike path or a railway may share the deck: the rail goes past it.
const EDGE=2.12,BESIDE=[2.6,3.8,5],DECK=11,STEP=1.5
const edge=at=>{
  if(BESIDE.some(d=>{const o=at(d);return wet(o.x,o.z)}))return EDGE
  for(let d=2.6;d<DECK;d+=.3){const o=at(d);if(!water(o.x,o.z))return 0;if(wet(o.x,o.z))return d-.3}
  return 0
}
export const guards=new Map() // by district: {x,z,a,l}, a piece of rail from its middle
const open=(r,q)=>onPass(q.x,q.z,1)||[...roadsNear(q.x,q.z,16)].some(o=>o!==r&&nearestOn(o,q)<o.width/2+(o.cls===5?.3:2))
// A long bridge reaches places where its own district is not loaded: there, each
// stretch of rail comes with the district nearest to it.
export const far=roads.filter(r=>r.cls<5&&r.length>700&&r.p.some(o=>distanceTo(r.q,o)>900))
export function* rails(q){
  const list=[];let n=0
  for(const r of roads){
    const long=far.includes(r);if(r.cls>4||!long&&r.q!==q)continue
    if(!(++n%40))yield list
    let near=false;for(let s=0;s<=r.length+20&&!near;s+=20){const p=along(r,Math.min(s,r.length));near=shoreline(p.x,p.z)}
    if(!near)continue
    const m=Math.max(1,Math.round(r.length/STEP))
    for(const k of [-1,1]){
      let mine=true
      const at=(i,d)=>along(r,r.length*i/m,1,k*(r.width/2+d)),runs=[[]]
      for(let i=0;i<=m;i++){
        if(i%80===79)yield list
        if(long&&i%40===0)mine=quartierAt(at(i,0))===q
        const d=mine&&edge(d=>at(i,d)),p=d&&at(i,d),run=runs.at(-1)
        if(!d||open(r,p)){if(run.length)runs.push([]);continue}
        if(run.length&&Math.abs(run.at(-1).d-d)>1)runs.push([])
        p.d=d;runs.at(-1).push(p)
      }
      for(const run of runs)if(run.length>2)for(let i=0;i<run.length-1;i+=2){
        const a=run[i],b=run[Math.min(i+2,run.length-1)],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<.05)continue
        list.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,a:Math.atan2(-(b.z-a.z),b.x-a.x),l,from:a,to:b,road:r})
      }
      yield list
    }
  }
  return list
}
onArrival(function*(q){
  let list=[];for(list of rails(q))yield
  guards.set(q,list)
  for(const {from:a,to:b,l} of list)walls.add({q,x:a.x,z:a.z,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,l,thin:true,lo:-1,hi:4,opaque:false},Math.min(a.x,b.x)-1.6,Math.min(a.z,b.z)-1.6,Math.max(a.x,b.x)+1.6,Math.max(a.z,b.z)+1.6)
})

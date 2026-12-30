// The river, the canal and the ponds: what is water, and what crosses it. Water
// is painted flat at street level, so bridges are simply the streets laid over it.
import {areas,paths,cycle,rails,roadsNear,nearestOn,box,extent,Grid} from './city.js'

const CELL=40,waters=areas.filter(a=>a.kind===5).map(a=>({...a,box:box(a.p)})).filter(a=>(a.box[2]-a.box[0])*(a.box[3]-a.box[1])>60)
// The river has thousands of corners. By bands of latitude, few matter at a time;
// islands count as edges like the shore, so crossing them turns water into land.
const BAND=100
for(const w of waters){
  w.bands=new Map()
  for(const r of [w.p,...w.holes])r.forEach((b,i)=>{
    const a=r.at(i-1);if(a.z===b.z)return
    for(let j=Math.floor(Math.min(a.z,b.z)/BAND);j<=Math.floor(Math.max(a.z,b.z)/BAND);j++){if(!w.bands.has(j))w.bands.set(j,[]);w.bands.get(j).push([a,b])}
  })
}
const ponds=new Map(),around=(x,z)=>{
  const i=Math.floor(x/400),j=Math.floor(z/400),k=i*4096+j
  if(!ponds.has(k))ponds.set(k,waters.filter(({box:b})=>b[0]<=(i+1)*400&&b[2]>=i*400&&b[1]<=(j+1)*400&&b[3]>=j*400))
  return ponds.get(k)
}
const soaked=(x,z)=>around(x,z).some(({bands,box:b})=>{
  if(x<b[0]||x>b[2]||z<b[1]||z>b[3])return false
  let c=false
  for(const [p,q] of bands.get(Math.floor(z/BAND))||[])if((p.z>z)!==(q.z>z)&&x<(q.x-p.x)*(z-p.z)/(q.z-p.z)+p.x)c=!c
  return c
})
// Squares that no shore crosses have one answer, worked out once. The river goes
// on for sixty kilometres: only its shores near the city count.
const near=(a,b)=>Math.max(a.x,b.x)>extent[0]-500&&Math.min(a.x,b.x)<extent[2]+500&&Math.max(a.z,b.z)>extent[1]-500&&Math.min(a.z,b.z)<extent[3]+500
const shores=new Grid(CELL),known=new Map()
for(const {p,holes} of waters)for(const r of [p,...holes])r.forEach((b,i)=>{
  // A long edge would fill its whole bounding box: walk along it instead.
  const a=r.at(i-1);if(!near(a,b))return
  const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/CELL)||1
  for(let k=0;k<n;k++){const u={x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n},v={x:a.x+(b.x-a.x)*(k+1)/n,z:a.z+(b.z-a.z)*(k+1)/n};shores.add(1,Math.min(u.x,v.x),Math.min(u.z,v.z),Math.max(u.x,v.x),Math.max(u.z,v.z))}
})
export function water(x,z){
  if(shores.at(x,z).length)return soaked(x,z)
  const i=Math.floor(x/CELL),j=Math.floor(z/CELL),k=i*4096+j
  if(!known.has(k))known.set(k,soaked((i+.5)*CELL,(j+.5)*CELL))
  return known.get(k)
}
// Footbridges, bike bridges and railway bridges: only the pieces over water.
const decks=new Grid(20)
for(const [lines,wide] of [[paths,()=>1.6],[cycle.map(c=>Object.assign(c.p,{wide:c.width/2+.6})),p=>p.wide],[rails,()=>2.6]])for(const p of lines)for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i],l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(l/10)||1,w=wide(p)
  let over=false;for(let k=0;k<=n&&!over;k++)over=water(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n)
  if(over)decks.add({a,b,w},Math.min(a.x,b.x)-w,Math.min(a.z,b.z)-w,Math.max(a.x,b.x)+w,Math.max(a.z,b.z)+w)
}
const off=({a,b},x,z)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)}
// Would one sink here? Streets carry their sidewalks along, as painted.
export const wet=(x,z)=>water(x,z)&&!decks.at(x,z).some(d=>off(d,x,z)<d.w)&&![...roadsNear(x,z,16)].some(r=>nearestOn(r,{x,z})<r.width/2+(r.cls===5?.3:2.3))
// Is there water, or a shore, within some twenty metres? Quick, to skip most streets.
export function shoreline(x,z){for(const _ of shores.near(x,z,20))return true;return water(x,z)}

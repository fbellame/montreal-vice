// Everything that is not at street level: streets dipping under the railway,
// the railway bridging d'Iberville, and the Rosemont viaduct.
// A pass is a strip along a straight axis: t runs along it, s to its right,
// left[]/right[] are its sampled edges and height(t) its surface.
import {roads,rails,cycle,tunnels,nodes,roadsNear,walls,posts,trees,lamps,poles,holes,heads,holeGrid,busStops,Grid,along,clamp,dist,setFits,onArrival,prune,paths,quartierAt,post,indoors} from './city.js'
import {relief,woods} from './relief.js'

const DEPTH=5.1,RISE=5.6,STEP=3,SIDE=2.2
export const THICK=.95
const plan=[
  {name:'Avenue du Parc',x:-1041,z:-1957},{name:'Rue Clark',x:-658,z:-1786},{name:'Boulevard Saint-Laurent',x:-554,z:-1637},
  {name:'Rue Saint-Denis',x:-48,z:-1208},{name:'Rue Saint-Hubert',x:220,z:-1160},{name:'Avenue Christophe-Colomb',x:455,z:-1134},
  {name:'Avenue Papineau',x:1152,z:-1057},{name:'Avenue De Lorimier',x:1453,z:-986},{name:'Rue Masson',x:1715,z:-810},
  {name:'Avenue du Parc',x:-1046,z:-2478},{name:'Rue Jean-Talon Ouest',x:-1019,z:-2921},
  // Rachel and Sherbrooke stay level; the tracks pass below them.
  {rail:true,x:2408,z:540,a:[2371,460],b:[2446,620]},
  {rail:true,up:true,x:1958,z:-430,a:[1925,-494],b:[1991,-361],ramp:120},
  {name:'Boulevard Rosemont',up:true,viaduct:true,x:-430,z:-1468,a:[-620,-1637],b:[-127,-1426],ramp:62}
]
export const passes=[]
const byRoad=new Map(),grid=new Grid(40)
const smooth=u=>{u=clamp(u,0,1);return .55*u+.45*u*u*(3-2*u)}
const dense=(p,step=2)=>{
  const r=[p[0]]
  for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.ceil(dist(a,b)/step)||1;for(let k=1;k<=n;k++)r.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n})}
  return r
}
for(const o of plan){
  // Members: the carriageways (or tracks) that follow the pass.
  const lines=[]
  let d
  const seeds=o.rail?[]:[...roadsNear(o.x,o.z,14)].filter(r=>r.name===o.name&&(o.viaduct||dense(r.p).some(q=>Math.hypot(q.x-o.x,q.z-o.z)<11)))
  if(!o.rail&&!seeds.length)continue // its district is not installed
  if(o.a){const l=Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1]);d={x:(o.b[0]-o.a[0])/l,z:(o.b[1]-o.a[1])/l}}
  // Always southwards, whichever carriageway comes first.
  else{const q=along(seeds[0],seeds[0].length/2),k=Math.cos(q.a)>0?-1:1;d={x:Math.sin(q.a)*k,z:-Math.cos(q.a)*k}}
  const P={...o,d,n:{x:-d.z,z:d.x},roads:[],decks:[]}
  P.local=(x,z)=>({t:(x-o.x)*d.x+(z-o.z)*d.z,s:-(x-o.x)*d.z+(z-o.z)*d.x})
  P.world=(t,s)=>({x:o.x+d.x*t+P.n.x*s,z:o.z+d.z*t+P.n.z*s})
  if(o.rail)for(const p of rails)lines.push({p,w:2.5})
  else{
    const queue=[...seeds],seen=new Set(seeds)
    // Slip roads share the name but leave the band of the main carriageways.
    const band=seeds.flatMap(r=>dense(r.p)).map(q=>P.local(q.x,q.z)).filter(q=>Math.abs(q.t)<40).map(q=>q.s),b0=Math.min(...band)-7,b1=Math.max(...band)+7
    const inBand=r=>o.viaduct||r.p.every(q=>{const v=P.local(q.x,q.z);return Math.abs(v.t)>75||v.s>b0&&v.s<b1})&&(v=>v.s>b0-9&&v.s<b1+9)(P.local(...(q=>[q.x,q.z])(along(r,r.length/2))))
    while(queue.length){
      const r=queue.pop();P.roads.push(r);lines.push({p:r.p,w:r.width/2+SIDE})
      for(const [n,s] of [[nodes[r.a],0],[nodes[r.b],r.length]]){
        if(Math.abs(P.local(n.x,n.z).t)>(o.viaduct?345:150))continue
        const h=along(r,s).a
        for(const l of n.links)if(l.road.name===o.name&&!seen.has(l.road)&&inBand(l.road)&&Math.abs(Math.cos(along(l.road,l.dir>0?0:l.road.length).a-h))>.9){seen.add(l.road);queue.push(l.road)}
      }
    }
  }
  // Whatever crosses the axis: tracks, other streets, bike paths.
  const mine=new Set(P.roads),others=[]
  const reach=o.viaduct?290:o.rail?130:110
  const consider=(p,w,kind)=>{
    for(let i=1;i<p.length;i++){
      const a=P.local(p[i-1].x,p[i-1].z),b=P.local(p[i].x,p[i].z)
      if(a.s*b.s>0||a.s===b.s)continue
      const k=a.s/(a.s-b.s),t=a.t+(b.t-a.t)*k,m=(b.t-a.t)/(b.s-a.s)
      if(Math.abs(t)<reach&&Math.abs(m)<2.5)others.push({t,m,w:w*Math.hypot(1,m),kind})
    }
  }
  if(!o.rail)for(const p of rails)consider(p,2.6,'rail')
  for(const r of roadsNear(o.x,o.z,reach))if(!mine.has(r)&&!(o.name&&r.name===o.name)&&r.cls<5)consider(r.p,r.width/2+1.9,'road')
  for(const q of cycle)if(!q.tunnel)consider(q.p,Math.max(1.9,q.width/2+.4),'bike')
  for(const u of tunnels)if(u.name===o.name){
    const [a,b]=[u.p[0],u.p.at(-1)].map(q=>P.local(q.x,q.z).t)
    if(Math.abs(a+b)/2<reach)others.push({t:(a+b)/2,m:0,w:Math.abs(b-a)/2,kind:'tunnel'})
  }
  // Where the level road must resume: the first junction either way.
  let lo=-1e3,hi=1e3
  for(const r of P.roads)for(const n of [nodes[r.a],nodes[r.b]]){
    const {t}=P.local(n.x,n.z),side=n.links.some(l=>!mine.has(l.road))
    if(!side&&n.links.length>1)continue
    if(t<-14)lo=Math.max(lo,t+(side?5:0));else if(t>14)hi=Math.min(hi,t-(side?5:0))
  }
  const crossing=others.filter(q=>o.viaduct?q.kind!=='tunnel':q.kind==='rail'||q.kind==='tunnel'||o.rail&&(q.kind==='road'||!o.up)||Math.abs(q.t)<40)
  const f0=Math.min(...crossing.map(q=>q.t-q.w))-1.5,f1=Math.max(...crossing.map(q=>q.t+q.w))+1.5
  const ramp=o.ramp||55
  if(o.viaduct){const e=P.roads.flatMap(r=>[r.p[0],r.p.at(-1)]).map(q=>P.local(q.x,q.z).t);P.t0=Math.min(...e);P.t1=Math.max(...e);P.f0=P.t0+ramp;P.f1=P.t1-ramp}
  else{P.f0=f0;P.f1=f1;P.t0=Math.max(lo,f0-ramp);P.t1=Math.min(hi,f1+ramp)}
  P.top=o.up?RISE+(o.viaduct?.6:0):-DEPTH
  P.height=t=>t<=P.t0||t>=P.t1?0:t<P.f0?P.top*smooth((t-P.t0)/(P.f0-P.t0)):t>P.f1?P.top*smooth((P.t1-t)/(P.t1-P.f1)):P.top
  // Sampled edges, holes in the samples filled from their neighbours.
  if(!(P.t1>P.t0))continue
  const n=Math.ceil((P.t1-P.t0)/STEP);P.step=(P.t1-P.t0)/n;P.left=Array(n+1).fill(Infinity);P.right=Array(n+1).fill(-Infinity)
  for(const {p,w} of lines){
    const q=dense(p).map(v=>P.local(v.x,v.z))
    for(let i=1;i<q.length;i++){
      const a=q[i-1],b=q[i],mid=(a.t+b.t)/2
      if(mid<P.t0-4||mid>P.t1+4||o.rail&&Math.abs(a.s)>70)continue
      const wide=w/Math.max(.6,Math.abs(b.t-a.t)/(Math.hypot(b.t-a.t,b.s-a.s)||1))
      for(let k=Math.max(0,Math.floor((mid-P.t0)/P.step-.7));k<=Math.min(n,Math.ceil((mid-P.t0)/P.step+.7));k++){P.left[k]=Math.min(P.left[k],a.s-wide);P.right[k]=Math.max(P.right[k],a.s+wide)}
    }
  }
  if([...P.left,...P.right].some(v=>!Number.isFinite(v)))continue
  P.edge=(list,t)=>{const k=clamp((t-P.t0)/P.step,0,n),i=Math.min(n-1,Math.floor(k));return list[i]+(list[i+1]-list[i])*(k-i)}
  // Covers over a cutting, or openings through an embankment, nearest merged.
  const list=crossing.filter(q=>q.t+q.w>P.t0&&q.t-q.w<P.t1).sort((a,b)=>a.t-b.t)
  for(const q of list){
    const last=P.decks.at(-1)
    if(last&&q.t-q.w<last.t+last.w+.8){
      const e=Math.max(last.t+last.w,q.t+q.w),s=Math.min(last.t-last.w,q.t-q.w)
      last.t=(e+s)/2;last.w=(e-s)/2;if(q.kind==='rail'||last.kind==='tunnel')last.kind=q.kind;if(q.w>last.w*.9||!last.m)last.m=q.kind==='tunnel'?last.m:q.m
    }else P.decks.push({...q})
  }
  P.covered=(t,s)=>P.decks.some(q=>Math.abs(t-q.t-q.m*s)<q.w)
  // Is an embankment closed at this point, or can one walk through?
  P.solid=(t,s)=>o.viaduct?P.height(t)<4.4:!P.covered(t,s)
  P.others=others;passes.push(P)
  const c=[]
  for(let i=0;i<=n;i++)for(const s of [P.left[i],P.right[i]])c.push(P.world(P.t0+i*P.step,s))
  for(let i=0;i<n;i++){const q=c.slice(i*2,i*2+4);grid.add(P,Math.min(...q.map(v=>v.x)),Math.min(...q.map(v=>v.z)),Math.max(...q.map(v=>v.x)),Math.max(...q.map(v=>v.z)))}
  for(const r of P.roads)byRoad.set(r.id,P)
}

const find=(P,x,z,pad=0)=>{
  const q=P.local(x,z)
  return q.t>P.t0&&q.t<P.t1&&q.s>P.edge(P.left,q.t)-pad&&q.s<P.edge(P.right,q.t)+pad?q:null
}
export const elevated=(x,z)=>grid.at(x,z).length>0
// Surface height under a point, choosing the level closest to where one was.
export function level(x,z,was=0){
  const near=grid.at(x,z)
  if(!near.length)return relief(x,z)
  let ground=true,best=Infinity,h=0
  const offer=y=>{const d=Math.abs(y-was);if(d<best){best=d;h=y}}
  for(const P of new Set(near)){
    const q=find(P,x,z);if(!q)continue
    offer(P.height(q.t))
    if(P.up?P.solid(q.t,q.s):!P.covered(q.t,q.s))ground=false
  }
  if(ground)offer(0)
  return h
}
// Height of a given street at a point; bridges and tunnels never get confused.
export function roadLevel(road,x,z){const P=byRoad.get(road.id);return P?P.height(P.local(x,z).t):0}
export const apart=(a,b)=>Math.abs((a.base||0)-(b.base||0))>2.2
export const fits=(road,p)=>p.base===undefined||Math.abs(roadLevel(road,p.x,p.z)+relief(p.x,p.z)-p.base)<2.6
setFits(fits)
export const roofed=(x,z)=>grid.at(x,z).some(P=>{const q=find(P,x,z);return q&&(P.up?!P.solid(q.t,q.s):P.covered(q.t,q.s))})
export const passOf=road=>byRoad.get(road.id)
export const onPass=(x,z,pad=0)=>grid.at(x,z).some(P=>find(P,x,z,pad))

// ——— Walls: one-metre-high parapets above, retaining walls below
const wall=(P,t0,s0,t1,s1,lo,hi,opaque)=>{
  const a=P.world(t0,s0),b=P.world(t1,s1),l=dist(a,b);if(l<.05)return
  walls.add({x:a.x,z:a.z,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,l,thin:true,lo,hi,opaque},Math.min(a.x,b.x)-1.6,Math.min(a.z,b.z)-1.6,Math.max(a.x,b.x)+1.6,Math.max(a.z,b.z)+1.6)
}
for(const P of passes){
  for(const edge of [P.left,P.right])for(let i=1;i<edge.length;i++){
    const a=P.t0+(i-1)*P.step,b=a+P.step,m=(a+b)/2,s=(edge[i]+edge[i-1])/2,h=P.height(m)
    if(Math.abs(h)<.35)continue
    if(P.up){
      wall(P,a,edge[i-1],b,edge[i],h-1.4,h+4,false)
      if(P.solid(m,s)&&h>1.4)wall(P,a,edge[i-1],b,edge[i],-2,h-1.4,true)
    }else{
      if(!P.covered(m,s))wall(P,a,edge[i-1],b,edge[i],-1,4,false)
      if(h<-1)wall(P,a,edge[i-1],b,edge[i],-9,-1,true)
    }
  }
  if(!P.up)for(const q of P.decks)for(const k of [-1,1]){
    // The deck's own parapets, from one retaining wall to the other.
    const at=s=>q.t+q.m*s+k*q.w,l=P.edge(P.left,q.t),r=P.edge(P.right,q.t)
    if(P.height(at(0))<-1)wall(P,at(l),l,at(r),r,-1,4,false)
  }
}
// Nothing grows or stands in a cutting.
const clear=(list,g,q)=>prune(list,o=>(!q||o.q===q)&&onPass(o.x,o.z,.5),o=>g?.remove(e=>e===o||e.kind==='tree'&&e.x===o.x&&e.z===o.z,o.x,o.z))
clear(holes,holeGrid);clear(busStops)
onArrival(q=>{for(const l of [trees,lamps,poles,heads])clear(l,posts,q)})
// The woods of the mountain, clear of its paths and of the summit's belvedere.
const trails=new Grid(20)
for(const p of paths)for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i];if(relief(a.x,a.z)||relief(b.x,b.z))trails.add([a,b],Math.min(a.x,b.x)-4,Math.min(a.z,b.z)-4,Math.max(a.x,b.x)+4,Math.max(a.z,b.z)+4)}
const onTrail=(x,z)=>trails.at(x,z).some(([a,b])=>{const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<3.4})
prune(woods,o=>onTrail(o.x,o.z))
let shares=null
onArrival(function*(q){
  if(!shares){shares=new Map();for(const o of woods){const k=quartierAt(o);if(!shares.has(k))shares.set(k,[]);shares.get(k).push(o)}yield}
  let n=0
  for(const o of shares.get(q)||[]){
    if(!indoors(o.x,o.z)){trees.push({...o,q,girth:o.h*2.6});post(o.x,o.z,.2,'tree',{q,y:o.y})}
    if(!(++n%60))yield
  }
})

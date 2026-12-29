// Ground plan of the real borough, shared by the simulation and the renderer.
// Units are metres. +x is Montréal east, −z Montréal north. Heading 0 faces north.
import raw from './city.json' with {type:'json'}

export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
const point=([x,z])=>({x:x/10,z:z/10})
function unpack(list){
  const r=[];let x=0,z=0
  for(let i=0;i<list.length;i+=2){x+=list[i];z+=list[i+1];r.push({x:x/10,z:z/10})}
  return r
}
export function generator(seed){return ()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296}

export const names=raw.names
export const rails=raw.rails.map(unpack)
export const tunnels=raw.tunnels.map(([n,p])=>({name:names[n],p:unpack(p)}))
export const border=unpack(raw.border)
export const areas=raw.areas.map(([kind,name,p])=>({kind,name:names[name],p:unpack(p)}))
export const paths=raw.paths.map(unpack)
// Bike paths with their own line.
export const cycle=raw.cycle.map(([bits,w,p])=>({two:!!(bits&1),crossing:!!(bits&2),marked:!!(bits&4),surface:bits&8?'gravel':bits&16?'paving':'asphalt',rev:!!(bits&32),verte:!!(bits&64),tunnel:!!(bits&128),width:w/10,p:unpack(p)}))
const side=f=>f?{kind:f[0],width:f[1]/10,dir:f[2],two:!!f[3],post:!!f[4],buffer:f[5]/10}:null
export const cross=point(raw.cross),monument=point(raw.monument)
export const bixi=raw.bixi.map(point),busStops=raw.bus.map(point)
export const metro=raw.metro.map(([x,z,name])=>({...point([x,z]),name}))

// A hashed grid holding references to anything with a bounding box.
export class Grid{
  constructor(size){this.size=size;this.cells=new Map()}
  key(i,j){return i*4096+j}
  add(item,x0,z0,x1=x0,z1=z0){
    const s=this.size
    for(let i=Math.floor(x0/s);i<=Math.floor(x1/s);i++)for(let j=Math.floor(z0/s);j<=Math.floor(z1/s);j++){
      const k=this.key(i,j),c=this.cells.get(k)
      if(c)c.push(item);else this.cells.set(k,[item])
    }
  }
  at(x,z){return this.cells.get(this.key(Math.floor(x/this.size),Math.floor(z/this.size)))||none}
  // Items can repeat when they span several cells.
  *near(x,z,r){
    const s=this.size
    for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++)for(let j=Math.floor((z-r)/s);j<=Math.floor((z+r)/s);j++){
      const c=this.cells.get(this.key(i,j));if(c)yield* c
    }
  }
}
const none=[]
const PAD=1.6
export const storey=3.3
// Modelled in heroes.js. 255: a duplicate outline.
export const looks={school:2,audi:3,garage:4,market:5,gaspe:6,viateur:7,casgrain:8,north:9,vw:11}
const heights={2:10,3:4.4,4:8.2,5:5.6,6:42.5,7:32,8:46,9:35,11:7.8}
// Gas stations surveyed as one outline: only the shop is a building, the rest is
// a canopy (gas.js). Corners to keep, then the storefront; null leaves none.
const shops={1442:null,1775:[[0,1,2,3],3],9027:[null,4],9028:[[0,1,15,16],1]}
export const buildings=[],walls=new Grid(12)
const byId=new Map()
raw.buildings.forEach(([kind,floors,front,setback,list,look=0],id)=>{
  const shop=shops[id]
  if(look===255||shop===null)return
  let p=unpack(list)
  if(shop){floors=kind=1;front=shop[1];if(shop[0])p=shop[0].map(i=>p[i])}
  let x=0,z=0
  for(const q of p){x+=q.x;z+=q.z}
  const b={id,look,kind,floors,front,setback:setback/10,p,x:x/p.length,z:z/p.length,signs:[]}
  b.height=heights[look]||(kind===4?2.9:kind===2?12:floors*storey+.7)
  buildings.push(b);byId.set(id,b)
  p.forEach((u,i)=>{
    const v=p[(i+1)%p.length],l=Math.hypot(v.x-u.x,v.z-u.z)
    if(l<.05)return
    const w={x:u.x,z:u.z,dx:(v.x-u.x)/l,dz:(v.z-u.z)/l,l,b}
    walls.add(w,Math.min(u.x,v.x)-PAD,Math.min(u.z,v.z)-PAD,Math.max(u.x,v.x)+PAD,Math.max(u.z,v.z)+PAD)
  })
})
for(const [b,t,name] of raw.signs)byId.get(b)?.signs.push({t:t/100,name})

export function within(p,x,z){
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i].z>z)!==(p[j].z>z)&&x<(p[j].x-p[i].x)*(z-p[i].z)/(p[j].z-p[i].z)+p[i].x)c=!c
  return c
}
const lots=new Grid(40)
for(const b of buildings)lots.add(b,Math.min(...b.p.map(q=>q.x)),Math.min(...b.p.map(q=>q.z)),Math.max(...b.p.map(q=>q.x)),Math.max(...b.p.map(q=>q.z)))
export const indoors=(x,z)=>lots.at(x,z).some(b=>within(b.p,x,z))

// ——— Street graph
export const nodes=unpack(raw.nodes).map((p,id)=>({...p,id,links:[],signal:false}))
export const roads=raw.roads.map(([a,b,cls,one,width,name,list,sides,shared],id)=>{
  const p=unpack(list),at=[0]
  for(let i=1;i<p.length;i++)at.push(at[i-1]+dist(p[i],p[i-1]))
  const r={id,a,b,cls,one,width:width/10,name:names[name],p,at,length:at.at(-1),shared:!!shared,left:side(sides?.[0]),right:side(sides?.[1])}
  // l and r: room taken by bikes on each side, always leaving a lane to cars.
  const need=f=>f&&![1,4].includes(f.kind)?f.width+f.buffer:0
  r.l=need(r.left);r.r=need(r.right)
  const k=Math.min(1,Math.max(0,r.width-3.2)/(r.l+r.r||1));r.l*=k;r.r*=k
  return r
})
const segments=new Grid(40)
for(const r of roads){
  nodes[r.a].links.push({road:r,dir:1,to:r.b})
  nodes[r.b].links.push({road:r,dir:-1,to:r.a})
  for(let i=1;i<r.p.length;i++){
    const a=r.p[i-1],b=r.p[i]
    segments.add({r,i},Math.min(a.x,b.x),Math.min(a.z,b.z),Math.max(a.x,b.x),Math.max(a.z,b.z))
  }
}
const signalled=[]
for(const p of raw.signals.map(point)){
  let hit=null,d=17
  for(const {r} of segments.near(p.x,p.z,20))for(const n of [nodes[r.a],nodes[r.b]])if(r.cls<5&&n.links.length>2&&dist(n,p)<d){d=dist(n,p);hit=n}
  if(hit&&!hit.signal){hit.signal=true;signalled.push(hit)}
}
export function along(road,s,dir=1,offset=0){
  // Position on a road measured in its direction of travel; offset is rightward.
  let t=clamp(dir>0?s:road.length-s,0,road.length),i=1
  while(i<road.at.length-1&&road.at[i]<t)i++
  const a=road.p[i-1],b=road.p[i],l=road.at[i]-road.at[i-1]||1,k=(t-road.at[i-1])/l
  const dx=(b.x-a.x)/l*dir,dz=(b.z-a.z)/l*dir
  return {x:a.x+(b.x-a.x)*k-dz*offset,z:a.z+(b.z-a.z)*k+dx*offset,a:Math.atan2(dx,-dz)}
}
export function nearestRoad(p,test=r=>r.cls<5,reach=450){
  let best=null
  for(const span of [40,130,reach]){
    let d=Infinity
    for(const {r,i} of segments.near(p.x,p.z,span)){
      if(!test(r))continue
      const a=r.p[i-1],b=r.p[i],l=r.at[i]-r.at[i-1]||1e-6
      const t=clamp(((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/(l*l),0,1)
      const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,e=Math.hypot(p.x-x,p.z-z)
      if(e<d){d=e;best={road:r,s:r.at[i-1]+t*l,x,z,d,a:Math.atan2(b.x-a.x,a.z-b.z)}}
    }
    if(d<span*.9||span>=reach)break
  }
  return best
}
export const roadsNear=(x,z,r)=>{const s=new Set();for(const q of segments.near(x,z,r))s.add(q.r);return s}
export function corner(first,second){
  for(const n of nodes){
    const on=n.links.map(l=>l.road.name)
    if(on.includes(first)&&on.includes(second))return n
  }
  return null
}
export const streetNames=[...new Set(roads.filter(r=>r.cls<5&&r.name).map(r=>r.name))].sort((a,b)=>a.localeCompare(b,'fr'))
export function crossings(name){
  const found=new Map()
  for(const n of nodes){
    if(!n.links.some(l=>l.road.name===name)||beyond(n.x,n.z)>0)continue
    for(const l of n.links)if(l.road.name&&l.road.name!==name&&l.road.cls<5&&!found.has(l.road.name))found.set(l.road.name,n)
  }
  return [...found].sort((a,b)=>a[0].localeCompare(b[0],'fr'))
}

// ——— Directions (A* on the street graph)
const pace=[0,1,1,1.1,1.3,2.6]
let fits=()=>true
// levels.js supplies the test that tells a bridge from the street beneath it.
export const setFits=f=>{fits=f}
export function route(from,to,{strict=false}={}){
  const a=nearestRoad(from,r=>fits(r,from)),b=nearestRoad(to,r=>fits(r,to))
  if(!a||!b)return [from,to]
  const cost=(r,dir,l)=>l*pace[r.cls]*(r.one&&dir<0?(strict?40:1.7):1)
  const slice=(r,s,e)=>{
    const f=s<e?1:-1,pts=r.p.filter((_,i)=>(r.at[i]-s)*f>.01&&(e-r.at[i])*f>.01)
    return f>0?pts:pts.reverse()
  }
  const end={x:b.x,z:b.z},start={x:a.x,z:a.z}
  if(a.road===b.road)return [from,start,...slice(a.road,a.s,b.s),end,to]
  const goal=new Map([[b.road.a,cost(b.road,1,b.s)],[b.road.b,cost(b.road,-1,b.road.length-b.s)]])
  const g=new Map(),prev=new Map(),heap=[]
  const push=(n,f)=>{let i=heap.push([f,n])-1;while(i){const j=(i-1)>>1;if(heap[j][0]<=heap[i][0])break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j}}
  const pop=()=>{
    const top=heap[0],last=heap.pop()
    if(heap.length){heap[0]=last;let i=0
      for(;;){let j=2*i+1;if(j>=heap.length)break;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[i][0]<=heap[j][0])break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j}}
    return top
  }
  const relax=(n,v,by)=>{if(v<(g.get(n)??Infinity)){g.set(n,v);prev.set(n,by);push(n,v+dist(nodes[n],end))}}
  relax(a.road.b,cost(a.road,1,a.road.length-a.s),null)
  relax(a.road.a,cost(a.road,-1,a.s),null)
  let best=Infinity,last=null
  const done=new Set()
  while(heap.length){
    const [f,n]=pop()
    if(f>=best)break
    if(done.has(n))continue
    done.add(n)
    if(goal.has(n)&&g.get(n)+goal.get(n)<best){best=g.get(n)+goal.get(n);last=n}
    for(const l of nodes[n].links)relax(l.to,g.get(n)+cost(l.road,l.dir,l.road.length),{n,l})
  }
  if(last===null)return [from,to]
  const legs=[]
  let n=last
  for(;prev.get(n);n=prev.get(n).n)legs.unshift(prev.get(n).l)
  const pts=[from,start,...slice(a.road,a.s,n===a.road.b?a.road.length:0),{...point0(n)}]
  for(const l of legs)pts.push(...(l.dir>0?l.road.p:l.road.p.slice().reverse()).slice(1))
  pts.push(...slice(b.road,last===b.road.a?0:b.road.length,b.s),end,to)
  return pts.filter((p,i)=>!i||dist(p,pts[i-1])>.05)
}
const point0=n=>({x:nodes[n].x,z:nodes[n].z})
export const measure=line=>line.reduce((s,p,i)=>i?s+dist(p,line[i-1]):0,0)

// ——— Solid things
export const posts=new Grid(12)
export const post=(x,z,r,kind,extra)=>{const o={x,z,r,kind,...extra};posts.add(o,x-PAD,z-PAD,x+PAD,z+PAD);return o}
export const trees=raw.trees.map(([x,z,girth,kind])=>{
  // Trunk diameters come from the municipal survey, in centimetres.
  const t={x:x/10,z:z/10,girth,kind,h:kind===1?3+girth*.24:kind===2?2.6+girth*.1:4+Math.sqrt(girth)*1.35}
  if(girth>13)post(t.x,t.z,Math.max(.13,girth/200),'tree')
  return t
})
export const lamps=[],poles=[],holes=[]
{
  const random=generator(4021)
  for(const r of roads){
    const gap=r.cls===5?34:29
    for(let s=gap*.55,k=0;s<r.length-6;s+=gap,k++){
      const side=k%2?1:-1,q=along(r,s,1,side*(r.width/2+(r.cls===5?.35:.55)))
      if(indoors(q.x,q.z))continue
      let blocked=false
      for(const o of roadsNear(q.x,q.z,8))if(o!==r&&o.cls<5&&nearestOn(o,q)<o.width/2+.3)blocked=true
      if(blocked)continue
      const o=post(q.x,q.z,.13,'lamp');o.a=q.a-side*Math.PI/2
      ;(r.cls===5?poles:lamps).push(o)
    }
    if(r.cls<5&&r.length>30&&random()<.42){
      const s=12+random()*(r.length-24),q=along(r,s,1,(random()-.5)*r.width*.5)
      holes.push({x:q.x,z:q.z,r:.5+random()*.55})
    }
  }
}
export function nearestOn(r,p){
  let d=Infinity
  for(let i=1;i<r.p.length;i++){
    const a=r.p[i-1],b=r.p[i],l=r.at[i]-r.at[i-1]||1e-6
    const t=clamp(((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/(l*l),0,1)
    d=Math.min(d,Math.hypot(p.x-a.x-(b.x-a.x)*t,p.z-a.z-(b.z-a.z)*t))
  }
  return d
}
// Surveyed signals sit on the road axis; stand the posts on opposite corners
// of the junction instead, clear of every carriageway.
export const heads=[]
for(const n of signalled){
  for(const [i,j] of [[1,1],[-1,-1]]){
    for(let d=4;d<17;d+=.75){
      const x=n.x+i*d,z=n.z+j*d
      if([...roadsNear(x,z,12)].some(r=>r.cls<5&&nearestOn(r,{x,z})<r.width/2+.7))continue
      if(!indoors(x,z)&&!heads.some(h=>Math.hypot(h.x-x,h.z-z)<9))heads.push(post(x,z,.13,'signal'))
      break
    }
  }
}
export const holeGrid=new Grid(12)
for(const h of holes)holeGrid.add(h,h.x-1,h.z-1,h.x+1,h.z+1)

// Separate a disc from walls and posts. Returns the summed push or null. Walls
// with lo/hi only stop what stands at that height (parapets, retaining walls).
export function pushDisc(x,z,r,y=0){
  let px=0,pz=0,hit=false
  for(let pass=0;pass<3;pass++){
    let moved=false
    for(const w of walls.at(x+px,z+pz)){
      if(w.thin?y<w.lo||y>=w.hi:y<-3.5)continue
      const ox=x+px-w.x,oz=z+pz-w.z,t=clamp(ox*w.dx+oz*w.dz,0,w.l)
      const nx=ox-w.dx*t,nz=oz-w.dz*t,d=Math.hypot(nx,nz)
      if(d>=r)continue
      // Outward normal of a clockwise footprint is (dz,−dx).
      const side=ox*w.dz-oz*w.dx
      if(!w.thin&&side<0&&t>0&&t<w.l&&d<.9){px+=w.dz*(r+d);pz-=w.dx*(r+d)}
      else if(d>1e-6){px+=nx/d*(r-d);pz+=nz/d*(r-d)}
      else{px+=w.dz*r;pz-=w.dx*r}
      moved=hit=true
    }
    if(y>-1.5&&y<2.5)for(const o of posts.at(x+px,z+pz)){
      const nx=x+px-o.x,nz=z+pz-o.z,d=Math.hypot(nx,nz)
      if(d>=r+o.r)continue
      if(d>1e-6){px+=nx/d*(r+o.r-d);pz+=nz/d*(r+o.r-d)}else px+=r+o.r
      moved=hit=true
    }
    if(!moved)break
  }
  return hit?{x:px,z:pz}:null
}
// Free distance along a unit direction, for the camera and lines of sight.
export function clearance(x,z,dx,dz,reach,y=0){
  const seen=new Set()
  for(let t=0;t<=reach;t+=8)for(const w of walls.near(x+dx*t,z+dz*t,6)){
    if(seen.has(w)||(w.thin?!w.opaque||y<w.lo||y>=w.hi:y<-3.5))continue
    seen.add(w)
    const det=dx*w.dz-dz*w.dx
    if(Math.abs(det)<1e-9)continue
    const ox=w.x-x,oz=w.z-z,s=(ox*w.dz-oz*w.dx)/det,u=(ox*dz-oz*dx)/det
    if(s>=0&&s<reach&&u>=-.25&&u<=w.l+.25)reach=s
  }
  return reach
}
export const visible=(a,b)=>{const d=dist(a,b)||1;return clearance(a.x,a.z,(b.x-a.x)/d,(b.z-a.z)/d,d,a.base||0)>=d-.5}

// Distance past the borough limit (0 inside), with the closest border point.
export function beyond(x,z,out){
  if(within(border,x,z))return 0
  let best=Infinity
  for(let i=0,j=border.length-1;i<border.length;j=i++){
    const a=border[j],b=border[i],dx=b.x-a.x,dz=b.z-a.z
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1),d=Math.hypot(x-a.x-dx*t,z-a.z-dz*t)
    if(d<best){best=d;if(out){out.x=a.x+dx*t;out.z=a.z+dz*t}}
  }
  return best
}
export const LIMIT=100

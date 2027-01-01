// Ground plan of the real borough, shared by the simulation and the renderer.
// Units are metres. +x is Montréal east, −z Montréal north. Heading 0 faces north.
import {ville,sources,souterrain} from '#quartiers'
import {retouches} from './packs.js'
import {relief} from './relief.js'
import {replaces,oratory,TERRACE,MODELLED} from './monuments-liste.js'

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

const [LAT,LON]=ville.origine,TURN=ville.rotation*Math.PI/180
const project=([lat,lon])=>{
  const e=(lon-LON)*111320*Math.cos(LAT*Math.PI/180),n=(lat-LAT)*111132
  return {x:e*Math.cos(TURN)-n*Math.sin(TURN),z:-(e*Math.sin(TURN)+n*Math.cos(TURN))}
}
export const cross=project(ville.croix),monument=project(ville.monument)
export const metro=[...ville.metro.map(([x,z,name])=>({x,z,name})),...souterrain.stations.filter(s=>s.portes.length).map(({nom,o:[x,z]})=>({x,z,name:nom}))]

// ——— Districts. Streets and ground are known for the whole city from the
// start; buildings and trees come and go with the player (see the end of the file).
export function within(p,x,z){
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i].z>z)!==(p[j].z>z)&&x<(p[j].x-p[i].x)*(z-p[i].z)/(p[j].z-p[i].z)+p[i].x)c=!c
  return c
}
export const box=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of p){a=Math.min(a,q.x);b=Math.min(b,q.z);c=Math.max(c,q.x);d=Math.max(d,q.z)}return [a,b,c,d]}
export const quartiers=sources.map(({pack,rues,retouches,decor})=>({
  id:pack.id,nom:pack.nom,secteurs:pack.secteurs,departs:pack.departs||[],rues,retouches,decor,state:'away',
  rings:Object.values(rues.limites).flat().map(l=>{const p=unpack(l);return {p,box:box(p)}})
}))
const taken=new Set(quartiers.flatMap(q=>q.secteurs))
// A district also carries a fringe: what one sees past the limit. The part that
// belongs to an installed neighbour is left out, the neighbour brings its own.
const parts=(q,file)=>[[file.propre,false],...Object.entries(file.lisiere).filter(([n])=>!taken.has(n)).map(([,p])=>[p,true])]
const pieces=quartiers.flatMap(q=>parts(q,q.rues).map(([r,fringe])=>({q,r,fringe}))).sort((a,b)=>a.fringe-b.fringe)
// Two districts can share a fringe: draw each thing once.
const once=(key,list)=>{
  const seen=new Set(),out=[]
  for(const {q,r,fringe} of pieces)for(const o of list(r)){
    const k=key(o);if(fringe&&seen.has(k))continue
    seen.add(k);out.push([o,q,r,fringe])
  }
  return out
}
const shape=l=>l.slice(0,6).join()+l.length
export const rails=once(shape,r=>r.rails).map(([l])=>unpack(l))
export const tunnels=once(([,l])=>shape(l),r=>r.tunnels).map(([[n,l],,r])=>({name:r.names[n],p:unpack(l)}))
export const areas=once(o=>shape(o[2]),r=>r.areas).map(([[kind,name,l,holes=[]],q,r])=>({q,kind,name:r.names[name],p:unpack(l),holes:holes.map(unpack)})) // holes: islands
export const paths=once(shape,r=>r.paths).map(([l,q])=>Object.assign(unpack(l),{q}))
// Bike paths with their own line.
export const cycle=once(o=>shape(o[2]),r=>r.cycle).map(([[bits,w,p],q])=>({q,two:!!(bits&1),crossing:!!(bits&2),marked:!!(bits&4),surface:bits&8?'gravel':bits&16?'paving':'asphalt',rev:!!(bits&32),verte:!!(bits&64),tunnel:!!(bits&128),width:w/10,p:unpack(p)}))
const side=f=>f?{kind:f[0],width:f[1]/10,dir:f[2],two:!!f[3],post:!!f[4],buffer:f[5]/10}:null
const spots=k=>once(o=>o.join(),r=>r[k]).map(([o,q])=>({...point(o),q}))
export const bixi=spots('bixi'),busStops=spots('bus')

// Outer limit: the edges that no two sectors share.
export const limits=(()=>{
  const edges=new Map()
  for(const {rings} of quartiers)for(const {p} of rings)for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[j],b=p[i],u=a.x+','+a.z,v=b.x+','+b.z,k=u<v?u+' '+v:v+' '+u
    edges.has(k)?edges.set(k,null):edges.set(k,[a,b])
  }
  return [...edges.values()].filter(Boolean)
})()
export const extent=quartiers.flatMap(q=>q.rings).reduce((r,{box:b})=>[Math.min(r[0],b[0]),Math.min(r[1],b[1]),Math.max(r[2],b[2]),Math.max(r[3],b[3])],[1e9,1e9,-1e9,-1e9])
const holds=(q,x,z)=>q.rings.some(({p,box:b})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&within(p,x,z))
// Borders have thousands of corners and are asked about all the time: sort
// their edges in squares, and look only at the squares around the question.
const PLOT=200,plot=(i,j)=>i*4096+j
function borders(edges){
  const cells=new Map();let i0=1e9,j0=1e9,i1=-1e9,j1=-1e9
  for(const e of edges){
    const [a,b]=e,[x0,x1,z0,z1]=[Math.min(a.x,b.x),Math.max(a.x,b.x),Math.min(a.z,b.z),Math.max(a.z,b.z)].map(v=>Math.floor(v/PLOT))
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const k=plot(i,j),c=cells.get(k);if(c)c.push(e);else cells.set(k,[e])}
    i0=Math.min(i0,x0);i1=Math.max(i1,x1);j0=Math.min(j0,z0);j1=Math.max(j1,z1)
  }
  return {cells,i0,i1,j0,j1}
}
function nearestEdge({cells,i0,i1,j0,j1},x,z,out,cap=Infinity){
  const I=Math.floor(x/PLOT),J=Math.floor(z/PLOT),last=Math.max(Math.abs(I-i0),Math.abs(I-i1),Math.abs(J-j0),Math.abs(J-j1))
  // How far one can go from here without leaving the middle square.
  const room=Math.min(x-I*PLOT,(I+1)*PLOT-x,z-J*PLOT,(J+1)*PLOT-z)
  let best=Infinity
  const look=(i,j)=>{
    const c=cells.get(plot(i,j));if(c)for(const [a,b] of c){
      const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1),d=Math.hypot(x-a.x-dx*t,z-a.z-dz*t)
      if(d<best){best=d;if(out){out.x=a.x+dx*t;out.z=a.z+dz*t}}
    }
  }
  // Square rings, outwards, until nothing further could be closer.
  for(let r=Math.max(0,i0-I,I-i1,j0-J,J-j1);r<=last&&Math.min(best,cap)>room+(r-1)*PLOT;r++){
    const a=Math.max(i0,I-r),b=Math.min(i1,I+r)
    for(let j=Math.max(j0,J-r);j<=Math.min(j1,J+r);j++){
      if(j===J-r||j===J+r)for(let i=a;i<=b;i++)look(i,j)
      else{if(I-r>=i0)look(I-r,j);if(r&&I+r<=i1)look(I+r,j)}
    }
  }
  return best
}
for(const q of quartiers)q.edges=borders(q.rings.flatMap(({p})=>p.map((b,i)=>[p.at(i-1),b])))
const outline=borders(limits),crossed=new Set(quartiers.flatMap(q=>[...q.edges.cells.keys()])),whole=new Map()
// The district that holds a point. A square no border crosses has one answer.
function holder(x,z){
  const i=Math.floor(x/PLOT),j=Math.floor(z/PLOT),k=plot(i,j)
  if(crossed.has(k))return quartiers.find(q=>holds(q,x,z))
  if(!whole.has(k))whole.set(k,quartiers.find(q=>holds(q,(i+.5)*PLOT,(j+.5)*PLOT)))
  return whole.get(k)
}
// Distance past the limit of the installed city (0 inside), with the closest
// border point. Past `cap`, anything larger than it will do.
export const beyond=(x,z,out,cap)=>holder(x,z)?0:nearestEdge(outline,x,z,out,cap)
export const LIMIT=100
// Never more than the distance to a district, and much quicker.
for(const q of quartiers)q.box=box(q.rings.flatMap(({box:b})=>[{x:b[0],z:b[1]},{x:b[2],z:b[3]}]))
const wide=({box:b},p)=>Math.hypot(Math.max(b[0]-p.x,0,p.x-b[2]),Math.max(b[1]-p.z,0,p.z-b[3]))
export const distanceTo=(q,p)=>holds(q,p.x,p.z)?0:nearestEdge(q.edges,p.x,p.z)
export const quartierAt=p=>holder(p.x,p.z)||quartiers.reduce((a,b)=>distanceTo(a,p)<=distanceTo(b,p)?a:b)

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
  remove(test,x,z,r=2){
    const s=this.size
    for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++)for(let j=Math.floor((z-r)/s);j<=Math.floor((z+r)/s);j++){
      const k=this.key(i,j),c=this.cells.get(k);if(c?.some(test))this.cells.set(k,c.filter(o=>!test(o)))
    }
  }
  // Everything a district brought, when it goes.
  drop(q){for(const [k,c] of this.cells)if(c.some(o=>o.q===q)){const rest=c.filter(o=>o.q!==q);rest.length?this.cells.set(k,rest):this.cells.delete(k)}}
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
export const buildings=[],walls=new Grid(12)
const lots=new Grid(40)
export const indoors=(x,z)=>lots.at(x,z).some(b=>within(b.p,x,z))
// Corrections by hand, in retouches.json: see docs/quartiers.md.
function building(q,id,[kind,floors,front,setback,list]){
  const key=id>0?'way/'+id:'relation/'+-id,over=retouches[key],own=q.retouches[key],fix=over?{...own,...over}:own
  if(fix?.retirer)return null
  let p=unpack(list),look=0
  if(fix){
    kind=fix.type??kind;floors=fix.etages??floors;front=fix.facade??front
    if(fix.coins)p=fix.coins.map(i=>p[i])
    if(fix.contour)p=fix.contour.map(([x,z])=>({x,z}))
    // Packs name their own façades, pack/name; view.js draws them.
    if(fix.modele?.includes('/'))looks[fix.modele]??=100+Object.keys(looks).length
    if(fix.modele){look=looks[fix.modele];if(!look)throw Error(q.id+', retouches.json : modèle inconnu « '+fix.modele+' »')}
  }
  let x=0,z=0
  for(const o of p){x+=o.x;z+=o.z}
  x/=p.length;z/=p.length
  const mark=replaces(id,x,z)
  if(mark){if(mark.id==='biosphere')return null;look=MODELLED} // one walks in under the sphere
  return {q,id,look,kind,floors,front,base:relief(x,z),setback:setback/10,p,x,z,signs:[],color:fix?.couleur,trim:fix?.bordure,bare:fix?.escalier===false,height:fix?.hauteur||heights[look]||(kind===4?2.9:kind===2?12:floors*storey+.7)}
}
function raise(b){
  const [x0,z0,x1,z1]=box(b.p);buildings.push(b);b.q.buildings.push(b);lots.add(b,x0,z0,x1,z1)
  b.p.forEach((u,i)=>{
    const v=b.p[(i+1)%b.p.length],l=Math.hypot(v.x-u.x,v.z-u.z)
    if(l<.05)return
    const w={x:u.x,z:u.z,dx:(v.x-u.x)/l,dz:(v.z-u.z)/l,l,b,q:b.q}
    walls.add(w,Math.min(u.x,v.x)-PAD,Math.min(u.z,v.z)-PAD,Math.max(u.x,v.x)+PAD,Math.max(u.z,v.z)+PAD)
  })
}

// ——— Street graph
export const nodes=[],roads=[]
{
  // Junctions carry their OpenStreetMap number: two districts that mention the
  // same one share it, and that is all it takes to join their streets.
  for(const {r} of pieces){let n=0;r.osm=r.ids.map(d=>n+=d);r.at=unpack(r.nodes)}
  const seen=new Set(),raw=[],root=new Map(),top=n=>{while(root.get(n)!==n){root.set(n,root.get(root.get(n)));n=root.get(n)}return n}
  for(const {q,r,fringe} of pieces)for(const o of r.roads){
    const a=r.osm[o[0]],b=r.osm[o[1]],k=a+' '+b+' '+shape(o[6])
    if(fringe&&seen.has(k))continue
    seen.add(k);raw.push({q,r,fringe,o,a,b})
    for(const n of [a,b])if(!root.has(n))root.set(n,n)
    root.set(top(a),top(b))
  }
  // Isolated scraps of road confuse traffic and directions.
  const size=new Map();for(const n of root.keys())size.set(top(n),(size.get(top(n))||0)+1)
  const index=new Map(),nodeOf=(n,p)=>{if(!index.has(n)){index.set(n,nodes.length);nodes.push({...p,id:nodes.length,osm:n,links:[],signal:false})}return index.get(n)}
  for(const {q,r,fringe,o,a,b} of raw){
    if(size.get(top(a))<40)continue
    const [i,j,cls,one,width,name,list,sides,shared]=o,p=unpack(list),at=[0]
    for(let k=1;k<p.length;k++)at.push(at[k-1]+dist(p[k],p[k-1]))
    const road={id:roads.length,q,fringe,a:nodeOf(a,r.at[i]),b:nodeOf(b,r.at[j]),cls,one,width:width/10,name:r.names[name],p,at,length:at.at(-1),shared:!!shared,left:side(sides?.[0]),right:side(sides?.[1])}
    // For chance: the same whatever else is installed.
    road.seed=(a%1e6*7919+b%1e6*31+Math.round(road.length*10))%2147483647
    // l and r: room taken by bikes on each side, always leaving a lane to cars.
    const need=f=>f&&![1,4].includes(f.kind)?f.width+f.buffer:0
    road.l=need(road.left);road.r=need(road.right)
    const k=Math.min(1,Math.max(0,road.width-(road.one?3.2:4.4))/(road.l+road.r||1));road.l*=k;road.r*=k
    roads.push(road)
  }
}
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
for(const p of spots('signals')){
  let hit=null,d=17
  for(const {r} of segments.near(p.x,p.z,20))for(const n of [nodes[r.a],nodes[r.b]])if(r.cls<5&&n.links.length>2&&dist(n,p)<d){d=dist(n,p);hit=n}
  if(hit&&!hit.signal){hit.signal=true;hit.q=p.q;signalled.push(hit)}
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
const byName=new Map()
for(const n of nodes)for(const name of new Set(n.links.map(l=>l.road.name)))if(name){if(!byName.has(name))byName.set(name,[]);byName.get(name).push(n)}
export const corner=(first,second)=>(byName.get(first)||[]).find(n=>n.links.some(l=>l.road.name===second))||null
export const streetNames=[...new Set(roads.filter(r=>r.cls<5&&r.name).map(r=>r.name))].sort((a,b)=>a.localeCompare(b,'fr'))
export function crossings(name){
  const found=new Map()
  for(const n of byName.get(name)||[]){
    if(beyond(n.x,n.z)>0)continue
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
export const trees=[],lamps=[],poles=[],heads=[],holes=[],holeGrid=new Grid(12)
for(const r of roads){
  const random=generator(r.seed)
  if(r.cls>4||r.length<=30||random()>=.42)continue
  const s=12+random()*(r.length-24),q=along(r,s,1,(random()-.5)*r.width*.5),h={x:q.x,z:q.z,r:.5+random()*.55,q:r.q,on:r}
  holes.push(h);holeGrid.add(h,h.x-1,h.z-1,h.x+1,h.z+1)
}
function light(r){
  const gap=r.cls===5?34:29
  for(let s=gap*.55,k=0;s<r.length-6;s+=gap,k++){
    const side=k%2?1:-1,q=along(r,s,1,side*(r.width/2+(r.cls===5?.35:.55)))
    if(indoors(q.x,q.z)||[...roadsNear(q.x,q.z,8)].some(o=>o!==r&&o.cls<5&&nearestOn(o,q)<o.width/2+.3))continue
    ;(r.cls===5?poles:lamps).push(post(q.x,q.z,.13,'lamp',{q:r.q,a:q.a-side*Math.PI/2}))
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
function stand(n){
  for(const [i,j] of [[1,1],[-1,-1]])for(let d=4;d<17;d+=.75){
    const x=n.x+i*d,z=n.z+j*d
    if([...roadsNear(x,z,12)].some(r=>r.cls<5&&nearestOn(r,{x,z})<r.width/2+.7))continue
    if(!indoors(x,z)&&!heads.some(h=>Math.hypot(h.x-x,h.z-z)<9))heads.push(post(x,z,.13,'signal',{q:n.q}))
    break
  }
}

// Where the post with the street names goes: the closest spot to the middle of
// the junction that is clear of every carriageway, building and other post.
export function signSpot(n){
  for(let d=3;d<26;d+=.5)for(let i=0;i<16;i++){
    const a=Math.PI/4+i*Math.PI/8,x=n.x+Math.cos(a)*d,z=n.z+Math.sin(a)*d
    if([...roadsNear(x,z,14)].some(r=>r.cls<5&&nearestOn(r,{x,z})<r.width/2+.7)||indoors(x,z))continue
    if(![...posts.at(x,z)].some(o=>Math.hypot(o.x-x,o.z-z)<o.r+.4))return {x,z}
  }
  return null
}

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
    for(const o of posts.at(x+px,z+pz)){
      const h=y-(o.y||0);if(h<=-1.5||h>=2.5)continue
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

// ——— Districts come and go. Other modules hook in what they hang on a district:
// fn(q) runs once its walls stand, and may be a generator to spread the work.
const NEAR=1200,GONE=1800,arrivals=[],departures=[]
export function onArrival(fn){arrivals.push(fn);for(const q of quartiers)if(q.state==='here')for(const _ of fn(q)||[]);}
export const onDeparture=fn=>departures.push(fn)
function* build(q,decor){
  q.buildings=[]
  let n=0
  const known=new Set();for(const b of buildings)if(b.q!==q)known.add(b.id)
  for(const [part,fringe] of parts(q,decor)){
    const own=[];let id=0
    for(const [i,o] of part.buildings.entries()){
      id+=part.ids[i]
      const b=fringe&&known.has(id)?null:building(q,id,o)
      own.push(b);if(b)raise(b);if(!(++n%40))yield
    }
    for(const [i,t,name] of part.signs)if(own[i]&&!own[i].look)own[i].signs.push({t:t/100,name})
    for(const [x,z,girth,kind] of part.trees){
      // Trunk diameters come from the municipal survey, in centimetres.
      const t={q,x:x/10,z:z/10,y:relief(x/10,z/10),girth,kind,h:kind===1?3+girth*.24:kind===2?2.6+girth*.1:4+Math.sqrt(girth)*1.35}
      trees.push(t);if(girth>13)post(t.x,t.z,Math.max(.13,girth/200),'tree',{q,y:t.y});if(!(++n%80))yield
    }
  }
  if(quartierAt(oratory)===q)raise({q,id:0,look:MODELLED,kind:3,floors:12,front:-1,base:TERRACE,setback:0,p:oratory.areas[0].p.map(([x,z])=>({x,z})).reverse(),x:oratory.x,z:oratory.z,signs:[],bare:true,height:40})
  for(const r of roads)if(r.q===q){light(r);if(!(++n%20))yield}
  for(const k of signalled)if(k.q===q)stand(k)
  // Lamps already standing where this district now has a wall.
  for(const list of [lamps,poles]){
    const hit=new Set()
    for(const o of list.filter(o=>o.q!==q&&distanceTo(q,o)<200)){if(indoors(o.x,o.z))hit.add(o);if(!(++n%40))yield}
    if(hit.size)prune(list,o=>hit.has(o),o=>posts.remove(e=>e===o,o.x,o.z))
  }
  yield
  for(const fn of arrivals){yield* fn(q)||[];yield}
}
export function prune(list,test,each){for(let i=list.length;i--;)if(test(list[i])){each?.(list[i]);list.splice(i,1)}}
function release(q){
  for(const fn of departures)fn(q)
  for(const g of [walls,lots,posts])g.drop(q)
  for(const list of [buildings,trees,lamps,poles,heads]){const rest=list.filter(o=>o.q!==q);list.length=0;for(const o of rest)list.push(o)}
  q.buildings=[];q.state='away'
}
const queue=[];let running=null,around=null
// Fetch what comes near, let go of what is far. Cheap: call it now and then.
// Before the first picture, a short reach brings only the streets one stands in.
export function tend(p,failed=()=>{},reach=NEAR){
  around=p
  for(const q of quartiers){
    const d=distanceTo(q,p)
    if(q.state==='here'&&d>GONE)release(q)
    else if(q.state==='away'&&d<reach&&!(performance.now()<q.retry)){
      q.state='coming'
      Promise.resolve().then(q.decor).then(decor=>{queue.push({q,run:build(q,decor)})},e=>{q.state='away';q.retry=performance.now()+4000;failed(q,e)})
    }
  }
}
// Spend up to so many milliseconds building what has been fetched.
export function work(ms){
  const end=performance.now()+ms
  while((running||queue.length)&&performance.now()<end){
    // One at a time, the closest first.
    if(!running){queue.sort((a,b)=>distanceTo(b.q,around)-distanceTo(a.q,around));running=queue.pop()}
    if(running.run.next().done){running.q.state='here';running=null}
  }
}
// Is everything that could be touched from here in place?
export const ready=p=>quartiers.every(q=>q.state==='here'||wide(q,p)>150||distanceTo(q,p)>150)
// For tests and tools, which read from disk: the whole city at once.
export function loadAll(){for(const q of quartiers)if(q.state==='away'){for(const _ of build(q,q.decor()));q.state='here'}}
export const unload=release

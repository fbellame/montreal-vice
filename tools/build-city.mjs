// Compile raw open data into src/plateau/city.json.
//   node tools/build-city.mjs <osm.json> <trees.json>
// osm.json   : Overpass export (out body geom) of 45.503,-73.612,45.546,-73.552
// trees.json : Ville de Montréal, inventaire des arbres publics (datastore API)
// Everything is stored in decimetres. +x is Montréal "east" and −z Montréal
// "north", i.e. the map is turned 57° so that Saint-Denis runs straight up.
import {readFileSync,writeFileSync} from 'node:fs'

const [osmFile,treeFile]=process.argv.slice(2)
const osm=JSON.parse(readFileSync(osmFile)).elements
const trees=JSON.parse(readFileSync(treeFile)).result.records
const LAT=45.5245,LON=-73.583,TURN=-57*Math.PI/180
const kx=111320*Math.cos(LAT*Math.PI/180),ky=111132
const sin=Math.sin(TURN),cos=Math.cos(TURN)
const project=(lat,lon)=>{
  const e=(lon-LON)*kx,n=(lat-LAT)*ky
  return [e*cos-n*sin,-(e*sin+n*cos)]
}
const pt=g=>project(g.lat,g.lon)
const dm=v=>Math.round(v*10)
const area=p=>{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return s/2}
const inside=(x,z,p)=>{
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c
  return c
}
function toSegment(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1e-9
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l))
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
function simplify(p,tol){
  if(p.length<3)return p
  let far=0,at=0
  for(let i=1;i<p.length-1;i++){const d=toSegment(...p[i],p[0],p.at(-1));if(d>far){far=d;at=i}}
  if(far<=tol)return [p[0],p.at(-1)]
  return [...simplify(p.slice(0,at+1),tol).slice(0,-1),...simplify(p.slice(at),tol)]
}
function ring(p,tol){
  // Split a closed line at its farthest vertex before simplifying both halves.
  if(p.length>1&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<.05)p=p.slice(0,-1)
  if(p.length<3)return []
  let at=0,far=0
  p.forEach((q,i)=>{const d=Math.hypot(q[0]-p[0][0],q[1]-p[0][1]);if(d>far){far=d;at=i}})
  let r=[...simplify(p.slice(0,at+1),tol).slice(0,-1),...simplify([...p.slice(at),p[0]],tol).slice(0,-1)]
  if(area(r)<0)r.reverse()
  return r
}
function stitch(ways){
  const rest=ways.map(w=>w.slice()),rings=[]
  const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.05
  while(rest.length){
    const r=rest.shift()
    for(let more=true;more&&!same(r[0],r.at(-1));){
      more=false
      for(let i=0;i<rest.length;i++){
        const w=rest[i]
        if(same(w[0],r.at(-1)))r.push(...w.slice(1))
        else if(same(w.at(-1),r.at(-1)))r.push(...w.slice(0,-1).reverse())
        else continue
        rest.splice(i,1);more=true;break
      }
    }
    rings.push(r)
  }
  return rings
}
const tag=(e,k)=>e.tags?.[k]
const rings=e=>e.type==='way'?[e.geometry.map(pt)]
  :stitch(e.members.filter(m=>m.role!=='inner'&&m.geometry).map(m=>m.geometry.map(pt)))

const border=ring(stitch(osm.find(e=>e.type==='relation'&&tag(e,'boundary')&&tag(e,'name')==='Le Plateau-Mont-Royal')
  .members.filter(m=>m.geometry?.length).map(m=>m.geometry.map(pt))).sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)))[0],3)
const MARGIN=170
const outside=(x,z)=>{
  if(inside(x,z,border))return 0
  let d=Infinity
  for(let i=0,j=border.length-1;i<border.length;j=i++)d=Math.min(d,toSegment(x,z,border[j],border[i]))
  return d
}
const near=(x,z,m=MARGIN)=>outside(x,z)<m

// ——— Buildings
const buildings=[]
const known=[]
// Buildings with their own model (see looks in city.js), and their storeys.
const modelled=new Map([[172578348,[2,2]],[354702267,[3,1]],[354787507,[4,2]],[354701956,[5,1]],[1219284240,[6,11]],[222716116,[7,8]],[172575402,[8,12]],[150156489,[9,9]],[354788692,[11,2]]])
const twins=new Map()
for(const e of osm){
  const type=tag(e,'building')
  if(!type||['roof','construction','no','ruins'].includes(type)||e.type==='node'||Number(tag(e,'layer'))<0||tag(e,'location')==='underground')continue
  for(const raw of rings(e)){
    const p=ring(raw,.22)
    if(p.length<3)continue
    const a=area(p)
    if(a<11)continue
    const x=p.reduce((s,q)=>s+q[0],0)/p.length,z=p.reduce((s,q)=>s+q[1],0)/p.length
    if(!near(x,z))continue
    const holy=['church','cathedral','chapel','synagogue'].includes(type)||tag(e,'amenity')==='place_of_worship'
    const shed=['garage','garages','shed','hut','carport'].includes(type)||(type==='yes'&&a<38)
    const civic=['school','university','hospital','civic','public','office','industrial','warehouse','commercial','sports_hall','transportation','college','hotel'].includes(type)||['school','hospital','library','college','fire_station','police'].includes(tag(e,'amenity'))
    const model=modelled.get(e.id)
    // A large unspecified footprint is a plant or a store, not a triplex.
    const big=!holy&&!shed&&!civic&&['yes','retail'].includes(type)&&a>900
    const kind=holy?2:shed?4:civic||big||model?3:0
    const height=Number.parseFloat(tag(e,'height'))||0
    let floors=model?.[1]||Number.parseInt(tag(e,'building:levels'))||0
    if(!floors&&height)floors=Math.round(height/3.3)
    const b={p,a,x,z,kind,floors,front:-1,setback:0,look:model?.[0]||0,big:big&&!model,guess:!!model&&!tag(e,'building:levels')&&!height}
    // The same outline mapped twice: keep one, preferably the modelled one.
    if(a>150){
      const key=Math.round(a/60),twin=[key-1,key,key+1].flatMap(k=>twins.get(k)||[]).find(o=>Math.abs(o.x0-Math.min(...p.map(q=>q[0])))<1.5&&Math.abs(o.z0-Math.min(...p.map(q=>q[1])))<1.5&&Math.abs(o.b.a-a)<a*.03)
      if(twin){if(b.look&&!twin.b.look)twin.b.look=255;else b.look=255}
      else{if(!twins.has(key))twins.set(key,[]);twins.get(key).push({b,x0:Math.min(...p.map(q=>q[0])),z0:Math.min(...p.map(q=>q[1]))})}
    }
    if(floors&&kind===0&&!model)known.push(b)
    buildings.push(b)
  }
}
let seed=77
const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
for(const b of buildings){
  if(b.floors){if(b.guess)random();continue} // keeps every other guess unchanged
  if(b.kind===4){b.floors=1;continue}
  if(b.kind===2){b.floors=4;continue}
  if(b.kind===3){b.floors=2+Math.floor(random()*3);continue}
  // Borrow the storeys of a surveyed neighbour with a similar footprint.
  const pool=known.map(k=>[Math.hypot(k.x-b.x,k.z-b.z)*(1+Math.abs(Math.log(k.a/b.a))),k]).sort((m,n)=>m[0]-n[0]).slice(0,5)
  b.floors=Math.min(b.a>500?6:4,pool[Math.floor(random()*pool.length)][1].floors)
  if(b.a<60)b.floors=Math.min(2,b.floors)
}

// ——— Streets
const speeds={primary:1,secondary:2,tertiary:3,residential:4,unclassified:4,living_street:4,alley:5}
const names=['']
const nameId=n=>{if(!n)return 0;let i=names.indexOf(n);if(i<0)i=names.push(n)-1;return i}
const streets=osm.filter(e=>e.type==='way').map(e=>{
  let type=tag(e,'highway')?.replace('_link','')
  if(type==='service'&&tag(e,'service')==='alley')type='alley'
  // Streets dip under the railway; only private tunnels are left out.
  return speeds[type]&&!(tag(e,'tunnel')==='yes'&&(type==='alley'||!near(...pt(e.geometry[0]))))?{e,cls:speeds[type]}:null
}).filter(Boolean)
const uses=new Map()
for(const {e} of streets)e.nodes.forEach((n,i)=>uses.set(n,(uses.get(n)||0)+(i===0||i===e.nodes.length-1?2:1)))
let edges=[]
for(const {e,cls} of streets){
  let line=[],from=null
  const flush=to=>{
    if(line.length<2)return
    if(line.every(([x,z])=>near(x,z))){edges.push({from,to,line,cls,e});return}
    // A street leaving the map stops at the margin instead of vanishing.
    const stub=(p,id,back)=>{
      const kept=[p[0]]
      for(let i=1;i<p.length;i++){
        const [a,b]=[p[i-1],p[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8)||1
        for(let k=1;k<=n;k++){const q=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n];if(!near(...q)){i=p.length;break}kept.push(q)}
      }
      if(!near(...p[0])||kept.length<3)return
      const end='bord'+edges.length
      edges.push(back?{from:end,to:id,line:kept.reverse(),cls,e}:{from:id,to:end,line:kept,cls,e})
    }
    stub(line,from,false);stub(line.slice().reverse(),to,true)
  }
  e.nodes.forEach((n,i)=>{
    const p=pt(e.geometry[i])
    if(!line.length)from=n
    line.push(p)
    if(i&&uses.get(n)>1){flush(n);line=[p];from=n}
  })
}
// Keep the connected town; isolated scraps of road confuse traffic and GPS.
const links=new Map()
for(const s of edges)for(const [a,b] of [[s.from,s.to],[s.to,s.from]]){if(!links.has(a))links.set(a,[]);links.get(a).push(b)}
let best=new Set()
const seen=new Set()
for(const start of links.keys()){
  if(seen.has(start))continue
  const group=new Set([start]),queue=[start]
  while(queue.length)for(const n of links.get(queue.pop()))if(!group.has(n)){group.add(n);queue.push(n)}
  for(const n of group)seen.add(n)
  if(group.size>best.size)best=group
}
edges=edges.filter(s=>best.has(s.from))
const cells=new Map(),SIZE=40
const cell=(x,z)=>Math.floor(x/SIZE)+','+Math.floor(z/SIZE)
for(const b of buildings){
  for(let i=0;i<b.p.length;i++){
    const u=b.p[i],v=b.p[(i+1)%b.p.length],n=Math.max(1,Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])/20))
    const keys=new Set()
    for(let k=0;k<=n;k++)keys.add(cell(u[0]+(v[0]-u[0])*k/n,u[1]+(v[1]-u[1])*k/n))
    for(const k of keys){if(!cells.has(k))cells.set(k,[]);cells.get(k).push([u,v,b,i])}
  }
}
const around=(x,z)=>{const r=[];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)r.push(...cells.get(cell(x+i*SIZE,z+j*SIZE))||[]);return r}
const clearance=(x,z)=>{let d=30;for(const [u,v] of around(x,z))d=Math.min(d,toSegment(x,z,u,v));return d}
const nodeIds=new Map(),nodes=[]
const nodeOf=(id,p)=>{if(!nodeIds.has(id)){nodeIds.set(id,nodes.length);nodes.push(p)}return nodeIds.get(id)}
// Bike facilities drawn on the street itself, one record per side:
// [kind, width, direction, two-way, flexible posts, buffer]
// kind: 1 shared lane, 2 painted lane, 3 separate track, 4 bus lane, 6 own geometry
const facility=(e,side)=>{
  const t=e.tags,one=t.oneway==='yes',get=k=>t['cycleway:'+side+(k?':'+k:'')]??t['cycleway:both'+(k?':'+k:'')]
  let v=get('')
  if(!v&&(!one||side==='right'))v=t.cycleway
  const opposite=/^opposite/.test(v||'');v=(v||'').replace('opposite_','')
  const kind={shared_lane:1,lane:2,shoulder:2,track:3,share_busway:4}[v]
  if(!kind||kind===1&&one&&side==='left')return 0
  const way=get('oneway'),two=way==='no'&&kind>1&&kind<4,dir=opposite||way==='-1'||side==='left'&&!one&&way!=='yes'?-1:1
  const buffer=get('buffer')||get('buffer:'+(side==='left'?'right':'left')),post=/flex_post|bollard/.test(get('separation')||'')
  const width=Number.parseFloat(get('width'))||(kind===3?(two?3:1.9):two?2.8:1.6)
  return kind===1||kind===4?[kind,0,dir,0,0,0]:[kind,dm(width),dir,Number(two),Number(post),dm(buffer==='yes'?.6:Number.parseFloat(buffer)||(kind===3||post?.45:.12))]
}
const roads=edges.map(({from,to,line,cls,e})=>{
  let one=tag(e,'oneway')==='yes'?1:tag(e,'oneway')==='-1'?-1:0
  const lanes=Number.parseInt(tag(e,'lanes'))||0
  let width=cls===5?4.6:cls===4?9.2:Math.max(cls===1?14:cls===2?11.5:10,(lanes||2)*3.1+(cls===3?3.4:2.4))
  if(one&&cls<4)width=Math.max(8.5,(lanes||2)*3.2+2.2)
  const gaps=[]
  for(let i=1;i<line.length;i++){
    const [a,b]=[line[i-1],line[i]],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/8))
    for(let k=0;k<n;k++)gaps.push(clearance(a[0]+(b[0]-a[0])*(k+.5)/n,a[1]+(b[1]-a[1])*(k+.5)/n))
  }
  gaps.sort((a,b)=>a-b)
  const room=gaps[Math.floor(gaps.length*.12)]
  width=Math.max(cls===5?3.4:6.2,Math.min(width,room*2-(cls===5?.5:3.6)))
  const ends=[nodeOf(from,line[0]),nodeOf(to,line.at(-1))]
  let sides=cls<5?[facility(e,'left'),facility(e,'right')]:[0,0]
  if(one<0){line=line.slice().reverse();ends.reverse();one=1;sides=[sides[1],sides[0]].map(f=>f&&[f[0],f[1],-f[2],...f.slice(3)])}
  return {ends,cls,one,width,sides,shared:tag(e,'cyclestreet')==='yes',name:nameId(tag(e,'name')),line:simplify(line,.25)}
})

// Orient houses: the facade is the wall facing the closest proper street.
const roadCells=new Map()
for(const r of roads){
  if(r.cls===5)continue
  for(let i=1;i<r.line.length;i++){
    const [a,b]=[r.line[i-1],r.line[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/15)||1
    const keys=new Set();for(let k=0;k<=n;k++)keys.add(cell(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))
    for(const k of keys){if(!roadCells.has(k))roadCells.set(k,[]);roadCells.get(k).push([a,b,r])}
  }
}
const roadsAround=(x,z)=>{const s=new Set();for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of roadCells.get(cell(x+i*SIZE,z+j*SIZE))||[])s.add(q);return [...s]}
for(const b of buildings){
  if(b.kind===4)continue
  let score=36
  b.p.forEach((u,i)=>{
    const v=b.p[(i+1)%b.p.length],l=Math.hypot(v[0]-u[0],v[1]-u[1])
    if(l<3.2)return
    const nx=(v[1]-u[1])/l,nz=-(v[0]-u[0])/l
    const mx=(u[0]+v[0])/2,mz=(u[1]+v[1])/2
    for(const [a,c,r] of roadsAround(mx,mz)){
      const dx=c[0]-a[0],dz=c[1]-a[1],k=Math.max(0,Math.min(1,((mx-a[0])*dx+(mz-a[1])*dz)/(dx*dx+dz*dz||1)))
      const tx=a[0]+k*dx-mx,tz=a[1]+k*dz-mz,d=Math.hypot(tx,tz)
      if(d>34||(tx*nx+tz*nz)/(d||1)<.8)continue
      const s=d-Math.min(l,8)*.45+(r.cls===4?0:-2)
      if(s<score){score=s;b.front=i;b.setback=d-r.width/2}
    }
  })
}

// ——— Shops and their signs, pinned to the nearest street wall
const signs=[]
const shopTypes=['restaurant','cafe','bar','fast_food','pub','pharmacy','bank','theatre','cinema','library','ice_cream']
for(const e of osm){
  const name=tag(e,'name')
  if(!name||name.length>30||e.type!=='node'||!(tag(e,'shop')||shopTypes.includes(tag(e,'amenity')))||tag(e,'shop')==='vacant')continue
  const [x,z]=project(e.lat,e.lon)
  if(!near(x,z,60))continue
  let hit=null,d=14
  for(const [u,v,b,i] of around(x,z)){
    if(b.front!==i||b.kind===4||b.look)continue
    const s=toSegment(x,z,u,v)
    if(s<d){d=s;hit=[u,v,b]}
  }
  if(!hit)continue
  const [u,v,b]=hit,l=Math.hypot(v[0]-u[0],v[1]-u[1])
  const t=Math.max(0,Math.min(1,((x-u[0])*(v[0]-u[0])+(z-u[1])*(v[1]-u[1]))/(l*l)))
  if(b.kind===0||b.big)b.kind=1
  ;(b.signs??=[]).push([t,name])
}
for(const b of buildings)for(const [t,name] of b.signs||[])signs.push([b,t,name])

// ——— Ground
const areas=[]
const addArea=(kind,poly,name='')=>{
  const p=ring(poly,.4)
  if(p.length<3||area(p)<20||!p.some(([x,z])=>near(x,z)))return
  areas.push({kind,p,name:nameId(name),a:area(p)})
}
for(const e of osm){
  if(e.type==='node')continue
  const l=tag(e,'leisure'),u=tag(e,'landuse'),n=tag(e,'natural'),h=tag(e,'amenity')
  const kind=n==='water'?5:['pitch','track'].includes(l)?2:l==='playground'?3:l==='swimming_pool'?5:h==='parking'?4
    :['park','garden','dog_park'].includes(l)||['grass','cemetery','forest','recreation_ground','meadow','allotments','village_green'].includes(u)||n==='wood'?1:0
  if(!kind||tag(e,'building')||tag(e,'parking')==='underground'||tag(e,'parking')==='multi-storey')continue
  for(const r of rings(e)){
    if(e.type==='way'&&Math.hypot(r[0][0]-r.at(-1)[0],r[0][1]-r.at(-1)[1])>1)continue
    addArea(kind,r,l==='park'?tag(e,'name'):'')
  }
}
const rank={1:0,4:1,2:2,3:3,5:4}
areas.sort((a,b)=>rank[a.kind]-rank[b.kind]||b.a-a.a)
const paths=[]
for(const e of osm){
  const h=tag(e,'highway'),f=tag(e,'footway')
  if(e.type!=='way'||!['footway','path','pedestrian','steps'].includes(h)||['sidewalk','crossing','traffic_island','link'].includes(f)||tag(e,'indoor')==='yes'||tag(e,'tunnel'))continue
  const line=e.geometry.map(pt)
  if(!line.every(([x,z])=>near(x,z,MARGIN)))continue
  const closed=line.length>3&&Math.hypot(line[0][0]-line.at(-1)[0],line[0][1]-line.at(-1)[1])<.1
  if(h==='pedestrian'&&closed&&tag(e,'area')==='yes'){addArea(6,line);continue}
  paths.push(simplify(line,.4))
}
// ——— Bike paths and tracks mapped on their own line
const cycle=[],edgeLength=r=>r.line.reduce((s,p,i)=>i?s+Math.hypot(p[0]-r.line[i-1][0],p[1]-r.line[i-1][1]):0,0)
for(const e of osm){
  if(e.type!=='way'||tag(e,'highway')!=='cycleway'||tag(e,'indoor')==='yes')continue
  const line=e.geometry.map(pt);if(!line.every(([x,z])=>near(x,z)))continue
  const t=e.tags,crossing=t.cycleway==='crossing',two=(t['oneway:bicycle']||t.oneway)!=='yes'
  const surface=/gravel|compacted|dirt|ground/.test(t.surface||'')?8:/paving|concrete|sett/.test(t.surface||'')?16:0
  const width=Math.max(1.4,Math.min(4.5,Number.parseFloat(t.width)||(two?3:1.8)))
  const marked=crossing&&!['no',undefined].includes(t['crossing:markings'])
  // Does it run along a carriageway? Then it takes room from that side of it.
  const votes=new Map()
  const fine=[line[0]];for(let i=1;i<line.length;i++){const [a,b]=[line[i-1],line[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8)||1;for(let k=1;k<=n;k++)fine.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}
  if(!crossing)for(let i=1;i<fine.length;i++){
    const [a,b]=[fine[i-1],fine[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5)continue
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l
    let best=null,d=14
    for(const r of roads){
      if(r.cls===5)continue
      for(let j=1;j<r.line.length;j++){
        const [p,q]=[r.line[j-1],r.line[j]],s=toSegment(x,z,p,q);if(s>=d)continue
        const m=Math.hypot(q[0]-p[0],q[1]-p[1])||1,vx=(q[0]-p[0])/m,vz=(q[1]-p[1])/m
        if(Math.abs(ux*vx+uz*vz)<.93)continue
        const right=(x-p[0])*-vz+(z-p[1])*vx>0
        d=s;best={r,right,room:r.width/2-s+width/2}
      }
    }
    if(best&&best.room>-1.2){const k=roads.indexOf(best.r)*2+Number(best.right),v=votes.get(k)||{...best,l:0};v.l+=l;v.room=Math.max(v.room,best.room);votes.set(k,v)}
  }
  for(const v of votes.values()){
    // Merely touching a street's end is not running along it.
    if(v.room>.25&&v.l>Math.min(12,edgeLength(v.r)*.4)){const s=v.right?1:0,w=Math.min(4.4,v.room+.35);if(!v.r.sides[s]||v.r.sides[s][0]===1||v.r.sides[s][0]===6&&v.r.sides[s][1]<dm(w))v.r.sides[s]=[6,dm(w),1,0,0,0]}
  }
  cycle.push([Number(two)+(crossing?2:0)+(marked?4:0)+surface+(t.rcn==='yes'?32:0)+(t.ncn==='yes'?64:0)+(t.tunnel==='yes'?128:0),dm(width),simplify(line,.15)])
}

// ——— Railway, and the stretches of street that are covered or carried over it
const rails=osm.filter(e=>e.type==='way'&&tag(e,'railway')==='rail').flatMap(e=>{
  const runs=[[]];for(const p of e.geometry.map(pt))near(...p)?runs.at(-1).push(p):runs.push([])
  return runs.filter(r=>r.length>1).map(r=>flat(simplify(r,.08)))
})
const structures=k=>streets.filter(({e,cls})=>cls<5&&tag(e,k)&&tag(e,k)!=='no'&&e.geometry.map(pt).some(p=>near(...p,60)))
  .map(({e})=>[nameId(tag(e,'name')),flat(e.geometry.map(pt))])

// ——— Furniture
const spots=(test,m=60)=>osm.filter(e=>e.type==='node'&&test(e)).map(e=>[...project(e.lat,e.lon),e]).filter(([x,z])=>near(x,z,m))
const onRoad=(x,z,gap=0)=>{
  for(const [a,b,r] of roadsAround(x,z)){
    if(toSegment(x,z,a,b)<r.width/2+gap)return true
  }
  return false
}
const planted=[]
for(const t of trees){
  const [x,z]=project(+t.Latitude,+t.Longitude)
  if(!near(x,z)||onRoad(x,z,.2))continue
  if(around(x,z).some(([u,v])=>toSegment(x,z,u,v)<.6))continue
  const kind=/^(Picea|Pinus|Abies|Thuja|Larix|Tsuga|Juniperus)/.test(t.Essence_latin||'')?1:/^(Malus|Syringa|Prunus|Amelanchier|Crataegus)/.test(t.Essence_latin||'')?2:0
  planted.push([dm(x),dm(z),Math.max(4,Math.min(90,Math.round(+t.DHP)||10)),kind])
}
function flat(p){
  // First vertex absolute, then deltas: compresses very well.
  const r=[];let a=0,b=0
  for(const [x,z] of p){const u=dm(x),v=dm(z);r.push(u-a,v-b);a=u;b=v}
  return r
}
const metro=osm.filter(e=>tag(e,'railway')==='station'&&tag(e,'station')==='subway'||tag(e,'railway')==='station'&&e.type==='node').map(e=>[...(e.type==='node'?project(e.lat,e.lon):pt(e.geometry[0])),tag(e,'name')]).filter(([x,z])=>near(x,z,60))
const at=(lat,lon)=>project(lat,lon).map(dm)
const city={
  border:flat(border),names,
  nodes:flat(nodes),
  roads:roads.map(r=>[...r.ends,r.cls,r.one,dm(r.width),r.name,flat(r.line),...r.sides.some(Boolean)||r.shared?[r.sides,Number(r.shared)]:[]]),
  buildings:buildings.map(b=>[b.kind,Math.min(40,b.floors),b.front,Math.max(0,dm(b.setback)),flat(b.p),...b.look?[b.look]:[]]),
  signs:signs.map(([b,t,name])=>[buildings.indexOf(b),Math.round(t*100),name]),
  areas:areas.map(a=>[a.kind,a.name,flat(a.p)]),
  paths:paths.map(flat),
  cycle:cycle.map(([bits,w,l])=>[bits,w,flat(l)]),
  trees:planted,
  signals:spots(e=>tag(e,'highway')==='traffic_signals').map(([x,z])=>[dm(x),dm(z)]),
  bixi:spots(e=>tag(e,'amenity')==='bicycle_rental').map(([x,z])=>[dm(x),dm(z)]),
  bus:spots(e=>tag(e,'highway')==='bus_stop').map(([x,z])=>[dm(x),dm(z)]),
  metro:metro.map(([x,z,n])=>[dm(x),dm(z),n]),
  rails,tunnels:structures('tunnel'),bridges:structures('bridge'),
  cross:at(45.50873,-73.58743),monument:at(45.51449,-73.58562)
}
const json=JSON.stringify(city)
writeFileSync(new URL('../src/plateau/city.json',import.meta.url),json)
const xs=border.map(p=>p[0]),zs=border.map(p=>p[1])
console.log('étendue',[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)].map(Math.round),'ko',Math.round(json.length/1024))
for(const k of Object.keys(city))console.log(k,city[k].length,Math.round(JSON.stringify(city[k]).length/1024)+' ko')
console.log('doublons',buildings.filter(b=>b.look===255).length,'grands',buildings.filter(b=>b.big).length)
console.log('façades',buildings.filter(b=>b.front>=0).length,'étages',[1,2,3,4,5].map(n=>buildings.filter(b=>b.floors===n).length).join('/'),'kinds',[0,1,2,3,4].map(n=>buildings.filter(b=>b.kind===n).length).join('/'),'metro',metro.map(m=>m[2]).join())
const sb=buildings.filter(b=>b.kind===0&&b.front>=0).map(b=>b.setback).sort((a,b)=>a-b);console.log('recul',[.1,.25,.5,.75,.9].map(q=>sb[Math.floor(sb.length*q)].toFixed(1)).join())

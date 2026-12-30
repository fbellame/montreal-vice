// Draw the map of a district from open data.
//   npm run quartier -- <dossier> ["Secteur" "Secteur"…]
// The sectors are needed the first time; pack.json remembers them. Generated
// files are never edited by hand: corrections go to retouches.json.
// Everything is in decimetres. +x is Montréal "east" and −z Montréal "north":
// the map is turned 57° so that Saint-Denis runs straight up.
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {ville,project,unproject,dm,flat,box,division,ownerIn,gapTo,toSegment,inside} from './plan.mjs'
import {osm,outlines,trees as inventory} from './sources.mjs'

const [id,...asked]=process.argv.slice(2),root=new URL('../quartiers/',import.meta.url)
const stop=why=>{console.error(why);process.exit(1)}
if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id||''))stop('Usage : npm run quartier -- mile-end "Mile End"')
const dir=new URL(id+'/',root),json=(url,none)=>existsSync(url)?JSON.parse(readFileSync(url)):none
const pack=json(new URL('pack.json',dir),null)??{id,nom:asked[0],secteurs:asked,auteurs:[{github:'TON-PSEUDO',modele:'MODELE'}],licence:'MIT-0',version:'0.1.0'}
if(asked.length)pack.secteurs=asked
const all=division(),mine=pack.secteurs.map(n=>all.find(s=>s.nom===n)??stop('Secteur inconnu : '+n+'\nChoix : '+all.map(s=>s.nom).join(', ')))
if(!mine.length)stop('Nomme au moins un secteur. Choix : '+all.map(s=>s.nom).join(', '))
if(existsSync(root))for(const other of readdirSync(root))if(other!==id){
  const taken=(json(new URL(other+'/pack.json',root),{}).secteurs||[]).filter(n=>pack.secteurs.includes(n))
  if(taken.length)stop('Déjà dans « '+other+' » : '+taken.join(', '))
}
// FRINGE: what is drawn past the limit while the neighbour is not installed.
// CONTEXT: what is read around, so that widths and façades are the true ones.
const FRINGE=170,CONTEXT=330
const gap=gapTo(mine),owner=ownerIn(all),corners=box(mine.flatMap(s=>s.rings.flatMap(r=>r.p)))
const [x0,z0,x1,z1]=[corners[0]-CONTEXT,corners[1]-CONTEXT,corners[2]+CONTEXT,corners[3]+CONTEXT]
const geo=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>unproject(...p)),bounds=[Math.min(...geo.map(g=>g[0])),Math.min(...geo.map(g=>g[1])),Math.max(...geo.map(g=>g[0])),Math.max(...geo.map(g=>g[1]))]
const around0=([s,w,n,e])=>{
  // Is any part of this tile within reach of the district?
  for(let i=0;i<=10;i++)for(let j=0;j<=10;j++)if(gap(...project(s+(n-s)*i/10,w+(e-w)*j/10),CONTEXT+200)<CONTEXT+200)return true
  return false
}
const world=await osm(around0,bounds,ville.date)
const touches=json(new URL('retouches.json',dir),{})

// ——— Geometry
const pt=g=>project(g.lat,g.lon)
const area=p=>{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return s/2}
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
  const r=[...simplify(p.slice(0,at+1),tol).slice(0,-1),...simplify([...p.slice(at),p[0]],tol).slice(0,-1)]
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
  :stitch(e.members.filter(m=>m.role!=='inner'&&m.geometry?.length).map(m=>m.geometry.map(pt)))
// Islands: the inner rings of a water body.
const islands=e=>e.type==='way'?[]:stitch(e.members.filter(m=>m.role==='inner'&&m.geometry?.length).map(m=>m.geometry.map(pt)))
const middle=p=>{
  let half=0;for(let i=1;i<p.length;i++)half+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])
  half/=2
  for(let i=1;i<p.length;i++){
    const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])
    if(l&&half<=l)return [p[i-1][0]+(p[i][0]-p[i-1][0])*half/l,p[i-1][1]+(p[i][1]-p[i-1][1])*half/l]
    half-=l
  }
  return p[0]
}
const centre=p=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]
// Everything has one owner: the sector around its middle. '' is ours, a name a
// neighbour close enough to be seen, null too far to matter.
const names=new Set(pack.secteurs)
const place=(at,points=[at])=>{
  if(!points.some(p=>gap(...p,FRINGE)<FRINGE))return null
  const o=owner(...at);return names.has(o)?'':o||'—'
}

// ——— Buildings
const buildings=[],known=[],twins=new Map()
for(const e of world){
  const type=tag(e,'building')
  if(!type||['roof','construction','no','ruins'].includes(type)||e.type==='node'||Number(tag(e,'layer'))<0||tag(e,'location')==='underground')continue
  for(const raw of rings(e)){
    const p=ring(raw,.22)
    if(p.length<3)continue
    const a=area(p)
    if(a<11)continue
    const [x,z]=centre(p)
    if(gap(x,z,CONTEXT)>=CONTEXT)continue
    const holy=['church','cathedral','chapel','synagogue'].includes(type)||tag(e,'amenity')==='place_of_worship'
    const shed=['garage','garages','shed','hut','carport'].includes(type)||(type==='yes'&&a<38)
    const civic=['school','university','hospital','civic','public','office','industrial','warehouse','commercial','sports_hall','transportation','college','hotel'].includes(type)||['school','hospital','library','college','fire_station','police'].includes(tag(e,'amenity'))
    const model=!!touches[e.type+'/'+e.id]?.modele
    // A large unspecified footprint is a plant or a store, not a triplex.
    const big=!holy&&!shed&&!civic&&['yes','retail'].includes(type)&&a>900
    const kind=holy?2:shed?4:civic||big||model?3:0
    const height=Number.parseFloat(tag(e,'height'))||0
    let floors=Number.parseInt(tag(e,'building:levels'))||0
    if(!floors&&height)floors=Math.round(height/3.3)
    // Relations are numbered below zero, apart from ways.
    const b={id:e.type==='way'?e.id:-e.id,p,a,x,z,kind,floors,front:-1,setback:0,model,big:big&&!model}
    // The same outline mapped twice: keep one, preferably the modelled one.
    if(a>150){
      const key=Math.round(a/60),[bx,bz]=box(p),twin=[key-1,key,key+1].flatMap(k=>twins.get(k)||[]).find(o=>Math.abs(o.bx-bx)<1.5&&Math.abs(o.bz-bz)<1.5&&Math.abs(o.b.a-a)<a*.03)
      if(twin){if(!b.model||twin.b.model)continue;twin.b.dropped=true}
      else{if(!twins.has(key))twins.set(key,[]);twins.get(key).push({b,bx,bz})}
    }
    if(floors&&kind===0)known.push(b)
    buildings.push(b)
  }
}
// Off the island most houses are missing from OpenStreetMap: outlines seen from
// the air fill the gaps, clear of what is mapped and of the streets.
if(mine.some(s=>['Laval','Longueuil'].includes(s.arrondissement))){
  const S=60,grid=new Map(),cellsOf=(p,pad,f)=>{const [a,b,c,d]=box(p);for(let i=Math.floor((a-pad)/S);i<=Math.floor((c+pad)/S);i++)for(let j=Math.floor((b-pad)/S);j<=Math.floor((d+pad)/S);j++)f(i+','+j)}
  const put=(p,o)=>cellsOf(p,0,k=>{if(!grid.has(k))grid.set(k,[]);grid.get(k).push(o)})
  for(const b of buildings)put(b.p,{p:b.p,x:b.x,z:b.z})
  for(const e of world)if(e.type==='way'&&/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)/.test(tag(e,'highway')||''))for(let i=1;i<e.geometry.length;i++){const l=[pt(e.geometry[i-1]),pt(e.geometry[i])];put(l,{l})}
  let n=0
  for(const raw of await outlines(bounds)){
    const p=ring(raw.map(([lon,lat])=>project(lat,lon)),.5),a=p.length>2?area(p):0;if(a<14)continue
    const [x,z]=centre(p);if(gap(x,z,CONTEXT)>=CONTEXT)continue
    const near=new Set();cellsOf(p,8,k=>{for(const o of grid.get(k)||[])near.add(o)})
    if([...near].some(o=>o.l?p.some(q=>toSegment(...q,...o.l)<6)||toSegment(x,z,...o.l)<6:inside(o.x,o.z,p)||inside(x,z,o.p)||p.some(q=>inside(...q,o.p))||o.p.some(q=>inside(...q,p))))continue
    // Numbered by their place, far above OpenStreetMap's own numbers.
    const id=9e14+Math.round((x+50000)*10)*1e6+Math.round((z+50000)*10),b={id,p,a,x,z,kind:a<38?4:a>900?3:0,floors:a<38?1:0,front:-1,setback:0,model:false,big:a>900}
    buildings.push(b);put(p,{p,x,z});n++
  }
  console.log(n,'bâtiments ajoutés des empreintes aériennes')
}
const lottery=seed=>()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
for(const b of buildings){
  if(b.floors)continue
  // Chance hangs on the building's own number, never on its place in the list.
  const random=lottery(Math.imul(b.id%2147483647,2654435)+Math.round(b.x));random();random()
  if(b.kind===4)b.floors=1
  else if(b.kind===2)b.floors=4
  else if(b.kind===3)b.floors=2+Math.floor(random()*3)
  else{
    // Borrow the storeys of a surveyed neighbour with a similar footprint.
    const pool=known.filter(k=>Math.abs(k.x-b.x)<250&&Math.abs(k.z-b.z)<250).map(k=>[Math.hypot(k.x-b.x,k.z-b.z)*(1+Math.abs(Math.log(k.a/b.a))),k]).sort((m,n)=>m[0]-n[0]).slice(0,5)
    b.floors=Math.min(b.a>500?6:4,pool.length?pool[Math.floor(random()*pool.length)][1].floors:2)
    if(b.a<60)b.floors=Math.min(2,b.floors)
  }
}

// ——— Streets, cut at every junction
const speeds={primary:1,secondary:2,tertiary:3,residential:4,unclassified:4,living_street:4,alley:5}
const streets=world.filter(e=>e.type==='way').map(e=>{
  let type=tag(e,'highway')?.replace('_link','')
  if(type==='service'&&tag(e,'service')==='alley')type='alley'
  return speeds[type]&&!(tag(e,'tunnel')==='yes'&&type==='alley')?{e,cls:speeds[type]}:null
}).filter(Boolean)
const uses=new Map()
for(const {e} of streets)e.nodes.forEach((n,i)=>uses.set(n,(uses.get(n)||0)+(i===0||i===e.nodes.length-1?2:1)))
const edges=[]
for(const {e,cls} of streets){
  let line=[],from=null
  e.nodes.forEach((n,i)=>{
    const p=pt(e.geometry[i])
    if(!line.length)from=n
    line.push(p)
    if(i&&uses.get(n)>1){
      if(line.some(q=>gap(...q,CONTEXT)<CONTEXT))edges.push({from,to:n,line,cls,e})
      line=[p];from=n
    }
  })
}
const cells=new Map(),SIZE=40
const cell=(x,z)=>Math.floor(x/SIZE)+','+Math.floor(z/SIZE)
const spread=(map,a,b,step,item)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step)),keys=new Set()
  for(let k=0;k<=n;k++)keys.add(cell(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))
  for(const k of keys){if(!map.has(k))map.set(k,[]);map.get(k).push(item)}
}
const beside=(map,x,z)=>{const r=[];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)r.push(...map.get(cell(x+i*SIZE,z+j*SIZE))||[]);return r}
for(const b of buildings)b.p.forEach((u,i)=>{const v=b.p[(i+1)%b.p.length];spread(cells,u,v,20,[u,v,b,i])})
const around=(x,z)=>beside(cells,x,z)
const clearance=(x,z)=>{let d=30;for(const [u,v] of around(x,z))d=Math.min(d,toSegment(x,z,u,v));return d}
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
  let ends=[from,to],sides=cls<5?[facility(e,'left'),facility(e,'right')]:[0,0]
  if(one<0){line=line.slice().reverse();ends.reverse();one=1;sides=[sides[1],sides[0]].map(f=>f&&[f[0],f[1],-f[2],...f.slice(3)])}
  return {ends,cls,one,width,sides,shared:tag(e,'cyclestreet')==='yes',name:tag(e,'name')||'',line:simplify(line,.25),at:middle(line)}
})

// Orient houses: the facade is the wall facing the closest proper street.
const roadCells=new Map()
for(const r of roads)if(r.cls<5)for(let i=1;i<r.line.length;i++)spread(roadCells,r.line[i-1],r.line[i],15,[r.line[i-1],r.line[i],r])
const roadsAround=(x,z)=>new Set(beside(roadCells,x,z))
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
const shopTypes=['restaurant','cafe','bar','fast_food','pub','pharmacy','bank','theatre','cinema','library','ice_cream']
for(const e of world){
  const name=tag(e,'name')
  if(!name||name.length>30||e.type!=='node'||!(tag(e,'shop')||shopTypes.includes(tag(e,'amenity')))||tag(e,'shop')==='vacant')continue
  const [x,z]=project(e.lat,e.lon)
  let hit=null,d=14
  for(const [u,v,b,i] of around(x,z)){
    if(b.front!==i||b.kind===4||b.model||b.dropped)continue
    const s=toSegment(x,z,u,v)
    if(s<d){d=s;hit=[u,v,b]}
  }
  if(!hit)continue
  const [u,v,b]=hit,l=Math.hypot(v[0]-u[0],v[1]-u[1])
  const t=Math.max(0,Math.min(1,((x-u[0])*(v[0]-u[0])+(z-u[1])*(v[1]-u[1]))/(l*l)))
  if(b.kind===0||b.big)b.kind=1
  ;(b.signs??=[]).push([Math.round(t*100),name])
}

// ——— Ground
const areas=[],paths=[]
const addArea=(kind,poly,name='',inner=[])=>{
  const p=ring(poly,.4);if(p.length<3||area(p)<20)return
  const to=place(centre(p),p);if(to===null)return
  const holes=inner.filter(h=>inside(...h[0],p)).map(h=>ring(h,.6)).filter(h=>h.length>2&&area(h)>60)
  areas.push({kind,p,name,a:area(p),to,holes})
}
for(const e of world){
  // A waterway relation strings lines together: its water is mapped as areas elsewhere.
  if(e.type==='node'||tag(e,'type')==='waterway')continue
  const l=tag(e,'leisure'),u=tag(e,'landuse'),n=tag(e,'natural'),h=tag(e,'amenity')
  const kind=n==='water'?5:['pitch','track'].includes(l)?2:l==='playground'?3:l==='swimming_pool'?5:h==='parking'?4
    :['park','garden','dog_park'].includes(l)||['grass','cemetery','forest','recreation_ground','meadow','allotments','village_green'].includes(u)||n==='wood'?1:0
  if(!kind||tag(e,'building')||tag(e,'parking')==='underground'||tag(e,'parking')==='multi-storey')continue
  for(const r of rings(e)){
    if(e.type==='way'&&Math.hypot(r[0][0]-r.at(-1)[0],r[0][1]-r.at(-1)[1])>1)continue
    addArea(kind,r,l==='park'?tag(e,'name'):'',kind===5?islands(e):[])
  }
}
for(const e of world){
  const h=tag(e,'highway'),f=tag(e,'footway')
  if(e.type!=='way'||!['footway','path','pedestrian','steps'].includes(h)||['sidewalk','crossing','traffic_island','link'].includes(f)||tag(e,'indoor')==='yes'||tag(e,'tunnel'))continue
  const line=e.geometry.map(pt),closed=line.length>3&&Math.hypot(line[0][0]-line.at(-1)[0],line[0][1]-line.at(-1)[1])<.1
  if(h==='pedestrian'&&closed&&tag(e,'area')==='yes'){addArea(6,line);continue}
  const to=place(middle(line),line);if(to!==null)paths.push({p:simplify(line,.4),to})
}
const rank={1:0,6:0,4:1,2:2,3:3,5:4}
areas.sort((a,b)=>rank[a.kind]-rank[b.kind]||b.a-a.a)
// ——— Bike paths and tracks mapped on their own line
const cycle=[],edgeLength=r=>r.line.reduce((s,p,i)=>i?s+Math.hypot(p[0]-r.line[i-1][0],p[1]-r.line[i-1][1]):0,0)
for(const e of world){
  if(e.type!=='way'||tag(e,'highway')!=='cycleway'||tag(e,'indoor')==='yes')continue
  const line=e.geometry.map(pt);if(!line.some(q=>gap(...q,CONTEXT)<CONTEXT))continue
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
    for(const [p,q,r] of roadsAround(x,z)){
      const s=toSegment(x,z,p,q);if(s>=d)continue
      const m=Math.hypot(q[0]-p[0],q[1]-p[1])||1,vx=(q[0]-p[0])/m,vz=(q[1]-p[1])/m
      if(Math.abs(ux*vx+uz*vz)<.93)continue
      d=s;best={r,right:(x-p[0])*-vz+(z-p[1])*vx>0,room:r.width/2-s+width/2}
    }
    if(best&&best.room>-1.2){const k=roads.indexOf(best.r)*2+Number(best.right),v=votes.get(k)||{...best,l:0};v.l+=l;v.room=Math.max(v.room,best.room);votes.set(k,v)}
  }
  for(const v of votes.values()){
    // Merely touching a street's end is not running along it.
    if(v.room>.25&&v.l>Math.min(12,edgeLength(v.r)*.4)){const s=v.right?1:0,w=Math.min(4.4,v.room+.35);if(!v.r.sides[s]||v.r.sides[s][0]===1||v.r.sides[s][0]===6&&v.r.sides[s][1]<dm(w))v.r.sides[s]=[6,dm(w),1,0,0,0]}
  }
  const to=place(middle(line),line)
  if(to!==null)cycle.push({bits:Number(two)+(crossing?2:0)+(marked?4:0)+surface+(t.rcn==='yes'?32:0)+(t.ncn==='yes'?64:0)+(t.tunnel==='yes'?128:0),width,p:simplify(line,.15),to})
}

// ——— Trees and furniture
const onRoad=(x,z,pad)=>{for(const [a,b,r] of roadsAround(x,z))if(toSegment(x,z,a,b)<r.width/2+pad)return true;return false}
const trees=[],planted=new Set()
for(const [lat,lon,girth,species] of await inventory(bounds)){
  const at=project(lat,lon),to=place(at);if(to===null)continue
  const key=at.map(dm).join();if(planted.has(key)||onRoad(...at,.2)||around(...at).some(([u,v])=>toSegment(...at,u,v)<.6))continue
  planted.add(key)
  const kind=/^(Picea|Pinus|Abies|Thuja|Larix|Tsuga|Juniperus)/.test(species)?1:/^(Malus|Syringa|Prunus|Amelanchier|Crataegus)/.test(species)?2:0
  trees.push({r:[dm(at[0]),dm(at[1]),Math.max(4,Math.min(90,Math.round(girth)||10)),kind],to})
}
// Independent cities, and Saint-Laurent, are in no public inventory: their street trees are estimated,
// one about every thirteen metres on each side.
const apart=new Set(all.filter(s=>['Westmount','Hampstead','Côte-Saint-Luc','Montréal-Ouest','Mont-Royal','Laval','Longueuil','Saint-Laurent'].includes(s.arrondissement)).map(s=>s.nom))
for(const r of roads){
  if(r.cls<3||r.cls>4||!apart.has(owner(...r.at))||place(r.at,r.line)===null)continue
  const random=lottery((r.ends[0]%1e6*7919+r.ends[1]%1e6*31)%2147483647)
  for(let i=1,left=9;i<r.line.length;i++){
    const [a,b]=[r.line[i-1],r.line[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-9
    for(;left<l;left+=11+random()*4)for(const k of [-1,1]){
      const w=k*(r.width/2+2.9+random()*.8),at=[a[0]+(b[0]-a[0])*left/l-(b[1]-a[1])/l*w,a[1]+(b[1]-a[1])*left/l+(b[0]-a[0])/l*w],girth=18+random()*42,kind=random()<.1?2:0
      if(random()<.22||onRoad(...at,1)||around(...at).some(([u,v])=>toSegment(...at,u,v)<1.6))continue
      const key=at.map(dm).join();if(planted.has(key))continue
      planted.add(key);const to=place(at);if(to!==null)trees.push({r:[dm(at[0]),dm(at[1]),Math.round(girth),kind],to})
    }
    left-=l
  }
}
trees.sort((a,b)=>a.r[0]-b.r[0]||a.r[1]-b.r[1])
const spots=test=>world.filter(e=>e.type==='node'&&test(e)).map(e=>{const p=project(e.lat,e.lon);return {r:p.map(dm),to:place(p)}})
const signals=spots(e=>tag(e,'highway')==='traffic_signals'),bixi=spots(e=>tag(e,'amenity')==='bicycle_rental'),bus=spots(e=>tag(e,'highway')==='bus_stop')
const ways=test=>world.filter(e=>e.type==='way'&&test(e)).map(e=>{const p=e.geometry.map(pt);return {e,p,to:place(middle(p),p)}})
const rails=ways(e=>tag(e,'railway')==='rail'),level=new Set(streets.filter(s=>s.cls<5).map(s=>s.e)),covered=k=>ways(e=>level.has(e)&&tag(e,k)&&tag(e,k)!=='no')
const tunnels=covered('tunnel')

// ——— Files. Each part stands alone: the district, then its fringe by sector.
for(const b of buildings)b.to=b.dropped?null:place([b.x,b.z])
for(const r of roads)r.to=place(r.at,r.line)
const kept=buildings.filter(b=>b.to!==null).sort((a,b)=>a.id-b.id||a.x-b.x)
const parts=['',...new Set([...kept,...roads,...areas].map(o=>o.to).filter(Boolean))].sort()
const files={rues:{},decor:{}}
for(const part of parts){
  const own=list=>list.filter(o=>o.to===part),words=[''],word=n=>{let i=words.indexOf(n);if(i<0)i=words.push(n)-1;return i}
  const R=own(roads).sort((a,b)=>a.cls-b.cls||a.ends[0]-b.ends[0]||a.ends[1]-b.ends[1]||a.at[0]-b.at[0]||a.at[1]-b.at[1]),spot=new Map()
  for(const r of R){spot.set(r.ends[0],r.line[0]);spot.set(r.ends[1],r.line.at(-1))}
  const ids=[...spot.keys()].sort((a,b)=>a-b),index=new Map(ids.map((n,i)=>[n,i]))
  const steps=list=>list.map((n,i)=>i?n-list[i-1]:n)
  files.rues[part]={
    roads:R.map(r=>[...r.ends.map(n=>index.get(n)),r.cls,r.one,dm(r.width),word(r.name),flat(r.line),...r.sides.some(Boolean)||r.shared?[r.sides,Number(r.shared)]:[]]),
    ids:steps(ids),nodes:flat(ids.map(n=>spot.get(n))),
    areas:own(areas).map(a=>[a.kind,word(a.name),flat(a.p),...a.holes.length?[a.holes.map(flat)]:[]]),paths:own(paths).map(o=>flat(o.p)),
    cycle:own(cycle).map(o=>[o.bits,dm(o.width),flat(o.p)]),rails:own(rails).map(o=>flat(simplify(o.p,.08))),
    tunnels:own(tunnels).map(o=>[word(tag(o.e,'name')||''),flat(o.p)]),
    signals:own(signals).map(o=>o.r),bixi:own(bixi).map(o=>o.r),bus:own(bus).map(o=>o.r),names:words
  }
  const B=own(kept)
  files.decor[part]={
    ids:steps(B.map(b=>b.id)),
    buildings:B.map(b=>[b.kind,Math.min(60,b.floors),b.front,Math.max(0,dm(b.setback)),flat(b.p)]),
    signs:B.flatMap((b,i)=>(b.signs||[]).sort((m,n)=>m[0]-n[0]||(m[1]<n[1]?-1:1)).map(([t,n])=>[i,t,n])),
    trees:own(trees).map(t=>t.r)
  }
}
mkdirSync(dir,{recursive:true})
const write=(name,data)=>{const text=JSON.stringify(data);writeFileSync(new URL(name,dir),text+'\n');return Math.round(text.length/1024)}
const wrap=(o,extra={})=>{const {'':propre,...lisiere}=o;return {format:1,date:ville.date,...extra,propre,lisiere}}
const limits=Object.fromEntries(mine.map(s=>[s.nom,s.rings.map(r=>flat(r.p))]))
const a=write('rues.json',wrap(files.rues,{limites:limits})),b=write('decor.json',wrap(files.decor))
if(!existsSync(new URL('retouches.json',dir)))writeFileSync(new URL('retouches.json',dir),'{}\n')
if(asked.length||!existsSync(new URL('pack.json',dir)))writeFileSync(new URL('pack.json',dir),JSON.stringify(pack,null,2)+'\n')
const P=files.rues[''],D=files.decor['']
console.log(id,'·',P.roads.length,'tronçons,',D.buildings.length,'bâtiments,',D.trees.length,'arbres,',D.signs.length,'enseignes · rues.json',a,'Ko, decor.json',b,'Ko')
const lost=Object.keys(touches).filter(k=>{const n=Number(k.split('/')[1])*(k.startsWith('way/')?1:-1);return !kept.some(b=>b.id===n)})
if(lost.length)console.warn('Retouches sans bâtiment :',lost.join(', '))

// What is seen from afar: the mountain's relief and the tall buildings downtown.
//   node tools/horizon.mjs      after adding a district around the mountain
// Streets, buildings and water stay level: the ground only rises away from them,
// so the mountain is estimated, not surveyed.
import {existsSync,readdirSync,writeFileSync} from 'node:fs'
import {read,ville,project,unflat,toSegment,inside,box} from './plan.mjs'

const STEP=20,X0=-4400,Z0=-1000,NX=186,NZ=180,FLAT=29,TALL=14
// Latitude, longitude, height above the streets below, reach: the three summits.
const summits=[[45.5063,-73.5888,158,900],[45.5125,-73.6085,112,620],[45.4937,-73.6052,105,560]].map(([lat,lon,h,r])=>[...project(lat,lon),h,r])
const lift=(x,z)=>Math.max(...summits.map(([a,b,h,r])=>h*Math.exp(-(Math.max(0,Math.hypot(x-a,z-b)/r-.25)**2)*2.2)))

const lines=[],houses=[],towers=[],far=summits.map(([a,b,,r])=>[a,b,r*2+400])
const near=p=>p.some(([x,z])=>far.some(([a,b,r])=>Math.hypot(x-a,z-b)<r))
const seen=new Set()
for(const id of readdirSync(new URL('../quartiers/',import.meta.url)).sort()){
  if(!existsSync(new URL('../quartiers/'+id+'/rues.json',import.meta.url)))continue
  const rues=read('quartiers/'+id+'/rues.json'),decor=read('quartiers/'+id+'/decor.json')
  for(const part of [rues.propre,...Object.values(rues.lisiere)]){
    for(const r of part.roads){const p=unflat(r[6]);if(near(p))lines.push([p,r[4]/20])}
    for(const [kind,,l] of part.areas)if(kind===4||kind===5){const p=unflat(l);if(near(p))lines.push([[...p,p[0]],0,p])}
    for(const l of part.rails){const p=unflat(l);if(near(p))lines.push([p,3])}
  }
  for(const [name,part] of [['',decor.propre],...Object.entries(decor.lisiere)]){
    let n=0
    part.buildings.forEach(([kind,floors,,,l],i)=>{
      n+=part.ids[i];if(seen.has(n+l.slice(0,2).join()))return
      seen.add(n+l.slice(0,2).join());const p=unflat(l)
      if(!name&&floors>=TALL){
        // The box around its longest side.
        let L=0,a=0;p.forEach((u,k)=>{const v=p[(k+1)%p.length],d=Math.hypot(v[0]-u[0],v[1]-u[1]);if(d>L){L=d;a=Math.atan2(v[1]-u[1],v[0]-u[0])}})
        const c=Math.cos(a),s=Math.sin(a),[u0,w0,u1,w1]=box(p.map(([x,z])=>[x*c+z*s,z*c-x*s])),u=(u0+u1)/2,w=(w0+w1)/2
        towers.push([u*c-w*s,u*s+w*c,u1-u0,w1-w0].map(Math.round).concat(Math.round(floors*3.3),Math.round(-a*100)))
      }
      if(near(p))houses.push(p)
    })
  }
}
const [mx,mz]=project(...ville.monument);lines.push([[[mx,mz],[mx,mz+.1]],14])
const segments=lines.flatMap(([p,w,fill])=>p.slice(1).map((b,i)=>[p[i],b,w,fill]))
const gap=(x,z,list,d=600)=>{
  for(const [a,b,w,fill] of list){
    if(Math.max(Math.min(a[0],b[0])-x,x-Math.max(a[0],b[0]),Math.min(a[1],b[1])-z,z-Math.max(a[1],b[1]))-w>d)continue
    d=Math.min(d,toSegment(x,z,a,b)-w);if(fill&&inside(x,z,fill))return 0
  }
  return d
}
// A building far from any street stands on the mountain, on its own terrace.
const terraces=[]
for(const p of houses){
  const x=p.reduce((s,q)=>s+q[0],0)/p.length,z=p.reduce((s,q)=>s+q[1],0)/p.length
  if(lift(x,z)>30&&gap(x,z,segments)>75)terraces.push({p,x,z})
  else p.forEach((a,i)=>segments.push([a,p[(i+1)%p.length],0,p]))
}
const rise=(x,z)=>{const d=gap(x,z,segments)-FLAT;return d<=0?0:lift(x,z)*(1-Math.exp(-((d/170)**1.6)))}
const map=[];for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)map.push(Math.round(rise(X0+i*STEP,Z0+j*STEP)*10))
const shelves=[]
for(const {p,x,z} of terraces){
  const [a,b,c,d]=box(p);let cells=new Set(),y=Math.round(rise(x,z)*10)
  for(let j=Math.floor((b-6-Z0)/STEP);j<=Math.ceil((d+6-Z0)/STEP);j++)for(let i=Math.floor((a-6-X0)/STEP);i<=Math.ceil((c+6-X0)/STEP);i++)cells.add(j*NX+i)
  // Neighbours that touch share one.
  for(let k=shelves.length;k--;)if([...shelves[k].cells].some(n=>cells.has(n))){const [o]=shelves.splice(k,1);y=Math.min(y,o.y);cells=new Set([...cells,...o.cells])}
  shelves.push({cells,y})
}
// One that reaches level ground stands on it.
for(const {cells,y} of shelves){const flat=[...cells].some(k=>!map[k]);for(const k of cells)map[k]=flat?0:y}
writeFileSync(new URL('../ville/horizon.json',import.meta.url),JSON.stringify({relief:{x:X0,z:Z0,pas:STEP,nx:NX,nz:NZ,h:map.map((v,i)=>i%NX?v-map[i-1]:v)},tours:towers.sort((a,b)=>a[0]-b[0]||a[1]-b[1])})+'\n')
console.log('sommet',Math.max(...map)/10,'m ·',map.filter(Boolean).length,'points ·',terraces.length,'bâtiments en hauteur ·',towers.length,'tours')
console.log(terraces.map(t=>[t.x,t.z].map(Math.round).join()).join(' '),'· croix',project(...ville.croix).map(Math.round).join())

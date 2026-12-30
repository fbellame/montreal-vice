// Rebuild ville/decoupage.json from the city's reference districts (CC BY 4.0),
// then from OpenStreetMap (ODbL) for the towns the metro reaches off the island.
//   node tools/decoupage.mjs
import {writeFileSync} from 'node:fs'
import {sectors,towns} from './sources.mjs'
import {project,flat,dm,ville} from './plan.mjs'
const list=(await sectors()).map(({properties:q,geometry:g})=>({
  nom:q.nom_qr,arrondissement:q.nom_arr||q.nom_mun,numero:Number(q.no_qr),
  limites:(g.type==='MultiPolygon'?g.coordinates:[g.coordinates]).map(p=>flat(p[0].slice(0,-1).map(([lon,lat])=>project(lat,lon))))
})).sort((a,b)=>a.numero-b.numero||a.nom.localeCompare(b.nom))
// After the island's sectors, which win where both claim the river. `coupe` keeps
// part of a town: [x0,z0,x1,z1], in metres of the game.
const AILLEURS=[
  {id:8797405,nom:'Pont-Viau',arrondissement:'Laval',numero:101},
  {id:8797481,nom:'Laval-des-Rapides',arrondissement:'Laval',numero:102},
  {id:19294938,nom:'Vieux-Longueuil',arrondissement:'Longueuil',numero:103,coupe:[1650,2000,4830,6150]}
]
const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.05
function outline(r){
  const rest=r.members.filter(m=>m.type==='way'&&m.role!=='inner').map(m=>m.geometry.map(g=>project(g.lat,g.lon))),p=rest.shift()
  while(!same(p[0],p.at(-1))){
    const i=rest.findIndex(w=>same(w[0],p.at(-1))||same(w.at(-1),p.at(-1)));if(i<0)throw Error('Limite ouverte : '+r.tags.name)
    const [w]=rest.splice(i,1);p.push(...(same(w[0],p.at(-1))?w:w.reverse()).slice(1))
  }
  return p.slice(0,-1)
}
// Sutherland–Hodgman, one side of the box at a time.
const crop=(p,[x0,z0,x1,z1])=>[[0,x0,1],[1,z0,1],[0,x1,-1],[1,z1,-1]].reduce((p,[k,v,s])=>p.flatMap((b,i)=>{
  const a=p.at(i-1),ina=(a[k]-v)*s>=0,inb=(b[k]-v)*s>=0,t=(v-a[k])/(b[k]-a[k]),c=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  return [...ina!==inb?[c]:[],...inb?[b]:[]]
}),p)
const found=await towns(AILLEURS.map(t=>t.id),ville.date)
for(const {id,coupe,...t} of AILLEURS){
  const p=outline(found.find(r=>r.id===id)),q=(coupe?crop(p,coupe):p).filter((a,i,l)=>dm(a[0])!==dm(l.at(i-1)[0])||dm(a[1])!==dm(l.at(i-1)[1]))
  list.push({...t,limites:[flat(q)]})
}
writeFileSync(new URL('../ville/decoupage.json',import.meta.url),'[\n'+list.map(s=>JSON.stringify(s)).join(',\n')+'\n]\n')
console.log(list.length,'secteurs,',list.reduce((n,s)=>n+s.limites.reduce((m,l)=>m+l.length/2,0),0),'points')

// Rebuild ville/decoupage.json from the city's reference districts (CC BY 4.0).
//   node tools/decoupage.mjs
import {writeFileSync} from 'node:fs'
import {sectors} from './sources.mjs'
import {project,flat} from './plan.mjs'
const list=(await sectors()).map(({properties:q,geometry:g})=>({
  nom:q.nom_qr,arrondissement:q.nom_arr||q.nom_mun,numero:Number(q.no_qr),
  limites:(g.type==='MultiPolygon'?g.coordinates:[g.coordinates]).map(p=>flat(p[0].slice(0,-1).map(([lon,lat])=>project(lat,lon))))
})).sort((a,b)=>a.numero-b.numero||a.nom.localeCompare(b.nom))
writeFileSync(new URL('../ville/decoupage.json',import.meta.url),'[\n'+list.map(s=>JSON.stringify(s)).join(',\n')+'\n]\n')
console.log(list.length,'secteurs,',list.reduce((n,s)=>n+s.limites.reduce((m,l)=>m+l.length/2,0),0),'points')

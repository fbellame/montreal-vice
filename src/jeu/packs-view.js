// The drawing side of the packs (view.js), imported before any material is
// compiled so that their façades can join the shader of the walls.
import {packs,fail,guard} from './packs.js'
import {looks,indoors,dist} from './city.js'

for(const p of packs)if(p.vue)try{p.view=(await p.vue()).default||{}}catch(e){fail(p,e)}
// Façade kinds given to packs start here; see heroes.js for those below.
let kind=20
export const extra={heroes:{},glsl:''}
const party=(n,u,v)=>indoors((u.x+v.x)/2+n[0]*.6,(u.z+v.z)/2+n[2]*.6)
for(const p of packs){
  const all=p.view?.facades&&guard(p,p.view.facades,{party,indoors,dist})
  for(const [name,f] of Object.entries(all||{})){
    const look=looks[p.id+'/'+name]??=100+Object.keys(looks).length,id=kind++
    extra.heroes[look]={trim:0x5a5f62,...f,
      // Each stretch of wall: [from, to, variant, colour].
      wall:(n,u,v,L)=>(guard(p,f.wall,n,u,v,L)||[[0,L,0,0xa5583f]]).map(([a,e,variant,color])=>[a,e,p.failed?5:id,variant,color]),
      details:f.details&&(o=>guard(p,f.details,o))}
    if(f.glsl)extra.glsl+='else if(kind=='+id+'){'+f.glsl+'}'
  }
}

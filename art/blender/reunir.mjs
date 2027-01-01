// Gathers what monuments.py and salles.py measured (.cache/art) into the module
// the game reads: footprints, obstacles and the plan of each interior.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
const dir='.cache/art/',read=f=>JSON.parse(readFileSync(f,'utf8')),plans=read('art/blender/plans.json'),out={plans:{},solides:{},salles:{}}
for(const [k,{c,p}] of Object.entries(plans))out.plans[k]={c,p:p.map(q=>q.map(v=>Math.round(v*10)/10))}
for(const f of readdirSync(dir).sort()){
  const [,kind,name]=f.match(/^(solides|salle)-(\w+)\.json$/)||[];if(!kind)continue
  if(kind==='salle')out.salles[name]=read(dir+f);else if(read(dir+f).length)out.solides[name]=read(dir+f)
}
writeFileSync('src/jeu/monuments-plans.js','// Written by art/blender/reunir.mjs: do not edit by hand.\nexport default '+JSON.stringify(out)+'\n')

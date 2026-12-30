// The gate for contributions: the examples pass, the known mistakes do not,
// and each refusal says what to do.
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('..',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'packs-'))
const run=(tool,args,env={})=>{const r=spawnSync(process.execPath,[join(root,'tools',tool),...args],{encoding:'utf8',env:{...process.env,...env}});return {code:r.status,out:r.stdout+r.stderr}}
const make=(id,files)=>{const d=join(temp,id);mkdirSync(d);for(const [f,s] of Object.entries({'pack.json':{id,nom:id,licence:'MIT-0',version:'1',api:1,auteurs:[],zone:{x:0}},...files}))writeFileSync(join(d,f),typeof s==='string'?s:JSON.stringify(s));return d}
test.after(()=>rmSync(temp,{recursive:true}))

test('every example makes a pack that passes',()=>{
  const types=readdirSync(join(root,'modeles')).filter(t=>!t.startsWith('.'));assert.ok(types.length>=5)
  for(const t of types)assert.equal(run('nouveau.mjs',['essai-'+t,t],{DANS:temp}).code,0)
  const r=run('check.mjs',types.map(t=>join(temp,'essai-'+t)));assert.equal(r.code,0,r.out)
})
test('forbidden code is refused before it runs',()=>{
  const d=make('sournois',{'index.js':'console.log("EXÉCUTÉ")\nimport x from "../../src/jeu/game.js"\nfetch("http://a.b")\nlocalStorage.x=1\nexport default {}\n'}),r=run('check.mjs',[d])
  assert.equal(r.code,1);assert.doesNotMatch(r.out,/EXÉCUTÉ/)
  for(const w of [/réseau/,/api\.save/,/n’importe que ses propres fichiers/])assert.match(r.out,w)
})
test('mistakes in the city and in missions are named',()=>{
  const etape={type:'aller',lieu:['Rue Boyer','Avenue Laurier Est'],texte:'Va'},m=(id,o)=>({id,nom:id,contact:'Léa',lieu:['Rue Boyer','Avenue du Mont-Royal Est'],paie:1,intro:'…',etapes:[etape],fin:'…',...o})
  const zone={lieu:['Rue Boyer','Avenue du Mont-Royal Est']}
  const d=make('maladroit',{'pack.json':{id:'maladroit',nom:'M',licence:'MIT-0',version:'1',zone},
    'index.js':'export default {city(api){const o=api.place(["Rue Boyer","Avenue du Mont-Royal Est"]);api.walls([o,{x:o.x+4,z:o.z}])}}',
    'missions.json':[m('presse',{etapes:[{...etape,chrono:5}]}),m('perdue',{lieu:['Boyer','Avenue du Mont-Royal Est']}),m('ailleurs',{lieu:['Rue Boyer','Rue Rivard']}),m('seule',{apres:['rien']})]})
  const r=run('check.mjs',[d]);assert.equal(r.code,1)
  for(const w of [/un mur bloque/,/presse : chrono de l’étape 1 trop court : 5 s.*Mets au moins \d+/,/perdue : .*essaie Rue Boyer/,/ailleurs : .*« Rue Boyer » croise : /,/seule : « apres » nomme « maladroit\/rien »/])assert.match(r.out,w)
})
test('what is already in the game passes, by the rules of what goes online',()=>{const r=run('check.mjs',[]);assert.equal(r.code,0,r.out)})

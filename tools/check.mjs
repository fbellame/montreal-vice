// Say whether a pack can join the game, and what to fix when it cannot.
//   npm run check                 every pack and district
//   npm run check -- <id>…        one or more; a path works too
// Finds mistakes. It is no security barrier: a pack's code runs here once its
// text has passed, so read the code of strangers first.
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs'
import {basename,extname,join,relative,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('..',import.meta.url)),rules=JSON.parse(readFileSync(join(root,'tools/regles.json')))
const folders=d=>readdirSync(join(root,d),{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>join(root,d,e.name))
const asked=process.argv.slice(2),all=[...folders('packs'),...folders('quartiers')]
const dirs=asked.length?asked.map(a=>all.find(d=>basename(d)===a)||resolve(a)):all
const bad=[],notes=[],good=[]
const no=(id,why)=>{if(!bad.some(b=>b[0]===id&&b[1]===why))bad.push([id,why])},hm=(id,why)=>{if(!notes.some(b=>b[0]===id&&b[1]===why))notes.push([id,why])}
function finish(){
  for(const [id,why] of notes)console.log('△ '+id+' : '+why)
  for(const [id,why] of bad)console.log('✖ '+id+' : '+why)
  for(const [id,what] of good)if(!bad.some(b=>b[0]===id))console.log('✔ '+id+(what?' : '+what:''))
  console.log(bad.length?'\n'+bad.length+' problème(s) à corriger.':'\nTout est bon'+(notes.length?', avec '+notes.length+' remarque(s).':'.'))
  process.exit(bad.length?1:0)
}
const packs=[]

// ——— 1. The files, without running anything
const FORBIDDEN=[
  [/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/,'pas d’accès au réseau ; un fichier se met dans assets/ et se lit par api.asset()'],
  [/\beval\b|\bFunction\s*\(|\.constructor\s*\(/,'pas de code fabriqué à la volée'],
  [/\b(localStorage|sessionStorage|indexedDB|cookie)\b/,'pas de stockage direct ; utilise api.save'],
  [/\b(window|globalThis|self|top|parent|document|location|navigator|process)\s*[.[]/,'pas d’accès à la page ni au système ; tout passe par api'],
  [/\bimport\s*\(/,'pas d’import() ; utilise import … from \'./fichier.js\''],
  [/[A-Za-z0-9+/]{400,}/,'un long bloc encodé ; mets le fichier dans assets/']
]
// Comments and strings may say anything; templates stay, GLSL lives there.
const bare=s=>s.replace(/\/\*[\s\S]*?\*\//g,' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g,'$1')
function files(dir,under=''){return readdirSync(join(dir,under),{withFileTypes:true}).filter(e=>!e.name.startsWith('.')).flatMap(e=>e.isDirectory()?files(dir,join(under,e.name)):[join(under,e.name)])}
for(const dir of dirs){
  const id=basename(dir),district=dir.startsWith(join(root,'quartiers')),outside=!all.includes(dir)
  if(!existsSync(join(dir,'pack.json'))){no(id,'aucun pack.json dans '+dir);continue}
  const read=f=>{if(existsSync(join(dir,f)))try{return JSON.parse(readFileSync(join(dir,f),'utf8'))}catch(e){no(id,f+' n’est pas du JSON valide : '+e.message)}}
  const p=read('pack.json');if(!p)continue
  const pack={id,dir,district,outside,m:p,missions:read('missions.json'),touches:read('retouches.json')||{}};packs.push(pack)
  if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))no(id,'nom de dossier : minuscules sans accent, chiffres et tirets')
  if(p.id!==id)no(id,'pack.json : « id » doit être « '+id+' »')
  for(const k of ['nom','licence','version'])if(!p[k])no(id,'pack.json : il manque « '+k+' »')
  if(!outside){
    // House rules for what goes online.
    if(!Array.isArray(p.auteurs)||!p.auteurs.length)no(id,'pack.json : « auteurs » est vide')
    else for(const a of p.auteurs){
      if(!a?.github||a.github==='TON-PSEUDO')no(id,'pack.json : mets ton pseudo GitHub dans « auteurs »')
      if(!rules.modeles[a?.modele])no(id,'pack.json : modèle « '+(a?.modele??'absent')+' » non accepté. Choix : '+Object.keys(rules.modeles).join(', ')+'. Un autre modèle ne doit pas contribuer')
    }
    if(p.licence&&!rules.licences.includes(p.licence))no(id,'licence « '+p.licence+' » non acceptée. Choix : '+rules.licences.join(', '))
    if(p.prive||p.depart)no(id,'pack.json : « prive » et « depart » sont réservés aux packs privés')
  }
  if(p.instable)hm(id,'« instable » : explique dans la PR pourquoi l’API ne suffit pas')
  const list=files(dir),assets=list.filter(f=>f.startsWith('assets/')),kb=list.reduce((n,f)=>n+statSync(join(dir,f)).size,0)/1024,most=rules.ko[district?'quartier':assets.length?'assets':'pack']
  if(kb>most)no(id,'trop lourd : '+Math.round(kb)+' Ko, maximum '+most)
  for(const f of list)if(!rules.fichiers.includes(extname(f).toLowerCase()))no(id,f+' : type de fichier non accepté. Choix : '+rules.fichiers.join(' '))
  for(const f of assets)if(!p.sources?.[f]&&!outside)no(id,f+' : dis d’où il vient dans pack.json, "sources": {"'+f+'": "original"} ou {"auteur", "licence", "url"}')
  let clean=true
  for(const f of list.filter(f=>f.endsWith('.js'))){
    const s=bare(readFileSync(join(dir,f),'utf8')),flag=why=>{no(id,f+' : '+why);clean=false}
    for(const [r,why] of f==='test.js'?FORBIDDEN.slice(0,2):FORBIDDEN){const m=r.exec(s);if(m)flag('« '+m[0].slice(0,30)+' » : '+why)}
    for(const [,from] of s.matchAll(/(?:\bfrom|\bimport)\s*['"]([^'"]+)['"]/g))
      if(!from.startsWith('.')||relative(dir,resolve(dir,f,'..',from)).startsWith('..')){if(f!=='test.js')flag('import « '+from+' » : un pack n’importe que ses propres fichiers ; THREE et le reste viennent d’api')}
      else if(!existsSync(resolve(dir,f,'..',from)))flag('import « '+from+' » : fichier introuvable')
    if(/Math\.random/.test(s)&&f!=='test.js')hm(id,f+' : Math.random change d’une partie à l’autre ; api.random() donne toujours le même décor')
  }
  pack.clean=clean
  for(const m of Array.isArray(pack.missions)?pack.missions:[]){
    const long=(k,v,kind=k)=>{if(v?.length>rules.textes[kind])hm(id,'mission '+m.id+' : « '+k+' » fait '+v.length+' caractères, '+rules.textes[kind]+' au plus pour bien tenir à l’écran')}
    for(const k of ['nom','contact','intro','fin'])long(k,m[k]);for(const e of m.etapes||[])long('texte',e.texte)
  }
  if(pack.missions&&!Array.isArray(pack.missions))no(id,'missions.json doit être une liste : [ {…} ]')
}
if(packs.some(p=>!p.clean)||bad.some(b=>/JSON|pack\.json : « id »/.test(b[1])))finish()

// ——— 2. The city with every pack in it
process.env.PACKS=packs.filter(p=>p.outside).map(p=>p.dir).join(',')
const seen=new Map(),quiet=console.error
console.error=(...a)=>{const m=/^Pack (\S+)/.exec(a[0]);if(m)seen.set(m[1],a[1]);else quiet(...a)}
let seed=1;Math.random=()=>{seed=Math.imul(seed^seed>>>15,1|seed);seed=seed+Math.imul(seed^seed>>>7,61|seed)^seed;return ((seed^seed>>>14)>>>0)/4294967296}
const c=await import('../src/jeu/city.js');c.loadAll()
const {refused,packs:live}=await import('../src/jeu/packs.js')
const {Game,missions}=await import('../src/jeu/game.js')
const {level}=await import('../src/jeu/levels.js')
const {spaces}=await import('../src/jeu/api.js')
const {play}=await import('./pilote.mjs')
const g=new Game();for(let t=0;t<2;t+=1/60)g.update(1/60,{})
const r=v=>Math.round(v*10)/10,at=o=>'x '+r(o.x)+', z '+r(o.z)
const mine=id=>packs.some(p=>p.id===id)
function near(name){
  // Closest street names, for a corner that does not exist.
  const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/^(rue|avenue|boulevard) (de la |de l'|des |du |de |d')?| (est|ouest)$/g,''),w=plain(name)
  return c.streetNames.filter(n=>plain(n)===w||plain(n).includes(w)||w.includes(plain(n))).slice(0,4)
}
function hint(why){
  const m=/intersection introuvable : (.+) \/ (.+)$/.exec(why);if(!m)return why
  for(const name of [m[1],m[2]])if(!c.streetNames.includes(name)){const l=near(name);return why+'. Aucune rue ne s’appelle « '+name+' »'+(l.length?' ; essaie '+l.join(', '):'')}
  return why+'. « '+m[1]+' » croise : '+c.crossings(m[1]).map(o=>o[0]).slice(0,25).join(', ')
}
const cause=id=>{const s=/(?:packs|quartiers|modeles)?\/?[\w-]+\/((?:index|view|[\w-]+)\.js):(\d+)/.exec((seen.get(id)?.stack||'').split('\n').find(l=>l.includes('/'+id+'/'))||'');return s?' ('+s[1]+', ligne '+s[2]+')':''}
for(const {id,why} of refused)if(mine(id.split('/')[0]))no(id.split('/')[0],(id.includes('/')?'mission '+id.split('/')[1]+' : ':'')+hint(why)+(id.includes('/')?'':cause(id)))

// Solid things must leave streets, alleys and building doors alone.
const blocks=(o,k=0)=>[...c.roadsNear(o.x,o.z,14)].find(q=>q.cls<6&&c.nearestOn(q,o)<q.width/2-.15-k&&Math.abs(level(o.x,o.z,0))<.5)
const solids=new Map()
for(const [kind,grid] of [['objet',c.posts],['mur',c.walls]])for(const list of grid.cells.values())for(const o of list)if(o.pack)solids.set(o,kind)
for(const [o,kind] of solids){
  if(!mine(o.pack))continue
  for(let s=0;s<=(o.l||0);s+=.5){
    const q={x:o.x+(o.dx||0)*s,z:o.z+(o.dz||0)*s},road=blocks(q)
    if(road){no(o.pack,'un '+kind+' bloque '+(road.name||'une ruelle')+' à '+at(q));break}
    if(kind==='objet'&&c.indoors(q.x,q.z)){no(o.pack,'un objet est dans un bâtiment à '+at(q));break}
    const other=kind==='objet'&&[...c.walls.at(q.x,q.z)].find(w=>w.pack&&w.pack!==o.pack&&Math.abs((q.x-w.x)*w.dz-(q.z-w.z)*w.dx)<.4&&(q.x-w.x)*w.dx+(q.z-w.z)*w.dz>0&&(q.x-w.x)*w.dx+(q.z-w.z)*w.dz<w.l)
    if(other){no(o.pack,'un objet touche le pack « '+other.pack+' » à '+at(q));break}
  }
}
for(const s of spaces())if(c.indoors(s.x,s.z))for(const p of packs.filter(p=>p.m.zone))if(c.dist(s,p)<1e9)hm(p.id,'une voiture stationnée est dans un bâtiment à '+at(s))
// Interiors: both sides of every door have room to stand.
for(const o of g.places)if(mine(o.pack.id))for(const d of o.doors){
  const id=o.pack.id,name='intérieur '+o.id.split('/')[1]+', porte « '+d.enter+' »'
  if(!d.enter||!d.leave||![d.out,d.in].every(q=>q&&[q.x,q.z,q.a].every(Number.isFinite))){no(id,name+' : il faut out et in {x, z, a}, enter et leave');continue}
  if(c.indoors(d.out.x,d.out.z))no(id,name+' : « out » est dans un bâtiment à '+at(d.out))
  else if(c.pushDisc(d.out.x,d.out.z,.36,0))no(id,name+' : « out » touche un mur ou un objet à '+at(d.out)+' ; éloigne-le de la façade')
  if(blocks(d.out))hm(id,name+' : « out » est sur la chaussée')
  const p={x:d.in.x,z:d.in.z};o.push(p);if(c.dist(p,d.in)>.05)no(id,name+' : « in » est dans un mur ou un meuble')
  // Walk every way from the door: never out of the walls for good, never NaN.
  let far=0;for(let k=0;k<16;k++){const w={x:d.in.x,z:d.in.z};for(let i=0;i<900;i++){w.x+=Math.sin(k*.4)*.03;w.z-=Math.cos(k*.4)*.03;o.push(w)}far=Math.max(far,c.dist(w,d.in));if(!Number.isFinite(w.x+w.z))far=Infinity}
  if(far>26)no(id,name+' : on traverse les murs ; push(p) doit garder le joueur dans la pièce')
  if(far<.6)no(id,name+' : on reste coincé à l’entrée')
}
// Buildings a pack dresses.
const known=new Set(c.buildings.map(b=>(b.id>0?'way/':'relation/')+Math.abs(b.id)))
for(const p of packs)if(!p.district)for(const [key,fix] of Object.entries(p.touches)){
  if(!known.has(key)&&!fix.retirer)no(p.id,'retouches.json : aucun bâtiment « '+key+' » dans les quartiers installés')
  for(const o of packs)if(o!==p&&!o.district&&o.touches[key]&&o.id<p.id)no(p.id,'retouches.json : « '+key+' » est déjà habillé par « '+o.id+' »')
}
// view.js is only imported here; `npm run image` draws it.
for(const p of packs)if(existsSync(join(p.dir,'view.js'))){
  try{
    const v=(await import(join(p.dir,'view.js'))).default
    if(!v||typeof v!=='object')no(p.id,'view.js : il faut export default { … }')
    else for(const k of Object.keys(v))if(!['ground','overlay','scene','facades'].includes(k))no(p.id,'view.js : « '+k+' » inconnu. Choix : ground, overlay, scene, facades')
    if(v&&(v.ground||v.overlay||v.scene)&&!p.m.zone&&!p.district)no(p.id,'pack.json : il manque « zone », sans quoi view.js ne dessine rien')
    const drawn=Object.keys(v?.facades?.({party:()=>false,indoors:c.indoors,dist:c.dist})||{})
    for(const fix of Object.values(p.touches))if(fix.modele?.startsWith(p.id+'/')&&!drawn.includes(fix.modele.split('/')[1]))no(p.id,'retouches.json : la façade « '+fix.modele+' » n’est pas dans view.js')
    for(const f of drawn)if(!Object.values(p.touches).some(x=>x.modele===p.id+'/'+f))hm(p.id,'la façade « '+f+' » n’habille aucun bâtiment : nomme-la dans retouches.json')
  }catch(e){no(p.id,'view.js : '+e.message)}
}
// Districts: linked to the city, each sector once.
for(const p of packs)if(p.district&&!p.outside){
  const q=c.quartiers.find(q=>q.id===p.id);if(!q){no(p.id,'rues.json est absent : npm run quartier -- '+p.id);continue}
  const linked=c.nodes.some(n=>n.q===q&&n.links.some(l=>l.road.q!==q))||c.roads.some(o=>o.q===q&&[o.a,o.b].some(n=>c.roads.some(w=>w.q!==q&&(w.a===n||w.b===n))))
  if(!linked)no(p.id,'aucune rue ne le relie à un autre quartier')
  for(const o of all.filter(d=>d.includes('/quartiers/')&&basename(d)!==p.id)){const l=JSON.parse(readFileSync(join(o,'pack.json'))).secteurs?.filter(n=>p.m.secteurs?.includes(n));if(l?.length)no(p.id,'secteur déjà dans « '+basename(o)+' » : '+l.join(', '))}
  good.push([p.id,'relié à la ville'])
}

// ——— 3. Missions, played by a careful driver
const RUSH=1.12
for(const p of packs){
  const own=missions.filter(m=>m.pack.id===p.id);let told=[]
  for(const m of own){
    const say=(f,why)=>f(p.id,'mission '+m.id.split('/')[1]+' : '+why)
    for(const id of m.needs)if(!missions.some(o=>o.id===id))say(no,'« apres » nomme « '+id+' », qui n’existe pas')
    for(let list=[m],i=0;i<list.length;i++)for(const id of list[i].needs){const o=missions.find(o=>o.id===id);if(o===m){say(no,'« apres » tourne en rond');break}if(o&&!list.includes(o))list.push(o)}
    const odd=m.steps.find(s=>!g.jobs.kinds[s.type]);if(odd){say(no,'type d’étape inconnu « '+odd.data.type+' ». Choix : aller, semer, cones, poursuite, course, ou un type créé par api.step');continue}
    const away=[m.place,...m.steps.flatMap(s=>s.at||s.sites||s.path||[])].find(o=>c.beyond(o.x,o.z)>c.LIMIT);if(away){say(no,'un lieu est hors des quartiers installés : '+at(away));continue}
    // Told once, by the later of the two.
    for(const o of missions)if(o!==m&&(!mine(o.pack.id)||o.id<m.id)&&c.dist(o.place,m.place)<15&&!m.needs.includes(o.id)&&!o.needs.includes(m.id))say(hm,'même coin que « '+o.id+' » : les deux contacts se cachent l’un l’autre')
    const custom=m.steps.some(s=>s.type.includes('/')),{game:end,clocks,seconds}=play(m,{before:missions.filter(o=>o!==m).map(o=>o.id),free:true})
    if(refused.some(f=>f.id===p.id)){no(p.id,refused.find(f=>f.id===p.id).why+cause(p.id));break}
    if(end.jobs.active){
      const where='étape '+(end.jobs.step+1)+' (« '+end.jobs.text+' »)'
      if(m.steps[end.jobs.step].type.includes('/'))say(hm,'le pilote automatique ne sait pas finir l’'+where+' : joue-la toi-même et dis-le dans la PR')
      else say(no,'impossible à finir : le pilote reste à l’'+where+' après '+Math.round(seconds)+' s')
    }else if(!end.jobs.result.won)say(custom?hm:no,'le pilote échoue : '+end.jobs.result.text)
    for(const k of clocks)if(k.used>k.clock)say(no,'chrono de l’étape '+(k.step+1)+' trop court : '+k.clock+' s, le pilote en met '+Math.ceil(k.used)+'. Mets au moins '+Math.ceil(k.used*1.2/5)*5)
      else if(k.used*RUSH>k.clock)say(hm,'chrono de l’étape '+(k.step+1)+' serré : '+k.clock+' s, le pilote en met '+Math.ceil(k.used))
    told.push(m.name+' '+Math.round(seconds)+' s')
  }
  if(!p.district)good.push([p.id,told.join(', ')])
  if(!live.some(o=>o.id===p.id)&&!p.district&&!refused.some(f=>f.id===p.id))hm(p.id,'le pack n’ajoute rien')
}
finish()

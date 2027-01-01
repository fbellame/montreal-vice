import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {buildings,dist,indoors,loadAll,pushDisc,roads,trees} from '../src/jeu/city.js'
import {level} from '../src/jeu/levels.js'
import {wet} from '../src/jeu/eau.js'
import {list,hill,MODELLED,STAIRS,TERRACE} from '../src/jeu/monuments-liste.js'
import {halls,keep,landmark,sights} from '../src/jeu/monuments.js'
import {fetchKit,groups} from '../src/jeu/modeles.js'
import {Game} from '../src/jeu/game.js'
import {snapshot,restore} from '../src/jeu/partie.js'
loadAll()

test('monuments : chacun a son modèle, et remplace son bâtiment',async()=>{
  const files=readdirSync(new URL('../src/jeu/art/monuments/',import.meta.url)).map(f=>f.slice(0,-4))
  assert.deepEqual(files.filter(f=>!f.startsWith('salle-')).sort(),list.map(m=>m.id).sort())
  assert.deepEqual(files.filter(f=>f.startsWith('salle-')).sort(),halls.map(h=>'salle-'+h.hall).sort())
  for(const m of list){await fetchKit('monuments/'+m.id);assert.ok(groups('monuments/'+m.id,'pres').length,m.id)}
  for(const m of list.filter(m=>m.areas.length&&m.id!=='biosphere'))assert.ok(buildings.some(b=>b.look===MODELLED&&dist(b,m)<m.r),m.id+' : aucun bâtiment remplacé')
})
test('monuments : rien sur la chaussée, aucun arbre dans les murs',()=>{
  for(const m of list){if(!m.areas.length&&m.id!=='pont')assert.ok(!wet(m.x,m.z),m.id+' est dans l’eau')}
  for(const t of trees)assert.ok(!(hill(t.x,t.z)>.3&&Math.abs(t.x-STAIRS.x)<STAIRS.w),'un arbre dans l’escalier')
  for(const r of roads)for(const p of r.p)assert.equal(hill(p.x,p.z),0,'la colline de l’Oratoire recouvre '+r.name)
})
test('monuments : du trottoir à la terrasse de l’Oratoire, à pied',()=>{
  const p={x:STAIRS.x,z:-480,base:0};let top=0
  while(p.z<halls.find(h=>h.hall==='oratoire').doors[0].out.z){p.z+=.1;const w=pushDisc(p.x,p.z,.36,p.base);if(w){p.x+=w.x;p.z+=w.z}const y=level(p.x,p.z,p.base);assert.ok(Math.abs(y-p.base)<.3,'marche de '+(y-p.base)+' m');p.base=y;if(++top>3000)assert.fail('bloqué à z '+p.z)}
  assert.ok(Math.abs(p.base-TERRACE)<.1&&Math.abs(p.x-STAIRS.x)<3)
})
test('intérieurs : on entre, on visite, on ressort au même endroit',()=>{
  for(const h of halls){
    const {out,in:inn}=h.doors[0];assert.ok(!indoors(out.x,out.z)&&!pushDisc(out.x,out.z,.36,out.base),h.name+' : porte bouchée')
    assert.ok(Math.abs(level(out.x,out.z,out.base)-out.base)<.2)
    const q={...inn};h.push(q);assert.ok(dist(q,inn)<.05,h.name+' : arrivée dans un mur')
    // Everywhere one can get on foot, half a metre at a time.
    const f=h.frame.local(inn.x,inn.z),seen=new Set(),todo=[[f.u,f.v]];let high=0,far=0
    const key=(u,v)=>Math.round(u*2)+','+Math.round(v*2);seen.add(key(f.u,f.v))
    while(todo.length){const [u,v]=todo.pop();for(const [a,b] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){const s=keep(h.plan,{u:u+a,v:v+b,on:h.plan.patinoire&&Math.abs(u)<20&&Math.abs(v)<11});assert.ok(Number.isFinite(s.u+s.v+s.base));if(Math.hypot(s.u-u-a,s.v-v-b)>.02)continue;const k=key(u+a,v+b);if(seen.has(k))continue;seen.add(k);high=Math.max(high,s.base);far=Math.max(far,v);todo.push([u+a,v+b])}}
    assert.ok(seen.size>1500,h.name+' : on ne va nulle part')
    if(h.plan.gradins)assert.ok(high>8,'gradins inaccessibles')
    assert.ok(h.visitors.length>=8)
  }
})
test('partie : sauvée dans un monument, elle reprend à sa porte',()=>{
  const g=new Game(),h=halls.find(h=>h.hall==='oratoire'),d=h.doors[0]
  g.begin({x:d.out.x,z:-560});g.car=null;Object.assign(g.walker,d.out)
  assert.equal(g.action?.type,'door');g.interact();assert.equal(g.place?.hall,'oratoire');assert.equal(g.walker.base,0)
  for(let i=0;i<120;i++)g.update(1/60,{up:true});assert.ok(dist(g.walker,d.in)>4,'on ne marche pas')
  const s=snapshot(g),n=new Game();restore(n,s);assert.ok(dist(n.walker,d.out)<1&&Math.abs(n.walker.base-TERRACE)<.1)
  Object.assign(g.walker,d.in);g.interact();assert.equal(g.place,null);assert.ok(Math.abs(g.walker.base-TERRACE)<.1)
  assert.ok(sights.length>30&&landmark.stade.door)
})

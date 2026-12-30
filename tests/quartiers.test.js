import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {sources,ville} from '../src/jeu/disk.js'
import * as city from '../src/jeu/city.js'
import {Game,treasures} from '../src/jeu/game.js'
import {departures} from '../src/jeu/missions.js'
import {level} from '../src/jeu/levels.js'

const {quartiers,roads,nodes,buildings,route,measure,dist,corner,quartierAt,beyond,LIMIT}=city
// Junctions of one district's own streets: number → position, in decimetres.
const junctions=s=>{const r=s.rues.propre,m=new Map();let n=0,x=0,z=0;r.ids.forEach((d,i)=>{n+=d;x+=r.nodes[i*2];z+=r.nodes[i*2+1];m.set(n,x+','+z)});return m}

test('every sector and every building belongs to one district only',()=>{
  const all=sources.flatMap(s=>s.pack.secteurs);assert.equal(new Set(all).size,all.length)
  for(const s of sources){assert.deepEqual(Object.keys(s.rues.limites).sort(),s.pack.secteurs.slice().sort());assert.equal(s.rues.date,ville.date,s.pack.id);assert.equal(s.decor().date,ville.date)}
  const seen=new Set();let twice=0
  for(const b of buildings){const k=b.id+' '+Math.round(b.x)+' '+Math.round(b.z);if(seen.has(k))twice++;seen.add(k)}
  assert.equal(twice,0)
})
test('districts meet at the same junctions, at the same place',()=>{
  const J=new Map(sources.map(s=>[s.pack.id,junctions(s)])),shared=(a,b)=>[...J.get(a)].filter(([n])=>J.get(b).has(n))
  for(const a of J.keys())for(const b of J.keys())if(a<b)for(const [n,at] of shared(a,b))assert.equal(at,J.get(b).get(n),a+' / '+b+' '+n)
  for(const [a,b,least] of [['mile-end','plateau',20],['mile-end','petite-patrie',5],['petite-patrie','plateau',8],['petite-patrie','rosemont',8],['plateau','rosemont',4],['mile-end','outremont',10],['parc-extension','villeray',4],['petite-patrie','villeray',8],['parc-extension','petite-patrie',3],['parc-extension','mont-royal',8],['mont-royal','outremont',4],['plateau','ville-marie',20],['cote-des-neiges','outremont',5],['ville-marie','westmount',8],['notre-dame-de-grace','westmount',5],['cote-des-neiges','hampstead',5],['cote-saint-luc','hampstead',4],['cote-saint-luc','notre-dame-de-grace',5],['cote-saint-luc','montreal-ouest',4],['cote-des-neiges','mont-royal',2],['sud-ouest','ville-marie',5],['sud-ouest','westmount',2],['sud-ouest','verdun',5],['notre-dame-de-grace','sud-ouest',2],['ahuntsic','villeray',4],['mont-royal','saint-laurent',3],['petite-patrie','saint-michel',4],['saint-michel','villeray',4],['rosemont','saint-michel',4],['hochelaga-maisonneuve','rosemont',4],['hochelaga-maisonneuve','ville-marie',2],['hochelaga-maisonneuve','mercier',3],['longueuil','ville-marie',1]])assert.ok(shared(a,b).length>=least,a+' / '+b+' : '+shared(a,b).length)
})
test('directions run across the whole city',()=>{
  const a=corner('Rue Saint-Viateur Ouest','Rue Waverly'),b=corner('Rue Beaubien Est','Rue Saint-Hubert'),c=corner('Rue Masson','10e Avenue'),d=corner('Rue Rachel Est','Avenue Papineau')
  assert.deepEqual([a,b,c,d].map(p=>quartierAt(p).id),['mile-end','petite-patrie','rosemont','plateau'])
  for(const p of [a,b,c,d])for(const q of [a,b,c,d])if(p!==q){const l=measure(route(p,q)),e=dist(p,q);assert.ok(l>=e-1&&l<e*1.9+400,quartierAt(p).id+' → '+quartierAt(q).id+' '+Math.round(l)+' / '+Math.round(e))}
})
test('every district can be reached by car from the Plateau, and back',()=>{
  const home=corner('Rue Saint-Denis','Avenue du Mont-Royal Est')
  for(const d of departures)for(const [a,b] of [[home,d],[d,home]]){const l=measure(route(a,b,{strict:true})),e=dist(a,b);assert.ok(l>=e-1&&l<e*2+900,d.title+' '+Math.round(l)+' / '+Math.round(e))}
})
test('no barrier, wall or step where two districts meet',()=>{
  // Every street with one end in each: drive its axis from end to end.
  let n=0
  for(const o of nodes){
    const own=new Set(o.links.filter(l=>l.road.cls<5&&!l.road.fringe).map(l=>l.road.q));if(own.size<2)continue
    n++;assert.equal(beyond(o.x,o.z)<1,true)
    for(const {road,dir} of o.links)if(road.cls<5)for(let s=0;s<Math.min(20,road.length);s+=2){const q=city.along(road,s,dir);assert.ok(!city.indoors(q.x,q.z),road.name);assert.ok(Math.abs(level(q.x,q.z))<6)}
  }
  assert.ok(n>40,n+' raccords')
})
test('traffic goes from one district to the next',()=>{
  const idle={up:false,down:false,left:false,right:false,brake:false,turbo:false},g=new Game(),was=new Map();let crossed=0
  g.begin(corner('Rue Saint-Denis','Boulevard Saint-Joseph Est'))
  for(let t=0;t<40;t+=1/30){g.update(1/30,idle);for(const c of g.traffic)if(c.road){const q=c.road.q;if(was.has(c)&&was.get(c)!==q)crossed++;was.set(c,q)}}
  assert.ok(crossed>3,crossed+' passages')
})
test('a district leaves whole and comes back the same',()=>{
  const count=()=>[buildings.length,city.trees.length,city.lamps.length,city.poles.length,city.heads.length,[...city.walls.cells.values()].reduce((n,c)=>n+c.length,0),[...city.posts.cells.values()].reduce((n,c)=>n+c.length,0)]
  const q=quartiers.find(q=>q.id==='mile-end'),before=count(),b=q.buildings[50]
  city.unload(q);assert.ok(!buildings.some(b=>b.q===q));assert.ok(!city.indoors(b.x,b.z));assert.ok(count().every((v,i)=>v<before[i]))
  city.loadAll();count().forEach((v,i)=>assert.ok(Math.abs(v-before[i])<=Math.max(3,before[i]*.0005),i+' : '+before[i]+' → '+v))
})
test('golden bagels keep their number, ten to a district',()=>{
  assert.equal(new Set(treasures.map(t=>t.id)).size,treasures.length)
  for(const q of quartiers)assert.equal(treasures.filter(t=>t.id.startsWith(q.id+'/')).length,10,q.id)
})
const run=promisify(execFile),probe=`
  import('./src/jeu/city.js').then(async c=>{
    c.loadAll();const {Game,treasures}=await import('./src/jeu/game.js'),{passes}=await import('./src/jeu/levels.js'),{markings}=await import('./src/jeu/cycling.js')
    const g=new Game();for(let t=0;t<4;t+=1/30)g.update(1/30,{});markings(()=>{})
    const out=c.nodes.filter(n=>c.beyond(n.x,n.z)>${LIMIT}).length
    console.log(JSON.stringify({ids:c.quartiers.map(q=>q.id),buildings:c.buildings.length,out,passes:passes.length,treasures:treasures.map(t=>t.id),x:g.player.x}))
  })`
const alone=async without=>JSON.parse((await run(process.execPath,['-e',probe],{env:{...process.env,SANS:without},cwd:new URL('..',import.meta.url)})).stdout)
test('the city works without its newest districts, and adding one moves nothing',async()=>{
  const [a,b]=await Promise.all([alone('rosemont'),alone('rosemont,petite-patrie')])
  assert.ok(!a.ids.includes('rosemont')&&b.ids.length===a.ids.length-1)
  for(const r of [a,b]){assert.ok(Number.isFinite(r.x));assert.ok(r.out>0,'aucune rue au-delà de la limite');assert.ok(r.buildings<buildings.length);assert.ok(r.passes>=9)
    assert.ok(r.treasures.filter(t=>/^(plateau|mile-end)/.test(t)).every(t=>treasures.some(o=>o.id===t)))}
})

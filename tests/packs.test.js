// Packs: missions, the API, and what becomes of a pack that breaks. The cases
// live in tests/packs/, read through the same door as private packs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('packs/',import.meta.url))
process.env.PACKS=readdirSync(dir).map(d=>dir+d).join(',')
const error=console.error;console.error=()=>{} // the breakdowns are the point here
await import('./seed.js')
const city=await import('../src/jeu/city.js')
const {packs,refused}=await import('../src/jeu/packs.js')
const {Game,missions}=await import('../src/jeu/game.js')
const {spaces,noParking}=await import('../src/jeu/api.js')
const {seen}=await import('./packs/demo/index.js')
const why=id=>refused.find(r=>r.id===id)?.why||''
const O=city.corner('Avenue du Mont-Royal Est','Rue Fabre'),idle={up:false,down:false,left:false,right:false,brake:false,turbo:false}
const game=()=>{const g=new Game();g.population={traffic:0,peds:0};return g}
const run=(g,s)=>{for(let t=0;t<s;t+=1/60)g.update(1/60,idle)}
const onFoot=(g,p)=>{g.begin(p);g.car=null;Object.assign(g.walker,{x:p.x,z:p.z,base:0,speed:0})}

test('the base story comes first, and each mission opens the next',()=>{
  assert.equal(packs[0].id,'base')
  const g=game(),own=missions.filter(m=>m.pack.id==='base')
  assert.equal(own.length,6)
  for(const [i,m] of own.entries()){
    assert.deepEqual(own.filter(o=>g.jobs.open(o)).map(o=>o.id),own.slice(0,i+1).map(o=>o.id))
    g.jobs.done.push(m.id)
  }
})
test('stories of two packs run side by side',()=>{
  const g=game(),ids=()=>g.jobs.available.map(m=>m.id)
  assert.ok(ids().includes('base/bagels')&&ids().includes('demo/patience'));assert.ok(!ids().includes('demo/apres'))
  g.jobs.done.push('demo/patience');assert.ok(!ids().includes('demo/apres'))
  g.jobs.done.push('base/bagels');assert.ok(ids().includes('demo/apres'))
})
test('a mission with a kind of step of its own can be played',()=>{
  const g=game(),m=missions.find(m=>m.id==='demo/patience')
  g.begin(m.place);g.jobs.begin(m);run(g,.5);assert.match(g.jobs.text,/Attends · 2/)
  run(g,2);assert.equal(g.jobs.active,null);assert.equal(g.jobs.result.won,true);assert.ok(seen.ended)
  assert.deepEqual(seen.missions.at(-1),{id:'demo/patience',won:true})
})
test('a pack furnishes the streets, and only its own district',()=>{
  assert.ok(seen.cleared>0)
  const near=city.trees.filter(t=>Math.hypot(t.x-O.x,t.z-O.z)<60);assert.equal(near.length,1);assert.equal(near[0].tint,0xff0000)
  assert.ok(city.pushDisc(near[0].x,near[0].z,.3,0));assert.ok(city.pushDisc(O.x+32,O.z+30,.3,0))
  assert.equal(spaces().length,1);assert.ok(noParking(O.x,O.z));assert.ok(!noParking(O.x+80,O.z))
})
test('actions, pins, files and what a pack remembers',()=>{
  const g=game();onFoot(g,{x:O.x+18,z:O.z});assert.ok(seen.asset.endsWith('/assets/note.txt'))
  assert.equal(g.pins.filter(o=>!o.pack.failed).length,1);assert.equal(g.action.label,'Sonner')
  g.interact();g.interact();assert.equal(g.cash,50);assert.deepEqual(g.memory,{demo:{visites:2}})
})
test('an interior is entered, walked and left',()=>{
  const g=game();onFoot(g,{x:O.x-18,z:O.z});assert.equal(g.action.label,'Descendre')
  g.heat=1;g.interact();assert.equal(g.place,null);g.heat=0;g.interact();assert.equal(g.place.id,'demo/caveau');assert.equal(seen.places.at(-1),'demo/caveau')
  g.timers.street=0;run(g,.1);assert.equal(g.street,'Le caveau · Cave')
  for(let t=0;t<3;t+=1/60)g.update(1/60,{...idle,up:true,turbo:true});assert.ok(Math.abs(g.walker.x-O.x+18)<=2&&Math.abs(g.walker.z-O.z)<=2)
  g.walker.x=O.x-18;g.walker.z=O.z;assert.equal(g.action.label,'Remonter');g.interact();assert.equal(g.place,null);assert.equal(seen.places.at(-1),null)
  g.interact();g.begin(O);assert.equal(g.place,null)
})
test('a pack that breaks is left out and leaves nothing behind',()=>{
  assert.match(why('casse-import'),/import cassé/);assert.match(why('suite'),/casse-import/)
  assert.match(why('casse-ville'),/position ou mesure invalide/)
  assert.ok(city.trees.length>10000);assert.ok(!city.trees.some(t=>t.tint===0x123456));assert.ok(!noParking(5000,5000))
  assert.equal(city.pushDisc(O.x+4,O.z,.3,0),null)
  // The trees it had taken away are solid again.
  const old=city.trees.find(t=>t.girth>30&&Math.hypot(t.x-O.x,t.z-O.z)>70&&city.quartierAt(t)===city.quartierAt(O));assert.ok(city.pushDisc(old.x,old.z,.3,0))
  const g=game();run(g,.5);assert.match(why('casse-jeu'),/tick cassé/);assert.ok(g.clock>.4)
})
test('one bad mission does not take the others of its pack down',()=>{
  assert.match(why('casse-mission/nulle-part'),/intersection introuvable/);assert.match(why('casse-mission/vide'),/lieu/)
  const all=game().jobs.all.map(m=>m.id);assert.ok(all.includes('casse-mission/bonne'));assert.ok(!all.includes('casse-mission/inconnue'))
})
test('a step that breaks ends the mission, not the game',()=>{
  const g=game();g.begin(O);g.jobs.begin(missions.find(m=>m.id==='demo/apres'));run(g,.2)
  assert.equal(g.jobs.active,null);assert.equal(g.jobs.result.won,false);assert.match(why('demo'),/étape cassée/)
  assert.ok(!g.jobs.all.some(m=>m.pack.id==='demo'));assert.equal(g.action?.label===undefined||g.action.label!=='Sonner',true);run(g,1)
  console.error=error
})

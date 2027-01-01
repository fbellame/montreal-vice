import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {Game,dist} from '../src/jeu/game.js'
import {loadAll,pushDisc,indoors} from '../src/jeu/city.js'
import {wet} from '../src/jeu/eau.js'
import {halls} from '../src/jeu/monuments.js'
import {restore} from '../src/jeu/partie.js'
import {tour,visits} from '../src/jeu/tournee.js'
import {stops} from '../src/jeu/carte.js'
loadAll()
const calm=()=>{const g=new Game();g.population={traffic:0,peds:0};g.traffic=[];g.peds=[];return g}

test('visite : chaque monument ouvert en fait partie, et on arrive devant sa porte',()=>{
  const g=calm(),t=tour(g);for(const h of halls)assert.ok(visits.some(v=>v.id===h.hall),h.name)
  assert.ok(t.start());let n=0
  for(;;){
    const {at,id,note,short}=t.here;assert.ok(note&&short);assert.ok(!indoors(at.x,at.z)&&!pushDisc(at.x,at.z,.36,at.base)&&!wet(at.x,at.z),id)
    assert.equal(g.car,null);assert.ok(dist(g.walker,at)<.01)
    if(id==='biosphere'){for(let i=0;i<300;i++)g.update(1/60,{up:true});assert.ok(at.z-g.walker.z>15,'on n’entre pas sous la sphère')}
    else{for(let i=0;i<400&&g.action?.type!=='door';i++)g.update(1/60,{up:true});assert.equal(g.action?.type,'door',id);g.interact();assert.equal(g.place?.hall,id)}
    n++;if(!t.next){assert.equal(t.go(),false);break}
    assert.ok(t.go());assert.equal(g.place,null) // even from inside
  }
  assert.equal(n,visits.length)
})
test('visite : à la fin, on revient où l’on était, mission comprise',()=>{
  const g=calm();g.begin(g.home);g.car.health=71;const x=g.car.x,z=g.car.z,t=tour(g);t.start();t.go();t.go()
  const b=t.end();restore(g,b);assert.equal(t.on,false);assert.equal(g.car,g.first);assert.ok(Math.hypot(g.car.x-x,g.car.z-z)<.05);assert.equal(g.car.health,71)
  // Started again on the way, it still remembers the first place.
  t.start();const first=t.before;t.go();t.start();assert.equal(t.before,first);assert.equal(t.at,0)
  g.jobs.begin(g.jobs.todo(g.player)[0]);assert.equal(t.go(),false);t.tick();assert.equal(t.on,false)
  assert.equal(t.start(),false);assert.ok(!stops(g).some(s=>s.kind==='visit'));assert.ok(stops(calm()).some(s=>s.kind==='visit'))
})

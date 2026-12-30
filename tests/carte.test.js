import test from 'node:test'
import assert from 'node:assert/strict'
import {stops} from '../src/jeu/carte.js'
import {Game} from '../src/jeu/game.js'

const start=()=>{const g=new Game();g.begin(g.home);g.setDensity('traffic',0);g.setDensity('parked',0);g.setDensity('peds',0);return g}
test('carte: closest mission first, then the hideout; every stop can be read',()=>{
  const g=start(),l=stops(g),todo=g.jobs.todo(g.player)
  assert.equal(l[0].mission,todo[0]);assert.equal(l[todo.length].kind,'home')
  for(const s of l){assert.ok(s.title&&s.sub&&s.who);if(['mission','home'].includes(s.kind))assert.ok(s.place)}
  assert.match(l.find(s=>s.kind==='locked').title,/^\d+ missions? à débloquer$/)
})
test('carte: a point touched on the map comes first; a mission under way stands alone',()=>{
  const g=start(),q=g.snap({x:g.player.x+200,z:g.player.z});assert.ok(q)
  assert.equal(stops(g,q)[0].place,q);assert.equal(g.snap({x:1e6,z:0}),null)
  g.jobs.begin(g.jobs.todo(g.player)[0]);assert.deepEqual(stops(g,q).map(s=>s.kind),['active'])
})
test('sortir: at speed the car brakes, then one gets out; the gas cancels',()=>{
  const g=start(),run=(s,k={})=>{for(let t=0;t<s&&g.car;t+=1/60)g.update(1/60,k)}
  g.car.speed=14;g.getOut();assert.ok(g.car);run(2);assert.equal(g.car,null)
  g.enter(g.first);g.car.speed=14;g.getOut();run(.1,{up:true});assert.equal(g.halting,false);run(.4,{up:true});assert.ok(g.car)
  g.car.speed=0;g.getOut();assert.equal(g.car,null)
})

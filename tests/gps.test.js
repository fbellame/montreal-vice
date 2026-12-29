import test from 'node:test'
import assert from 'node:assert/strict'
import {ahead,maneuver,sampler,metres} from '../src/jeu/gps.js'
import {Game} from '../src/jeu/game.js'
import {dist,route} from '../src/jeu/city.js'

const L=[{x:0,z:0},{x:0,z:-100},{x:100,z:-100}]
test('gps: what is left of a route shrinks as the player moves',()=>{
  assert.equal(Math.round(ahead(L,{x:0,z:0}).length),200)
  assert.equal(Math.round(ahead(L,{x:0,z:-60}).length),140)
  const at=sampler(ahead(L,{x:0,z:0})),q=at(150);assert.equal(Math.round(q.x),50);assert.equal(Math.round(q.z),-100)
  assert.equal(ahead([],{x:0,z:0}),null)
})
test('gps: right, left, u-turn, arrival',()=>{
  const m=maneuver(L,{x:0,z:0,a:0});assert.equal(m.type,'droite');assert.ok(Math.abs(m.d-100)<12,String(m.d))
  assert.equal(maneuver(L.map(q=>({x:-q.x,z:q.z})),{x:0,z:0,a:0}).type,'gauche')
  assert.equal(maneuver(L,{x:0,z:0,a:Math.PI}).type,'demi-tour')
  assert.equal(maneuver(L,{x:40,z:-100,a:0}).type,'droite')
  assert.equal(maneuver(L,{x:40,z:-100,a:Math.PI*.95}).type,'gauche')
  assert.equal(maneuver(L,{x:60,z:-100,a:Math.PI/2}).type,'arrivee')
  assert.equal(metres(1640),'1,6 km');assert.equal(metres(104),'100 m')
})
test('gps: leads to a mission, survives arriving, stops when it begins',()=>{
  const g=new Game();g.begin(g.home)
  const m=g.jobs.todo(g.player)[0];assert.ok(m);g.follow(m)
  assert.equal(g.guided,true);assert.equal(g.target.mission,m)
  assert.ok(dist(route(g.player,g.target).at(-1),m.place)<20)
  g.jobs.begin(m);assert.equal(g.destination,null)
  assert.equal(g.guided,true)
})
test('gps: one key goes through the missions, then turns it off',()=>{
  const g=new Game();g.begin(g.home);const n=g.jobs.todo(g.player).length
  for(let i=0;i<n;i++){g.cycle();assert.ok(g.destination?.mission)}
  g.cycle();assert.equal(g.destination,null)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import './seed.js'
import {areas,along,beyond,bixi,buildings,dist,indoors,LIMIT,nodes,quartiers,roads} from '../src/jeu/city.js'
import {entrances} from '../src/jeu/metro.js'
import {water,wet} from '../src/jeu/eau.js'
import {roadLevel} from '../src/jeu/levels.js'
import {Game,missions,treasures} from '../src/jeu/game.js'

const idle={},run=(g,s,k=idle)=>{for(let t=0;t<s;t+=1/60)g.update(1/60,k)}
const quiet=()=>{const g=new Game();for(const k of ['traffic','parked','peds'])g.setDensity(k,0);return g}
// Shores of the river a car can reach: just off a street, water; on it, dry.
const shores=[];for(const r of roads){
  if(r.cls>4||r.length<60||shores.length>=40)continue
  const s=r.length/2,q=along(r,s)
  if(Math.abs(roadLevel(r,q.x,q.z))>.1||beyond(q.x,q.z)>0)continue
  for(const k of [1,-1])for(let d=r.width/2+3;d<45;d+=3){const p=along(r,s,1,k*d),far=along(r,s,1,k*(d+14));if(indoors(p.x,p.z))break;if(wet(p.x,p.z)&&wet(far.x,far.z)){if(!shores.some(o=>dist(o.q,q)<150))shores.push({r,q,p,far});break}}
}

test('islands are land: streets, metro doors, docks and corners stay dry',()=>{
  assert.ok(areas.some(a=>a.kind===5&&a.holes.length))
  for(const r of roads)for(let s=0;s<=r.length;s+=15){const q=along(r,s);assert.ok(!wet(q.x,q.z),r.name)}
  for(const e of entrances)assert.ok(!wet(e.out.x,e.out.z),e.name)
  for(const m of missions)assert.ok(!wet(m.place.x,m.place.z),m.id)
  for(const o of treasures)assert.ok(!wet(o.x,o.z),o.id)
  assert.ok(bixi.filter(b=>beyond(b.x,b.z)<LIMIT&&wet(b.x,b.z)).length===0)
  const jean=entrances.find(e=>e.st.name==='Jean-Drapeau');assert.ok(!water(jean.out.x,jean.out.z))
  const lost=buildings.filter(b=>water(b.x,b.z));assert.ok(lost.length<30,lost.length+' bâtiments dans l’eau')
})
test('a car that leaves the shore sinks, and is fished out onto a street',()=>{
  assert.ok(shores.length>15,shores.length+' rives')
  for(const {far:p} of shores){
    const g=quiet();g.cash=500;const c=g.car;Object.assign(c,{x:p.x,z:p.z,base:0,speed:12});g.update(1/60,{up:true})
    assert.ok(c.sink>0);run(g,2,{up:true});assert.ok(c.base<-1.5);assert.equal(g.action,null);g.getOut();assert.equal(g.car,c)
    run(g,1.2);assert.ok(!c.sink);assert.ok(!wet(c.x,c.z));assert.ok(c.base>-6&&g.cash===380);assert.ok(c.health>=45)
  }
})
test('on foot one stops at the shore',()=>{
  for(const {q,p,far} of shores){
    const g=quiet();g.car=null;Object.assign(g.walker,{x:q.x,z:q.z,a:Math.atan2(far.x-q.x,q.z-far.z),speed:0,base:0})
    for(let t=0;t<14;t+=1/60){g.update(1/60,{up:true,turbo:true});assert.ok(!wet(g.walker.x,g.walker.z))}
  }
})
test('a stolen car and a police car go down for good',()=>{
  const {far:p}=shores[0],g=quiet(),c=g.spawn(p.x,p.z,0,1,0);c.speed=8;g.loose.push(c);Object.assign(g.car,{x:shores[0].q.x,z:shores[0].q.z})
  run(g,4);assert.ok(!g.loose.includes(c))
  const cop=g.spawn(p.x,p.z,0,3,0);Object.assign(cop,{cop:true,think:0,speed:8});g.cops.push(cop);g.heat=1;g.update(1/60,idle);run(g,.2);assert.ok(cop.sink>0);run(g,3.2);assert.ok(!g.cops.includes(cop))
})

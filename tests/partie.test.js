import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {Game,missions,dist} from '../src/jeu/game.js'
import {entrances,stations} from '../src/jeu/metro.js'
import {departures} from '../src/jeu/missions.js'
import {snapshot,restore,usable} from '../src/jeu/partie.js'

const run=(g,s,k={})=>{for(let t=0;t<s;t+=1/60)g.update(1/60,k)}
const calm=()=>{const g=new Game();g.population={traffic:0,peds:0};g.traffic=[];g.peds=[];return g}
// Through the browser's storage and back, into a new game.
const again=g=>{const o=usable(JSON.parse(JSON.stringify(snapshot(g)))),n=calm();assert.ok(o);n.jobs.done=[...g.jobs.done];restore(n,o);return n}

test('partie : la Vortex repart du même endroit, dans le même état',()=>{
  const g=calm();g.begin(departures.at(-1));run(g,2,{up:true});g.car.health=64;g.health=80
  const n=again(g);assert.equal(n.car,n.first);assert.ok(dist(n.car,g.car)<.02);assert.ok(Math.abs(n.car.a-g.car.a)<.01);assert.equal(n.car.health,64);assert.equal(n.health,80)
})
test('partie : un char emprunté reste le même, et la Vortex attend où on l’a laissée',()=>{
  const g=calm(),c=g.spawn(g.car.x+40,g.car.z,1,4,0x112233);g.leave();c.mine=true;g.loose.push(c);g.car=c
  const n=again(g);assert.equal(n.car.style,4);assert.equal(n.car.color,0x112233);assert.ok(dist(n.car,c)<.02);assert.ok(dist(n.first,g.first)<.02);assert.notEqual(n.car,n.first)
  assert.ok(n.parked.every(o=>dist(o,n.car)>4.5))
})
test('partie : à pied, on reste à pied',()=>{
  const g=calm();g.car.speed=0;g.leave();const n=again(g);assert.equal(n.car,null);assert.ok(dist(n.walker,g.walker)<.02);run(n,1,{up:true});assert.ok(dist(n.walker,g.walker)>1)
})
test('partie : dans le métro ou à bord d’un train, on revient à une porte de la station',()=>{
  const g=calm(),e=entrances[3];g.car=null;Object.assign(g.walker,e.out,{base:0,speed:0});g.interact();assert.ok(g.metro)
  let n=again(g);assert.ok(n.metro);assert.equal(n.metro.station.name,e.st.name);assert.ok(n.metro.way);n.interact();assert.equal(n.metro,null)
  const t=g.metro.trains.find(t=>t.stay&&t.stop>=0);g.metro.aboard=t.id;run(g,.1);g.interact();assert.ok(g.metro.cab)
  n=again(g);assert.equal(n.metro.station.name,stations[t.stop].name);assert.equal(n.metro.ride,null);run(n,1);assert.ok(n.metro.way)
})
test('partie : chaque mission reprend à chacune de ses étapes',()=>{
  for(const m of missions)for(let i=0;i<m.steps.length;i++){
    const g=calm();g.jobs.done=missions.filter(o=>o!==m).map(o=>o.id)
    const at=m.steps[i].at||m.steps[i].path?.[0]||m.place;g.begin(at);g.jobs.begin(m);if(!g.jobs.active)continue
    const o=snapshot(g);o.mission={id:m.id,etape:i,temps:40}
    const n=calm();n.jobs.done=[...g.jobs.done];restore(n,o)
    const own=m.steps.some(s=>s.type.includes('/'));assert.equal(n.jobs.active,m,m.id);if(!own)assert.equal(n.jobs.step,i,m.id)
    if(!m.steps[i].at)run(n,.5),assert.equal(n.jobs.active,m,m.id+' perdue à l’étape '+i)
  }
})
test('partie : une sauvegarde abîmée ou hors de la ville est ignorée',()=>{
  for(const o of [undefined,null,{},{x:1,z:2},{x:'a',z:0,a:0,base:0},{x:9e4,z:9e4,a:0,base:0}])assert.equal(usable(o),null)
  const g=calm(),o=snapshot(g);restore(g,{...o,mode:'char',char:{style:99,color:-1},vortex:null,mission:{id:'rien/du-tout',etape:7}});assert.equal(g.car,g.first);assert.equal(g.jobs.active,null)
  restore(g,{...o,mode:'metro',station:'Nulle part',porte:''});assert.equal(g.metro,null);assert.ok(g.car)
})

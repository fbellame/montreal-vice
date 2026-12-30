import test from 'node:test'
import assert from 'node:assert/strict'
import './seed.js'
import {along,distanceTo,beyond,roadsNear,nearestOn} from '../src/jeu/city.js'
import {guards} from '../src/jeu/garde-corps.js'
import {wet} from '../src/jeu/eau.js'
import {Game} from '../src/jeu/game.js'

const all=[...guards.values()].flat(),bridge=all.filter(g=>g.road.name==='Pont Jacques-Cartier'&&beyond(g.x,g.z)<90)
const quiet=()=>{const g=new Game();for(const k of ['traffic','parked','peds'])g.setDensity(k,0);return g}
test('guard rails line the bridges and never close a street',()=>{
  assert.ok(all.length>1500,all.length+' morceaux');assert.ok(bridge.length>100,bridge.length+' sur le pont')
  for(const g of all)for(const o of [g.from,g,g.to])for(const r of roadsNear(o.x,o.z,16))if(r.cls<5)assert.ok(nearestOn(r,o)>r.width/2+1.2,r.name+' barrée à '+Math.round(o.x)+','+Math.round(o.z))
})
test('both sides of a bridge are closed, all along',()=>{
  for(const r of new Set(bridge.map(g=>g.road)))for(let s=3;s<r.length-3;s+=2)for(const k of [-1,1]){
    const o=along(r,s,1,k*(r.width/2+2.12)),out=along(r,s,1,k*(r.width/2+2.6));if(!wet(out.x,out.z)||[...roadsNear(o.x,o.z,16)].some(q=>q!==r&&nearestOn(q,o)<q.width/2+2))continue
    assert.ok(all.some(g=>Math.hypot(g.x-o.x,g.z-o.z)<g.l/2+1.2),r.name+' ouvert à '+Math.round(o.x)+','+Math.round(o.z))
  }
})
test('a bike path or a railway on the deck is inside the rail',()=>{
  for(const name of ['Pont de la Concorde','Pont Victoria']){
    const rails=all.filter(g=>g.road.name===name),far=rails.filter(g=>nearestOn(g.road,g)>g.road.width/2+3)
    assert.ok(far.length>40,name+' : '+far.length)
  }
})
test('every rail comes with a district that is loaded there',()=>{
  for(const [q,list] of guards)for(const g of list)assert.ok(distanceTo(q,g)<=1000,q.id+' : '+g.road.name)
})
test('neither a walker nor a car at full speed goes over',()=>{
  for(const g of bridge.filter((_,i)=>i%12===0)){
    const r=g.road,mid={x:g.x,z:g.z}
    // Straight at the rail, from the street.
    const n={x:Math.sin(g.a),z:Math.cos(g.a)},d=nearestOn(r,{x:mid.x+n.x,z:mid.z+n.z})<nearestOn(r,mid)?1:-1,from={x:mid.x+n.x*d*4,z:mid.z+n.z*d*4},h=Math.atan2(mid.x-from.x,from.z-mid.z)
    const w=quiet();w.car=null;Object.assign(w.walker,{...from,a:h,speed:0,base:0});for(let t=0;t<3;t+=1/60)w.update(1/60,{up:true,turbo:true})
    assert.ok(!wet(w.walker.x,w.walker.z))
    const c=quiet();Object.assign(c.car,{x:from.x,z:from.z,a:h,base:0,speed:50});for(let t=0;t<3;t+=1/60){c.update(1/60,{up:true,turbo:true});assert.ok(!c.car.sink,'char à l’eau')}
  }
})

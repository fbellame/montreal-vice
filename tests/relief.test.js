import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import * as city from '../src/jeu/city.js'
import {Game} from '../src/jeu/game.js'
import {level} from '../src/jeu/levels.js'
import {relief,woods} from '../src/jeu/relief.js'

const {roads,buildings,cross,trees,pushDisc,route,measure}=city
const idle={up:false,down:false,left:false,right:false,brake:false,turbo:false}
test('streets and what lines them stay level; only the mountain rises',()=>{
  for(const r of roads)for(let s=0;s<=r.length;s+=5)for(const o of [-r.width/2,0,r.width/2]){const q=city.along(r,s,1,o);assert.equal(relief(q.x,q.z),0,r.name)}
  // Whatever stands up there has a flat floor under it.
  let high=0
  for(const b of buildings){if(b.base)high++;for(const q of b.p)assert.ok(Math.abs(relief(q.x,q.z)-b.base)<.02,b.id+' '+relief(q.x,q.z)+' / '+b.base)}
  assert.ok(high>3&&high<40,high+' bâtiments en hauteur')
  assert.ok(relief(cross.x,cross.z)>60,'croix à '+relief(cross.x,cross.z))
})
test('one can climb to the cross on foot, and the GPS still finds a way down',()=>{
  const g=new Game();g.car=null;g.traffic=[];g.peds=[];g.population={traffic:0,peds:0}
  const p=g.walker,from=city.nearestRoad(cross);Object.assign(p,{x:from.x,z:from.z,base:0,speed:0})
  let was=0
  for(let t=0;t<240&&Math.hypot(cross.x-p.x,cross.z-p.z)>12;t+=1/60){
    p.a=Math.atan2(cross.x-p.x,p.z-cross.z)+(p.moved<.5?1:0);g.update(1/60,{...idle,up:true,turbo:true})
    assert.ok(Math.abs(p.base-level(p.x,p.z,p.base))<.01);assert.ok(Math.abs(p.base-was)<1.5,'saut');was=p.base
  }
  assert.ok(Math.hypot(cross.x-p.x,cross.z-p.z)<=12,'arrêté à '+p.x.toFixed()+' '+p.z.toFixed());assert.ok(p.base>60)
  const line=route(p,g.home);assert.ok(line.length>10);assert.ok(measure(line)>800)
})
test('the woods leave the paths free, and their trunks stop at their own height',()=>{
  assert.ok(woods.length>4000,woods.length+' arbres')
  const t=trees.find(t=>t.y>40);assert.ok(t)
  assert.ok(pushDisc(t.x+.1,t.z,.36,t.y));assert.equal(pushDisc(t.x+.1,t.z,.36,t.y+20),null)
})

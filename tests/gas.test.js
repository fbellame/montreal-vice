import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {stations} from '../src/plateau/gas.js'
import {Game} from '../src/plateau/game.js'
import {beyond,LIMIT,indoors,dist,nearestRoad,pushDisc,posts,trees,clamp,buildings,route} from '../src/plateau/city.js'
import {onStreet} from '../src/plateau/sidewalks.js'

test('nine stations stand clear of walls, streets and trees',()=>{
  assert.equal(stations.length,9)
  for(const s of stations){
    const n=s.name+' '+s.street
    assert.ok(beyond(s.x,s.z)<LIMIT-10,n);assert.ok(s.sign,'enseigne '+n);assert.ok(s.canopies.every(c=>c.pumps.length),n)
    for(const c of s.canopies)for(const o of [...c.pumps,...c.columns]){assert.ok(!indoors(o.x,o.z),'dans un mur : '+n);assert.ok(!onStreet(o.x,o.z,0,1.5),'sur la rue : '+n);assert.ok(trees.every(t=>dist(t,o)>1.2),'arbre : '+n)}
  }
})
test('a car can drive from the street to a pump of every station, and back',()=>{
  // Flood fill with the car's own width, from the pump to the carriageway.
  for(const s of stations)for(const c of s.canopies)for(const p of c.pumps){
    const step=.5,seen=new Set(),queue=[];let out=false
    for(const [a,b] of [[1.9,0],[-1.9,0],[0,1.9],[0,-1.9]])queue.push([Math.round((p.x+a)/step),Math.round((p.z+b)/step)])
    while(queue.length&&!out){
      const [i,j]=queue.pop(),k=i+','+j;if(seen.has(k))continue;seen.add(k)
      const x=i*step,z=j*step;if(Math.hypot(x-p.x,z-p.z)>60||indoors(x,z)||pushDisc(x,z,1.05))continue
      if(onStreet(x,z,0,-1)){out=true;break}
      queue.push([i+1,j],[i-1,j],[i,j+1],[i,j-1])
    }
    assert.ok(out,'pompe inaccessible : '+s.name+' '+s.street)
  }
})
test('no car parks across a forecourt',()=>{
  for(const s of stations){
    const g=new Game();g.setDensity('parked',2);Object.assign(g.player,{x:s.x,z:s.z});g.refresh()
    assert.ok(g.parked.every(c=>s.canopies.every(k=>dist(c,k)>k.d/2+3)),s.name+' '+s.street)
  }
})

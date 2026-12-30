import test from 'node:test'
import assert from 'node:assert/strict'
import {departures,start} from '../src/jeu/missions.js'
import {beyond,dist,quartierAt,quartiers} from '../src/jeu/city.js'
import {Game} from '../src/jeu/game.js'

test('title: every district offers a corner to begin at, and the car fits there',()=>{
  for(const q of quartiers)assert.ok(departures.some(d=>quartierAt(d)===q),q.id)
  for(const d of departures){assert.ok(d.title&&beyond(d.x,d.z)<=0,d.name);const g=new Game();g.begin(d);assert.ok(dist(g.car,d)<60,d.title)}
  assert.ok(start.name)
})

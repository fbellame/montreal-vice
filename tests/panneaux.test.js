import './seed.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {nodes,roadsNear,nearestOn,indoors,signSpot,corner} from '../src/jeu/city.js'

const clear=p=>!indoors(p.x,p.z)&&![...roadsNear(p.x,p.z,14)].some(r=>r.cls<5&&nearestOn(r,p)<r.width/2)

test('les panneaux de rue sont sur le trottoir, jamais sur la chaussée ni dans un mur',()=>{
  const wrong=nodes.filter(n=>new Set(n.links.filter(l=>l.road.cls<5&&l.road.name).map(l=>l.road.name)).size>1).filter(n=>{const p=signSpot(n);return !p||!clear(p)})
  assert.equal(wrong.length,0,wrong.slice(0,5).map(n=>n.links.map(l=>l.road.name).join(' / ')).join(' ; '))
})
test('le coin Saint-Denis / Marmier a son panneau hors de la rue',()=>{
  assert.ok(clear(signSpot(corner('Rue Saint-Denis','Rue Marmier'))))
})

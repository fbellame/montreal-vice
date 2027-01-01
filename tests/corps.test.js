import test from 'node:test'
import assert from 'node:assert/strict'
import {shape,groups} from '../src/jeu/modeles.js'

// Lowest and highest points of a piece, measured from its joint.
const span=name=>{let lo=9,hi=-9;for(const k of groups('gens',name)){const g=shape('gens',name,k);g.computeBoundingBox();lo=Math.min(lo,g.boundingBox.min.y);hi=Math.max(hi,g.boundingBox.max.y)}return [lo,hi]}
test('personnages : les souliers touchent le sol, au bout de la jambe',()=>{
  // Hips at .75, knees .36 lower; the ankles of the main characters .34 below.
  const [crowd]=span('foule-jambe'),[foot]=span('pied'),shin=shape('gens','foule-jambe','bas');shin.computeBoundingBox()
  assert.ok(Math.abs(.75-.36+crowd)<.03,'passants à '+(.39+crowd).toFixed(3)+' m du sol');assert.ok(Math.abs(.755-.36-.34+foot)<.03)
  const sole=shape('gens','foule-jambe','soulier');sole.computeBoundingBox();assert.ok(sole.boundingBox.max.y<shin.boundingBox.min.y+.12,'soulier trop haut')
})

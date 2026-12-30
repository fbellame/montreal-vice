import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {pack} from '../tools/pack.mjs'
import {entry,read} from '../src/jeu/mine.js'
const demo=fileURLToPath(new URL('packs/demo',import.meta.url))

test('added pack: a folder becomes one file with everything in it',async()=>{
  const o=read(JSON.stringify(await pack(demo)))
  assert.equal(o.manifest.id,'demo');assert.ok(o.missions.length);assert.ok(o.retouches)
  assert.match(o.assets['note.txt'],/^data:text\/plain;base64,/)
  assert.doesNotMatch(o.code,/^\s*import\b/m)
  const p=entry(o);assert.equal(p.dossier,'demo');assert.equal(p.prive,true);assert.ok(p.code&&p.vue)
})
test('added pack: index.js and view.js still share what they import',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'pack-')),put=(f,s)=>writeFileSync(join(dir,f),s)
  put('pack.json','{"id":"duo"}');put('plan.js','export let n=0;export const lay=()=>{n=7}')
  put('index.js',"import {lay} from './plan.js';export default {city:lay}");put('view.js',"import {n} from './plan.js';export default {ground:()=>n}")
  const {code}=await pack(dir),m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
  m.index.city();assert.equal(m.view.ground(),7)
})
test('added pack: any other file is turned down',()=>{
  for(const s of ['','{','null','[]','{"id":"x"}','{"format":"montreal-vice-pack"}','{"format":"montreal-vice-pack","manifest":{"id":"../x"}}','{"format":"montreal-vice-pack","manifest":{"id":"x","besoins":"base"}}'])assert.throws(()=>read(s),/pack/,s)
})

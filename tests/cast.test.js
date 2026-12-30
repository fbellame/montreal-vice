import test from 'node:test'
import assert from 'node:assert/strict'
import {look,beats,spot,angle} from '../src/jeu/cast.js'
import {Game} from '../src/jeu/game.js'
import {missions} from '../src/jeu/missions.js'
import {indoors,dist,loadAll} from '../src/jeu/city.js'
import {onStreet} from '../src/jeu/sidewalks.js'

const talk=()=>{const g=new Game();g.begin(g.home);const m=missions.find(m=>m.id==='base/bagels');g.interact();assert.equal(g.chat?.mission,m);return {g,m}}
test('cast: contacts stand on the sidewalk, by their corner',()=>{
  loadAll();for(const m of missions){const q=spot(m);assert.ok(q,m.id);assert.ok(dist(q,m.place)<=14.1,m.id);assert.ok(!indoors(q.x,q.z)&&!onStreet(q.x,q.z),m.id);assert.ok(Number.isFinite(angle(q,[])))}
})
test('cast: subtitles keep every word, a contact keeps their face',()=>{
  for(const m of missions){const l=beats(m.brief);assert.equal(l.join(' '),m.brief.replace(/\s+/g,' '));assert.ok(l.every(s=>s.length<150),m.id)}
  assert.deepEqual(look('Léa'),look('Léa'));assert.throws(()=>look('Léa',{haut:'rouge'}),/couleur/);assert.throws(()=>look('Léa',{chapeau:1}),/chapeau/)
})
test('cast: a scene goes line by line, then the mission begins',()=>{
  const {g,m}=talk(),n=g.chat.lines.length;assert.ok(n>1)
  const x=g.player.x;for(let i=0;i<60;i++)g.update(1/60,{up:true});assert.equal(g.player.x,x)
  for(let i=1;i<n;i++)g.next();assert.equal(g.chat.beat,n-1);assert.equal(g.jobs.active,null)
  for(let i=0;i<900;i++)g.update(1/60,{});assert.ok(g.chat,'the last line waits for an answer')
  g.next();assert.equal(g.chat,null);assert.equal(g.jobs.active,m)
  g.jobs.finish(true);assert.equal(g.said.name,m.contact)
})
test('cast: one can say no at any time',()=>{const {g}=talk();g.answer(1);assert.equal(g.chat,null);assert.equal(g.jobs.active,null)})

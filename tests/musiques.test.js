import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {Game} from '../src/jeu/game.js'
import {loadAll} from '../src/jeu/city.js'
import {venue} from '../src/jeu/monuments.js'
import {tour,visits} from '../src/jeu/tournee.js'
loadAll()

test('musiques : chaque monument visité a la sienne, et on ne l’entend que dedans',()=>{
  const g=new Game();g.population={traffic:0,peds:0};g.traffic=[];g.peds=[]
  const t=tour(g);assert.equal(venue(g),null);t.start()
  for(const {id} of visits){
    assert.ok(existsSync(new URL('../music/monuments/'+id+'.mp3',import.meta.url)),id);assert.equal(t.here.id,id)
    assert.equal(venue(g),null,id+' : déjà dehors')
    for(let i=0;i<400&&g.action?.type!=='door'&&!venue(g);i++)g.update(1/60,{up:true})
    if(id!=='biosphere')g.interact()
    assert.equal(venue(g),id)
    if(t.next)t.go()
  }
})

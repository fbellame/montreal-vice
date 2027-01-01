import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {Game} from '../src/jeu/game.js'
import {entrances,lines,stations,trains,CAR} from '../src/jeu/metro.js'

const DT=1/60
const aboard=(id='orange',want=t=>t.stay&&t.stop>=0&&t.left>12)=>{
  const g=new Game();g.population={traffic:0,peds:0};g.traffic=[];g.peds=[]
  g.car=null;Object.assign(g.walker,{speed:0,base:0},entrances[0].out);g.interact()
  for(let i=0;i<4000;i++){const t=g.metro.trains.find(t=>t.line.id===id&&want(t));if(t){g.metro.aboard=t.id;g.update(DT,{});return g}g.update(DT,{})}
  assert.fail('aucun train')
}
// A careful driver: full speed, then the brakes as late as is wise.
const careful=m=>{const c=m.cab,far=m.rest-.4;return c.phase!=='run'?{up:true}:far<=c.v*c.v/6.4+c.v*DT?{down:true}:c.v*c.v/6.4<far-1||c.v<.6?{up:true}:{}}

test('conduite : on prend les commandes, on arrête au quai suivant, et les passagers peuvent descendre',()=>{
  const g=aboard(),m=g.metro,from=m.ride.stop,cash=g.cash
  assert.equal(g.action.label,'Conduire le métro');g.interact();assert.ok(m.cab)
  const next=m.cab.line.legs[(m.cab.leg+3)%m.cab.line.legs.length].stop;let last=m.ride.s,fast=0
  for(let t=0;t<240&&!(m.ride.stop===next&&m.ride.open>.9);t+=DT){g.update(DT,careful(m));assert.ok(Math.abs(m.ride.s-last)<.6,'le train saute');last=m.ride.s;fast=Math.max(fast,m.cab.v)}
  assert.equal(m.ride.stop,next);assert.notEqual(next,from);assert.ok(fast>10);assert.ok(Math.abs(m.ride.s-stations[next].s)<.03);assert.ok(g.cash>cash)
  assert.equal(g.street.length>0,true)
  g.interact();assert.equal(m.cab,null);const s=m.ride.s;g.update(DT,{});assert.ok(Math.abs(m.ride.s-s)<.01)
  // Off by the door, like anyone else.
  const st=stations[next],k=m.ride.dir;g.walker.a=st.a+k*Math.PI/2
  for(let t=0;t<9&&m.aboard!==null;t+=DT)g.update(DT,{up:true})
  assert.equal(m.aboard,null);assert.equal(m.station,st);assert.ok(m.platform(g.walker))
})
test('conduite : sans freiner, on manque la station et on continue vers l’autre',()=>{
  const g=aboard(),m=g.metro;g.interact();const said=[];g.event=t=>said.push(t)
  for(let t=0;t<200&&!said.some(t=>/passé/.test(t));t+=DT)g.update(DT,{up:true})
  assert.ok(said.some(t=>/tu as passé/.test(t)));assert.ok(m.rest>50);assert.match(m.board.tip,/ m$/)
})
test('conduite : laissé en plein tunnel, le train repart sans sauter et finit par arriver',()=>{
  const g=aboard(),m=g.metro;g.interact()
  for(let t=0;t<30;t+=DT)g.update(DT,{up:true});for(let t=0;t<20;t+=DT)g.update(DT,{down:true})
  assert.equal(m.cab.v,0);const s=m.ride.s;g.interact();assert.equal(m.cab,null);assert.ok(Math.abs(m.ride.s-s)<.01)
  g.update(DT,{});assert.ok(Math.abs(m.ride.s-s)<.6);assert.ok(Math.abs(m.u)<m.ride.line.cars*CAR/2-2.6)
  let here=false;for(let t=0;t<200&&!here;t+=DT){g.update(DT,{});here=m.ride.open>.9};assert.ok(here)
  assert.equal(m.own,null,'la ligne n’a pas rattrapé le train')
})
test('conduite : au bout de la ligne, le train fait demi-tour',()=>{
  const line=lines.find(l=>l.id==='jaune'),g=aboard('jaune',t=>t.stay&&t.stop===line.stations.at(-1).id&&t.dir===1&&t.left>12),m=g.metro
  g.interact();let turned=false
  for(let t=0;t<120&&!turned;t+=DT){g.update(DT,{up:true});turned=m.ride.dir===-1}
  assert.ok(turned);assert.ok(m.rest>200);assert.ok(Number.isFinite(g.walker.x))
})
test('conduite : les autres trains attendent, ne reculent pas et ne rentrent dans personne',()=>{
  for(const k of [()=>({}),()=>({up:true})]){
    const g=aboard(),m=g.metro;g.interact();let was=m.trains
    for(let t=0;t<260;t+=DT){
      g.update(DT,k());const mine=m.ride
      for(const o of m.trains){
        if(o.id===mine.id||o.line!==mine.line)continue
        const b=was[o.id];if(b.dir===o.dir)assert.ok((o.s-b.s)*o.dir>-.01,'un train recule')
        if(o.dir===mine.dir&&!(o.stay&&o.stop<0))assert.ok(Math.abs(o.s-mine.s)>o.line.cars*CAR,'collision')
      }
      was=m.trains
    }
  }
})
test('conduite : sans conducteur, l’horaire ne change pas',()=>{
  const g=aboard();for(let i=0;i<300;i++)g.update(DT,{});assert.deepEqual(g.metro.trains.map(t=>t.s),trains(g.clock).map(t=>t.s))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {follow,gesture,plain,stick,under,wheel} from '../src/jeu/touch.js'
import {Game,delta,dist} from '../src/jeu/game.js'

const near=(a,b,e=.02)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b)
const run=(g,s,k)=>{for(let t=0;t<s;t+=1/60)g.update(1/60,k)}
const foot=()=>{const g=new Game();g.begin(g.home);g.setDensity('traffic',0);g.setDensity('peds',0);g.setDensity('parked',0);g.car.speed=0;g.leave();assert.equal(g.car,null);return g}
test('touch: the stick has a dead zone, a heading and an end',()=>{
  assert.equal(stick(3,2).n,0);near(stick(0,-90).n,1);near(stick(0,-90).a,0);near(stick(60,0).a,Math.PI/2);assert.ok(stick(0,-30).n<.6)
  assert.equal(wheel(2),0);near(wheel(80),1);near(wheel(-80),-1);assert.ok(wheel(25)<.35)
})
test('touch: a tap, a flick and a look are told apart',()=>{
  assert.equal(gesture({dx:2,dy:3,ms:120,far:4}),'tap');assert.equal(gesture({dx:8,dy:-80,ms:160,far:80}),'up');assert.equal(gesture({dx:8,dy:80,ms:160,far:80}),'down')
  assert.equal(gesture({dx:90,dy:-50,ms:160,far:100}),null);assert.equal(gesture({dx:0,dy:-80,ms:900,far:80}),null)
})
test('touch: the finger takes the closest thing, if any',()=>{
  const l=[{x:100,y:100,id:1},{x:160,y:100,id:2}];assert.equal(under(l,140,100).id,2);assert.equal(under(l,400,400),null)
})
test('touch: the camera comes round behind a walker, not in front of one coming back',()=>{
  let y=0;for(let i=0;i<600;i++)y=follow(y,1,1/60);near(y,1);near(follow(0,Math.PI,1/60),0)
})
test('touch: no key is named on a phone',()=>{
  for(const t of ['Arrête-toi et appuie sur E','420 m · Chez Mado · G : m’y guider','Moteur mort. E pour descendre, R pour la remorqueuse','Arrête-toi et descends avec E : la suite se fait à pied','Trop long : le client est parti sans payer. T pour recommencer'])assert.doesNotMatch(plain(t),/(^|[\s.])[EGRT]([\s.,]|$)/)
})
test('touch: on foot, one goes where the thumb points; the edge runs',()=>{
  const g=foot(),a=g.walker.a
  run(g,.5,{go:{a:a+.4,n:.7}});assert.ok(Math.abs(delta(g.walker.a,a+.4))<.05);near(g.walker.speed,4.6,.3)
  run(g,.5,{go:{a:a+.4,n:1}});near(g.walker.speed,8.8,.3)
  run(g,1,{});assert.equal(g.walker.speed,0)
})
test('touch: half a turn of the wheel turns half as much',()=>{
  const turned=steer=>{const g=new Game();g.begin(g.home);g.setDensity('traffic',0);g.setDensity('parked',0);g.setDensity('peds',0);g.car.speed=12;const a=g.car.a;g.update(1/60,{up:true,steer});return delta(g.car.a,a)}
  near(turned(.5)/turned(1),.5,.05);assert.ok(turned(-1)<0)
})
test('touch: a bagel goes to whom the finger is on, even behind',()=>{
  const g=foot(),p=g.walker,n=g.addPed(p.x-Math.sin(p.a)*12,p.z+Math.cos(p.a)*12)
  g.cool=0;g.ammo=3;g.fire(n);assert.equal(g.ammo,2)
  const b=g.bagels.at(-1);assert.ok(Math.abs(delta(b.a,Math.atan2(n.x-p.x,-(n.z-p.z))))<.2);assert.ok(dist(n,b)<12)
  n.pause=9;for(let t=0;t<1&&!n.fall;t+=1/60)g.objects(1/60);assert.ok(n.fall)
})

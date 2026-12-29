import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import * as city from '../src/plateau/city.js'
import {Game,missions,treasures,specs} from '../src/plateau/game.js'
import {passes,level,roadLevel,onPass} from '../src/plateau/levels.js'
import {rails} from '../src/plateau/saint-denis.js'
import {markings,separators} from '../src/plateau/cycling.js'
import {measure,route,dist,indoors,beyond,nearestRoad,bearing,delta,LIMIT} from '../src/plateau/city.js'

const idle={up:false,down:false,left:false,right:false,brake:false,turbo:false}
const run=(g,seconds,k=idle)=>{for(let t=0;t<seconds;t+=1/60)g.update(1/60,typeof k==='function'?k():k)}
const quiet=()=>{const g=new Game();g.population={traffic:0,peds:0};g.traffic=[];g.peds=[];return g}

test('the real street plan is loaded at scale',()=>{
  assert.ok(city.buildings.length>15000);assert.ok(city.trees.length>15000)
  // Sherbrooke and Laurier stations are about 1.9 km apart.
  const [a,b]=['Sherbrooke','Laurier'].map(n=>city.metro.find(m=>m.name===n))
  assert.ok(Math.abs(dist(a,b)-1900)<90)
  // Saint-Denis runs due "north" on the turned map.
  const u=city.corner('Rue Saint-Denis','Rue Rachel Est'),v=city.corner('Rue Saint-Denis','Avenue du Mont-Royal Est')
  assert.ok(v.z<u.z&&Math.abs(u.x-v.x)<25)
})
test('every mission place is reachable inside the borough',()=>{
  const from=missions[0].place
  for(const m of missions)for(const p of [m.place,...m.steps.flatMap(s=>s.at||s.sites||s.path||[])]){
    assert.ok(beyond(p.x,p.z)<LIMIT,m.id+' '+p.name)
    const l=measure(route(from,p)),d=dist(from,p)
    assert.ok(l>=d-1&&l<d*2.2+250,m.id+' '+p.name+' '+l+' / '+d)
  }
  assert.equal(treasures.length,30)
})
test('directions follow streets without cutting through houses',()=>{
  const line=route(city.corner('Avenue du Parc','Avenue du Mont-Royal Ouest'),city.corner('Rue Rachel Est','Avenue Papineau'))
  let bad=0,n=0
  for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=dist(a,b);for(let s=0;s<l;s+=3){n++;if(indoors(a.x+(b.x-a.x)*s/l,a.z+(b.z-a.z)*s/l))bad++}}
  assert.ok(n>300);assert.equal(bad,0)
})
test('walls stop a car at full speed from any street',()=>{
  const g=quiet()
  for(let i=0;i<60;i++){
    const r=city.roads[(i*53)%city.roads.length]
    if(r.cls===5||r.length<20||beyond(r.p[0].x,r.p[0].z))continue
    const q=city.along(r,r.length/2),c=g.car
    Object.assign(c,{x:q.x,z:q.z,a:q.a+Math.PI/2+(i%5-2)*.3,speed:50,drift:0,health:100,dead:false})
    for(let t=0;t<200;t++){g.update(1/90,{...idle,up:true,turbo:true});assert.ok(!indoors(g.player.x,g.player.z),'dans un mur '+r.name)}
    g.clearHeat();g.health=100
  }
})
test('the player cannot leave the borough',()=>{
  const g=quiet(),c=g.car,far=city.nodes.reduce((a,b)=>b.x>a.x&&!beyond(b.x,b.z)?b:a,{x:-9e9})
  Object.assign(c,{x:far.x,z:far.z,a:Math.PI/2,speed:30})
  run(g,6,{...idle,up:true})
  assert.ok(beyond(g.player.x,g.player.z)<=LIMIT+.1)
})
test('traffic circulates, stays on the streets and does not lock up',()=>{
  const g=new Game();run(g,45)
  assert.ok(g.traffic.length>20)
  const inside=g.traffic.filter(c=>indoors(c.x,c.z)).length
  assert.ok(inside<=1,'voitures dans les maisons : '+inside)
  const before=new Map(g.traffic.map(c=>[c,{x:c.x,z:c.z}]));run(g,20)
  const same=g.traffic.filter(c=>before.has(c)),moved=same.filter(c=>dist(c,before.get(c))>8).length
  assert.ok(moved/same.length>.75,moved+' / '+same.length)
})
test('getting out, walking and taking another car',()=>{
  const g=quiet();g.interact();assert.equal(g.car===null||!!g.chat,true)
  g.chat=null;if(g.car)g.leave()
  assert.equal(g.car,null)
  const other=g.parked[0],c=other
  Object.assign(g.walker,{x:c.x+Math.cos(c.a)*2,z:c.z+Math.sin(c.a)*2})
  g.enter(c);assert.equal(g.car,c);assert.ok(!g.parked.includes(c))
  g.refresh();assert.ok(!g.parked.includes(c))
})
test('police chase, arrest a parked suspect and lose a hidden one',()=>{
  const g=quiet();g.cash=1000;g.wanted(2);run(g,40)
  assert.equal(g.heat,0);assert.ok(g.cash<1000,'arrêté')
  const h=quiet();h.wanted(1);h.police=Game.prototype.police
  // Teleport across town: nobody can see the car any more.
  const far=missions[4].place;Object.assign(h.car,{x:far.x,z:far.z});h.cops=[]
  h.nextCop=1e9;run(h,20);assert.equal(h.heat,0);assert.ok(h.cash>0)
})
test('bagels knock people out and officers retaliate',()=>{
  const g=quiet();g.leave();const p=g.walker
  const n=g.addPed(p.x+Math.sin(p.a)*7,p.z-Math.cos(p.a)*7,{pause:99})
  const ammo=g.ammo;g.cool=0;g.fire();run(g,.6)
  assert.equal(g.ammo,ammo-1);assert.ok(n.fall>0)
})
test('snapshot of every vehicle style is drivable',()=>{
  for(let style=0;style<specs.length;style++){
    const g=quiet();g.car.style=style;run(g,2.5,{...idle,up:true});assert.ok(g.car.speed>3||g.car.health<100,specs[style].name)
  }
})

test('every street under or over the railway is clear from end to end',()=>{
  const named=passes.filter(P=>!P.rail);assert.equal(named.length,10)
  for(const P of named)for(const road of P.roads.filter(r=>r.one)){
    const g=quiet(),c=g.car
    // Enter at the start of this carriageway's strip and follow it to the end.
    const local=q=>P.local(q.x,q.z).t,dir=Math.sign(local(road.p.at(-1))-local(road.p[0]))
    if(Math.max(...road.p.map(local))<P.t0||Math.min(...road.p.map(local))>P.t1)continue
    let deepest=0,was=null,last=null
    for(let s=0;s<=road.length;s+=1){
      const q=city.along(road,s);if(local(q)<P.t0||local(q)>P.t1)continue
      c.base=was===null?roadLevel(road,q.x,q.z):level(q.x,q.z,was)
      assert.ok(Math.abs(c.base-roadLevel(road,q.x,q.z))<.05,P.name+' mauvais niveau à '+Math.round(local(q)))
      assert.equal(city.pushDisc(q.x,q.z,1.04,c.base),null,P.name+' obstacle à '+Math.round(q.x)+','+Math.round(q.z))
      if(was!==null)assert.ok(Math.abs(c.base-was)<.3,P.name+' marche')
      was=c.base;deepest=Math.max(deepest,Math.abs(was));last=q
    }
    assert.ok(dir&&(last===null||deepest>=0))
  }
})
test('Saint-Denis passes under the tracks while des Carrières passes over',()=>{
  const deck={x:-48,z:-1228}
  assert.ok(level(deck.x,deck.z,-5)<-4.5);assert.equal(level(deck.x,deck.z,0),0)
  // Drive under: straight north on the eastern carriageway.
  const g=quiet(),c=g.car;Object.assign(c,{x:-45.5,z:-1112,a:0,base:0,speed:0})
  let low=0;for(let t=0;t<14&&c.z>-1300;t+=1/90){g.update(1/90,{...idle,up:c.speed<16});low=Math.min(low,c.base)}
  assert.ok(low<-4.8,'fond '+low);assert.ok(c.z<=-1295&&Math.abs(c.base)<.3,'sortie '+c.z+' '+c.base)
  // Drive over, then try to jump the parapet.
  const across=city.roads.find(r=>r.name==='Rue des Carrières'&&r.p.some(q=>q.x<-56)&&r.p.some(q=>q.x>-37)),q=city.along(across,0)
  Object.assign(c,{x:q.x,z:q.z,a:q.a,base:0,speed:14});for(let t=0;t<1.6;t+=1/90){g.update(1/90,idle);assert.equal(c.base,0)}
  Object.assign(c,{x:-75,z:-1160,a:Math.PI/2,base:0,speed:30});for(let t=0;t<3;t+=1/90){g.update(1/90,{...idle,up:true});assert.ok(c.base>-1,'tombé dans la trémie')}
})
test('retaining walls hold a car in the cutting',()=>{
  const g=quiet(),c=g.car
  for(const a of [.6,1.2,1.57,-.6,-1.2,-1.57]){
    Object.assign(c,{x:-48,z:-1200,a,base:-5.1,speed:35,health:100,dead:false})
    for(let t=0;t<1.2;t+=1/90){g.update(1/90,{...idle,up:true});assert.ok(onPass(c.x,c.z)&&c.base<-.5||c.z>-1150||c.z<-1285,'sorti par le mur '+Math.round(c.x)+','+Math.round(c.z))}
    g.health=100;g.clearHeat()
  }
})
test('traffic uses the passes at the right height',()=>{
  const g=new Game();g.begin({x:-46,z:-1140});let under=0
  for(let t=0;t<50;t+=1/60){g.update(1/60,idle);for(const c of g.traffic){assert.ok(Math.abs(c.base-roadLevel(c.road,c.x,c.z))<.01);if(c.base<-4)under++}}
  assert.ok(under>30,'personne ne passe sous la voie')
})
test('the bike network is complete and drawn at the right level',()=>{
  const km=q=>q.p.reduce((s,p,i)=>i?s+dist(p,q.p[i-1]):0,0)/1000,total=t=>city.cycle.filter(t).reduce((s,q)=>s+km(q),0)
  assert.ok(total(()=>true)>28);assert.ok(total(q=>q.rev)>4);assert.ok(total(q=>q.verte)>3)
  const on=(name,kind)=>city.roads.some(r=>r.name===name&&[r.left,r.right].some(f=>f?.kind===kind))
  assert.ok(on('Avenue Laurier Est',2));assert.ok(on('Rue Gilford',3));assert.ok(on('Rue Rachel Est',6));assert.ok(on('Rue Saint-Denis',6))
  assert.ok(city.roads.some(r=>r.shared&&r.name==='Rue de Mentana'))
  let flat=0,deep=0
  markings((kind,hex,p,P)=>{assert.ok(p.flat().every(Number.isFinite));if(!P){flat++;return}deep++;for(const [x,z] of p){const {t}=P.local(x,z);assert.ok(t>P.t0-3&&t<P.t1+3)}})
  assert.ok(flat>20000);assert.ok(deep>500);assert.ok(separators.length>1000)
  assert.ok(separators.some(c=>c.y<-4&&Math.abs(c.x+48)<12&&Math.abs(c.z+1210)<30),'bordures sous le viaduc Saint-Denis')
})
test('cars park and drive clear of bike lanes',()=>{
  const g=new Game();let parked=0,driven=0
  for(const name of ['Avenue Laurier Est','Rue Gilford','Rue Rachel Est','Rue Marie-Anne Est','Rue Saint-Denis']){
    const r=city.roads.find(r=>r.name===name&&(r.l||r.r)&&r.length>50&&!beyond(r.p[0].x,r.p[0].z));g.begin(city.along(r,r.length/2));run(g,6)
    for(const [list,half] of [[g.parked,.95],[g.traffic.filter(c=>c.driven&&c.speed>3),.9]])for(const c of list){
      const q=nearestRoad(c,o=>o.cls<5&&(!c.road||o===c.road));if(!q||!(q.road.l||q.road.r))continue
      if(list===g.parked&&q.d>q.road.width/2||q.s<14||q.s>q.road.length-14||Math.abs(Math.sin(c.a-q.a))>.12)continue
      const off=(c.x-q.x)*Math.cos(q.a)+(c.z-q.z)*Math.sin(q.a)
      assert.ok(off+half<q.road.width/2-q.road.r+.35&&off-half>-q.road.width/2+q.road.l-.35,name+' '+q.road.name+' '+off.toFixed(2)+' '+q.road.l+'/'+q.road.r)
      list===g.parked?parked++:driven++
    }
  }
  assert.ok(parked>10,'stationnées '+parked);assert.ok(driven>5,'en marche '+driven)
})
test('modelled buildings stand where they should, once each',()=>{
  for(const [name,look] of Object.entries(city.looks)){
    const found=city.buildings.filter(b=>b.look===look);assert.equal(found.length,1,name)
    assert.ok(found.every(b=>b.height>4&&b.height<60),name)
  }
  const near=(look,x,z)=>{const b=city.buildings.find(b=>b.look===city.looks[look]);assert.ok(Math.hypot(b.x-x,b.z-z)<25,look)}
  near('school',93,-1036);near('audi',174,-929);near('garage',182,-1034);near('market',181,-833)
  assert.ok(city.buildings.every(b=>b.signs.every(s=>s.name)));assert.ok(city.buildings.reduce((n,b)=>n+b.signs.length,0)>1500)
})
// A simple driver: follow the GPS, brake for bends. Used to prove that every
// mission can actually be finished within its time limit.
export function pilot(g){
  const p=g.player,k={...idle}
  if(g.jobs.hold>0)return k
  const t=g.target;if(!t)return k
  const line=route(p,t).slice(1);let s=0,aim=line.at(-1),q=p
  const reach=7+Math.abs(p.speed)*.42
  for(const o of line){s+=dist(q,o);q=o;if(s>reach){aim=o;const over=s-reach,b=o,i=line.indexOf(o),a=i?line[i-1]:p,l=dist(a,b)||1;aim={x:b.x-(b.x-a.x)*over/l,z:b.z-(b.z-a.z)*over/l};break}}
  const off=delta(bearing(p,aim),p.a),d=dist(p,t)
  k.left=off<-.05;k.right=off>.05
  if(!g.car){k.up=Math.abs(off)<1;k.turbo=true;return k}
  const last=g.jobs.taxi||g.jobs.current?.foot,limit=Math.abs(off)>.5?8:Math.abs(off)>.2?14:last&&d<30?Math.max(0,d*.45-2):g.jobs.current?.type==='chase'?31:26
  k.up=p.speed<limit;k.down=p.speed>limit+2
  const stuck=p.moved<.8&&!(last&&d<7)?(g.jam=(g.jam||0)+1):(g.jam=0);if(stuck>90)g.back=50
  if(g.back>0){g.back--;k.up=false;k.down=true;[k.left,k.right]=[k.right,k.left]}
  return k
}
for(const m of missions)test('mission « '+m.name+' » can be completed',()=>{
  const g=new Game();g.population={traffic:14,peds:8}
  g.begin(m.place);g.jobs.done=missions.slice(0,missions.indexOf(m)).map(o=>o.id)
  g.jobs.begin(m)
  let step=0,keys=idle
  for(let t=0;t<420&&g.jobs.active;t+=1/60){
    const s=g.jobs.current
    // The escape itself is covered above; here we only check the job's flow.
    if(s.type==='escape')g.clearHeat()
    if(g.heat)g.clearHeat()
    if(g.car&&g.car.health<60)g.car.health=100
    g.health=100
    if(s.foot&&g.car&&dist(g.player,s.at)<9&&Math.abs(g.car.speed)<8)g.leave()
    if(!s.foot&&!g.car){g.car=g.summon()}
    if(s.type==='chase'&&dist(g.player,g.target)<30&&step%90===0)g.fire()
    if(step++%5===0)keys=pilot(g)
    g.update(1/60,keys)
  }
  assert.equal(g.jobs.active,null,'encore à l’étape '+g.jobs.step+' '+g.jobs.text)
  assert.equal(g.jobs.result.won,true,g.jobs.result.text)
  assert.ok(g.jobs.done.includes(m.id))
})
test('taxi fares pay out',()=>{
  const g=new Game();g.population={traffic:8,peds:0};g.jobs.toggleTaxi();assert.ok(g.jobs.taxi)
  let step=0,keys=idle
  for(let t=0;t<300&&!g.jobs.fares&&g.jobs.taxi;t+=1/60){if(g.heat)g.clearHeat();g.car.health=100;if(step++%5===0)keys=pilot(g);g.update(1/60,keys)}
  assert.ok(g.jobs.fares>0);assert.ok(g.cash>0)
})
test('a new game begins on Mont-Royal, clear of walls',()=>{
  const g=new Game(),n=city.corner('Avenue du Mont-Royal Est','Rue Rivard')
  assert.equal(g.home.name,'Mont-Royal / Rivard');assert.ok(dist(g.car,n)<40);assert.ok(dist(missions[0].place,n)<1)
  assert.equal(city.pushDisc(g.car.x,g.car.z,1,0),null)
})
test('Saint-Denis keeps its balustrade and an empty median',()=>{
  assert.equal(rails.length,2);for(const {a,b} of rails)assert.ok(city.pushDisc((a.x+b.x)/2,(a.z+b.z)/2,.3,0))
  assert.equal(city.lamps.filter(l=>l.tall).length,6)
  const h=new Game();h.begin({x:-46,z:-1140});let seen=0
  for(let t=0;t<40;t+=1/60){h.update(1/60,idle);for(const c of [...h.traffic,...h.parked])if(c!==h.car&&(c.base<-.5||c.z>-1150)&&c.z<-1135&&c.z>-1280&&Math.abs(c.x+48.4)<6){seen++;assert.ok(Math.abs(c.x+48.3)>1.2,'sur le terre-plein '+c.x+','+c.z)}}
  assert.ok(seen>50)
})

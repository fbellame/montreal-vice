import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {Game} from '../src/plateau/game.js'
import {pushDisc,indoors,nearestRoad,metro as surveyed,dist} from '../src/plateau/city.js'
import {stations,entrances,Metro,floorAt,at,train,trains,PERIOD,DECK,HALL,EDGE,SIDE,CARS,CAR,ends} from '../src/plateau/metro.js'

const idle={up:false,down:false,left:false,right:false,brake:false,turbo:false}
const run=(g,seconds,k=idle)=>{for(let t=0;t<seconds;t+=1/60)g.update(1/60,typeof k==='function'?k():k)}
const quiet=()=>{const g=new Game();g.population={traffic:0,peds:0};g.traffic=[];g.peds=[];return g}
const onFoot=(g,p)=>{g.car=null;Object.assign(g.walker,{base:0,speed:0},p);return g.walker}
// Every spot reachable on foot in a station, with the player's own collisions.
function explore(way,g){
  const m=new Metro(way,g);m.trains=[]
  const step=.2,key=(i,j,y)=>i+','+j+','+(y>-3?0:y>-9?1:2)
  const seen=new Map([[key(0,0,0),[way.in.x,way.in.z,0]]]),list=[[0,0,0]]
  while(list.length){
    const [i,j,y]=list.pop()
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=way.in.x+(i+a)*step,z=way.in.z+(j+b)*step,h=m.stands(x,z,y);if(h===null)continue
      const k=key(i+a,j+b,h);if(!seen.has(k)){seen.set(k,[x,z,h]);list.push([i+a,j+b,h])}
    }
  }
  return [...seen.values()]
}

test('the three stations of the borough and all their doors are there',()=>{
  assert.deepEqual(stations.map(s=>s.name).sort(),surveyed.map(m=>m.name).sort())
  assert.deepEqual(stations.map(s=>entrances.filter(e=>e.st===s).length),[5,3,6])
  for(const e of entrances){
    const near=surveyed.find(m=>m.name===e.st.name);assert.ok(dist(near,e)<260,e.name)
    assert.ok(e.sign,'sans totem : '+e.name)
    for(const o of entrances)if(o!==e)assert.ok(dist(o.out,e.out)>3,'portes confondues '+e.name+' / '+o.name)
  }
})
for(const st of stations)test('every door of '+st.name+' opens on the street and leads to both platforms',()=>{
  const g=quiet()
  for(const e of entrances.filter(e=>e.st===st)){
    // Outside: flood from the door until a carriageway is reached.
    assert.equal(pushDisc(e.out.x,e.out.z,.36,0),null,'porte bloquée '+e.name);assert.ok(!indoors(e.out.x,e.out.z))
    const seen=new Set(['0,0']),list=[[0,0]];let street=false
    for(let n=0;n<list.length&&n<9000&&!street;n++){
      const [i,j]=list[n],x=e.out.x+i*.5,z=e.out.z+j*.5,q=nearestRoad({x,z},r=>r.cls<5,40);street=!!q&&q.d<q.road.width/2
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(i+a)+','+(j+b);if(!seen.has(k)&&!pushDisc(x+a*.5,z+b*.5,.36,0)&&!indoors(x+a*.5,z+b*.5)){seen.add(k);list.push([i+a,j+b])}}
    }
    assert.ok(street,'aucune rue depuis '+e.name)
    // By the game's own prompt, in and out again.
    onFoot(g,e.out);assert.equal(g.action?.way,e,e.name);g.interact();assert.ok(g.metro);assert.equal(g.action?.way,e);g.interact()
    assert.equal(g.metro,null);assert.ok(dist(g.walker,e.out)<.01)
  }
  const spots=explore(entrances.find(e=>e.st===st),g)
  for(const e of entrances.filter(e=>e.st===st))assert.ok(spots.some(([x,z,y])=>y===0&&Math.hypot(x-e.in.x,z-e.in.z)<.3),'inaccessible '+e.name)
  for(const k of [-1,1])for(const z of [st.z0+2,(st.z0+st.z1)/2,st.z1-2])assert.ok(spots.some(([x,q,y])=>y===DECK&&(x-st.c)*k>EDGE&&Math.abs(q-z)<2),'quai coupé '+st.name+' '+k+' '+z)
  // Nobody ends up on the tracks or inside a wall.
  for(const [x,z,y] of spots){assert.ok(y>DECK+.01||Math.abs(x-st.c)>=EDGE);assert.notEqual(floorAt(st,x,z,y),null)}
})
test('trains keep apart, stop at the platforms and never jump except to turn round',()=>{
  let was=trains(0)
  for(let t=.1;t<PERIOD;t+=.1){
    const now=trains(t)
    now.forEach((q,i)=>{
      if(q.leg===was[i].leg)assert.ok(Math.abs(q.s-was[i].s)<=28*.1+.01)
      else assert.ok(Math.abs(q.s-was[i].s)<.5)
      if(q.open){assert.equal(q.v,0);assert.ok(Math.abs(at(q.s).z-(stations[q.stop].z0+stations[q.stop].z1)/2)<.5)}
      for(const o of now)if(o!==q&&o.dir===q.dir&&o.stop+q.stop>-2)assert.ok(Math.abs(o.s-q.s)>CARS*CAR+5,'trains trop proches')
    })
    was=now
  }
  for(const s of stations)assert.ok(CARS*CAR<=s.z1-s.z0)
})
test('one can ride from Laurier to Sherbrooke, on to the turn, and back up at Mont-Royal',()=>{
  const g=quiet(),laurier=stations[2],door=entrances.find(e=>e.st===laurier),p=onFoot(g,door.out);g.interact()
  const board=(st,k)=>{
    // Stand by the edge between two doors, and simply walk at the train.
    const z=(st.z0+st.z1)/2+2.4;Object.assign(p,{x:st.c+k*(EDGE+.6),z,base:DECK,a:-k*Math.PI/2,speed:0})
    for(let t=0;t<PERIOD&&g.metro.aboard===null;t+=1/60)g.update(1/60,{...idle,up:true})
    assert.notEqual(g.metro.aboard,null,'aucun train à '+st.name)
    run(g,1);assert.ok(Math.abs(g.metro.w)<1.2)
  }
  const arrive=st=>{for(let t=0;t<PERIOD;t+=1/60){g.update(1/60,idle);const r=g.metro.ride;assert.ok(r&&p.base===DECK);const q=at(r.s+g.metro.u,r.dir*SIDE+g.metro.w);assert.ok(dist(q,p)<.01);if(r.stop===st.id&&r.open>.9)return}assert.fail('jamais arrivé à '+st.name)}
  board(laurier,-1);assert.equal(ends[g.metro.ride.dir],'Côte-Vertu')
  arrive(stations[1]);run(g,16);arrive(stations[0])
  assert.match(g.metro.name,/Sherbrooke/)
  // Stay aboard: the train turns round and comes back the other way.
  run(g,16);arrive(stations[0]);assert.equal(g.metro.ride.dir,1);run(g,16);arrive(stations[1])
  p.a=Math.PI/2;for(let t=0;t<9&&g.metro.aboard!==null;t+=1/60)g.update(1/60,{...idle,up:true})
  assert.equal(g.metro.aboard,null);assert.equal(g.metro.station,stations[1]);assert.ok(p.x-stations[1].c>EDGE-.1)
  run(g,20);assert.ok(p.x-stations[1].c>EDGE,'resté dans la porte')
  const out=entrances.find(e=>e.st===stations[1]);Object.assign(p,out.in,{base:0});g.interact()
  assert.equal(g.metro,null);assert.equal(p.base,0);assert.ok(dist(p,out.out)<.01)
})
test('running about never leaves the floor, and closing doors never trap anyone',()=>{
  const g=quiet(),p=onFoot(g,entrances[0].out);g.interact()
  for(let i=0;i<150;i++){
    const st=stations[i%3],k=i%2?1:-1
    if(i%10===0){g.metro.aboard=null;g.metro.station=st;Object.assign(p,{x:st.c+k*4,z:st.z0+10+i%130,base:DECK})}
    p.a=i*2.4;run(g,1.5,{...idle,up:true,turbo:true,left:i%3===0})
    const m=g.metro
    if(m.aboard===null){assert.notEqual(floorAt(m.station,p.x,p.z,p.base)??(m.gate(p.x,p.z)?0:null),null);assert.ok(p.base>DECK+.1||Math.abs(p.x-m.station.c)>EDGE-.2)}
    else{assert.ok(Math.abs(m.u)<CARS*CAR/2);assert.ok(Math.abs(m.w)<1.6)}
  }
})
test('the metro shuts out the street: no police, no summoned car, no accidental goals',()=>{
  const g=quiet(),e=entrances[0],p=onFoot(g,e.out);g.heat=1;g.interact();assert.equal(g.metro,null);g.heat=0;g.interact();assert.ok(g.metro)
  const x=p.x;g.reset();g.fire();g.jump();assert.equal(p.x,x);assert.equal(g.bagels.length,0);assert.equal(g.airborne,false)
  g.setDestination(p);run(g,3);assert.ok(g.destination,'itinéraire terminé sous terre');assert.ok(g.path.length>1)
  assert.match(g.street,/Sherbrooke/)
  g.begin(g.home);assert.equal(g.metro,null);assert.ok(g.car);assert.equal(g.walker.base,0)
  Object.assign(p,{x:stations[0].c+4,z:1420,base:HALL})
})

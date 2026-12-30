import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {Game} from '../src/jeu/game.js'
import {pushDisc,indoors,nearestRoad,metro as surveyed,dist,buildings,within} from '../src/jeu/city.js'
import {souterrain} from '#quartiers'
import {stations,entrances,Metro,floorAt,at,trains,lines,PERIOD,DECK,HALL,EDGE,SIDE,CAR} from '../src/jeu/metro.js'

const idle={up:false,down:false,left:false,right:false,brake:false,turbo:false}
const run=(g,seconds,k=idle)=>{for(let t=0;t<seconds;t+=1/60)g.update(1/60,typeof k==='function'?k():k)}
const quiet=()=>{const g=new Game();g.population={traffic:0,peds:0};g.traffic=[];g.peds=[];return g}
const onFoot=(g,p)=>{g.car=null;Object.assign(g.walker,{base:0,speed:0},p);return g.walker}
// Every spot reachable on foot in a station, with the player's own collisions.
function explore(way,g){
  const m=new Metro(way,g);m.trains=[]
  const step=.2,key=(i,j,y)=>i+','+j+','+Math.round(y/3)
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

test('every station within reach is there, with all its doors',()=>{
  assert.deepEqual([...new Set(stations.map(s=>s.name))].sort(),surveyed.map(m=>m.name).sort())
  assert.deepEqual(stations.map(s=>entrances.filter(e=>e.st===s).length),[5,3,6,2,2,5,0,2,1,3,2,1,2,7,0,0,...souterrain.stations.map(s=>s.portes.length)])
  assert.equal(new Set(stations.map(s=>s.name)).size,68)
  for(const e of entrances){
    const near=surveyed.find(m=>m.name===e.st.name);assert.ok(dist(near,e)<260,e.name)
    assert.ok(e.sign,'sans totem : '+e.name)
    for(const o of entrances)if(o!==e)assert.ok(dist(o.out,e.out)>3,'portes confondues '+e.name+' / '+o.name)
  }
})
for(const st of stations.filter(s=>s.doors.length))test('every door of '+st.name+' opens on the street and leads to every platform',()=>{
  const g=quiet()
  for(const e of entrances.filter(e=>e.st===st)){
    // Outside: flood from the door until a carriageway is reached.
    assert.equal(pushDisc(e.out.x,e.out.z,.36,0),null,'porte bloquée '+e.name);assert.ok(!indoors(e.out.x,e.out.z))
    const seen=new Set(['0,0']),list=[[0,0]];let street=false
    for(let n=0;n<list.length&&n<250000&&!street;n++){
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
  // Jean-Talon: both lines, whichever door one took.
  for(const s of st.parts)for(const k of [-1,1])for(const z of [s.z0+2,(s.z0+s.z1)/2,s.z1-2])assert.ok(spots.some(([x,q,y])=>{const o=s.local(x,q);return Math.abs(y-DECK-s.dy)<.01&&(o.x-s.c)*k>EDGE&&Math.abs(o.z-z)<2}),'quai coupé '+s.name+' '+s.line.id+' '+k+' '+z)
  // Nobody ends up on the tracks or inside a wall.
  for(const [x,z,y] of spots){
    for(const s of st.parts){const o=s.local(x,z);assert.ok(Math.abs(y-DECK-s.dy)>.01||o.z<s.z0||o.z>s.z1||Math.abs(o.x-s.c)>=EDGE)}
    assert.ok(st.parts.some(s=>floorAt(s,x,z,y)!==null))
  }
})
test('nothing drawn stands where one can walk',async()=>{
  // Only signs need a canvas: a dumb one will do.
  const pen=new Proxy({},{get:(o,k)=>k in o?o[k]:()=>({width:1,data:[],addColorStop(){}}),set:(o,k,v)=>{o[k]=v;return true}})
  globalThis.document??={createElement:()=>({width:1,height:1,getContext:()=>pen})}
  const {metroView}=await import('../src/jeu/metro-view.js'),{Matrix4,Vector3,Box3}=await import('three'),{scene}=metroView()
  const boxes=[],unit=new Box3(new Vector3(-.5,-.5,-.5),new Vector3(.5,.5,.5));scene.updateMatrixWorld(true)
  // Handrails and posts aside: one brushes past them.
  // The fixed parts: stations and tunnels, not trains nor people, which are drawn later.
  scene.traverse(o=>{if(o.isInstancedMesh)for(let i=0;i<o.count;i++){const m=new Matrix4();o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);const s=new Vector3().setFromMatrixScale(m).toArray().sort((a,b)=>a-b);if(s[1]>.1)boxes.push({b:unit.clone().applyMatrix4(m),inv:m.clone().invert()})}})
  assert.ok(boxes.length>5000,boxes.length+' boîtes')
  const cells=new Map(),key=(x,z)=>Math.floor(x/2)+','+Math.floor(z/2)
  for(const o of boxes)for(let i=Math.floor(o.b.min.x/2);i<=Math.floor(o.b.max.x/2);i++)for(let j=Math.floor(o.b.min.z/2);j<=Math.floor(o.b.max.z/2);j++){const k=i+','+j;cells.has(k)?cells.get(k).push(o):cells.set(k,[o])}
  const g=quiet(),hits=new Map(),v=new Vector3()
  for(const st of stations.filter(s=>s.doors.length))for(const [x,z,y] of explore(entrances.find(e=>e.st===st),g))for(const [dx,dz] of [[0,0],[.1,0],[0,.1]])for(const h of [1.2,1.62])
    for(const o of cells.get(key(x+dx,z+dz))||[])if(o.b.containsPoint(v.set(x+dx,y+h,z+dz))){v.applyMatrix4(o.inv);if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<.5){const k=st.name+' x '+Math.round(x/4)*4+' z '+Math.round(z/4)*4+' y '+Math.round(y);hits.set(k,(hits.get(k)||0)+1)}}
  assert.deepEqual([...hits],[])
})
test('trains keep apart, stop at the platforms and never jump except to turn round',()=>{
  let was=trains(0)
  for(let t=.1;t<PERIOD;t+=.1){
    const now=trains(t)
    now.forEach((q,i)=>{
      if(q.leg===was[i].leg)assert.ok(Math.abs(q.s-was[i].s)<=28*.1+.01)
      else assert.ok(Math.abs(q.s-was[i].s)<.5)
      if(q.open){assert.equal(q.v,0);assert.ok(dist(at(q.s,0,q.line),stations[q.stop].mid)<.5)}
      for(const o of now)if(o!==q&&o.line===q.line&&o.dir===q.dir&&o.stop+q.stop>-2)assert.ok(Math.abs(o.s-q.s)>q.line.cars*CAR+5,'trains trop proches')
    })
    was=now
  }
  for(const s of stations)assert.ok(s.line.cars*CAR<=s.z1-s.z0)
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
  board(laurier,-1);assert.equal(lines[0].ends[g.metro.ride.dir],'Côte-Vertu')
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
test('one changes at Berri-UQAM on foot, from Orange down to Green, then down to Yellow',()=>{
  const g=quiet(),[orange,green,yellow]=stations.filter(s=>s.name==='Berri-UQAM'),p=onFoot(g,entrances.find(e=>e.st===orange).out);g.interact()
  assert.deepEqual([orange,green,yellow].map(s=>s.line.id),['orange','verte','jaune'])
  Object.assign(p,{x:69,z:2003,base:DECK});const m=g.metro
  const go=(x,z,y)=>{for(let t=0;t<60&&Math.hypot(x-p.x,z-p.z)>.4;t+=1/60){p.a=Math.atan2(x-p.x,p.z-z);g.update(1/60,{...idle,up:true})}assert.ok(Math.hypot(x-p.x,z-p.z)<.5,'arrêté à '+p.x.toFixed(1)+' '+p.z.toFixed(1));assert.ok(Math.abs(p.base-y)<.3,'hauteur '+p.base)}
  assert.equal(m.platform(p),orange)
  go(-40.5,2003,DECK);go(-40.5,1998,DECK);go(-34,1998,DECK);go(-14,1998.2,DECK+green.dy);assert.equal(m.platform(p),green)
  go(-14,2012,DECK+green.dy);go(-41,2012,DECK+green.dy);go(-41,2022,DECK+green.dy);go(-41,2040,DECK+yellow.dy);assert.equal(m.platform(p),yellow)
  const k=1;Object.assign(p,{x:yellow.c+k*(EDGE+.6),z:yellow.mid.z+2.4,a:-Math.PI/2,speed:0})
  for(let t=0;t<PERIOD&&m.aboard===null;t+=1/60)g.update(1/60,{...idle,up:true})
  assert.equal(m.ride.line.id,'jaune');assert.equal(p.base,DECK+yellow.dy)
})
for(const [name,below] of [['Snowdon','bleue'],['Lionel-Groulx','verte']])test('one changes at '+name+' on foot, from the Orange line down to the other',()=>{
  const g=quiet(),[orange,blue]=stations.filter(s=>s.name===name),p=onFoot(g,entrances.find(e=>e.st===orange).out);g.interact()
  assert.deepEqual([orange.line.id,blue.line.id],['orange',below])
  const m=g.metro,go=(st,x,z,y)=>{const o=st.world(x,z);for(let t=0;t<60&&dist(o,p)>.4;t+=1/60){p.a=Math.atan2(o.x-p.x,p.z-o.z);g.update(1/60,{...idle,up:true})}assert.ok(dist(o,p)<.5,'arrêté à '+JSON.stringify(orange.local(p.x,p.z)));assert.ok(Math.abs(p.base-y)<.3,'hauteur '+p.base)}
  const [x0,z0,x1,z1]=orange.rooms.at(-1),k=Math.sign(x0+x1),z=(z0+z1)/2,h=blue.halls[0]
  Object.assign(p,orange.world(k*4,z),{base:DECK});assert.equal(m.platform(p),orange)
  go(orange,(x0+x1)/2,z,DECK)
  const side=Math.sign(blue.local(p.x,p.z).x),q=blue.local(p.x,p.z)
  go(blue,side*6.1,q.z,DECK);go(blue,side*6.1,h.foot+h.dir*2,DECK+blue.dy);assert.equal(m.platform(p),blue)
})
test('running about never leaves the floor, and closing doors never trap anyone',()=>{
  const g=quiet(),p=onFoot(g,entrances[0].out);g.interact()
  for(let i=0;i<150;i++){
    const st=stations[(i/10|0)%stations.length],k=i%2?1:-1
    if(i%10===0){g.metro.aboard=null;g.metro.station=st;Object.assign(p,st.world(st.c+k*4,st.z0+10+i%130),{base:DECK+st.dy})}
    p.a=i*2.4;run(g,1.5,{...idle,up:true,turbo:true,left:i%3===0})
    const m=g.metro
    if(m.aboard===null){assert.notEqual(m.floor(p.x,p.z,p.base),null);const q=m.platform(p);assert.ok(!q||Math.abs(q.local(p.x,p.z).x-q.c)>EDGE-.2)}
    else{assert.ok(Math.abs(m.u)<m.ride.line.cars*CAR/2);assert.ok(Math.abs(m.w)<1.6)}
  }
})
test('one changes at Jean-Talon on foot, from the Orange line to a Blue train for Fabre',()=>{
  const g=quiet(),[orange,blue]=stations.filter(s=>s.name==='Jean-Talon'),fabre=stations.find(s=>s.name==='Fabre')
  const p=onFoot(g,entrances.find(e=>e.st===orange).out);g.interact()
  // Down the eastern corridor, through the hall and its stairs, to the southern platform.
  Object.assign(p,{x:35,z:-2930,base:DECK});const m=g.metro
  const go=(x,z,y)=>{for(let t=0;t<60&&Math.hypot(x-p.x,z-p.z)>.4;t+=1/60){p.a=Math.atan2(x-p.x,p.z-z);g.update(1/60,{...idle,up:true})}assert.ok(Math.hypot(x-p.x,z-p.z)<.5,'arrêté à '+p.x.toFixed(1)+' '+p.z.toFixed(1));assert.ok(Math.abs(p.base-y)<.3,'hauteur '+p.base)}
  go(35.5,-2941.5,DECK);assert.match(m.name,/^Quai/);go(112.5,-2941.5,DECK);assert.equal(m.name,'Métro Jean-Talon')
  go(112.5,-2946.4,DECK);go(105,-2946.4,DECK);go(90,-2946.4,DECK+blue.dy)
  assert.equal(m.station,blue);assert.equal(m.name,'Quai Saint-Michel')
  const q=blue.world(blue.c+EDGE+.6,2.4);go(q.x,q.z,DECK+blue.dy);p.a=0
  for(let t=0;t<PERIOD&&m.aboard===null;t+=1/60)g.update(1/60,{...idle,up:true})
  assert.equal(m.ride.line.id,'bleue');assert.equal(m.ride.dir,1)
  for(let t=0;t<PERIOD&&!(m.ride.stop===fabre.id&&m.ride.open>.9);t+=1/60){g.update(1/60,idle);assert.equal(p.base,DECK+blue.dy)}
  assert.equal(m.name,'Station Fabre')
  p.a=Math.PI;for(let t=0;t<9&&m.aboard!==null;t+=1/60)g.update(1/60,{...idle,up:true})
  assert.equal(m.station,fabre);assert.equal(m.name,'Quai Saint-Michel')
})
test('the Blue line runs from Snowdon to Saint-Michel, round its bends',()=>{
  const blue=lines[1];assert.deepEqual(blue.stations.map(s=>s.name),['Snowdon','Côte-des-Neiges','Université-de-Montréal','Édouard-Montpetit','Outremont','Acadie','Parc','De Castelnau','Jean-Talon','Fabre','D’Iberville','Saint-Michel'])
  for(const l of lines){
    for(let i=1;i<l.track.length;i++)assert.ok(Math.abs(l.track[i].a-l.track[i-1].a)<.05,l.id+' : coude à '+l.track[i].x.toFixed()+' '+l.track[i].z.toFixed())
    // Straight along the platforms, or the train would cut into them.
    for(const s of l.stations)for(let d=-76;d<=76;d+=4){const q=s.local(at(s.s+d,0,l).x,at(s.s+d,0,l).z);assert.ok(Math.abs(q.x-s.c)<.05,s.name+' '+d+' '+q.x.toFixed(2));assert.ok(Math.abs(q.z-s.zAt(s.s+d))<.05,s.name)}
  }
})
test('the Orange, Green and Yellow lines call at every station of the installed city, in order',()=>{
  const names=id=>lines.find(l=>l.id===id).stations.map(s=>s.name)
  assert.deepEqual(names('orange'),['Côte-Vertu','Du Collège','De La Savane','Namur','Plamondon','Côte-Sainte-Catherine','Snowdon','Villa-Maria','Vendôme','Place-Saint-Henri','Lionel-Groulx','Georges-Vanier','Lucien-L’Allier','Bonaventure','Square-Victoria-OACI','Place-d’Armes','Champ-de-Mars','Berri-UQAM','Sherbrooke','Mont-Royal','Laurier','Rosemont','Beaubien','Jean-Talon','Jarry','Crémazie','Sauvé','Henri-Bourassa','Cartier','De La Concorde','Montmorency'])
  assert.deepEqual(names('verte'),['Angrignon','Monk','Jolicoeur','Verdun','De l’Église','LaSalle','Charlevoix','Lionel-Groulx','Atwater','Guy-Concordia','Peel','McGill','Place-des-Arts','Saint-Laurent','Berri-UQAM','Beaudry','Papineau','Frontenac','Préfontaine','Joliette','Pie-IX','Viau','Assomption','Cadillac','Langelier','Radisson','Honoré-Beaugrand'])
  assert.deepEqual(names('jaune'),['Longueuil–Université-de-Sherbrooke','Jean-Drapeau','Berri-UQAM'])
})
test('without its districts, a station and its line are left out',async()=>{
  const code="import('./src/jeu/metro.js').then(m=>console.log(JSON.stringify([m.stations.map(s=>s.name),m.trains(0).map(t=>t.line.id)])))"
  const {stdout}=await promisify(execFile)(process.execPath,['-e',code],{env:{...process.env,SANS:'petite-patrie,rosemont,outremont,parc-extension,villeray,ville-marie,cote-des-neiges,mont-royal,westmount,notre-dame-de-grace,hampstead,cote-saint-luc,montreal-ouest,sud-ouest,verdun,saint-michel,hochelaga-maisonneuve,mercier,ahuntsic,saint-laurent,laval,longueuil'},cwd:new URL('..',import.meta.url)})
  const [names,running]=JSON.parse(stdout);assert.deepEqual(names,['Sherbrooke','Mont-Royal','Laurier']);assert.deepEqual([...new Set(running)],['orange'])
})
test('no staircase comes down in front of a door',()=>{
  for(const e of entrances)for(const b of buildings)if(Math.abs(b.x-e.x)<150&&Math.abs(b.z-e.z)<150&&within(b.p,e.x-e.nx*.6,e.z-e.nz*.6))assert.ok(b.bare,e.st.name+' '+e.name)
})
test('the metro shuts out the street: no police, no summoned car, no accidental goals',()=>{
  const g=quiet(),e=entrances[0],p=onFoot(g,e.out);g.heat=1;g.interact();assert.equal(g.metro,null);g.heat=0;g.interact();assert.ok(g.metro)
  const x=p.x;g.reset();g.fire();g.jump();assert.equal(p.x,x);assert.equal(g.bagels.length,0);assert.equal(g.airborne,false)
  g.setDestination(p);run(g,3);assert.ok(g.destination,'itinéraire terminé sous terre');assert.ok(g.path.length>1)
  assert.match(g.street,/Sherbrooke/)
  g.begin(g.home);assert.equal(g.metro,null);assert.ok(g.car);assert.equal(g.walker.base,0)
  Object.assign(p,{x:stations[0].c+4,z:1420,base:HALL})
})

// The Orange line under the borough: entrances, stations, tunnel, trains and
// what one can walk on. No rendering here. Track and entrances come from
// OpenStreetMap; the rooms in between are laid out by hand to join them.
// Same metres as the city: −z is Montréal north, towards Montmorency.
import {clamp,generator,post,indoors,nearestRoad,quartierAt,onArrival} from './city.js'

export const HALL=-5.6,DECK=-12,BED=-13.1,TOP=-2.2,LOW=-7.4 // floors, track bed, high and low ceilings
export const EDGE=2.92,BACK=7.2,LANE=5,RUN=11.4,SIDE=1.55 // half widths: platform edge, wall, stairs, tracks
const R=.3

// ——— Track, seen from above: the mean of the two surveyed tracks, straight in stations
const surveyed=[[1980,73.5],[1530,62.8],[1330,62.8],[1258,64.2],[1134,76],[235,88.1],[190,87.9],[-10,87.9],[-158,85.8],[-267,85.7],[-302,86.3],[-317,88.5],[-340,95.7],[-356,102.7],[-371,106.2],[-388,108.4],[-404,109.4],[-616,109.4],[-726,108.7],[-852,108.2],[-1000,106]]
const table=[]
{
  const raw=z=>{let i=1;while(i<surveyed.length-1&&surveyed[i][0]>z)i++;const [a,x]=surveyed[i-1],[b,y]=surveyed[i];return x+(y-x)*(z-a)/(b-a)}
  for(let z=1880,s=0;z>=-960;z-=2){
    let x=0;for(let k=-6;k<=6;k++)x+=raw(z+k*2)/13
    const last=table.at(-1);if(last)s+=Math.hypot(x-last.x,2)
    table.push({x,z,s})
  }
  table.forEach((q,i)=>{const a=table[Math.max(0,i-1)],b=table[Math.min(table.length-1,i+1)];q.a=Math.atan2(b.x-a.x,a.z-b.z)})
}
export const track=table
// Point at s metres along the line (northwards), w metres to the right.
export function at(s,w=0){
  let lo=0,hi=table.length-1
  while(hi-lo>1){const m=(lo+hi)>>1;if(table[m].s>s)hi=m;else lo=m}
  const p=table[lo],q=table[hi],k=clamp((s-p.s)/(q.s-p.s),0,1),a=p.a+(q.a-p.a)*k
  return {x:p.x+(q.x-p.x)*k+Math.cos(a)*w,z:p.z+(q.z-p.z)*k+Math.sin(a)*w,a}
}
const along=z=>{const i=table.findIndex(q=>q.z<=z),p=table[i-1],q=table[i];return p.s+(q.s-p.s)*(p.z-z)/(p.z-q.z)}

// ——— Stations. Rooms are [x0,z0,x1,z1,floor] and flights [x0,z0,x1,z1,axis,
// height at the low coordinate, height at the high one]; they meet edge to edge.
const plan=[
  {name:'Sherbrooke',c:62.8,z0:1354,halls:[[1338,1354,1]],wall:0xd9b765,trim:0xd9702c,ceiling:0x6d5285,
    rooms:[[34,1336,41.4,1351.4,0],[41.4,1336,52.2,1343.4,0],[36,1308,40.6,1336,0],[52.2,1344,55.6,1348.5,HALL],
      [97,1280.5,106,1291,0],[98,1301.6,102,1342,HALL],[70,1342,133,1346,HALL],[127.6,1370,134.6,1380,0],[129,1346,133,1359.4,HALL]],
    flights:[[41.4,1344,52.2,1348.5,'x',0,HALL],[98,1291,102,1301.6,'z',0,HALL],[129,1359.4,133,1370,'z',HALL,0]],
    // Name, façade point and outward normal; then the room, side and place of the inner door.
    doors:[['Rue De Rigaud',40.4,1351.5,0,1,0,'s',37.7],['Rue Berri, côté ouest',52.3,1340,1,0,1,'e',1339.7],['Rue de Malines',38.3,1307.8,0,-1,2,'n',38.3],
      ['Rue Berri, côté est',96.9,1285.7,-1,0,4,'w',1285.7],['Passage Sherbrooke',132.2,1380.1,0,1,7,'s',132.2]]},
  {name:'Mont-Royal',c:87.9,z0:12,halls:[[68,84,1]],wall:0xb98a63,trim:0x2f7f86,ceiling:0xa9a59c,
    rooms:[[55,69.4,64,94.1,0],[64,85,74.7,94.1,0],[74.6,74,80.7,79.5,HALL]],
    flights:[[64,74,74.6,79.5,'x',0,HALL]],
    doors:[['Avenue du Mont-Royal',60.8,69.2,0,-1,0,'n',60.8],['Place Gérald-Godin',71.1,94.3,0,1,1,'s',70],['Rue Berri',74.9,89,1,0,1,'e',88.8]]},
  {name:'Laurier',c:109.4,z0:-586,halls:[[-602,-586,1],[-434,-418,-1]],wall:0xa7aba6,trim:0x9a3a30,ceiling:0x8b8d8c,
    rooms:[[54.6,-602,66,-589,0],[76.6,-597,102.2,-592.5,HALL],[84,-380,99.4,-358,0],[92.4,-391,99.4,-380,0],[93.6,-427.5,98,-401.6,HALL],[98,-427.5,102.2,-423,HALL]],
    flights:[[66,-597,76.6,-592.5,'x',0,HALL],[93.6,-401.6,98,-391,'z',HALL,0]],
    doors:[['Avenue Laurier',61.3,-588.9,.04,1,0,'s',61.3],['Rue Rivard',54.5,-591.8,-1,.03,0,'w',-592],
      ['Rue Gilford / Berri',94.7,-365.7,.82,.57,2,'e',-364.5],['Rue Berri / Pontiac',99.5,-377.8,1,.02,2,'e',-377],
      // The STM counts four doors here, the survey two: these are placed on the wall facing the boulevard.
      ['Boulevard Saint-Joseph, ouest',89.2,-386.8,-.845,-.534,3,'w',-383],['Boulevard Saint-Joseph, est',95,-396,-.845,-.534,3,'w',-388.6]]}
]
export const LENGTH=152
export const stations=plan.map((o,id)=>{
  const z1=o.z0+LENGTH,s={...o,id,z1,s:along((o.z0+z1)/2),zones:[],solids:[],halls:o.halls.map(([a,b,dir])=>({z0:a,z1:b,dir,foot:dir>0?b+RUN:a-RUN,gates:dir>0?b-4:a+4}))}
  const zone=(kind,x0,z0,x1,z1,y0,y1=y0,axis='')=>{s.zones.push({kind,x0,z0,x1,z1,y0,y1,axis,h:kind==='hall'?TOP-HALL:2.9});return s.zones.at(-1)}
  s.rooms=o.rooms.map(q=>zone('room',...q));s.flights=o.flights.map(([a,b,c,d,axis,y0,y1])=>zone('flight',a,b,c,d,y0,y1,axis))
  for(const h of s.halls){
    zone('hall',o.c-BACK,h.z0,o.c+BACK,h.z1,HALL)
    for(const k of [-1,1]){
      const [a,b]=[o.c+k*LANE,o.c+k*BACK].sort((m,n)=>m-n)
      h.dir>0?zone('steps',a,h.z1,b,h.foot,HALL,DECK,'z'):zone('steps',a,h.foot,b,h.z0,DECK,HALL,'z')
    }
    for(let i=-6;i<=6;i++)s.solids.push([o.c+i*1.2-.12,h.gates-.6,o.c+i*1.2+.12,h.gates+.6,HALL])
    const b=h.dir>0?h.z0:h.z1-2;s.booth=[o.c-2,b,o.c+2,b+2,HALL];s.solids.push(s.booth)
  }
  // Platforms: a clear strip by the edge, and what the stairs leave behind it.
  s.benches=[]
  for(const k of [-1,1]){
    const span=(a,b)=>[o.c+k*a,o.c+k*b].sort((m,n)=>m-n),[a,b]=span(EDGE,LANE),[c,d]=span(LANE,BACK)
    zone('platform',a,o.z0,b,z1,DECK)
    let from=o.z0
    for(const h of s.halls.slice().sort((m,n)=>m.z0-n.z0)){
      const u=h.dir>0?h.z1:h.foot,v=h.dir>0?h.foot:h.z0
      if(u>from)zone('platform',c,from,d,u,DECK);from=v
    }
    if(from<z1)zone('platform',c,from,d,z1,DECK)
    for(let z=o.z0+22;z<z1-12;z+=27){
      if(s.halls.some(h=>z>Math.min(h.z0,h.foot)-4&&z<Math.max(h.z1,h.foot)+4))continue
      const [m,n]=span(BACK-.62,BACK-.05);s.benches.push([m,z-1.3,n,z+1.3,k]);s.solids.push([m,z-1.3,n,z+1.3,DECK])
    }
  }
  return s
})
export const entrances=stations.flatMap(st=>st.doors.map(([name,x,z,nx,nz,room,side,t])=>{
  const q=st.rooms[room],l=Math.hypot(nx,nz);nx/=l;nz/=l
  const [dx,dz,ix,iz]={n:[t,q.z0,0,1],s:[t,q.z1,0,-1],w:[q.x0,t,1,0],e:[q.x1,t,-1,0]}[side]
  return {st,name,x,z,nx,nz,out:{x:x+nx*1.05,z:z+nz*1.05,a:Math.atan2(nx,-nz)},door:{x:dx,z:dz,ix,iz},in:{x:dx+ix*.9,z:dz+iz*.9,a:Math.atan2(ix,-iz)},enter:'Entrer au métro '+st.name,leave:'Sortir · '+name}
}))
// A sign post by every door, on whichever side leaves the way clear.
onArrival(q=>{for(const e of entrances)if(!e.sign&&quartierAt(e)===q)for(const [k,o] of [[2.5,.8],[-2.5,.8],[3.4,.7],[-3.4,.7],[2.2,1.6],[-2.2,1.6]]){
  const x=e.x+e.nx*o-e.nz*k,z=e.z+e.nz*o+e.nx*k,r=nearestRoad({x,z},()=>true)
  if(indoors(x,z)||r&&r.d<r.road.width/2+.4)continue
  e.sign=post(x,z,.14,'metro');break
}})

// ——— Service. Every train shuttles between two points out of sight in the
// tunnel; beyond the borough it simply turns round there.
export const CARS=9,CAR=16.6,DOORS=[-5.2,0,5.2],DOOR=.8
const ACC=1.8,VMAX=28,STAY=15,TURN=5,TRAINS=8,BEYOND=330
const legs=[]
{
  const stops=stations.map(s=>s.s),line=[stops[0]-BEYOND,...stops,stops.at(-1)+BEYOND]
  for(const dir of [1,-1]){
    const p=dir>0?line:line.slice().reverse()
    for(let i=1;i<p.length;i++){
      const d=Math.abs(p[i]-p[i-1]),top=Math.min(VMAX,Math.sqrt(d*ACC)),stop=i<p.length-1?(dir>0?i-1:stops.length-i):-1
      legs.push({dir,from:p[i-1],d,top,T:d/top+top/ACC,stop,stay:false},{dir,from:p[i],stop,T:stop<0?TURN:STAY,stay:true})
    }
  }
}
export const PERIOD=legs.reduce((t,l)=>t+l.T,0)
export function train(id,clock){
  let t=((clock+id*PERIOD/TRAINS)%PERIOD+PERIOD)%PERIOD,i=0
  while(i<legs.length-1&&t>=legs[i].T)t-=legs[i++].T
  const l=legs[i],base={id,dir:l.dir,stop:l.stop,stay:l.stay,leg:i,open:0,v:0,left:l.T-t}
  if(l.stay)return {...base,s:l.from,open:l.stop<0?0:clamp(Math.min(t-1,STAY-1.6-t)/1.1,0,1)}
  const k=l.top/ACC,v=t<k?t*ACC:t>l.T-k?(l.T-t)*ACC:l.top
  const d=t<k?t*t*ACC/2:t>l.T-k?l.d-(l.T-t)**2*ACC/2:l.top*(t-k/2)
  return {...base,s:l.from+l.dir*d,v}
}
export const trains=clock=>Array.from({length:TRAINS},(_,i)=>train(i,clock))
export const ends={1:'Montmorency','-1':'Côte-Vertu'}
// Distance from a point along the train to the middle of the nearest door.
const doorOff=u=>{const c=((u+CARS*CAR/2)%CAR+CAR)%CAR-CAR/2;return DOORS.map(d=>d-c).reduce((a,b)=>Math.abs(a)<Math.abs(b)?a:b)}
const toDoor=u=>Math.abs(doorOff(u))
const OPEN=.7,WALL=1.18

const heightOf=(q,x,z)=>q.axis?q.y0+(q.y1-q.y0)*(q.axis==='x'?(x-q.x0)/(q.x1-q.x0):(z-q.z0)/(q.z1-q.z0)):q.y0
// Floor under a point, closest to where one stands, or null.
export function floorAt(st,x,z,y){
  let best=null,d=.75
  for(const q of st.zones){
    if(x<q.x0||x>q.x1||z<q.z0||z>q.z1)continue
    const h=heightOf(q,x,z),e=Math.abs(h-y);if(e<d){d=e;best=h}
  }
  return best
}
const ring=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*R,Math.sin(i*Math.PI/4)*R])
const coats=[0xc8452f,0x2f6f8f,0xe7c25c,0x3f7d5a,0x6d4c8a,0x2d2f3a,0xe6e1d6,0x9c3a55]
let serial=9000
const someone=(r,extra)=>{const pick=a=>a[Math.floor(r()*a.length)];return {id:serial++,x:0,z:0,a:0,speed:1.3,color:pick(coats),pants:pick([0x2a2d3a,0x4a5568,0x6b5a45]),skin:pick([0xf0c8a0,0xd9a27a,0xa86f4a,0x70452e]),hair:pick([0x2a1c14,0x6b4226,0xc9a063,0x3a3a40]),tall:.92+r()*.16,phase:r()*6,fall:0,flee:0,still:true,...extra}}

// One visit underground, from the door taken in to the door taken out.
export class Metro{
  constructor(way,game){
    this.game=game;this.station=way.st;this.aboard=null;this.u=this.w=0
    this.trains=trains(game.clock);this.crowd=[];this.riders=[]
    for(const st of stations){
      const r=generator(st.id*37+5)
      for(const k of [-1,1])for(let i=0;i<7;i++){
        const z=st.z0+8+r()*(LENGTH-16),x=st.c+k*(EDGE+.95+r()*1.1),a=k*-Math.PI/2+(r()-.5)*1.6
        this.crowd.push(someone(r,{st,k,x,z,a,base:DECK,home:{x,z,a},state:'wait',leaves:r()<.6}))
      }
    }
    for(let id=0;id<TRAINS;id++){
      const r=generator(id*91+17)
      for(let i=0;i<16;i++){
        // Standing against the doors, clear of the middle of the car.
        const car=Math.floor(r()*CARS),side=r()<.5?-1:1
        this.riders.push(someone(r,{train:id,u:(car-(CARS-1)/2)*CAR+DOORS[Math.floor(r()*3)]+(r()<.5?-.95:.95),w:side*.82,turn:-side*Math.PI/2+(r()-.5)*.7}))
      }
    }
  }
  get ride(){return this.aboard===null?null:this.trains[this.aboard]}
  // Whoever is close enough to be seen.
  get people(){
    const y=this.game.walker.z,near=this.crowd.filter(n=>n.state!=='gone'&&Math.abs(n.z-y)<190)
    for(const n of this.riders){const t=this.trains[n.train],q=at(t.s+n.u,t.dir*SIDE+n.w);if(Math.abs(q.z-y)<190)near.push(Object.assign(n,{x:q.x,z:q.z,a:q.a+n.turn,base:DECK}))}
    return near
  }
  get name(){
    const t=this.ride,p=this.game.walker
    if(t)return t.stay&&t.stop>=0?'Station '+stations[t.stop].name:'Direction '+ends[t.dir]
    return p.base<DECK+1?'Quai '+ends[p.x>this.station.c?1:-1]:'Métro '+this.station.name
  }
  get way(){return this.aboard===null?entrances.find(e=>e.st===this.station&&Math.abs(this.game.walker.base)<.5&&Math.hypot(e.in.x-this.game.walker.x,e.in.z-this.game.walker.z)<1.3):null}
  // The open train door in front of a platform point, if any.
  gate(x,z){
    const st=this.station,k=x>st.c?1:-1
    return this.trains.find(t=>t.dir===k&&t.stop===st.id&&t.stay&&t.open>.6&&toDoor(along(z)-t.s)<OPEN)||null
  }
  stands(x,z,y){
    const st=this.station,sill=(x,z)=>y<DECK+.1&&Math.abs(x-st.c)<EDGE+.01&&Math.abs(x-st.c)>.3&&this.gate(x,z)?DECK:null
    const h=floorAt(st,x,z,y)??sill(x,z);if(h===null)return null
    for(const [dx,dz] of ring)if((floorAt(st,x+dx,z+dz,y)??sill(x+dx,z+dz))===null)return null
    for(const [x0,z0,x1,z1,f] of st.solids)if(Math.abs(f-y)<1&&Math.hypot(x-clamp(x,x0,x1),z-clamp(z,z0,z1))<R)return null
    return h
  }
  fits(u,w){
    const t=this.ride,room=toDoor(u);if(Math.abs(u)>CARS*CAR/2-2.6)return false
    // Seats line the walls between the doors.
    if(t.dir*w>0&&t.open>.6&&room<OPEN-R)return Math.abs(w)<1.6
    return Math.abs(w)<=(room<DOOR+.2?WALL-R:.42)
  }
  step(dt,p){
    const g=this.game,before=this.ride;this.trains=trains(g.clock)
    const dx=Math.sin(p.a)*p.speed*dt,dz=-Math.cos(p.a)*p.speed*dt
    if(before){
      const t=this.ride,h=at(before.s+this.u).a,du=dx*Math.sin(h)-dz*Math.cos(h),dw=dx*Math.cos(h)+dz*Math.sin(h)
      for(const [a,b] of [[du,dw],[du,0],[0,dw]])if(this.fits(this.u+a,this.w+b)){this.u+=a;this.w+=b;break}
      if(t.open<=.6&&Math.abs(this.w)>WALL-R)this.w=Math.sign(this.w)*(WALL-R)
      const q=at(t.s+this.u,t.dir*SIDE+this.w)
      p.x=q.x;p.z=q.z;p.a+=at(t.s+this.u).a-h;p.base=DECK
      this.announce(before,t)
      if(t.dir*this.w>EDGE-SIDE-.02&&t.open>.6){this.aboard=null;this.station=stations[t.stop]}
    }else{
      for(const [a,b] of [[dx,dz],[dx,0],[0,dz]]){const h=this.stands(p.x+a,p.z+b,p.base);if(h!==null){p.x+=a;p.z+=b;p.base=h;break}}
      const st=this.station,k=p.x>st.c?1:-1,off=Math.abs(p.x-st.c)
      if(p.base<DECK+.1&&off<EDGE+R+.1){
        const t=this.gate(p.x,p.z)
        if(t&&off<EDGE-.12){this.aboard=t.id;this.u=along(p.z)-t.s;this.w=p.x-st.c-k*SIDE;g.message('Direction '+ends[t.dir],'gate')}
        else if(dx*k<-1e-4){
          // Walking into the side of an open train: slide along to its nearest door.
          const o=this.trains.find(t=>t.dir===k&&t.stop===st.id&&t.open>.6),d=o?doorOff(along(p.z)-o.s):0,z=p.z-Math.sign(d)*Math.min(Math.abs(d),2*dt)
          if(Math.abs(d)>OPEN-R-.05&&this.stands(p.x,z,p.base)!==null)p.z=z
        }
        if(!t)p.x=st.c+k*Math.max(off,EDGE+R+.01) // the doors close: step back
      }
    }
    for(const t of this.trains)if(t.stop>=0&&t.stay&&t.left<2.6&&t.left+dt>=2.6&&Math.abs(at(t.s).z-p.z)<130)g.event('','metro')
    this.live(dt)
  }
  announce(a,b){
    if(a.leg===b.leg)return
    const g=this.game
    if(!b.stay)g.message(b.stop>=0?'Prochaine station : '+stations[b.stop].name:'Terminus pour l’instant : le métro va faire demi-tour','gate')
    else if(b.stop>=0)g.message('Station '+stations[b.stop].name,'gate')
    else g.message('Demi-tour · direction '+ends[-b.dir],'gate')
  }
  // Passengers board, vanish, and others come down the stairs to wait.
  live(dt){
    const z=this.game.walker.z
    for(const n of this.crowd){
      if(Math.abs(n.st.s-along(z))>260)continue
      const t=this.trains.find(t=>t.stop===n.st.id&&t.dir===n.k&&t.stay)
      if(n.state==='wait'){
        n.still=true;n.a=n.home.a
        if(!n.leaves||!t||t.open<.9||t.left<9)continue
        const u=along(n.z)-t.s,c=(Math.floor((u+CARS*CAR/2)/CAR)+.5)*CAR-CARS*CAR/2
        const d=DOORS.map(d=>c+d).sort((a,b)=>Math.abs(a-u)-Math.abs(b-u))[0]
        n.state='board';n.goals=[{x:n.x,z:at(t.s+d).z},{x:n.st.c+n.k*SIDE,z:at(t.s+d).z}]
      }else if(n.state==='gone'){
        if((n.rest-=dt)>0)continue
        const h=n.st.halls[n.id%n.st.halls.length],x=n.st.c+n.k*(LANE-.6)
        Object.assign(n,{state:'come',x,z:h.foot+h.dir*.6,goals:[{x:n.home.x,z:h.foot+h.dir*1.6},n.home]})
      }else{
        const o=n.goals[0],d=Math.hypot(o.x-n.x,o.z-n.z),v=(n.state==='board'?2.2:1.5)*dt
        n.still=false;n.phase+=dt*6;n.a=d>.05?Math.atan2(o.x-n.x,n.z-o.z):n.a
        // Never step out in front of a train that is no longer there.
        if(n.state==='board'&&n.goals.length===1&&(!t||t.open<.6)&&Math.abs(n.x-n.st.c)>EDGE-.1){n.state='come';n.goals=[n.home];continue}
        if(d>v){n.x+=(o.x-n.x)/d*v;n.z+=(o.z-n.z)/d*v;continue}
        n.goals.shift();if(n.goals.length)continue
        n.state=n.state==='board'?'gone':'wait';n.rest=12+n.id%23
      }
    }
  }
}

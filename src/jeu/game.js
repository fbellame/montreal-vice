import {spot,angle,beats,reading} from './cast.js'
import {along,bearing,beyond,bixi,clamp,delta,dist,generator,heads,holeGrid,indoors,LIMIT,nearestRoad,nodes,pushDisc,roads,roadsNear,route,visible,monument,nearestOn,quartiers,quartierAt} from './city.js'
import {level,roadLevel,apart,fits,passOf} from './levels.js'
import './saint-denis.js'
import {forecourt} from './gas.js'
import {Metro,entrances} from './metro.js'
import {stride,usable,onStreet} from './sidewalks.js'
import {trim} from './cycling.js'
import {wet} from './eau.js'
import './garde-corps.js'
import {Jobs,missions,start,treasures,short} from './missions.js'
import {attach,spaces,noParking} from './api.js'
import {halls} from './monuments.js'
import {guard} from './packs.js'

export {missions,treasures,short,dist,delta}
// Cars are drawn a touch smaller than their models, closer to life.
export const SCALE=.92
// Discs approximate each footprint along its length (metres from the centre).
export const specs=[
  {name:'Vortex GT',max:39,accel:15.5,discs:[-1.45,0,1.45],r:1.04,half:2.4},
  {name:'Comète',max:33,accel:12.5,discs:[-1.45,0,1.45],r:1.02,half:2.4},
  {name:'Safari',max:30,accel:11.5,discs:[-1.45,0,1.45],r:1.04,half:2.4},
  {name:'SPVM',max:40,accel:16,discs:[-1.45,0,1.45],r:1.04,half:2.4},
  {name:'Autobus 30',max:21,accel:6,discs:[-4.6,-2.3,0,2.3,4.6],r:1.25,half:5.8},
  {name:'BIXI',max:10.5,accel:9,discs:[0],r:.42,half:.9}
]
for(const s of specs.slice(0,4)){s.discs=s.discs.map(v=>v*SCALE);s.r*=SCALE;s.half*=SCALE}
export const paints=[['Rouge brique',0xe0382b],['Bleu fleurdelisé',0x1c55c4],['Vert ruelle',0x2f9e68],['Jaune moutarde',0xf0b323],['Blanc sloche',0xeae7de],['Noir minuit',0x23232b]]
const colors=[0xb8bcc0,0x2b2d33,0xe8e6e0,0x7f8a94,0x8f2f2a,0x24476e,0x5a6a4c,0xc9a24a,0x4b8a94,0x9a4a2e,0xd8d2c0,0x33506b]
const shirts=[0xc8452f,0x2f6f8f,0xe7c25c,0x3f7d5a,0x6d4c8a,0x2d2f3a,0xe6e1d6,0xd97f45,0x8fb7c9,0x9c3a55]
const pick=a=>a[Math.floor(Math.random()*a.length)]
const TAU=Math.PI*2
let serial=0

export class Game{
  constructor(event=()=>{}){
    this.event=event
    this.clock=0;this.hour=16.6;this.cash=0;this.health=100;this.ammo=8;this.boost=1
    this.heat=0;this.evasion=0;this.caught=0;this.seen=null;this.cool=0;this.shake=0;this.flash=0;this.bikes=true
    this.home={x:start.x,z:start.z,name:start.name,set:false}
    this.owned={kit:false,tank:false};this.paint=0;this.season=0;this.sky=0;this.radio=3
    this.found=new Set()
    this.traffic=[];this.loose=[];this.parked=[];this.cops=[];this.peds=[];this.bagels=[];this.cones=[];this.docks=[]
    this.walker=this.spawn(0,0,0,0,0);this.metro=null;this.place=null
    this.car=null;this.first=this.spawn(0,0,0,0,paints[0][1]);this.first.mine=true
    this.loose.push(this.first)
    this.stance='stand';this.height=0;this.lift=0;this.landing=0;this.fall=0
    this.jobs=new Jobs(this)
    this.memory={} // what packs keep, by pack
    attach(this);this.places.push(...halls)
    this.destination=null;this.path=null;this.street='';this.chat=null
    this.sites=worksites()
    for(const s of this.sites)this.cones.push(...s.cones)
    // Chosen by the player: 1 is an ordinary day.
    this.density={traffic:1,parked:1,peds:1}
    this.population={...USUAL}
    this.timers={near:0,street:0,path:0}
    this.begin(start)
  }
  spawn(x,z,a,style,color){return {id:++serial,x,z,a,style,color,speed:0,drift:0,vx:0,vz:0,spin:0,health:100,base:level(x,z)}}
  get player(){return this.car||this.walker}
  get riding(){return this.car?.style===5}
  // In a place of its own, out of the city.
  get sheltered(){return !!this.metro||!!this.place}
  get airborne(){return this.height>0||this.lift!==0}
  get cars(){return [...this.traffic,...this.loose,...this.parked,...this.cops]}
  message(text,kind='ok'){this.event(text,kind)}
  // Let the packs know.
  tell(name,value){for(const l of this.listeners)if(l.name===name)guard(l.pack,l.run,value)}

  // ——— Placement
  begin(place){
    const near=nearestRoad(place,r=>r.cls<5&&r.length>26)
    const {road}=near,s=clamp(near.s,12,road.length-12),dir=road.one||near.s<road.length/2?1:-1
    const q=along(road,dir>0?s:road.length-s,dir,road.one?0:road.width/4)
    Object.assign(this.first,{x:q.x,z:q.z,a:q.a,base:roadLevel(road,q.x,q.z),speed:0,drift:0,vx:0,vz:0,sink:0,health:100})
    this.car=null;this.metro=null;this.place=null;this.walker.base=0;this.enter(this.first,true)
    this.fall=0;this.health=Math.max(60,this.health);this.stance='stand';this.height=this.lift=0
    this.traffic=[];this.peds=[];this.timers.near=0
    this.refresh();this.populate(true)
  }
  setHome(p,name){
    const q=nearestRoad(p)
    if(!q||beyond(q.x,q.z)>LIMIT)return false
    this.home={x:q.x,z:q.z,name:name||q.road.name||'Ruelle',set:true}
    return true
  }
  // The closest street, within the city one can play in.
  snap(p){const q=nearestRoad(p,()=>true);return q&&beyond(q.x,q.z)<=LIMIT?{x:q.x,z:q.z,name:q.road.name}:null}
  setDestination(p){
    if(p){const q=this.snap(p);if(!q)return false;this.destination=q}
    else this.destination=null
    this.path=null;this.timers.path=0
    return true
  }
  // Let the GPS lead to a mission's contact; null stops it.
  follow(m){
    if(!m){this.setDestination(null);return}
    this.destination={...m.place,mission:m};this.path=null;this.timers.path=0
  }
  // One key for it: the closest mission left to do, then the next one, then off.
  cycle(){
    if(this.jobs.active||this.jobs.taxi){this.message('Le GPS suit déjà ton objectif');return}
    const list=this.jobs.todo(this.player),i=list.indexOf(this.destination?.mission),m=list[i+1]
    this.follow(m||null)
    this.message(m?'GPS : '+m.contact+' · '+m.name:list.length?'GPS éteint':'Aucune mission à faire pour l’instant')
  }
  // Is the GPS leading somewhere the player chose, or the job wants?
  get guided(){return !!this.target&&!!(this.jobs.active||this.jobs.taxi||this.destination)}
  // GPS priority: job objective, then the player's own destination, then the next contact.
  get target(){
    if(this.jobs.active||this.jobs.taxi)return this.jobs.target
    return this.destination||this.jobs.contact?.place||null
  }

  // ——— Actions
  get nearest(){
    let best=null,d=4.2
    for(const c of this.cars){
      if(c===this.car||c.dead||c.sink||apart(c,this.walker))continue
      const reach=Math.max(0,dist(c,this.walker)-(c.style===4?3.4:0))
      if(reach<d){d=reach;best=c}
    }
    for(const c of this.docks){const e=dist(c,this.walker);if(!c.gone&&e<2.6&&e<d){d=e;best=c}}
    return best
  }
  get action(){
    if(this.car?.sink||this.chat||this.fall>0||this.jobs.hold>0)return null
    const p=this.player
    if(this.metro?.cab)return {label:'Laisser les commandes',type:'cab',quiet:true}
    if(this.metro?.ride)return {label:'Conduire le métro',type:'cab'}
    if(this.metro){const w=this.metro.way;return w?{label:w.leave,type:'metro',way:w}:null}
    if(!this.car){
      const side=this.place?'in':'out',reach=this.place?.9:1.5
      for(const o of this.place?[this.place]:this.places)if(!o.pack.failed)for(const d of o.doors)if(!apart(p,{base:d[side].base||0})&&dist(d[side],p)<(d.wide||reach))return {label:this.place?d.leave:d.enter,type:'door',door:d,of:o}
      if(this.place)return null
    }
    for(const o of this.actions)if(!o.pack.failed&&!this.sheltered&&dist(o.at,p)<o.radius&&(!o.test||guard(o.pack,o.test)))return {label:o.label,type:'pack',of:o}
    if(!this.car){
      const e=apart(p,{base:0})?null:entrances.find(e=>dist(e.out,p)<1.6)
      if(e)return {label:e.enter,type:'metro',way:e}
    }
    if(!this.jobs.active&&!this.jobs.taxi&&!this.heat&&Math.abs(p.speed)<5){
      const m=this.jobs.available.find(m=>dist(m.place,p)<15)
      if(m)return {label:'Parler à '+m.contact,type:'talk',mission:m}
      if(dist(this.home,p)<8)return {label:'Se reposer à la planque',type:'home'}
    }
    if(this.car)return Math.abs(p.speed)<9?{label:'Descendre',type:'exit',quiet:true}:null
    const c=this.nearest
    if(c)return {label:c.style===5?'Prendre le BIXI':c.mine?'Monter dans ta Vortex':'Monter à bord',type:'car',car:c}
    const n=this.peds.find(n=>!n.fall&&!n.officer&&dist(n,p)<2.6)
    return n?{label:'Jaser',type:'chat',ped:n}:null
  }
  interact(){
    if(this.chat){this.next();return}
    const a=this.action
    if(!a){this.getOut();return}
    if(a.type==='talk'){
      const m=a.mission,again=this.jobs.done.includes(m.id)
      const at=spot(m,this.player)||{...m.place,a:0};this.said=null
      this.chat={mission:m,name:m.contact,at,angle:angle(at,this.cars),lines:beats(m.brief),beat:0,t:0,talking:true,pay:'+'+(again?Math.round(m.pay*.4):m.pay).toLocaleString('fr-CA')+' $',choices:[
        {label:again?'On remet ça':'J’embarque',run:()=>this.jobs.begin(m)},
        {label:'Plus tard',run:()=>{this.quiet=m.id}}]}
      if(!this.car)this.walker.speed=0;else this.car.speed=0
    }else if(a.type==='home'){
      this.hour=(this.hour+7)%24;this.health=100;this.ammo=Math.max(this.ammo,12)
      if(this.car)this.car.health=100
      this.message('Reposé. Santé, char et bagels refaits','win')
    }else if(a.type==='door')this.pass(a.door,a.of)
    else if(a.type==='pack')guard(a.of.pack,a.of.run)
    else if(a.type==='metro')this.subway(a.way)
    else if(a.type==='cab')this.metro.cab?this.metro.release():this.metro.take()
    else if(a.type==='exit')this.leave()
    else if(a.type==='car')this.enter(a.car)
    else if(a.type==='chat')this.gossip(a.ped)
  }
  // Through a door of the metro, down or back up.
  subway(way){
    if(!this.metro&&this.heat){this.message('Sème la police avant de descendre','warn');return}
    this.metro=this.metro?null:new Metro(way,this)
    Object.assign(this.walker,this.metro?way.in:way.out,{speed:0,drift:0,base:0})
    this.stance='stand';this.height=this.lift=0;this.timers.street=this.timers.near=this.timers.path=0
    this.message(this.metro?'Station '+way.st.name:way.name)
  }
  // Through a door of a pack's place, in or out.
  pass(door,of=this.place){
    if(!this.place&&this.heat){this.message('Sème la police avant d’entrer','warn');return}
    this.place=this.place?null:of
    const to=this.place?door.in:door.out
    Object.assign(this.walker,to,{speed:0,drift:0,base:to.base||0})
    this.stance='stand';this.height=this.lift=0;this.timers.street=0
    if(this.place)this.message(of.welcome||of.name)
    this.tell('interior',this.place?.id||null)
  }
  // On to the next line; after the last one, yes.
  next(){
    const c=this.chat;if(!c)return
    if(c.beat<c.lines.length-1){c.beat++;c.t=0;c.talking=true}else this.answer(0)
  }
  // Words heard outside of a scene, as subtitles.
  say(name,text,wait=0){this.said={name,lines:beats(text),beat:0,t:-wait}}
  hear(dt){
    const s=this.said;if(!s)return
    if((s.t+=dt)>reading(s.lines[s.beat])){s.t=0;if(++s.beat>=s.lines.length)this.said=null}
  }
  answer(i){const c=this.chat?.choices[i];if(!c)return;this.chat=null;c.run()}
  gossip(n){
    n.pause=4;n.a=bearing(n,this.walker)
    this.say('',pick(lines))
  }
  enter(c,quiet=false){
    const from=this.traffic.includes(c)
    if(from)this.traffic.splice(this.traffic.indexOf(c),1)
    if(c.slot){c.slot.taken=true;c.slot=null}
    const p=this.parked.indexOf(c);if(p>=0)this.parked.splice(p,1)
    if(c.dock){
      c.gone=true
      c=this.spawn(c.x,c.z,c.a,5,0xd5372b);c.mine=true
    }
    if(c.cop){this.cops=this.cops.filter(o=>o!==c);c.cop=false}
    if(!this.loose.includes(c))this.loose.push(c)
    if(from)this.addPed(c.x-Math.cos(c.a)*2,c.z-Math.sin(c.a)*2,{flee:9,base:c.base})
    this.halting=false;this.car=c;c.speed=0;c.drift=0;this.stance='stand';this.height=this.lift=0
    if(quiet)return
    if(!c.mine){
      c.mine=true
      const witness=from||this.peds.some(n=>!n.fall&&dist(n,c)<13)||this.cops.length
      if(witness){this.wanted(1);this.message('Un témoin a appelé le 911','alert')}else this.message(specs[c.style].name)
    }else this.message(c.style===5?'BIXI · pédale !':specs[c.style].name)
  }
  // Out of the car, at any speed: it brakes first. The gas changes one's mind.
  getOut(){
    if(!this.car||this.car.sink||this.chat||this.fall>0||this.jobs.hold>0)return
    if(Math.abs(this.car.speed)<3)this.leave();else this.halting=true
  }
  leave(){
    this.halting=false
    const c=this.car,cs=Math.cos(c.a),sn=Math.sin(c.a),side=c.style===5?1:2.05
    const spots=[[-side,0],[side,0],[-side,2],[side,2],[0,specs[c.style].half+1],[0,-specs[c.style].half-1]]
      .map(([s,e])=>({x:c.x+s*cs-e*sn,z:c.z+s*sn+e*cs}))
    const spot=spots.find(o=>!pushDisc(o.x,o.z,.4,c.base)&&!indoors(o.x,o.z)&&!wet(o.x,o.z))
    if(!spot){this.message('Pas de place pour descendre','warn');return}
    c.speed=0;c.drift=0
    Object.assign(this.walker,spot,{a:c.a,speed:0,drift:0,base:c.base});this.car=null
  }
  summon(){
    // Bring the player's own car to the closest legal stretch of street.
    const p=this.player,q=nearestRoad(p,r=>r.cls<5&&r.length>16&&fits(r,p))
    const s=clamp(q.s+(this.car?0:7),7,q.road.length-7),pose=along(q.road,s,1,q.road.one?0:q.road.width/4)
    const c=this.first
    if(!this.loose.includes(c))this.loose.push(c)
    Object.assign(c,{x:pose.x,z:pose.z,a:pose.a,base:roadLevel(q.road,pose.x,pose.z),speed:0,drift:0,vx:0,vz:0,spin:0,sink:0,dead:false,health:Math.max(70,c.health)})
    return c
  }
  reset(){
    if(this.jobs.hold>0)return
    if(this.metro){this.message('Ton char t’attend en surface','warn');return}
    if(!this.car){
      if(this.heat){this.message('Pas pendant une poursuite','warn');return}
      this.summon();this.message('Ta Vortex est livrée');return
    }
    const c=this.car;if(c.sink)c.base=0
    const q=nearestRoad(c,r=>r.cls<5&&r.length>14&&fits(r,c))
    const flip=Math.abs(delta(q.a,c.a))>Math.PI/2&&!q.road.one,dir=flip?-1:1
    const s=clamp(q.s,6,q.road.length-6),pose=along(q.road,flip?q.road.length-s:s,dir,q.road.one?0:q.road.width/4)
    Object.assign(c,{x:pose.x,z:pose.z,a:pose.a,base:roadLevel(q.road,pose.x,pose.z),speed:0,drift:0,vx:0,vz:0,spin:0,sink:0})
    if(c.dead){c.dead=false;c.health=45;this.cash=Math.max(0,this.cash-120);this.message('Remorquage et réparation   −120 $','warn')}
  }
  jump(){if(!this.car&&!this.sheltered&&!this.airborne&&!this.fall){this.stance='stand';this.lift=7.4}}
  crouch(){if(!this.car&&!this.airborne&&!this.metro?.cab)this.stance=this.stance==='crouch'?'stand':'crouch'}
  // At something in particular (a finger on it), or whatever is ahead.
  fire(target=null,aim=null){
    if(this.fall||this.cool>0||this.chat||this.sheltered)return
    const p=this.player
    if(!this.car&&(target||aim!==null))p.a=target?bearing(p,target):aim
    if(!this.car){
      const n=this.peds.find(n=>!n.fall&&dist(n,p)<2.3&&!apart(n,p)&&Math.abs(delta(bearing(p,n),p.a))<1.3)
      if(n){this.cool=.42;this.swing=this.clock;this.hit(n,p.a,true);return}
    }
    if(!this.ammo){this.message('Plus de bagels : passe à la planque','warn');this.cool=.8;return}
    this.ammo--;this.cool=.3;this.swing=this.clock;this.event('','ok')
    // Generous aim assist towards the closest target ahead.
    let best=target,score=.42
    if(!target)for(const o of [...this.peds,...this.cops,...this.jobs.rivals,...this.traffic]){
      const d=dist(o,p)
      if(d<2||d>46||o.fall||apart(o,p))continue
      const off=Math.abs(delta(bearing(p,o),p.a)),s=off+d*.004-(o.officer||o.cop||o.target?.12:0)
      if(off<.42&&s<score){score=s;best=o}
    }
    const speed=38+Math.max(0,p.speed)
    let a=p.a
    if(best){const t=dist(best,p)/speed,v=best.speed||0;a=bearing(p,{x:best.x+Math.sin(best.a)*v*t,z:best.z-Math.cos(best.a)*v*t})}
    const front=this.car?specs[this.car.style].half+.4:.7
    this.bagels.push({x:p.x+Math.sin(a)*front,z:p.z-Math.cos(a)*front,y:this.car?1.35:1.4,a,speed,vy:2.4,age:0,base:p.base})
  }
  hit(n,a,near=false){
    if(n.fall)return
    n.fall=this.clock||.01;n.down=a;this.event('','bump')
    if(n.officer){this.wanted(1);return}
    const tip=3+Math.floor(Math.random()*22)
    this.cash+=tip;this.message('+'+tip+' $')
    for(const o of this.peds)if(!o.officer&&dist(o,n)<22)o.flee=8
    n.flee=12
    if(Math.random()<.5||this.peds.some(o=>o!==n&&!o.fall&&dist(o,n)<15))this.wanted(1)
  }

  // ——— Police
  wanted(n){
    const before=this.heat
    this.heat=clamp(this.heat+n,1,5);this.evasion=0
    this.seen={x:this.player.x,z:this.player.z}
    if(this.heat>before)this.event('','alert')
  }
  clearHeat(){
    this.heat=0;this.evasion=this.caught=0;this.seen=null
    for(const c of this.cops){c.cop=false;c.siren=false;if(!this.loose.includes(c))this.loose.push(c)}
    this.cops=[];this.peds=this.peds.filter(n=>!n.officer)
  }
  get hideTime(){return 5+this.heat*2.4}
  police(dt){
    const p=this.player
    if(this.cops.length<Math.min(5,this.heat+Number(this.heat>2))&&(this.nextCop??=0)<this.clock){
      this.nextCop=this.clock+1.6
      const q=this.roadside(75,150,r=>r.cls<5&&r.length>20)
      if(q){const c=this.spawn(q.x,q.z,bearing(q,p),3,0xf2f2ee);c.base=roadLevel(q.road,q.x,q.z);c.cop=c.siren=true;c.think=0;this.cops.push(c)}
    }
    let spotted=false,close=Infinity
    for(const c of this.cops){
      const d=dist(c,p)
      if(!c.dead&&(d<20&&!apart(c,p)||d<75&&visible(c,p)))spotted=true
    }
    if(spotted)this.seen={x:p.x,z:p.z,base:p.base}
    const goal=this.seen||p
    for(const c of [...this.cops]){
      const d=dist(c,p)
      if(c.health<=0&&!c.dead){c.dead=true;c.siren=false;c.speed=0;this.event('','smash')}
      if(c.dead){if((c.wreck=(c.wreck||0)+dt)>9){this.cops.splice(this.cops.indexOf(c),1);this.loose.push(c);c.cop=false}continue}
      if(c.stun>0){c.stun-=dt;c.speed*=Math.exp(-dt*2.4);this.roll(c,dt);continue}
      if(c.sink){if(c.partner){this.remove(c.partner);c.partner=null}this.roll(c,dt);if(c.sink>3)this.cops.splice(this.cops.indexOf(c),1);continue}
      if(d>270){this.cops.splice(this.cops.indexOf(c),1);continue}
      const onFoot=!this.car
      if(onFoot&&d<17&&visible(c,p)){
        c.speed*=Math.exp(-dt*5)
        if(!c.partner){c.partner=this.addPed(c.x-Math.cos(c.a)*1.9,c.z-Math.sin(c.a)*1.9,{officer:c,color:0x1d2b4f,base:c.base});this.event('','horn')}
        this.roll(c,dt);continue
      }
      if(c.partner){if(dist(c.partner,c)<5||d>34){this.remove(c.partner);c.partner=null}else{c.speed*=Math.exp(-dt*5);continue}}
      if((c.think-=dt)<=0){c.think=.9+Math.random()*.5;c.way=dist(c,goal)>22?route(c,goal).slice(1):[goal];c.leg=0}
      const straight=spotted&&d<26&&!apart(c,p)&&visible(c,p)
      while(c.leg<c.way.length-1&&dist(c,c.way[c.leg])<7)c.leg++
      const aim=straight?{x:p.x+Math.sin(p.a)*p.speed*.35,z:p.z-Math.cos(p.a)*p.speed*.35}:c.way[c.leg]
      const off=delta(bearing(c,aim),c.a),top=20+this.heat*2.6
      if(c.back>0){c.back-=dt;c.speed=-6;c.a-=clamp(off,-1,1)*dt*1.6}
      else{
        c.a+=clamp(off,-dt*(2.9+4/(1+Math.abs(c.speed)*.2)),dt*(2.9+4/(1+Math.abs(c.speed)*.2)))
        const want=top*Math.max(.24,Math.cos(clamp(off*1.25,-1.5,1.5)))
        c.speed+=clamp(want-c.speed,-24*dt,13*dt)
        c.stuck=Math.abs(c.moved??9)<1.4&&d>7?(c.stuck||0)+dt:0
        if(c.stuck>1.1){c.back=.9;c.stuck=0;c.think=0}
      }
      this.roll(c,dt)
      if(!apart(c,p))close=Math.min(close,d)
    }
    for(const n of this.peds)if(n.officer&&!n.fall)close=Math.min(close,dist(n,p)+(this.car?6:3.4))
    const pinned=Math.abs(p.speed)<(this.car?4:12)&&close<5.6
    this.caught=clamp(this.caught+dt*(pinned?1:-1.6),0,2.6)
    this.evasion=spotted||!this.cops.length&&this.evasion===0?0:this.evasion+dt
    if(!spotted&&!this.cops.length)this.evasion+=dt*.5
    if(this.caught>=2.6)this.busted()
    else if(this.evasion>=this.hideTime){
      const pay=this.heat*90
      this.clearHeat();this.cash+=pay;this.message('Police semée   +'+pay+' $','win')
    }
  }
  busted(){
    const loss=Math.min(this.cash,80+this.heat*120)
    this.cash-=loss;this.clearHeat()
    if(this.jobs.active)this.jobs.finish(false,'La police t’a arrêté. Amende de '+loss+' $.')
    this.jobs.stopTaxi()
    this.message('Arrêté   −'+loss+' $','alert');this.begin(this.home)
  }
  hurt(n){
    if(this.health<=0)return
    this.health-=n;this.flash=Math.min(1,this.flash+n/45);this.rest=this.clock+6
    if(this.health>0)return
    const bill=Math.min(this.cash,150)
    this.health=100;this.cash-=bill;this.clearHeat();this.jobs.stopTaxi()
    if(this.jobs.active)this.jobs.finish(false,'Quatorze heures à l’urgence. Le contact n’a pas attendu.')
    this.message('Sorti de l’urgence   −'+bill+' $','alert');this.begin(this.home)
  }

  // ——— Movement and contact
  roll(c,dt){
    if(c.sink)return this.founder(c,dt)
    const ox=c.x,oz=c.z
    c.x+=Math.sin(c.a-c.drift)*c.speed*dt+c.vx*dt;c.z-=Math.cos(c.a-c.drift)*c.speed*dt-c.vz*dt
    const k=Math.exp(-dt*2.6);c.vx*=k;c.vz*=k;c.a+=c.spin*dt;c.spin*=k
    const impact=this.settle(c)
    c.base=level(c.x,c.z,c.base)
    c.moved=Math.hypot(c.x-ox,c.z-oz)/dt
    if(Math.abs(c.base)<1&&wet(c.x,c.z)){c.sink=.001;this.event('','splash');if(c===this.car){this.shake=.7;this.message('Plouf !','alert')}}
    return impact
  }
  // Nobody here walks, or drives, on water: it floats a moment, then goes down.
  founder(c,dt){
    c.sink+=dt
    const k=Math.exp(-dt*2.2);c.speed*=k;c.vx*=k;c.vz*=k;c.drift=0
    c.x+=(Math.sin(c.a)*c.speed+c.vx)*dt;c.z+=(c.vz-Math.cos(c.a)*c.speed)*dt
    this.settle(c)
    c.base=-Math.min(2.4,.3+c.sink**2*.4);c.moved=0
    if(c===this.car&&c.sink>2.6)this.fish()
    return 0
  }
  // The tow truck brings the car back to the closest street, for a price.
  fish(){
    const c=this.car,bill=c.dead?0:Math.min(this.cash,120)
    this.cash-=bill;c.health=Math.max(45,c.health-30);this.reset()
    this.message('Repêché du fond de l’eau'+(bill?'   −'+bill+' $':''),'warn')
  }
  // Push a vehicle out of walls and posts; returns the speed lost head-on.
  settle(c){
    const spec=specs[c.style],sn=Math.sin(c.a),cs=Math.cos(c.a)
    let impact=0
    for(const o of spec.discs){
      const x=c.x+sn*o,z=c.z-cs*o,push=pushDisc(x,z,spec.r,c.base)
      if(!push)continue
      c.x+=push.x;c.z+=push.z
      const l=Math.hypot(push.x,push.z)||1,nx=push.x/l,nz=push.z/l
      const into=-(sn*nx-cs*nz)*c.speed
      if(into>0){
        impact=Math.max(impact,into)
        // Glancing contact scrubs a little speed and lines the car up with the wall.
        const square=into/(Math.abs(c.speed)||1)
        c.speed*=square>.75?-.22:1-square*.055
        c.a+=(cs*nx+sn*nz)*Math.sign(o||1)*(square>.75?.01:.03)
      }
      const v=c.vx*nx+c.vz*nz
      if(v<0){c.vx-=nx*v*1.3;c.vz-=nz*v*1.3}
    }
    return impact
  }
  // Resolve two vehicles; the first is the one under power. Returns closing speed.
  bump(a,b,share=.5){
    const A=specs[a.style],B=specs[b.style]
    if(apart(a,b))return 0
    if(Math.abs(a.x-b.x)>A.half+B.half||Math.abs(a.z-b.z)>A.half+B.half)return 0
    let best=0,hx=0,hz=0
    for(const i of A.discs)for(const j of B.discs){
      const dx=a.x+Math.sin(a.a)*i-b.x-Math.sin(b.a)*j,dz=a.z-Math.cos(a.a)*i-b.z+Math.cos(b.a)*j
      const d=Math.hypot(dx,dz)||1e-6,over=A.r+B.r-d
      if(over>best){best=over;hx=dx/d;hz=dz/d}
    }
    if(!best)return 0
    a.x+=hx*best*share;a.z+=hz*best*share;b.x-=hx*best*(1-share);b.z-=hz*best*(1-share)
    const vx=Math.sin(a.a)*a.speed+a.vx-Math.sin(b.a)*b.speed-b.vx,vz=-Math.cos(a.a)*a.speed+a.vz+Math.cos(b.a)*b.speed-b.vz
    const closing=-(vx*hx+vz*hz)
    if(closing<=0)return 0
    b.vx-=hx*closing*.62;b.vz-=hz*closing*.62
    b.spin+=clamp((Math.cos(b.a)*hx+Math.sin(b.a)*hz)*closing*.05,-2,2)*(Math.random()<.5?1:-1)
    const facing=Math.abs(Math.sin(a.a)*hx-Math.cos(a.a)*hz)
    a.speed*=1-.42*facing
    return closing
  }
  drive(dt,k){
    const c=this.car,spec=specs[c.style],v=Math.abs(c.speed),bike=c.style===5
    if(c.sink){this.nitro=false;this.halting=false;this.roll(c,dt);return}
    if(this.halting){
      if(k.up)this.halting=false
      else if(v<1.5){this.leave();if(!this.car)return}
      else{k={...k,down:false,turbo:false};c.speed-=Math.sign(c.speed)*Math.min(v,dt*24)}
    }
    const throttle=c.dead||this.jobs.hold>0?0:Number(!!k.up)-Number(!!k.down),steer=k.steer??Number(!!k.right)-Number(!!k.left)
    const mine=c===this.first,kit=mine&&this.owned.kit,tank=mine&&this.owned.tank
    this.nitro=!!(k.turbo&&k.up&&this.boost>0&&c.speed>=0&&!c.dead&&!(this.jobs.hold>0))
    this.boost=clamp(this.boost+dt*(this.nitro?(tank?-.15:-.3):k.turbo?0:.1),0,1)
    const wear=.55+.45*c.health/100,snow=this.season===2&&!bike?.72:1
    const max=(this.nitro?spec.max*1.42:kit?spec.max*1.15:spec.max)*wear
    const accel=(throttle*c.speed<0?30:this.nitro?spec.accel*1.8:kit?spec.accel*1.25:spec.accel)*(.45+.55*snow)
    c.speed+=throttle*dt*accel*(throttle>0&&c.speed>0?1-.35*v/max:1)
    if(!throttle||k.brake)c.speed-=Math.sign(c.speed)*Math.min(v,dt*(k.brake?17*snow:4.6))
    if(c.speed>max)c.speed=Math.max(max,c.speed-28*dt)
    c.speed=Math.max(bike?-2:-11,c.speed)
    const turn=steer*clamp(v/5,0,1)*Math.sign(c.speed)*(k.brake&&!bike?2.75:2.15-Math.min(v,52)*.021)
    c.a+=dt*turn
    const slip=k.brake?.0095:snow<1?.0052:.0017
    c.drift+=(clamp(turn*v*slip,-.75,.75)-c.drift)*(1-Math.exp(-dt*(k.brake?4:snow<1?4.5:8)))
    if(bike)c.drift=0
    const impact=this.roll(c,dt)
    if(impact>7)this.crash(c,impact)
    for(const o of [...this.traffic,...this.parked,...this.loose,...this.cops,...this.jobs.rivals]){
      if(o===c||Math.abs(o.x-c.x)>9||Math.abs(o.z-c.z)>9)continue
      const force=this.bump(c,o,o.style===4?.8:.45)
      if(!force)continue
      if(o.line){if(o.target&&force>4&&!(o.stun>0)){o.hits++;o.stun=1.2;this.message('Touché ! '+o.hits+' / 4')}}
      else if(o.road)this.knock(o)
      if(o.slot){o.slot.taken=true;o.slot=null;const i=this.parked.indexOf(o);if(i>=0)this.parked.splice(i,1);this.loose.push(o)}
      if(force>6){
        o.health-=force*(o.cop?1.7:1.2)
        this.crash(c,force*.7)
        if(o.cop&&this.heat<3&&this.cool<=0)this.wanted(1)
        else if(!o.line&&o.driven&&force>10&&this.cool<=0){this.wanted(this.heat?0:1);this.cool=2}
      }
    }
    for(const h of holeGrid.at(c.x,c.z))if(!c.jolt&&v>8&&Math.abs(c.base)<1&&Math.hypot(h.x-c.x,h.z-c.z)<h.r+.9){
      c.jolt=.5;c.speed*=.95;this.shake=Math.min(1,.25+v*.012);this.event('','bump')
      if(!this.warned){this.warned=true;this.message('Nid-de-poule !','warn')}
    }
    c.jolt=Math.max(0,(c.jolt||0)-dt)
    for(const n of this.peds)if(!n.fall&&dist(n,c)<spec.half+.5&&!apart(n,c)){
      const dx=n.x-c.x,dz=n.z-c.z,f=Math.abs(dx*Math.sin(c.a)-dz*Math.cos(c.a)),s=Math.abs(dx*Math.cos(c.a)+dz*Math.sin(c.a))
      if(f>spec.half+.3||s>spec.r+.35)continue
      if(v<3){n.x+=Math.sign(dx*Math.cos(c.a)+dz*Math.sin(c.a)||1)*Math.cos(c.a)*dt*4;continue}
      n.fall=this.clock||.01;n.down=c.a;n.thrown=v;n.flee=12;this.event('','bump')
      if(this.cool<=0){this.wanted(n.officer?2:1);this.cool=1.5}
    }
    if(c.health<=0&&!c.dead){c.dead=true;this.message('Moteur mort. E pour descendre, R pour la remorqueuse','alert')}
  }
  crash(c,force){
    this.flash=Math.max(this.flash,clamp(force/50,.1,.5));this.shake=Math.max(this.shake,clamp(force/28,.15,1))
    c.health=Math.max(0,c.health-force*.42)
    if(c.style===5)this.hurt(force*1.3)
    if(this.clock-(this.noise||-1)>.18){this.noise=this.clock;this.event('','crash')}
  }
  walk(dt,k){
    const p=this.walker
    if(this.fall>0){this.fall-=dt;p.speed=0;return}
    if(this.metro?.cab){this.metro.drive(dt,k,p);return}
    // go: a thumb pushing towards a heading, more or less.
    const go=k.go,throttle=go?Math.min(1,go.n/.7):Number(!!k.up)-Number(!!k.down),steer=Number(!!k.right)-Number(!!k.left)
    const fast=go?go.n>.93:k.turbo&&throttle>0
    const pace=this.metro?this.stance==='crouch'?1.4:fast?6:2.8:this.place?.vast?this.stance==='crouch'?1.4:fast?7.5:3:this.place?this.stance==='crouch'?1.2:fast?3.4:1.9:this.stance==='crouch'?2.8:fast?8.8:4.6
    p.speed+=(throttle*pace*(throttle<0?.6:1)-p.speed)*(1-Math.exp(-dt*12))
    if(Math.abs(p.speed)<.05)p.speed=0
    p.a+=go?delta(go.a,p.a)*(1-Math.exp(-dt*13)):steer*dt*(this.sheltered?2:2.7)
    if(this.metro){this.metro.step(dt,p);return}
    const ox=p.x,oz=p.z
    p.x+=Math.sin(p.a)*p.speed*dt;p.z-=Math.cos(p.a)*p.speed*dt
    if(this.place){guard(this.place.pack,this.place.push,p);return}
    const wall=pushDisc(p.x,p.z,.36,p.base);if(wall){p.x+=wall.x;p.z+=wall.z}
    if(this.ashore(p,ox,oz)&&!(this.clock<this.told)){this.told=this.clock+6;this.message('L’eau est ben trop frette','warn')}
    p.base=level(p.x,p.z,p.base)
    for(const c of [...this.traffic,...this.parked,...this.loose,...this.cops,...this.jobs.rivals]){
      if(Math.abs(c.x-p.x)>7||Math.abs(c.z-p.z)>7||c.style===5||this.height>1.3||apart(c,p))continue
      const spec=specs[c.style],sn=Math.sin(c.a),cs=Math.cos(c.a),dx=p.x-c.x,dz=p.z-c.z
      const f=dx*sn-dz*cs,s=dx*cs+dz*sn,of=spec.half+.36-Math.abs(f),os=(c.style<4?1.15*SCALE:1.25)+.36-Math.abs(s)
      if(of<=0||os<=0)continue
      if(os<of){const m=Math.sign(s||1)*os;p.x+=cs*m;p.z+=sn*m}else{const m=Math.sign(f||1)*of;p.x+=sn*m;p.z-=cs*m}
      const v=Math.hypot(c.vx,c.vz)+Math.abs(c.speed)
      if(v>5&&!(this.clock<this.safe)){this.safe=this.clock+1.6;this.fall=1.3;this.hurt(v*2.1);this.event('','bump')}
    }
    this.landing=Math.max(0,this.landing-dt)
    if(this.airborne){
      this.lift-=19*dt;this.height+=this.lift*dt
      if(this.height<=0){this.height=0;this.lift=0;this.landing=.2}
    }
  }

  // On foot one stops at the shore, or follows it. True when the water was in the way.
  ashore(o,x,z){
    if(Math.abs(o.base||0)>1||!wet(o.x,o.z)||wet(x,z))return false
    if(!wet(o.x,z))o.z=z;else if(!wet(x,o.z))o.x=x;else{o.x=x;o.z=z}
    return true
  }

  // ——— Population around the player
  roadside(min,max,test){
    const p=this.player
    const near=[...roadsNear(p.x,p.z,max)].filter(test)
    for(let i=0;i<14&&near.length;i++){
      const road=pick(near),s=Math.random()*road.length,dir=road.one?1:Math.random()<.5?1:-1,q=along(road,s,dir)
      const d=dist(q,p)
      if(d>min&&d<max&&beyond(q.x,q.z)<80)return {road,s,dir,...q}
    }
    return null
  }
  // How busy the streets are: moving cars, parked cars, people on foot.
  setDensity(kind,v){
    v=clamp(v,0,3);this.density[kind]=v
    const p=this.player,far=(a,b)=>dist(b,p)-dist(a,p)
    if(kind!=='parked'){
      this.population[kind]=Math.round(USUAL[kind]*v)
      const list=kind==='traffic'?this.traffic:this.peds.filter(n=>!n.officer)
      const out=new Set(list.sort(far).slice(0,Math.max(0,list.length-this.population[kind])))
      this[kind]=this[kind].filter(o=>!out.has(o))
    }
    this.refresh();this.populate(true)
  }
  populate(all=false){
    const p=this.player
    for(let i=all?120+this.population.traffic*2:2;i&&this.traffic.length<this.population.traffic;i--){
      const q=this.roadside(all?25:120,250,r=>r.cls<4||r.cls===4&&Math.random()<.4)
      if(!q||q.road.length<14||this.traffic.some(c=>dist(c,q)<14)||dist(q,p)<25)continue
      const bus=q.road.cls<4&&q.road.width>9&&Math.random()<.09
      const c=Object.assign(this.spawn(q.x,q.z,q.a,bus?4:pick([1,1,2,2,0]),bus?0xf4f4f0:pick(colors)),{road:q.road,s:q.s,dir:q.dir,driven:true,base:roadLevel(q.road,q.x,q.z),cruise:bus?8:q.road.cls<4?9.5+Math.random()*4:7+Math.random()*2})
      c.next=this.nextRoad(c);this.traffic.push(c)
    }
    for(let i=all?160+this.population.peds*3:3;i&&this.peds.length<this.population.peds;i--){
      const q=this.roadside(all?8:45,95,r=>r.cls<4||r.cls===4&&Math.random()<.35)
      if(!q||q.s<trim(q.road,q.dir>0?q.road.a:q.road.b)+1||q.s>q.road.length-trim(q.road,q.dir>0?q.road.b:q.road.a)-1)continue
      const side=Math.random()<.5?1:-1;if(!usable(q.road,q.dir,side))continue
      const o=along(q.road,q.s,q.dir,side*(q.road.width/2+1.25))
      if(!indoors(o.x,o.z)&&!onStreet(o.x,o.z,roadLevel(q.road,o.x,o.z)))this.addPed(o.x,o.z,{road:q.road,s:q.s,dir:q.dir,side,base:roadLevel(q.road,o.x,o.z)})
    }
  }
  addPed(x,z,extra={}){
    const n={base:level(x,z),id:++serial,x,z,a:0,speed:1.1+Math.random()*.7,color:pick(shirts),pants:pick([0x2a2d3a,0x4a5568,0x6b5a45,0x1f2937]),skin:pick([0xf0c8a0,0xd9a27a,0xa86f4a,0x70452e]),hair:pick([0x2a1c14,0x6b4226,0xc9a063,0x3a3a40,0xa8a8a8]),tall:.92+Math.random()*.16,phase:Math.random()*TAU,fall:0,flee:0,...extra}
    this.peds.push(n);return n
  }
  remove(n){const i=this.peds.indexOf(n);if(i>=0)this.peds.splice(i,1)}
  nextRoad(c){
    const n=nodes[c.dir>0?c.road.b:c.road.a]
    const open=n.links.filter(l=>l.road!==c.road&&l.road.cls<5&&!(l.road.one&&l.dir<0)&&!(l.road.length<4&&n.links.length<2))
    if(!open.length)return null
    if(open.length===1)return open[0]
    const from=along(c.road,c.road.length,c.dir).a
    const weigh=l=>{const t=Math.abs(delta(along(l.road,0,l.dir).a,from));return (t<.5?5:t<2.2?1.4:.04)*(5-l.road.cls)}
    let r=Math.random()*open.reduce((s,l)=>s+weigh(l),0)
    return open.find(l=>(r-=weigh(l))<=0)||open[0]
  }
  // Rightward offset of the driving lane, clear of bike lanes and parked cars.
  lane(road,dir=1){
    const p=parking(road),left=-road.width/2+road.l+(p.includes(-1)?BAY:0),right=road.width/2-road.r-(p.includes(1)?BAY:0),mid=(left+right)/2
    return road.one?mid:dir*mid+(right-left)/4
  }
  // Signals run on one city-wide 18 s cycle; north–south and east–west alternate.
  green(a){
    const t=this.clock%18,vertical=Math.abs(Math.cos(a))>.7
    return vertical?t<7.4:t>=9&&t<16.4
  }
  axis(){const t=this.clock%18;return t<7.4?[2,0]:t<9?[1,0]:t<16.4?[0,2]:[0,1]}
  steer(c,dt){
    const {road}=c,left=road.length-c.s,end=nodes[c.dir>0?road.b:road.a],half=specs[c.style].half
    let goal=c.cruise
    if(c.next){const t=Math.abs(delta(along(c.next.road,2,c.next.dir).a,along(road,road.length,c.dir).a));if(left<16)goal=Math.min(goal,Math.max(3.2,goal*(1-t*.55)))}
    const stop=6.5+half
    if(end.signal&&left>stop-3&&left<30&&!this.green(along(road,road.length,c.dir).a))goal=Math.min(goal,Math.max(0,(left-stop)*1.3))
    else if(!end.signal&&end.links.length>2&&road.cls>2&&left<18&&left>6)goal=Math.min(goal,2.6)
    // Yield to whatever stands in the lane ahead.
    const sn=Math.sin(c.a),cs=Math.cos(c.a),block=(o,r)=>{
      if(apart(o,c))return
      const dx=o.x-c.x,dz=o.z-c.z,f=dx*sn-dz*cs
      if(f<half*.4||f>24)return
      if(Math.abs(dx*cs+dz*sn)>1.15+r)return
      goal=Math.min(goal,Math.max(0,(f-half-r-2.6)*1.15))
    }
    for(const o of this.traffic)if(o!==c&&Math.abs(delta(o.a,c.a))<2.3)block(o,.9)
    for(const o of this.loose)block(o,.9)
    if(!this.car){if(!this.height)block(this.walker,.5)}
    for(const n of this.peds)if(!n.fall||n.officer)block(n,.2)
    if(goal<.4&&!end.signal){c.wait=(c.wait||0)+dt;if(c.wait>5)goal=3;if(c.wait>7)c.wait=0}else c.wait=0
    if(c.siren)goal=c.cruise
    c.speed+=clamp(goal-c.speed,-13*dt,4.2*dt);if(c.speed<.02)c.speed=0
    c.s+=c.speed*dt
    if(c.s>=road.length){
      c.s-=road.length
      if(!c.next){c.gone=true;return}
      c.road=c.next.road;c.dir=c.next.dir;c.next=this.nextRoad(c)
    }
    const f=this.ahead(c,half*.62),b=along(c.road,c.s-half*.62,c.dir,this.lane(c.road,c.dir)),k=1-Math.exp(-dt*(3+c.speed*.55))
    c.x+=((f.x+b.x)/2-c.x)*k;c.z+=((f.z+b.z)/2-c.z)*k
    c.base=roadLevel(c.road,c.x,c.z)
    if(c.speed>.3){const a=Math.hypot(f.x-b.x,f.z-b.z)>1?Math.atan2(f.x-b.x,b.z-f.z):b.a;c.a+=delta(a,c.a)*k}
  }
  ahead(c,d){
    const s=c.s+d
    return s>c.road.length&&c.next?along(c.next.road,s-c.road.length,c.next.dir,this.lane(c.next.road,c.next.dir)):along(c.road,s,c.dir,this.lane(c.road,c.dir))
  }
  knock(c){
    // A struck driver stops being on rails and becomes a loose obstacle.
    const i=this.traffic.indexOf(c);if(i>=0)this.traffic.splice(i,1)
    c.road=null;c.speed*=.3;this.loose.push(c)
  }
  stroll(n,dt){
    if(n.fall){
      const t=this.clock-n.fall
      if(n.thrown){n.x+=Math.sin(n.down)*n.thrown*dt*.55;n.z-=Math.cos(n.down)*n.thrown*dt*.55;n.thrown*=Math.exp(-dt*3);const q=pushDisc(n.x,n.z,.4,n.base);if(q){n.x+=q.x;n.z+=q.z}n.base=level(n.x,n.z,n.base)}
      if(t>(n.officer?4.5:3.4)){n.fall=0;n.thrown=0;n.road=null}
      return
    }
    if(n.pause>0){n.pause-=dt;n.still=true;return}
    n.still=false
    const p=this.player,ox=n.x,oz=n.z
    if(n.officer){
      const d=dist(n,p)
      n.a=bearing(n,p);if(d<1.3){n.still=true;return}
      n.x+=Math.sin(n.a)*7.1*dt;n.z-=Math.cos(n.a)*7.1*dt;n.phase+=dt*13
    }else stride(this,n,dt)
    const q=pushDisc(n.x,n.z,.3,n.base);if(q){n.x+=q.x;n.z+=q.z}
    if(n.officer)this.ashore(n,ox,oz)
    n.base=level(n.x,n.z,n.base)
  }
  refresh(){
    // Parked cars, docks and cones close enough to matter.
    const p=this.player
    this.parked=[]
    const near=[...roadsNear(p.x,p.z,125)].filter(r=>r.cls<5)
    for(const slots of [spaces(),...near.map(r=>r.slots??=kerb(r))]){
      for(const s of slots){
        if(s.taken||s.rank>=this.density.parked||Math.abs(s.x-p.x)>150||Math.abs(s.z-p.z)>150)continue
        if(!s.car){
          if([this.walker,...this.loose].some(c=>dist(c,s)<4.4))continue
          s.car=this.spawn(s.x,s.z,s.a,s.style,s.color);s.car.slot=s}
        this.parked.push(s.car)
      }
    }
    this.docks=[]
    for(const b of bixi)if(Math.hypot(b.x-p.x,b.z-p.z)<120){b.bikes??=dock(b);this.docks.push(...b.bikes)}
    this.loose=this.loose.filter(c=>c===this.car||c===this.first&&!(c.sink>3)||dist(c,p)<230)
  }
  placeCones(p,n){
    const r=nearestRoad(p,r=>r.cls<5&&r.length>40),list=[]
    for(let i=0;i<n;i++){
      const s=clamp(r.s+(r.s<r.road.length/2?1:-1)*(9+i*3.2),4,r.road.length-4),q=along(r.road,s,1,(i%2?1:-1)*(1+i%3*.5))
      list.push(cone(q.x,q.z))
    }
    this.cones.push(...list);return list
  }
  objects(dt){
    const p=this.player
    this.cones=this.cones.filter(c=>!c.gone)
    for(const c of this.cones){
      if(c.hit){
        const t=this.clock-c.hit
        if(t<3){c.x+=c.vx*dt;c.z+=c.vz*dt;c.vy-=16*dt;c.y=Math.max(0,c.y+c.vy*dt);if(!c.y){c.vx*=.96;c.vz*=.96;c.vy*=-.35}c.roll+=dt*(c.y?9:Math.hypot(c.vx,c.vz))}
        continue
      }
      if(Math.abs(c.x-p.x)>4||Math.abs(c.z-p.z)>4||!this.car||Math.abs(p.speed)<2.5||Math.abs(p.base)>2||dist(c,p)>2.5)continue
      Object.assign(c,{hit:this.clock||.01,vx:Math.sin(p.a)*p.speed*.9+(Math.random()-.5)*6,vz:-Math.cos(p.a)*p.speed*.9+(Math.random()-.5)*6,vy:3+Math.random()*4})
      this.cash+=5;this.event('','smash')
    }
    for(const b of [...this.bagels]){
      b.age+=dt;b.vy-=9*dt;b.y+=b.vy*dt
      b.x+=Math.sin(b.a)*b.speed*dt;b.z-=Math.cos(b.a)*b.speed*dt
      let gone=b.y<0||b.age>2.5||indoors(b.x,b.z)
      if(!gone)for(const n of this.peds)if(!n.fall&&dist(n,b)<.85&&b.y<2.1&&!apart(n,b)){this.hit(n,b.a);gone=true;break}
      if(!gone)for(const c of [...this.cops,...this.jobs.rivals,...this.traffic]){
        if(dist(c,b)>2.1||b.y>1.9||apart(c,b))continue
        gone=true;this.event('','bump')
        if(c.cop){c.stun=3.2;this.message('En plein pare-brise !')}
        else if(c.target){c.hits++;c.stun=1.6;this.message('Touché ! '+c.hits+' / 4')}
        else if(c.line)c.speed*=.4
        else{this.knock(c);if(this.heat<1)this.wanted(1)}
        break
      }
      if(gone)this.bagels.splice(this.bagels.indexOf(b),1)
    }
    if(!this.metro)treasures.forEach(t=>{
      if(this.found.has(t.id)||Math.abs(t.x-p.x)>3||Math.abs(t.z-p.z)>3)return
      this.found.add(t.id);this.ammo+=3;this.cash+=200
      this.message('Bagel doré '+this.found.size+' / '+treasures.length+'   +200 $','win')
      if(this.found.size===treasures.length){this.cash+=10000;this.message('Tous les bagels dorés !   +10 000 $','win')}
    })
  }
  edge(){
    const p=this.player,o={},d=beyond(p.x,p.z,o)
    if(d<=LIMIT)return
    const k=(LIMIT-.05)/d
    p.x=o.x+(p.x-o.x)*k;p.z=o.z+(p.z-o.z)*k;p.speed*=.4
    if(!(this.clock<this.told)){this.told=this.clock+6;this.message('Rue barrée : la suite de la ville reste à construire','warn')}
  }
  update(dt,k){
    // The street goes on living behind a conversation; its two people are safe.
    if(this.chat){
      const c=this.chat,line=c.lines[c.beat],last=c.beat===c.lines.length-1;c.t+=dt
      c.talking=c.t<reading(line)-.9
      if(!last&&c.t>reading(line)){c.beat++;c.t=0}
      k={};this.safe=this.clock+1.5;this.player.speed=0
    }else this.hear(dt)
    this.clock+=dt;this.cool-=dt
    // A place whose pack broke down lets its visitor out.
    if(this.place?.pack.failed)this.pass(this.place.doors[0])
    this.tell('tick',dt)
    if(!this.sky)this.hour=(this.hour+dt/60)%24
    this.flash=Math.max(0,this.flash-dt*1.6);this.shake=Math.max(0,this.shake-dt*2.6)
    if(this.clock>(this.rest||0))this.health=Math.min(100,this.health+dt*3)
    if(this.car)this.drive(dt,k);else{this.nitro=false;this.boost=clamp(this.boost+dt*.1,0,1);this.walk(dt,k)}
    if(!this.metro)this.edge()
    const p=this.player
    for(const c of this.traffic)this.steer(c,dt)
    this.traffic=this.traffic.filter(c=>!c.gone&&dist(c,p)<290)
    for(const c of this.loose)if(c!==this.car&&(Math.abs(c.vx)+Math.abs(c.vz)>.1||Math.abs(c.spin)>.02||Math.abs(c.speed)>.05||c.sink)){c.speed*=Math.exp(-dt*2);this.roll(c,dt)}
    if(this.loose.some(c=>c!==this.car&&c.sink>3))this.loose=this.loose.filter(c=>c===this.car||!(c.sink>3))
    for(const n of this.peds)this.stroll(n,dt)
    this.peds=this.peds.filter(n=>n.officer?this.cops.includes(n.officer):dist(n,p)<125)
    if(this.heat)this.police(dt)
    this.objects(dt)
    this.jobs.update(dt)
    for(const c of this.jobs.rivals)c.base=level(c.x,c.z,c.base)
    if((this.timers.near-=dt)<=0){this.timers.near=.35;this.refresh();this.populate()}
    if((this.timers.street-=dt)<=0){
      this.timers.street=.3
      const q=nearestRoad(p,r=>r.cls<5&&!!r.name&&fits(r,p),60)
      this.street=this.metro?this.metro.name:this.place?[this.place.name,guard(this.place.pack,()=>this.place.room?.(p.x,p.z))].filter(Boolean).join(' · '):q&&q.d<q.road.width/2+16?q.road.name:nearestRoad(p,()=>true)?.road.cls===5?'Ruelle':q?.road.name||quartierAt(p).nom
    }
    if((this.timers.zone=(this.timers.zone||0)-dt)<=0){
      this.timers.zone=1
      const q=quartierAt(p);if(q!==this.quartier){if(this.quartier)this.message(q.nom,'gate');this.quartier=q;this.tell('quartier',q.id)}
    }
    if((this.timers.path-=dt)<=0){
      this.timers.path=1.1
      this.path=this.target?route(this.metro?{x:p.x,z:p.z}:p,this.target):null
      if(this.destination&&!this.destination.mission&&!this.metro&&!this.jobs.active&&!this.jobs.taxi&&dist(p,this.destination)<14){this.setDestination(null);this.message('Destination atteinte','gate')}
    }
  }
}
const USUAL={traffic:40,peds:46}
const cone=(x,z)=>({x,z,y:0,vx:0,vz:0,vy:0,roll:0,hit:0})
const lines=['T’as-tu vu le prix des loyers ?','Le 1er juillet, je déménage en BIXI.','Attention, y’a du nettoyage de rue à 9 h.','C’est-tu toi qui roules de même ?','La terrasse ouvre dès qu’y fait 4 degrés.','J’attends l’autobus 30 depuis hier.','Mon escalier est plus croche que le tien.','Le meilleur bagel ? On s’est séparés là-dessus.','Y’ont encore creusé devant chez nous.','Stationner ici, c’est un sport extrême.']
// Sides where cars may park: bike lanes come first, then one lane of traffic.
const BAY=2.24
export function parking(r){return r.park??=sides(r).filter(side=>!twin(r,side))}
function sides(r){
  if(r.median||!r.one&&r.width<8)return []
  if(!r.l&&!r.r)return r.width>=(r.one?8.4:8.6)?[-1,1]:[1]
  const free=r.width-r.l-r.r
  return r.one?free>=8.4?[-1,1]:free>=5.3?[r.r>r.l?-1:1]:[]:free>=10?[-1,1]:[]
}
// Is the other carriageway of the same street on that side? Nobody parks
// against the median, in the middle of the street.
function twin(r,side){
  if(!r.name)return false
  let n=0
  for(const f of [.25,.4,.5,.6,.75]){
    const at=e=>along(r,r.length*f,1,side*(r.width/2+e))
    for(let e=-2;e<14;e++){const q=at(e);if(onRoad(q,o=>o!==r&&o.name===r.name)){n++;break}}
  }
  return n>2
}
const onRoad=(q,test,pad=0)=>[...roadsNear(q.x,q.z,16)].some(o=>o.cls<5&&test(o)&&nearestOn(o,q)<o.width/2+pad)
function kerb(r){
  // Deterministic kerbside parking, leaving junctions and fire lanes clear.
  const list=[],random=generator(r.seed)
  if(r.length<30)return list
  const deep=passOf(r)
  for(const side of parking(r))for(let s=11;s<r.length-11;s+=6.1){
    // Full at the top of the slider; an ordinary day leaves gaps.
    const rank=random()/(r.cls===4?.7:.52)
    const q=along(r,s,1,side*(r.width/2-(side>0?r.r:r.l)-BAY/2))
    if(noParking(q.x,q.z)||forecourt(q.x,q.z))continue
    // Nor on another street that runs into this one at an angle.
    if([-2,2].some(e=>onRoad({x:q.x+Math.sin(q.a)*e,z:q.z-Math.cos(q.a)*e},o=>o!==r&&![o.a,o.b].some(n=>n===r.a||n===r.b),.3)))continue
    if(deep&&Math.abs(roadLevel(r,q.x,q.z))>.05)continue
    list.push({rank,x:q.x,z:q.z,a:q.a+(side<0&&!r.one?Math.PI:0),style:[1,1,2,2,1,0][Math.floor(random()*6)],color:colors[Math.floor(random()*colors.length)]})
  }
  return list
}
function dock(b){
  const q=nearestRoad(b)
  const a=q?q.a:0,n=b.n||6,mid=(n-1)/2
  return Array.from({length:n},(_,i)=>({x:b.x+Math.sin(a)*(i-mid)*.85,z:b.z-Math.cos(a)*(i-mid)*.85,a:a+Math.PI/2,style:5,color:0xd5372b,dock:b,speed:0}))
}
function worksites(){
  // So many per district, drawn from its own streets: adding one moves nothing.
  const list=[]
  for(const q of quartiers){
    const own=roads.filter(r=>r.q===q&&!r.fringe&&r.cls<5),random=generator(514+own.length),most=Math.round(own.length/22)
    for(let i=0,n=0;i<3000&&n<most;i++){
      const r=own[Math.floor(random()*own.length)]
      if(r.length<60||r.width<7||passOf(r))continue
      const s=r.length/2-8,side=random()<.5?1:-1
      if(list.some(o=>Math.hypot(o.x-r.p[0].x,o.z-r.p[0].z)<130))continue
      const cones=Array.from({length:7},(_,k)=>{const q=along(r,s+k*2.7,1,side*(r.width/2-2.3-(k===0||k===6?-1:0)));return cone(q.x,q.z)})
      const c=along(r,s+8,1,side*(r.width/2-1));list.push({x:c.x,z:c.z,a:c.a,cones});n++
    }
  }
  return list
}
export {monument,heads}

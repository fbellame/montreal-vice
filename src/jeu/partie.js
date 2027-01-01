// Where a game was left, and how to take it up again: the place, the car, the
// mission under way. Plain data, kept with the rest of the progress.
import {beyond,dist,indoors,LIMIT,pushDisc} from './city.js'
import {Metro,entrances,stations} from './metro.js'
import {specs} from './game.js'

const cm=v=>Math.round(v*100)/100
const pose=o=>({x:cm(o.x),z:cm(o.z),a:cm(o.a),base:cm(o.base||0)})
const closest=(list,p,at)=>list.reduce((a,b)=>!a||dist(at(b),p)<dist(at(a),p)?b:a,null)

export function snapshot(g){
  const c=g.car,m=g.metro,j=g.jobs,o={rue:g.street,vie:Math.round(g.health)}
  if(m){
    // Back at a door of the station one is in, or the train is nearest to.
    const t=m.ride,st=t?closest(t.line.stations,g.walker,s=>s.mid):m.station,e=closest(entrances.filter(e=>e.st.name===st.name),g.walker,e=>e.in)
    Object.assign(o,{mode:'metro',station:st.name,porte:e.name,...pose(e.out)})
  }else if(g.place)Object.assign(o,{mode:'pied',...pose({base:0,...closest(g.place.doors,g.walker,d=>d.in).out})})
  else if(!c)Object.assign(o,{mode:'pied',...pose(g.walker)})
  else if(c.dead||c.sink)Object.assign(o,{mode:'rue',...pose(c)})
  else Object.assign(o,{mode:'char',...pose(c),char:c===g.first?null:{style:c.style,color:c.color,vie:Math.round(c.health)}})
  if(!g.first.sink&&!g.first.dead)o.vortex={...pose(g.first),vie:Math.round(g.first.health)}
  if(j.active)o.mission={id:j.active.id,etape:j.step,temps:Math.round(j.time)}
  return o
}
const number=(v,max=1e5)=>Number.isFinite(v)&&Math.abs(v)<=max
const posed=o=>!!o&&[o.x,o.z,o.a,o.base].every(v=>number(v))&&beyond(o.x,o.z)<=LIMIT
// What was read from the browser, if it still makes sense.
export const usable=o=>posed(o)?o:null

export function restore(g,o){
  g.begin(o)
  const first=g.first,put=(c,q)=>Object.assign(c,{x:q.x,z:q.z,a:q.a,base:q.base,speed:0,drift:0})
  if(number(o.vie,100))g.health=Math.max(30,o.vie)
  const e=o.mode==='metro'&&entrances.find(e=>e.st.name===o.station&&e.name===o.porte)
  const other=o.mode==='char'&&o.char&&specs[o.char.style]&&number(o.char.color,0xffffff)
  if(e||other||o.mode==='pied'&&!indoors(o.x,o.z)&&!pushDisc(o.x,o.z,.3,o.base)){
    // The Vortex waits where it was parked, unless begin() had to find it a street.
    if(posed(o.vortex))put(first,o.vortex)
    if(other){
      const c=put(g.spawn(0,0,0,o.char.style,o.char.color),o);c.mine=true;c.health=number(o.char.vie,100)?Math.max(20,o.char.vie):100
      g.loose.push(c);g.car=c
    }else{
      g.car=null;Object.assign(g.walker,e?{...e.in,base:0}:{x:o.x,z:o.z,a:o.a,base:o.base},{speed:0,drift:0})
      if(e)g.metro=new Metro(e,g)
    }
  }else if(o.mode==='char'&&!o.char)put(first,o)
  if(number(o.vortex?.vie,100))first.health=Math.max(20,o.vortex.vie)
  g.traffic=[];g.peds=[];g.refresh()
  // A car taken from the kerb and hardly moved: its place is not filled again.
  for(const c of g.parked.filter(c=>g.loose.some(l=>dist(l,c)<4.6))){if(c.slot)c.slot.taken=true;g.parked.splice(g.parked.indexOf(c),1)}
  g.populate(true);g.timers.street=g.timers.path=0
  if(o.mission)g.jobs.resume(o.mission)
}

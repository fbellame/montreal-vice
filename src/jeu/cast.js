// The people who hand out missions: where they stand, what they look like, how
// their words are cut into subtitles, and where to film them from.
import {dist,bearing,clearance,pushDisc,indoors,ready,generator} from './city.js'
import {onStreet} from './sidewalks.js'

const SKIN=['#f0c9a4','#d9a379','#b97a52','#8a5636','#5f3a26'],HAIR=['#2a1c16','#5b3620','#a8622c','#d8b15e','#b9b4ac','#17161a']
const TOP=['#2f6f73','#a8452f','#51608f','#d09a35','#6d4a6b','#3f6b46'],BOTTOM=['#26314a','#3a332e','#5a4a3a','#2b2b30']
export const cuts=['court','long','chignon','chauve'],extras=['lunettes','moustache','barbe','casquette','tuque','tablier','dossard','foulard']
const KEYS={peau:'colour',cheveux:'colour',haut:'colour',bas:'colour',accent:'colour',coiffure:cuts,avec:extras}
// "allure" in missions.json. What is left out is drawn from the name, so that a
// contact looks the same in every mission.
export function look(name,given={}){
  for(const [k,v] of Object.entries(given)){
    const rule=KEYS[k];if(!rule)throw Error('allure : « '+k+' » n’existe pas')
    if(rule==='colour'?!/^#[0-9a-f]{6}$/i.test(v):![v].flat().every(o=>rule.includes(o)))throw Error('allure : « '+k+' » accepte '+(rule==='colour'?'une couleur comme #a8452f':rule.join(', ')))
  }
  const r=generator([...name].reduce((h,c)=>h*31+c.codePointAt(0)>>>0,7)||1),pick=l=>l[Math.floor(r()*l.length)]
  const base={peau:pick(SKIN),cheveux:pick(HAIR),haut:pick(TOP),bas:pick(BOTTOM),accent:pick(TOP),coiffure:pick(cuts.slice(0,3)),avec:r()<.4?[pick(extras.slice(0,1))]:[]}
  return {...base,...given,avec:[given.avec??base.avec].flat()}
}

// One subtitle at a time: whole sentences, the shortest ones kept together.
export function beats(text){
  const out=[]
  for(const s of text.split(/(?<=[.!?…])\s+(?=[^a-zà-ÿ])/)){
    if(out.length&&out.at(-1).length+s.length<46)out[out.length-1]+=' '+s
    else out.push(s)
  }
  return out
}
export const reading=text=>1.3+text.length*.055

// A free spot on the sidewalk by the corner, facing the street; ahead of a
// player who is already there.
const spots=new Map()
export function spot(m,p,cars=[]){
  if(spots.has(m.id))return spots.get(m.id)
  if(!ready(m.place))return null
  let best=null
  const there=p&&dist(p,m.place)<40
  for(let r=4;r<=(there?26:14);r+=1)for(let i=0;i<24;i++){
    const a=i*Math.PI/12,q={x:m.place.x+Math.sin(a)*r,z:m.place.z-Math.cos(a)*r}
    if(indoors(q.x,q.z)||onStreet(q.x,q.z,0,.5)||pushDisc(q.x,q.z,.45))continue
    q.a=bearing(q,m.place)
    const v=r+(there?(1-Math.cos(bearing(p,q)-p.a))*34+(dist(p,q)<6?9:0):0)+(cars.some(c=>dist(c,q)<3.2)?5:0)+(clearance(q.x,q.z,Math.sin(q.a),-Math.cos(q.a),5)<4.5?9:0)
    if(!best||v<best.v)best={...q,v}
  }
  best??={x:m.place.x,z:m.place.z,a:0};spots.set(m.id,best);return best
}
// The clearest angle to film someone from: no wall, trunk or car in between.
export function angle(q,cars,reach=3.1){
  let best=null
  for(const off of [.3,-.3,.65,-.65,1,-1,0,1.4,-1.4]){
    const a=q.a+off,sn=Math.sin(a),cs=-Math.cos(a),at=k=>({x:q.x+sn*k,z:q.z+cs*k})
    const v=Math.abs(off)+(clearance(q.x,q.z,sn,cs,reach+.6)<reach+.3?6:0)+(pushDisc(at(reach).x,at(reach).z,.3)?4:0)+(cars.some(c=>dist(c,at(reach))<3||dist(c,at(1.4))<2.4)?5:0)
    if(!best||v<best.v)best={a,v}
  }
  return best.a
}

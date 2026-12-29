// Turn-by-turn guidance along a route: what is left of it, and the next turn.
import {bearing,delta,dist,nearestRoad} from './city.js'

// The route from where the player is: points, distance at each, and its length.
export function ahead(path,p){
  if(!path||path.length<2)return null
  let best=null
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],l2=(b.x-a.x)**2+(b.z-a.z)**2,t=l2?Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/l2)):0
    const q={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},d=dist(p,q);if(!best||d<best.d-.01)best={d,i,q}
  }
  const points=[best.q],at=[0]
  for(const q of path.slice(best.i)){const l=dist(points.at(-1),q);if(l<.05)continue;at.push(at.at(-1)+l);points.push(q)}
  return {points,at,total:at.at(-1)+best.d,length:at.at(-1)}
}
export function sampler(line){
  let i=1
  // Meant for growing distances; starts over when asked to go back.
  return s=>{
    s=Math.max(0,Math.min(line.length,s));if(line.at[i-1]>s)i=1
    while(i<line.at.length-1&&line.at[i]<s)i++
    const a=line.points[i-1],b=line.points[i]||a,l=line.at[i]-line.at[i-1]||1,k=(s-line.at[i-1])/l
    return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,a:Math.atan2(b.x-a.x,a.z-b.z)}
  }
}
const nameAt=q=>nearestRoad(q,r=>r.cls<6)?.road.name||''
// {type:'gauche'|'droite'|'demi-tour'|'arrivee', d, name, total}
export function maneuver(path,p){
  const line=ahead(path,p);if(!line)return null
  const {length,total}=line,at=sampler(line),head=(s,n)=>bearing(at(s),at(s+n))
  if(length>30&&Math.abs(delta(head(5,14),p.a))>2.1)return {type:'demi-tour',d:0,name:nameAt(at(20)),total}
  // Not facing the route yet: at a corner, or about to set off sideways.
  const off=length>12?delta(head(5,7),p.a):0
  if(Math.abs(off)>.75)return {type:off<0?'gauche':'droite',d:0,name:nameAt(at(18)),total}
  const bend=s=>delta(head(s+3,9),head(Math.max(0,s-12),9))
  for(let s=6;s<length-10;s+=3){
    let turn=bend(s);if(Math.abs(turn)<.6)continue
    // The sharpest spot of this bend is the corner itself.
    let peak=s;for(let k=s+3;k<Math.min(s+18,length-10);k+=3){const v=bend(k);if(Math.abs(v)>Math.abs(turn)){turn=v;peak=k}}
    const name=nameAt(at(peak+18)),before=nameAt(at(Math.max(0,peak-18)))
    if(name===before&&Math.abs(turn)<1.05){s=peak+12;continue} // the street itself bends
    return {type:turn<0?'gauche':'droite',d:peak,name,total}
  }
  return {type:'arrivee',d:total,name:'',total}
}
export const metres=d=>d>=950?(d/1000).toFixed(1).replace('.',',')+' km':d<30?Math.round(d)+' m':Math.round(d/10)*10+' m'

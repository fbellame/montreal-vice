// What is left of a route, and points along it.
import {dist} from './city.js'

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
export const metres=d=>d>=950?(d/1000).toFixed(1).replace('.',',')+' km':d<30?Math.round(d)+' m':Math.round(d/10)*10+' m'

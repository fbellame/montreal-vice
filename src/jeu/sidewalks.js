// How people get about on foot: along sidewalks, round corners without
// stepping off, and across a street only when it is their turn or it is clear.
// The busier the street, the rarer the crossing.
import {nodes,along,roadsNear,nearestOn,indoors,dist,clamp,delta} from './city.js'
import {roadLevel,fits} from './levels.js'
import {trim} from './cycling.js'

const OFF=1.25,TAU=Math.PI*2
// Willingness to cross, by class: primary, secondary, tertiary, local street.
const WILL=[0,.12,.35,.65,.95]
export const onStreet=(x,z,base=0,pad=0)=>{
  for(const r of roadsNear(x,z,14))if(r.cls<5&&nearestOn(r,{x,z})<r.width/2+pad&&Math.abs(roadLevel(r,x,z)-base)<2.6)return true
  return false
}
export const walkway=(road,s,dir,side)=>along(road,s,dir,side*(road.width/2+OFF))
// Is there really a sidewalk on that side? Not between two carriageways.
// side is 1 on the right of someone walking in direction dir.
const known=new Map()
export function usable(road,dir,side){
  const key=road.id*2+(dir*side>0?1:0)
  if(known.has(key))return known.get(key)
  const a=Math.min(road.length*.4,trim(road,road.a)+1.5),b=road.length-Math.min(road.length*.4,trim(road,road.b)+1.5)
  let good=0,n=0
  for(let s=a;s<=b+.01;s+=Math.max(.5,Math.min(4,(b-a)/3))){const q=walkway(road,s,1,dir*side);n++;if(!indoors(q.x,q.z)&&!onStreet(q.x,q.z,roadLevel(road,q.x,q.z)))good++}
  const ok=n>0&&good/n>.85;known.set(key,ok);return ok
}
// What comes round the corner at the end of a sidewalk, without crossing anything.
const corners=new Map()
export function corner(road,dir,side){
  const key=road.id*4+(dir>0?2:0)+(side>0?1:0)
  if(corners.has(key))return corners.get(key)
  const node=nodes[dir>0?road.b:road.a],L=road.length,reach=Math.min(8,L)
  const chord=(r,s,t,d)=>{const a=along(r,s,d),b=along(r,t,d);return Math.atan2(b.x-a.x,a.z-b.z)}
  const h=chord(road,L-reach,L,dir),back=h+Math.PI
  let best=null,least=Infinity
  for(const l of node.links){
    if(l.road===road||l.road.cls>4)continue
    const a=chord(l.road,0,Math.min(8,l.road.length),l.dir),t=((side*(back-a))%TAU+TAU)%TAU
    if(t<least){least=t;best={road:l.road,dir:l.dir,side,a}}
  }
  let turn=null
  if(best&&usable(best.road,best.dir,side)){
    const p=walkway(road,L,dir,side),q=walkway(best.road,0,best.dir,side),x1=Math.sin(h),z1=-Math.cos(h),x2=Math.sin(best.a),z2=-Math.cos(best.a),det=x1*z2-z1*x2
    const u=((q.x-p.x)*z2-(q.z-p.z)*x2)/det,v=((q.x-p.x)*z1-(q.z-p.z)*x1)/det
    turn=Math.abs(det)<.35||Math.abs(u)>24||Math.abs(v)>24?{...best,at:L,s:0,x:(p.x+q.x)/2,z:(p.z+q.z)/2}:{...best,at:clamp(L+u,0,L),s:clamp(v,0,best.road.length),x:p.x+x1*u,z:p.z+z1*u}
    if(onStreet(turn.x,turn.z,roadLevel(road,node.x,node.z),-.1)||indoors(turn.x,turn.z))turn=null
  }
  corners.set(key,turn);return turn
}
// The sidewalk straight across, over both carriageways of a boulevard if need be.
export function across(road,s,dir,side){
  const p=walkway(road,s,dir,side),vx=-side*Math.cos(p.a),vz=-side*Math.sin(p.a),base=roadLevel(road,p.x,p.z)
  if(Math.abs(base)>.3)return null
  for(let d=road.width+1.5,verge=0;d<27;d+=.5){
    const x=p.x+vx*d,z=p.z+vz*d
    if(onStreet(x,z,base)){verge=0;continue}
    for(const r of roadsNear(x,z,16)){
      if(r.cls>4||r!==road&&r.name!==road.name)continue
      const q=project(r,x,z),off=Math.hypot(x-q.x,z-q.z)
      if(q.s<.5||q.s>r.length-.5||Math.abs(off-r.width/2-OFF)>.6)continue
      const forward=Math.cos(q.a-p.a);if(Math.abs(forward)<.9)continue
      const way=forward>0?1:-1
      if((x-q.x)*vx+(z-q.z)*vz<0||!usable(r,way,-side))continue
      const at=way>0?q.s:r.length-q.s,e=walkway(r,at,way,-side)
      return {road:r,s:at,dir:way,side:-side,x:e.x,z:e.z,length:dist(p,e),a:p.a,cls:Math.min(r.cls,road.cls)}
    }
    if((verge+=.5)>7)return null
  }
  return null
}
function project(r,x,z){
  let best=null,d=Infinity
  for(let i=1;i<r.p.length;i++){
    const a=r.p[i-1],b=r.p[i],l=r.at[i]-r.at[i-1]||1e-6,t=clamp(((x-a.x)*(b.x-a.x)+(z-a.z)*(b.z-a.z))/(l*l),0,1)
    const px=a.x+(b.x-a.x)*t,pz=a.z+(b.z-a.z)*t,e=Math.hypot(x-px,z-pz);if(e<d){d=e;best={x:px,z:pz,s:r.at[i-1]+t*l,a:Math.atan2(b.x-a.x,a.z-b.z)}}
  }
  return best
}
// Closest place to stand on a sidewalk.
export function shelter(p){
  let best=null,d=Infinity
  for(const span of [30,90]){
    for(const r of roadsNear(p.x,p.z,span)){
      if(r.cls>4||r.length<4||!fits(r,p))continue
      const q=project(r,p.x,p.z),s=clamp(q.s,Math.min(r.length/2,trim(r,r.a)),r.length-Math.min(r.length/2,trim(r,r.b)))
      for(const side of [-1,1]){
        const w=walkway(r,s,1,side),e=dist(w,p)
        if(e<d&&usable(r,1,side)&&!indoors(w.x,w.z)&&!onStreet(w.x,w.z,p.base||0)){d=e;best={road:r,s,dir:1,side,x:w.x,z:w.z}}
      }
    }
    if(best)return best
  }
  return best
}
const pace=c=>Math.max(1.5,c.length/9)
// Lights where there are some; otherwise a gap long enough in the traffic.
function clear(g,n){
  const c=n.wait,T=c.length/pace(c)
  if(c.signal){
    const t=g.clock%18,up=Math.abs(Math.cos(c.a))>.7,from=up?8:17,now=up||t>=9?t:t+18
    if(now<from||now+T>from+10.2)return false
  }
  const mx=(n.x+c.x)/2,mz=(n.z+c.z)/2
  for(const o of c.signal?(g.car?[g.car]:[]):[...g.traffic,...g.cops,...g.jobs.rivals,...(g.car?[g.car]:[])]){
    const dx=mx-o.x,dz=mz-o.z;if(Math.abs(dx)>90||Math.abs(dz)>90)continue
    const sn=Math.sin(o.a),cs=Math.cos(o.a),f=dx*sn-dz*cs,w=Math.abs(dx*cs+dz*sn)
    if(w<c.length/2+1.5&&f>-4&&f<Math.max(0,o.speed)*(T+1)+7)return false
  }
  return true
}
const about=n=>{n.dir=-n.dir;n.side=-n.side;n.s=n.road.length-n.s;n.start=n.end=null}
// Think about crossing here. `turnBack` heads for the junction just left.
function consider(n,will,turnBack=false){
  const c=across(n.road,n.s,n.dir,n.side);if(!c)return
  const node=nodes[(turnBack?n.dir<0:n.dir>0)?n.road.b:n.road.a],signal=node.signal&&dist(node,n)<26
  let p=will*WILL[c.cls]
  // Nobody runs across a main street where there are no lights.
  if(!signal&&c.cls<3)p*=c.cls===1?0:.25
  if(Math.random()<p)n.wait={...c,signal,back:turnBack,since:0}
}
// One step for someone on foot who is neither down nor a police officer.
export function stride(g,n,dt){
  const flee=n.flee>0,speed=flee?5.6:n.speed
  n.flee=Math.max(0,n.flee-dt);n.still=false
  if(!n.road){
    // In the wrong place, for instance out of a car: head straight for the sidewalk.
    const q=shelter(n);if(!q){n.still=true;return}
    Object.assign(n,{road:q.road,s:q.s,dir:q.dir,side:q.side,start:null,end:null,wait:null,way:{x:q.x,z:q.z},over:true,hurry:true})
  }
  if(flee&&!n.fled){
    n.wait=null
    // Run along the sidewalk, away from trouble.
    const q=walkway(n.road,n.s,n.dir,n.side);if((g.player.x-n.x)*Math.sin(q.a)-(g.player.z-n.z)*Math.cos(q.a)>0&&!n.way)about(n)
  }
  n.fled=flee
  const go=(x,z,v)=>{const dx=x-n.x,dz=z-n.z,d=Math.hypot(dx,dz),k=Math.min(d,v*dt);if(d>.01){n.x+=dx/d*k;n.z+=dz/d*k}if(d>.02)n.a+=delta(Math.atan2(dx,-dz),n.a)*Math.min(1,dt*7);n.phase+=dt*v*(flee?2.2:4.3);return d-k}
  if(n.way){
    const v=Math.max(speed,n.over?n.hurry?3.2:n.way.v||1.5:0),left=go(n.way.x,n.way.z,v)
    n.way.t=(n.way.t||0)+dt
    if(left<.05||n.way.t>25){n.way=null;n.over=n.hurry=false}
    return
  }
  if(n.wait){
    const c=n.wait;n.still=true;c.since+=dt;n.a+=delta(Math.atan2(c.x-n.x,n.z-c.z),n.a)*Math.min(1,dt*5)
    if(c.since>24){n.wait=null;return}
    if(!clear(g,n))return
    Object.assign(n,{road:c.road,s:c.s,dir:c.dir,side:c.side,wait:null,way:{x:c.x,z:c.z,v:pace(c)},over:true})
    n.crossed=true;if(c.back)about(n);n.start=-1;n.end=null;return
  }
  const L=n.road.length
  if(n.start==null)n.start=trim(n.road,n.dir>0?n.road.a:n.road.b)+1.4
  if(n.end==null){n.turn=corner(n.road,n.dir,n.side);n.end=L-trim(n.road,n.dir>0?n.road.b:n.road.a)-1.4}
  const was=n.s;n.s+=speed*dt
  if(!flee&&!n.crossed){
    const passed=s=>was<s&&n.s>=s
    if(n.start>0&&n.start<n.end&&passed(n.start))consider(n,.5,true)
    else if(passed(n.end))consider(n,.35)
    // Between junctions, only quiet streets.
    else if(n.road.cls===4&&n.s>n.start+8&&n.s<n.end-8&&Math.random()<dt*.012)consider(n,1)
    if(n.wait)return
  }
  if(n.s>=(n.turn?n.turn.at:Math.max(L*.5,n.end))){
    const t=n.turn;n.crossed=false
    if(!t){about(n);n.start=-1;return}
    Object.assign(n,{road:t.road,dir:t.dir,side:t.side,s:t.s,start:null,end:null,way:{x:t.x,z:t.z},over:false});return
  }
  const q=walkway(n.road,n.s,n.dir,n.side),lag=Math.hypot(q.x-n.x,q.z-n.z)
  go(q.x,q.z,speed+Math.min(1.2,lag*.4))
}

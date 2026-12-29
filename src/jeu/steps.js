// The kinds of steps a mission is made of. Each says what starts it, what ends
// it, where it points and what it asks for; `job` is the Jobs of missions.js.
// Packs add their own through api.step (see api.js).
import {route,dist} from './city.js'

const legs=points=>points.slice(1).reduce((r,p,i)=>[...r,...route(points[i],p).slice(r.length?1:0)],[])
export const steps={
  go:{
    target:(s)=>s.at,
    update(s,dt,job){
      const g=job.game,p=g.player
      if(!(dist(p,s.at)<(s.foot?4:8)&&(s.foot?!g.car:Math.abs(p.speed)<60)))return
      if(s.ammo)g.ammo+=s.ammo
      if(s.heat)g.wanted(s.heat)
      job.advance()
    }
  },
  escape:{
    begin(s,job){job.time=0;job.game.wanted(s.heat-job.game.heat)},
    update(s,dt,job){if(!job.game.heat)job.advance()}
  },
  cones:{
    begin(s,job){job.cones=s.sites.flatMap(p=>job.game.placeCones(p,6))},
    target(s,job){
      let best=null
      for(const c of job.cones)if(!c.hit&&(!best||dist(c,job.game.player)<dist(best,job.game.player)))best=c
      return best
    },
    text:(s,job)=>s.text+' · '+job.cones.filter(c=>c.hit).length+' / '+job.cones.length,
    update(s,dt,job){if(job.cones.every(c=>c.hit)){job.time=0;job.advance()}}
  },
  chase:{
    begin(s,job){
      const r=runner(legs(s.path),[],1.5,2,s.color,19)
      Object.assign(r,{target:true,hits:0,s:Math.min(35,r.line.total)});job.rivals=[r]
    },
    target:(s,job)=>job.rivals[0],
    text:(s,job)=>s.text+' · '+job.rivals[0].hits+' / '+s.hits,
    update(s,dt,job){
      const g=job.game,r=job.rivals[0]
      if(r.hits>=s.hits){job.rivals=[];g.loose.push(Object.assign(g.spawn(r.x,r.z,r.a,2,r.color),{health:20}));job.advance()}
      else if(dist(g.player,r)>330)job.finish(false,s.lost)
    }
  },
  race:{
    begin(s,job){
      const g=job.game,line=legs([job.active.place,...s.path])
      job.rivals=[[-1.7,0,0x1d9bd8,14.6],[1.7,1,0x8fce3f,13.9]].map(v=>runner(line,s.path,...v))
      const car=g.car||g.summon();g.car=car
      const pose=sample(job.rivals[0],0)
      Object.assign(car,{x:pose.x-Math.sin(pose.a)*6,z:pose.z+Math.cos(pose.a)*6,a:pose.a,speed:0,drift:0})
      job.hold=3
    },
    target:(s,job)=>s.path[job.progress],
    text:(s,job)=>'Porte '+(job.progress+1)+' sur '+s.path.length+' · position '+job.position+' / 3',
    update(s,dt,job){
      if(dist(job.game.player,s.path[job.progress])>=10)return
      job.game.event('','gate')
      if(++job.progress<s.path.length)return
      const place=1+job.rivals.filter(r=>r.s>=r.line.total).length
      job.progress--
      job.finish(place===1,'Tu finis '+place+'e. Coupe mieux tes virages et garde du turbo.')
    }
  }
}
function runner(points,gates,lane,style,color,pace){
  const at=[0]
  for(let i=1;i<points.length;i++)at.push(at[i-1]+dist(points[i],points[i-1]))
  const line={points,at,total:at.at(-1)}
  const r={line,lane,style,color,pace,s:0,speed:0,drift:0,health:100}
  // Where each checkpoint falls on the line, in order.
  line.gates=[];let from=0
  for(const g of gates){
    let best=from,d=Infinity
    for(let i=from;i<points.length;i++){const e=dist(points[i],g);if(e<d-.01){d=e;best=i}if(d<1&&e>40)break}
    line.gates.push(at[best]);from=best
  }
  return Object.assign(r,sample(r,0))
}
export function sample(r,s){
  const {points,at,total}=r.line
  s=Math.max(0,Math.min(total,s))
  let lo=1,hi=at.length-1
  while(lo<hi){const m=(lo+hi)>>1;if(at[m]<s)lo=m+1;else hi=m}
  const a=points[lo-1],b=points[lo],l=at[lo]-at[lo-1]||1,k=(s-at[lo-1])/l,dx=(b.x-a.x)/l,dz=(b.z-a.z)/l
  return {x:a.x+(b.x-a.x)*k-dz*r.lane,z:a.z+(b.z-a.z)*k+dx*r.lane,a:Math.atan2(dx,-dz)}
}

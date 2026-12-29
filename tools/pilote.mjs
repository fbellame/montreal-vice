// A simple driver: follow the GPS, brake for bends. Used to prove that every
// mission can actually be finished, and within its time limit.
import {bearing,delta,dist,route} from '../src/jeu/city.js'
import {Game} from '../src/jeu/game.js'
export const idle={up:false,down:false,left:false,right:false,brake:false,turbo:false}
export function pilot(g){
  const p=g.player,k={...idle}
  if(g.jobs.hold>0)return k
  const t=g.target;if(!t)return k
  const line=route(p,t).slice(1);let s=0,aim=line.at(-1)||t,q=p
  const reach=7+Math.abs(p.speed)*.42
  for(const o of line){s+=dist(q,o);q=o;if(s>reach){aim=o;const over=s-reach,b=o,i=line.indexOf(o),a=i?line[i-1]:p,l=dist(a,b)||1;aim={x:b.x-(b.x-a.x)*over/l,z:b.z-(b.z-a.z)*over/l};break}}
  const off=delta(bearing(p,aim),p.a),d=dist(p,t)
  k.left=off<-.05;k.right=off>.05
  if(!g.car){k.up=Math.abs(off)<1;k.turbo=true;return k}
  const last=g.jobs.taxi||g.jobs.current?.foot,limit=Math.abs(off)>.5?8:Math.abs(off)>.2?14:last&&d<30?Math.max(0,d*.45-2):g.jobs.current?.type==='chase'?31:26
  k.up=p.speed<limit;k.down=p.speed>limit+2
  const stuck=p.moved<.8&&!(last&&d<7)?(g.jam=(g.jam||0)+1):(g.jam=0);if(stuck>90)g.back=50
  if(g.back>0){g.back--;k.up=false;k.down=true;[k.left,k.right]=[k.right,k.left]}
  return k
}
// Plays a mission through. With `free`, time never runs out and `clocks` tells
// how long each one really took: {clock,used}.
export function play(m,{before=[],free=false,limit=420}={}){
  const g=new Game();g.population={traffic:14,peds:8}
  g.begin(m.place);g.jobs.done=before;g.jobs.begin(m)
  const clocks=[],FAR=1e6;let open=null,step=0,keys=idle,t=0
  const stop=()=>{if(open)open.used=t-open.from;open=null}
  for(;t<limit&&g.jobs.active;t+=1/60){
    if(free&&g.jobs.time>0&&g.jobs.time<FAR/2){stop();clocks.push(open={clock:g.jobs.time,from:t,step:g.jobs.step});g.jobs.time+=FAR}
    if(open&&!g.jobs.time)stop()
    const s=g.jobs.current
    // The escape itself is tested elsewhere; here we only check the job's flow.
    if(g.heat)g.clearHeat()
    if(g.car&&g.car.health<60)g.car.health=100
    g.health=100
    if(s.foot&&g.car&&dist(g.player,s.at)<9&&Math.abs(g.car.speed)<8)g.leave()
    // A pack's own kind of step: go there, get out and stand still.
    const there=s.type.includes('/')&&g.target&&dist(g.player,g.target)<7
    if(there&&g.car&&Math.abs(g.car.speed)<8)g.leave()
    if(!s.foot&&!there&&!g.car){g.car=g.summon()}
    if(s.type==='chase'&&dist(g.player,g.target)<30&&step%90===0)g.fire()
    if(step++%5===0)keys=there?{...idle,brake:!!g.car}:pilot(g)
    g.update(1/60,keys)
  }
  stop()
  return {game:g,clocks,seconds:t}
}

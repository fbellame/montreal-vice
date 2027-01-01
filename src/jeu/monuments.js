// The landmarks in the game: what stops a walker around them, the doors, and
// the great rooms one can visit. Shapes and light are in monuments-view.js.
import mesures from './monuments-plans.js'
import {list,landmark,add,replaces,oratory,STAIRS,TERRACE,hill} from './monuments-liste.js'
import {clamp,cross,generator,lamps,monument,onArrival,poles,posts,prune,quartierAt,roadsNear,nearestOn,trees,walls,dist} from './city.js'
import {relief} from './relief.js'

add('croix','Croix du mont Royal',cross,relief(cross.x,cross.z)).solides=[[-2.5,-2.5,2.5,2.5]]
add('cartier','Monument à sir George-Étienne Cartier',monument,0)
landmark.chalet.y=relief(landmark.chalet.x,landmark.chalet.z)
export {landmark}

// ——— Around them
const at=(m,x,y)=>{const c=Math.cos(m.a),s=Math.sin(m.a);return {x:m.x+x*c+y*s,z:m.z+x*s-y*c}}
const onStreet=p=>[...roadsNear(p.x,p.z,14)].some(r=>r.cls<6&&nearestOn(r,p)<r.width/2+.6)
function rectangle(q,m,[x0,y0,x1,y1],low,high){
  const c=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>at(m,x,y))
  if([...c,at(m,(x0+x1)/2,(y0+y1)/2)].some(onStreet))return
  c.forEach((a,i)=>{const b=c[(i+1)%4],l=dist(a,b);walls.add({q,x:a.x,z:a.z,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,l,thin:true,lo:low-1,hi:high,opaque:false},Math.min(a.x,b.x)-1.6,Math.min(a.z,b.z)-1.6,Math.max(a.x,b.x)+1.6,Math.max(a.z,b.z)+1.6)})
}
onArrival(q=>{
  for(const m of list)if(quartierAt(m)===q)for(const r of m.solides)rectangle(q,m,r,m.y,m.y+2)
  // Nothing grows through a wall or on the great stairs.
  const taken=o=>replaces(0,o.x,o.z)||hill(o.x,o.z)>.3&&Math.abs(o.x-STAIRS.x)<STAIRS.w+2||list.some(m=>!m.areas.length&&m.id!=='pont'&&m.id!=='bouteille'&&Math.hypot(o.x-m.x,o.z-m.z)<15)
  for(const l of [trees,lamps,poles])prune(l,o=>o.q===q&&taken(o),o=>posts.remove(e=>e.x===o.x&&e.z===o.z,o.x,o.z))
})

// ——— The great rooms. Each has its own frame: u to the right of the door, v
// away from it. x, z, a: where that frame stands in the city.
const R=.38,pack={id:'monuments',failed:false}
const ROOMS={
  notredame:{x:-5.5,y:52.75,yaw:Math.atan2(-4.5,-40.6),welcome:'Basilique Notre-Dame : lève les yeux',from:-4},
  marie:{x:.5,y:57.5,yaw:Math.PI+.01,welcome:'Cathédrale Marie-Reine-du-Monde',from:-9},
  oratoire:{x:7,y:55.2,yaw:Math.PI,welcome:'Oratoire Saint-Joseph : 283 marches plus tard…',from:-27,base:TERRACE},
  stade:{x:0,y:0,yaw:0,welcome:'Stade olympique : 56 000 places, toutes libres',from:-143},
  centrebell:{x:0,y:0,yaw:Math.PI,welcome:'Centre Bell : la glace est à toi',from:-78}
}
export function frame(id){
  const r=ROOMS[id],m=landmark[id],yaw=r.yaw,a=-yaw,c=Math.cos(a),s=Math.sin(a),o={x:m.x+r.x,z:m.z-r.y}
  return {...o,a,world:(u,v)=>({x:o.x+u*c+v*s,z:o.z+u*s-v*c}),local:(x,z)=>({u:(x-o.x)*c+(z-o.z)*s,v:(x-o.x)*s-(z-o.z)*c})}
}
// Keeps a visitor off walls, columns and pews; gives the height of the floor.
export function keep(plan,p){
  const {limites:l,vides=[],murs,ronds,gradins:g,patinoire:k}=plan
  for(let pass=0;pass<3;pass++){
    if(l){p.u=clamp(p.u,l[0]+R,l[2]-R);p.v=clamp(p.v,l[1]+R,l[3]-R)}
    for(const [a,b,c,d] of [...murs,...vides]){
      const x0=a-R,y0=b-R,x1=c+R,y1=d+R;if(p.u<=x0||p.u>=x1||p.v<=y0||p.v>=y1)continue
      const out=[p.u-x0,x1-p.u,p.v-y0,y1-p.v]
      // Never pushed into the outer wall.
      if(l){if(x0<l[0]+R)out[0]=1e9;if(x1>l[2]-R)out[1]=1e9;if(y0<l[1]+R)out[2]=1e9;if(y1>l[3]-R)out[3]=1e9}
      const i=out.indexOf(Math.min(...out));if(i<2)p.u=i?x1:x0;else p.v=i>2?y1:y0
    }
    for(const [x,y,r] of ronds){const d=Math.hypot(p.u-x,p.v-y);if(d<r+R&&d>1e-6){p.u=x+(p.u-x)/d*(r+R);p.v=y+(p.v-y)/d*(r+R)}}
  }
  p.base=0
  if(!g)return p
  // Ring of seats: the further out, the higher. The way in cuts through it.
  const ring=(u,v)=>{if(Math.hypot(u/g.rx,v/g.ry)<1)return -1;let k=(Math.hypot(u,v)-Math.hypot(...oval(g,Math.atan2(v,u),0)))/g.pas;for(let i=0;i<4;i++){const e=Math.hypot(...oval(g,Math.atan2(v,u),k)),f=Math.hypot(u,v)-e;k+=f/g.pas}return k}
  const way=p.v<0&&Math.abs(p.u)<g.porte,n=ring(p.u,p.v)
  if(way&&(n>0||p.was)){p.u=clamp(p.u,-g.porte+R,g.porte-R);p.v=Math.max(p.v,g.fond+R)}
  else{
    const top=g.n-.6;if(n>top){const a=Math.atan2(p.v,p.u),[x,y]=oval(g,a,top),f=Math.hypot(x,y)/Math.hypot(p.u,p.v);p.u*=f;p.v*=f}
    p.base=Math.max(0,Math.floor(Math.min(n,top))+1)*g.haut;if(n<=0)p.base=0
  }
  if(k&&!(Math.abs(p.u)<2&&p.v<0)){  // the boards: one stays on the side one is on
    const [x,y,r]=k,du=Math.abs(p.u)-(x-r),dv=Math.abs(p.v)-(y-r),d=Math.hypot(Math.max(0,du),Math.max(0,dv))+Math.min(0,Math.max(du,dv))-r
    if(Math.abs(d)<R+.1){
      const to=(p.on?-1:1)*(R+.1)-d,nx=du>0&&(du>=dv||dv>0)?Math.max(0,du):0,ny=dv>0?Math.max(0,dv):0,m=Math.hypot(nx,ny)||1
      if(nx||ny){p.u+=Math.sign(p.u)*nx/m*to;p.v+=Math.sign(p.v)*ny/m*to}
    }else p.on=d<0
  }
  return p
}
const oval=(g,a,k)=>{const c=Math.cos(a),s=Math.sin(a),x=g.rx+g.pas*k,y=g.ry+g.pas*k,r=1/Math.hypot(c/x,s/y);return [c*r,s*r]}

export const halls=Object.entries(ROOMS).map(([id,r])=>{
  const f=frame(id),plan=mesures.salles[id],[u,v]=plan.in,name=landmark[id].name,memory={u,v}
  const out={...f.world(0,r.from),a:f.a+Math.PI,base:r.base||0},inn={...f.world(u,v),a:f.a}
  landmark[id].door=out
  return {id:'monuments/'+id,hall:id,name,pack,vast:true,plan,frame:f,welcome:r.welcome,
    doors:[{out,in:inn,enter:'Entrer : '+name,leave:'Sortir',wide:2.6}],
    push(p){
      const q=f.local(p.x,p.z);Object.assign(memory,q);keep(plan,memory);Object.assign(p,f.world(memory.u,memory.v));p.base=memory.base
    },
    visitors:visitors(id,plan)}
})
// A few people who came to look, each in a free spot.
function visitors(id,plan){
  const random=generator([...id].reduce((s,c)=>s*31+c.charCodeAt(0)|0,5)>>>0),l=plan.limites||[-40,-28,40,28],out=[]
  for(let i=0;i<400&&out.length<14;i++){
    const u=l[0]+random()*(l[2]-l[0]),v=l[1]+random()*(l[3]-l[1]);if(plan.limites?Math.abs(u)>9&&random()<.7:0)continue
    const q=keep(plan,{u,v});if(Math.hypot(q.u-u,q.v-v)>.05||out.some(o=>Math.hypot(o.u-u,o.v-v)<2)||Math.hypot(u-plan.in[0],v-plan.in[1])<3)continue
    out.push({id:i,u,v,base:q.base,a:random()*6.28,still:true,phase:0,flee:0,pause:0,color:[0x8c3f3f,0x3f5f8c,0xd8c9a0,0x4a7a5a,0x6b4a7a,0x2f3338][i%6],pants:[0x2c3446,0x4a4038,0x1f2226][i%3],skin:[0xf0c8a0,0xb07a50,0x7a4a30,0xe0b088][i%4],hair:[0x2a1a10,0x6a4020,0xb08a50,0x888480][i%4]})
  }
  return out
}
// The landmark one is in, on foot; under the sphere, there is no door to go through.
const SPHERE=36
export const venue=game=>game.place?.hall||(!game.car&&!game.sheltered&&dist(game.player,landmark.biosphere)<SPHERE?'biosphere':null)
// The stars of the map: two of them share a wing of the same museum.
export const sights=list.filter(m=>!['desmarais','bouteille'].includes(m.id))

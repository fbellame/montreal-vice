// Saint-Denis under the railway: the balustrade carries on over level ground,
// tall lamps stand on it, and a raised median parts the carriageways.
// Plain data and collisions, shared by the simulation and saint-denis-view.js.
import {lamps,posts,walls,dist} from './city.js'
import {passes} from './levels.js'

const PAD=1.6,P=passes.find(q=>q.name==='Rue Saint-Denis')
export const sunk=P
export const rails=[[P.left,-1],[P.right,1]].map(([edge,sgn])=>{
  let i=edge.length-1;while(Math.abs(P.height(P.t0+(i-.5)*P.step))<.35)i--
  const t=P.t0+i*P.step,a=P.world(t,edge[i]+sgn*.2),b={x:a.x,z:-1131},l=dist(a,b)
  walls.add({x:a.x,z:a.z,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,l,thin:true,lo:-1,hi:4,opaque:false},Math.min(a.x,b.x)-PAD,Math.min(a.z,b.z)-PAD,Math.max(a.x,b.x)+PAD,Math.max(a.z,b.z)+PAD)
  return {a,b,sgn,edge}
})
for(const {b,sgn,edge} of rails)for(const q of [b,...[-1163,-1194].map(z=>{const {t}=P.local(b.x,z);return P.world(t,P.edge(edge,t)+sgn*.25)})]){
  // The city plants ordinary lamps by rule; these take their place.
  for(let i=lamps.length;i--;){
    const o=lamps[i];if(dist(o,q)>5)continue
    lamps.splice(i,1);for(const c of posts.cells.values()){const k=c.indexOf(o);if(k>=0)c.splice(k,1)}
  }
  lamps.push({x:q.x,z:q.z,a:sgn*Math.PI/2,tall:true})
}
// Nobody parks against the median.
for(const r of P.roads)if(r.one&&(r.l||r.r))r.median=true
export const median=[[-48.05,-1121],[-48.3,-1183],[-48.7,-1238],[-48.8,-1289]].map(([x,z])=>({x,z}))

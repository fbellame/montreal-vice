// Gas stations, where OpenStreetMap has them (December 2026): canopies, pump
// islands, price signs and forecourts. Canopies are surveyed; what stands
// underneath is estimated. A few lie just past the limit, still within reach.
import {post,indoors,roadsNear,nearestOn,nearestRoad,dist,beyond,LIMIT,quartierAt,onArrival} from './city.js'

// name, street, then the canopy: centre, long side, short side, heading of the long side.
const table=[
  ['Esso','Clark / Sherbrooke',[-559.1,1566.3,-587.2,1565.3,-587.8,1578.2,-559.7,1579.2]],
  ['Esso','Saint-Denis / Laurier',[-63.6,-595,-87.1,-594.6,-87.1,-604.6,-63.7,-604.7]],
  ['Shell','Sherbrooke / Wurtele',[2391.4,667.8,2388.1,654.1,2379.1,656.2,2382.3,669.8]],
  // No canopy on the map: a plausible one beside the surveyed point.
  ['Crevier','Rachel / D’Iberville',[1993,509,2004.5,509,2004.5,517,1993,517]],
  ['Petro-Canada','Avenue du Parc',[-956,15.7,-974.4,16.2,-974.4,25.1,-956,24.7]],
  ['Ultramar','Avenue du Parc',[-1010.6,-211,-1010.2,-193.8,-1017.3,-193.4,-1017.8,-210.6]],
  ['Petro-Canada','Boulevard Saint-Laurent',[-521.2,-1043.2,-539.2,-1043.2,-539.2,-1053.8,-521.2,-1053.8]],
  ['Ultramar','Sherbrooke / D’Iberville',[2008.1,738.8,2016.7,738.4,2017,745.8,2008.4,746.2],[1998.2,747.7,2005.4,747.6,2005.6,756.1,1998.4,756.3]],
  ['Ultramar','Avenue Papineau',[1179.9,-802.4,1163.3,-802.6,1163.2,-793.2,1179.8,-793]]
]
const onRoad=(x,z,pad)=>[...roadsNear(x,z,16)].some(r=>r.cls<5&&nearestOn(r,{x,z})<r.width/2+pad)
function canopy(p){
  const q=[0,1,2,3].map(i=>({x:p[i*2],z:p[i*2+1]})),long=dist(q[0],q[1])>=dist(q[1],q[2])?0:1
  const a=q[long],b=q[long+1],l=dist(a,b),ux=(b.x-a.x)/l,uz=(b.z-a.z)/l
  const c={x:q.reduce((s,o)=>s+o.x,0)/4,z:q.reduce((s,o)=>s+o.z,0)/4,l,d:dist(q[long+1],q[(long+2)%4]),ux,uz,yaw:Math.atan2(-uz,ux)}
  // Local frame: s along the canopy, t across it.
  c.at=(s,t)=>({x:c.x+ux*s-uz*t,z:c.z+uz*s+ux*t})
  // A shallow canopy covers one row of pumps, a deep one several islands abreast.
  const row=c.d<8,n=Math.max(1,Math.round(l/(row?6:7.4))),gap=l/n
  c.islands=[];c.pumps=[];c.columns=[]
  for(let i=0;i<n;i++){
    const s=(i-(n-1)/2)*gap
    if(row){c.islands.push({s,t:0,l:3.4,d:1.1});c.pumps.push({...c.at(s+.5,0),turn:true});c.columns.push(c.at(s-1.1,0))}
    else{
      const e=Math.min(3.4,c.d/2-1.6)
      c.islands.push({s,t:0,l:1.1,d:e*2+.6})
      for(const k of [-1,1]){c.pumps.push({...c.at(s,k*e*.45),turn:false});c.columns.push(c.at(s,k*e))}
    }
  }
  for(const o of c.pumps)post(o.x,o.z,.42,'pump')
  for(const o of c.columns)post(o.x,o.z,.2,'column')
  return c
}
// Pave outwards from the canopy until a wall, a street or ten metres.
function apron(c){
  const e=[c.l/2,c.d/2,c.l/2,c.d/2],free=(k,m)=>{
    const across=k%2?c.l/2:c.d/2
    for(let o=-across;o<=across;o+=1.5){const q=k%2?c.at(o,(k===1?1:-1)*m):c.at((k?-1:1)*m,o);if(indoors(q.x,q.z)||onRoad(q.x,q.z,1))return false}
    return true
  }
  for(let k=0;k<4;k++)for(let i=0;i<20&&free(k,e[k]+.5);i++)e[k]+=.5
  return [c.at(e[0],e[1]),c.at(-e[2],e[1]),c.at(-e[2],-e[3]),c.at(e[0],-e[3])]
}
export const stations=table.filter(([,,p])=>beyond(p[0],p[1])<LIMIT).map(([name,street,...roofs])=>{
  const canopies=roofs.map(canopy),{x,z}=canopies[0]
  return {name,street,canopies,aprons:[],x,z,q:quartierAt({x,z})}
})
// Nobody parks at the kerb in front of the pumps.
const edges=[]
// The forecourt is fitted between the walls around, once they are there.
function settle(st){
  const {canopies}=st,aprons=st.aprons=canopies.map(apron)
  // The price sign: on the forecourt, as close to the street as the sidewalk allows.
  let best=Infinity
  for(const [i,p] of aprons.entries()){
    const c=canopies[i]
    for(let u=.04;u<1;u+=.092)for(let v=.04;v<1;v+=.092){
      const x=p[0].x+(p[1].x-p[0].x)*u+(p[3].x-p[0].x)*v,z=p[0].z+(p[1].z-p[0].z)*u+(p[3].z-p[0].z)*v
      if(onRoad(x,z,2.5)||[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>indoors(x+a,z+b)))continue
      const s=(x-c.x)*c.ux+(z-c.z)*c.uz,t=(z-c.z)*c.ux-(x-c.x)*c.uz
      if(Math.abs(s)<c.l/2+.9&&Math.abs(t)<c.d/2+.9)continue
      const r=nearestRoad({x,z}),m=r.d-r.road.width/2+(r.road.cls>3?4:0)
      if(m<best){best=m;st.sign={x,z,yaw:-r.a}}
    }
  }
  if(st.sign)post(st.sign.x,st.sign.z,.3,'sign')
  for(const p of aprons)edges.push({x0:Math.min(...p.map(q=>q.x)),x1:Math.max(...p.map(q=>q.x)),z0:Math.min(...p.map(q=>q.z)),z1:Math.max(...p.map(q=>q.z))})
}
onArrival(q=>{for(const st of stations)if(st.q===q&&!st.aprons.length)settle(st)})
export const forecourt=(x,z)=>edges.some(e=>x>e.x0-7&&x<e.x1+7&&z>e.z0-7&&z<e.z1+7)

// Stations laid out from their survey (ville/metro.json, see tools/metro.mjs):
// real place, real angle and real street doors, with rooms estimated between
// them. Everything here is in the station's own frame: −z is the way trains go,
// x = 0 the middle of the tracks, heights from the depth of the line.
const HALL=-5.6,DECK=-12,NEAR=7.2,LANE=10.2,WALL=14.2 // as in metro.js: walls of the platforms, then a corridor alongside
const HALF=76,ROOM=8,BAND=9.4

// Walls, bands and vaults, by station: colours chosen, not surveyed.
const COATS={
  'De La Savane':[0xb9b4a8,0x8c3f2e,0x8f8b84,2],'Namur':[0xa9b0b3,0xd98a2b,0x7f8588,2],'Plamondon':[0xc99a5b,0x7a3b2a,0x9a948a,0],'Côte-Sainte-Catherine':[0xb08a6a,0xe0a02f,0x98928a,1],
  'Snowdon':[0xc8bda4,0x3f6f9a,0x9b958b,1],'Villa-Maria':[0xb7703f,0xe3b23c,0x9a9288,0],'Vendôme':[0xa8b3a0,0x3f7d5a,0x92958d,1],'Lucien-L’Allier':[0x9c4f38,0xd9b765,0x8a847c,0],
  'Place-Saint-Henri':[0xb5653f,0xd9a23c,0x958c83,0],'Lionel-Groulx':[0xc9bfae,0xc8552f,0x99948b,2],'Georges-Vanier':[0xaeb4ae,0x2f7f86,0x8c908c,2],
  'Angrignon':[0xd2c7ac,0xc8452f,0x9d988c,1],'Monk':[0xa8a49a,0xd98a2b,0x8a8781,2],'Jolicoeur':[0xd0b98c,0xd9702c,0x9b9588,1],'Verdun':[0xb7b0a0,0x2d4f73,0x908c84,2],'De l’Église':[0xc08a58,0x3f7d5a,0x968f86,0],'LaSalle':[0xb4b1ab,0xc8452f,0x8b8986,2],'Charlevoix':[0xa4553c,0x3f6f9a,0x8f8780,0],
  'Bonaventure':[0x9d9a94,0x5c5f66,0x85837f,2],'Square-Victoria-OACI':[0xb3aa9a,0x2d4f73,0x8f8b85,2],'Place-d’Armes':[0xa85f42,0xc9a063,0x938c84,0],'Champ-de-Mars':[0xc2bcae,0xb0355a,0x98948c,2],
  'Jarry':[0xbfa36a,0x2f7f86,0x9a9489,1],'Crémazie':[0x9a5b45,0x4d6b4f,0x8f8a82,0],
  'Côte-des-Neiges':[0xa4583c,0xe7c25c,0x918b82,0],'Université-de-Montréal':[0xc0824e,0x2f5f86,0x9a9288,0],
  'Atwater':[0xc4c6bd,0x3f7d5a,0x96978f,1],'Guy-Concordia':[0xcfc3a6,0x9a3a30,0x9b958a,1],'Peel':[0xb9bdbf,0xd9702c,0x8c8f91,2],'McGill':[0xd1c9b4,0x2d4f73,0x9c978c,1],
  'Place-des-Arts':[0xb5b0a6,0xc8452f,0x8e8b86,2],'Saint-Laurent':[0xa9694a,0xe3b23c,0x928b82,0],'Beaudry':[0xc7a14f,0x6d4c8a,0x99938a,1],'Papineau':[0xb8895c,0x7a3b2a,0x979087,0],'Frontenac':[0xc07a45,0x31597f,0x968f86,0]
}
// Where several doors open side by side, spread them out, in order.
function spread(list,gap,lo,hi){
  list.sort((a,b)=>a.v-b.v);list.forEach(d=>{d.t=Math.max(lo,Math.min(hi,d.v))})
  for(let n=0;n<60;n++)for(let i=1;i<list.length;i++){const a=list[i-1],b=list[i],m=gap-(b.t-a.t);if(m>1e-6){a.t-=m/2;b.t+=m/2;if(a.t<lo){b.t+=lo-a.t;a.t=lo}if(b.t>hi){a.t-=b.t-hi;b.t=hi}}}
}
export function lay({nom,portes},dy){
  const [wall,trim,ceiling,tile]=COATS[nom]||[0xb9b3a4,0x2f7f86,0x9b9890,0],rooms=[],flights=[],doors=[],street=-dy
  const list=portes.map(([name,x,z,nx,nz,u,v])=>({name,x,z,nx,nz,u,v})),vs=list.map(d=>d.v)
  // One hall, or one towards each end when doors are far apart.
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,mid=(Math.min(...vs)+Math.max(...vs))/2,two=Math.max(...vs)-Math.min(...vs)>60
  const groups=two?[list.filter(d=>d.v<=mid),list.filter(d=>d.v>mid)]:[list],halls=[]
  groups.forEach((g,n)=>{
    const m=mean(g.map(d=>d.v)),at=Math.round(two?(n?Math.max(34,Math.min(68,m)):Math.min(-34,Math.max(-68,m))):Math.max(-68,Math.min(68,m))),dir=(two?!n:at<0)?1:-1
    halls.push([at-8,at+8,dir])
    // Clear of the booth and of the gates.
    const [m0,m1]=dir>0?[at-5,at-1]:[at+1,at+5],lo=two&&n?mid+6:-150,hi=two&&!n?mid-6:150
    for(const k of [-1,1]){
      const own=g.filter(d=>(d.u<0?-1:1)===k);if(!own.length)continue
      const box=(a,z0,b,z1,y)=>{rooms.push([Math.min(k*a,k*b),z0,Math.max(k*a,k*b),z1,y]);return rooms.length-1}
      const stairs=(a,b,z0,z1,ya,yb)=>flights.push(k>0?[a,z0,b,z1,'x',ya,yb]:[-b,z0,-a,z1,'x',yb,ya])
      spread(own,BAND,lo,hi)
      // The corridor alongside the platforms, as long as its doors need.
      box(NEAR,m0,LANE,m1,HALL);box(LANE,Math.min(m0,...own.map(d=>d.t-4.2)),WALL,Math.max(m1,...own.map(d=>d.t+4.2)),HALL)
      for(const d of own){
        const t=d.t,far=Math.min(170,Math.abs(d.u));let room,side
        const reach=start=>{if(start>WALL+.5)box(WALL,t-2,start,t+2,HALL);return start>WALL+.5?start:WALL}
        if(street<1){
          const a=reach(far-ROOM/2-10.8);stairs(a,a+10.8,t-2,t+2,HALL,street);room=box(a+10.8,t-4,a+10.8+ROOM,t+4,street);side=k>0?'e':'w'
        }else if(far<36){
          // Deep under a door close by: up, then back.
          const h=HALL+(street-HALL)/2,b=WALL+12
          stairs(WALL,b,t-4.2,t-.2,HALL,h);box(b,t-4.2,b+3.4,t+4.2,h);stairs(WALL,b,t+.2,t+4.2,street,h)
          room=box(WALL-ROOM,t-4.2,WALL,t+4.2,street);side=k>0?'w':'e'
        }else{
          const a=reach(far-ROOM/2-27),h=HALL+(street-HALL)/2
          stairs(a,a+12,t-2,t+2,HALL,h);box(a+12,t-2,a+15,t+2,h);stairs(a+15,a+27,t-2,t+2,h,street);room=box(a+27,t-4,a+27+ROOM,t+4,street);side=k>0?'e':'w'
        }
        doors.push([d.name,d.x,d.z,d.nx,d.nz,room,side,t])
      }
    }
  })
  return {name:nom,c:0,z0:-HALF,own:true,halls,wall,trim,ceiling,tile,rooms,flights,doors}
}
// Two lines side by side, as at Snowdon and Lionel-Groulx: from a platform of the upper one, level,
// to the hall of the lower one, `gap` metres to the right.
export function join(upper,gap){
  const k=Math.sign(gap),taken=upper.halls[0][0]<0?1:-1,at=taken*40.5
  upper.rooms.push([Math.min(k*NEAR,gap-k*NEAR),at-2,Math.max(k*NEAR,gap-k*NEAR),at+2,DECK])
  return at // middle of the hall below, in the frame of the upper line
}

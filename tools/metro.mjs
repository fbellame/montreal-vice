// Metro stations that are not laid out by hand in src/jeu/metro.js: where the
// tracks run, where platforms stand, and the façade each street door opens in.
//   node tools/metro.mjs      after adding a district the metro runs through
// Rooms and stairs are worked out by src/jeu/metro-plan.js.
process.env.PACKS=''
import {writeFileSync} from 'node:fs'
import {ville,project} from './plan.mjs'
import {subway} from './sources.mjs'
const city=await import('../src/jeu/city.js');city.loadAll()
const {buildings,roads,pushDisc,indoors,nearestRoad,beyond,LIMIT,clamp}=city

// In the order trains call at them, towards the end 1 of each line.
const WANTED={
  orange:{ref:'2',avant:['Côte-Vertu','Du Collège','De La Savane','Namur','Plamondon','Côte-Sainte-Catherine','Snowdon','Villa-Maria','Vendôme','Place Saint-Henri','Lionel-Groulx','Georges-Vanier','Lucien-L\'Allier','Bonaventure','Square-Victoria-OACI','Place d’Armes','Champ-de-Mars'],apres:['Jarry','Crémazie','Sauvé','Henri-Bourassa','Cartier','De la Concorde','Montmorency']},
  bleue:{ref:'5',avant:['Snowdon','Côte-des-Neiges','Université-de-Montréal'],apres:['D’Iberville','Saint-Michel']},
  verte:{ref:'1',avant:['Angrignon','Monk','Jolicoeur','Verdun','De l\'Église','LaSalle','Charlevoix','Lionel-Groulx','Atwater','Guy-Concordia','Peel','McGill','Place-des-Arts','Saint-Laurent'],apres:['Beaudry','Papineau','Frontenac','Préfontaine','Joliette','Pie-IX','Viau','Assomption','Cadillac','Langelier','Radisson','Honoré-Beaugrand']},
  jaune:{ref:'4',avant:['Longueuil–Université-de-Sherbrooke','Jean-Drapeau'],apres:[]}
}
// Metres of city between which the hand-drawn part of each line runs.
const HAND={orange:[[-38.8,2607.2],[-65,-3400]],bleue:[[-3013,-1058],[1160,-2976]],verte:[[-250.1,2002.8],[385,1991.1]],jaune:[[-41.6,2841.4],null]}
const NAMES={'De la Concorde':'De La Concorde','De l\'Église':'De l’Église','Place Saint-Henri':'Place-Saint-Henri','Place d’Armes':'Place-d’Armes','Lucien-L\'Allier':'Lucien-L’Allier'}
const SPAN=95,EASE=150,TAIL=650
const r1=v=>Math.round(v*10)/10,r3=v=>Math.round(v*1000)/1000,hypot=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const els=await subway(ville.date),spot=e=>e.lat?project(e.lat,e.lon):project((e.bounds.minlat+e.bounds.maxlat)/2,(e.bounds.minlon+e.bounds.maxlon)/2)
const doorsAt=els.filter(e=>e.tags?.railway==='subway_entrance').map(e=>project(e.lat,e.lon))

// ——— One line down the middle of both tracks, a point every two metres
function middle(ref,east){
  const ways=els.filter(e=>e.type==='way'&&e.tags?.railway==='subway'&&!e.tags.service&&e.tags.ref===ref).map(e=>e.geometry.map(g=>project(g.lat,g.lon)))
  const chains=[]
  while(ways.length){
    let c=ways.shift()
    for(let more=true;more;){more=false;for(let i=0;i<ways.length;i++){const w=ways[i],b=w.slice().reverse();for(const o of [w,b]){if(hypot(c.at(-1),o[0])<.2){c=[...c,...o.slice(1)];more=true;break}if(hypot(c[0],o.at(-1))<.2){c=[...o.slice(0,-1),...c];more=true;break}}if(more){ways.splice(i,1);break}}}
    chains.push(c)
  }
  const long=c=>c.slice(1).reduce((s,q,i)=>s+hypot(q,c[i]),0),even=c=>{const r=[];let left=0;for(let i=1;i<c.length;i++){const a=c[i-1],b=c[i],l=hypot(a,b);let u=left;for(;u<l;u+=2)r.push([a[0]+(b[0]-a[0])*u/l,a[1]+(b[1]-a[1])*u/l]);left=u-l}return r}
  chains.sort((a,b)=>long(b)-long(a));const main=even(chains[0]),rest=chains.slice(1).flatMap(even)
  if(east(main[0])>east(main.at(-1)))main.reverse()
  // Behind a terminus only yards go on: draw them as one straight tunnel.
  const tail=(a,b)=>{const l=hypot(a,b);return Array.from({length:TAIL/2},(_,i)=>{const d=(i+1)*2/l;return [a[0]+(a[0]-b[0])*d,a[1]+(a[1]-b[1])*d]})}
  main.unshift(...tail(main[0],main[25]).reverse());main.push(...tail(main.at(-1),main.at(-26)))
  const lean=main.map(p=>{let q=null,d=9;for(const o of rest){const e=Math.hypot(o[0]-p[0],o[1]-p[1]);if(e<d){d=e;q=o}}return q?[(q[0]-p[0])/2,(q[1]-p[1])/2]:[0,0]})
  // Where a third track joins, the middle would jump: ease it over eighty metres,
  // away from stations, which keep their surveyed place.
  const halts=els.filter(e=>e.tags?.railway==='stop').map(spot),near=main.map(()=>false);lean.forEach((q,i)=>{if(i&&hypot(q,lean[i-1])>.6&&!halts.some(h=>hypot(h,main[i])<180))for(let k=i-40;k<i+40;k++)if(near[k]!==undefined)near[k]=true})
  return main.map((p,i)=>{const w=near[i]?lean.slice(Math.max(0,i-20),i+21):[lean[i]];return [0,1].map(k=>p[k]+w.reduce((s,q)=>s+q[k],0)/w.length)})
}
const near=(track,p)=>track.reduce((b,q,i)=>hypot(q,p)<hypot(track[b],p)?i:b,0)

// ——— A door: the wall nearest to the surveyed entrance that has room in front
// and from which one can walk to a street
function reaches(x,z){
  const seen=new Set(['0,0']),list=[[0,0]]
  for(let n=0;n<list.length&&n<250000;n++){
    const [i,j]=list[n],u=x+i*.5,v=z+j*.5,q=nearestRoad({x:u,z:v},r=>r.cls<5,40);if(q&&q.d<q.road.width/2)return true
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(i+a)+','+(j+b);if(!seen.has(k)&&!pushDisc(u+a*.5,v+b*.5,.36,0)&&!indoors(u+a*.5,v+b*.5)){seen.add(k);list.push([i+a,j+b])}}
  }
  return false
}
const placed=[]
function facade([x,z]){
  const list=[]
  for(const b of buildings){
    if(Math.hypot(b.x-x,b.z-z)>160||b.base)continue
    b.p.forEach((u,i)=>{
      const v=b.p[(i+1)%b.p.length],l=Math.hypot(v.x-u.x,v.z-u.z);if(l<3.6)return
      let nx=(v.z-u.z)/l,nz=-(v.x-u.x)/l;const m={x:(u.x+v.x)/2,z:(u.z+v.z)/2};if(city.within(b.p,m.x+nx*.1,m.z+nz*.1)){nx=-nx;nz=-nz}
      for(let s=1.8;s<=l-1.8+1e-9;s+=Math.min(1,Math.max(.2,(l-3.6)/2||1))){
        const px=u.x+(v.x-u.x)*s/l,pz=u.z+(v.z-u.z)*s/l,d=Math.hypot(px-x,pz-z);if(d>45)continue
        const q=nearestRoad({x:px+nx*2,z:pz+nz*2});if(!q)continue
        // Better a wall that looks at its street.
        list.push({x:px,z:pz,nx,nz,cost:d+Math.min(30,q.d-q.road.width/2)*.35})
      }
    })
  }
  list.sort((a,b)=>a.cost-b.cost)
  for(const o of list){
    const out=k=>[o.x+o.nx*k,o.z+o.nz*k]
    if(placed.some(q=>Math.hypot(q.x-o.x,q.z-o.z)<5)||beyond(...out(1.05))>LIMIT-4)continue
    if([.6,1.05,1.8,2.6].some(k=>{const [a,b]=out(k);return indoors(a,b)||pushDisc(a,b,.4,0)}))continue
    if([-1.4,1.4].some(k=>indoors(o.x+o.nx*.7-o.nz*k,o.z+o.nz*.7+o.nx*k)))continue
    const q=nearestRoad({x:out(1.4)[0],z:out(1.4)[1]},()=>true);if(q&&q.d<q.road.width/2+.3)continue
    if(!reaches(...out(1.05)))continue
    placed.push(o);return o
  }
  return null
}
const streets=(o,reach=140)=>{const p={x:o.x+o.nx*3,z:o.z+o.nz*3},d=new Map();for(const r of roads)if(r.name&&r.cls<5&&!r.name.startsWith('Autoroute')){const e=city.nearestOn(r,p);if(e<reach&&e<(d.get(r.name)??1e9))d.set(r.name,e)}const bare=n=>n.replace(/[\s-]/g,''),list=[...d].sort((a,b)=>a[1]-b[1]).map(q=>q[0]).filter((n,i,l)=>l.findIndex(o=>bare(o)===bare(n))===i);return list.length||reach>500?list:streets(o,reach*2)}

const out={voies:{},stations:[]},given=new Set()
for(const [id,{ref,avant,apres}] of Object.entries(WANTED)){
  const track=middle(ref,id==='orange'?q=>-q[1]+(q[0]<-1000?-1e5+q[0]*-0:0):id==='jaune'?q=>-q[0]:q=>q[0]);const hand=HAND[id]
  const all=[...avant,...apres].map(nom=>{
    const e=els.find(e=>e.tags?.station==='subway'&&e.tags.name?.replace(/^Station /,'')===nom);if(!e)throw Error('Station inconnue : '+nom)
    const c=spot(e),stops=els.filter(e=>e.tags?.railway==='stop'&&e.tags.name===nom).map(spot).filter(p=>hypot(p,track[near(track,p)])<4)
    const m=stops.length?[stops.reduce((s,q)=>s+q[0],0)/stops.length,stops.reduce((s,q)=>s+q[1],0)/stops.length]:c
    const i=near(track,m),part=track.slice(Math.max(0,i-40),i+41),n=part.length,x=part.reduce((s,q)=>s+q[0],0)/n,z=part.reduce((s,q)=>s+q[1],0)/n
    let a=0,b=0,d=0;for(const q of part){a+=(q[0]-x)**2;b+=(q[0]-x)*(q[1]-z);d+=(q[1]-z)**2}
    let t=.5*Math.atan2(2*b,a-d),u=[Math.cos(t),Math.sin(t)];if((part.at(-1)[0]-part[0][0])*u[0]+(part.at(-1)[1]-part[0][1])*u[1]<0)u=[-u[0],-u[1]]
    return {nom,e:c,i,o:[r1(x),r1(z)],u}
  })
  // Both lines of Snowdon, and of Lionel-Groulx, lie side by side, exactly.
  for(const s of all){const twin=out.stations.find(q=>q.nom===s.nom);if(twin){const v=[Math.sin(twin.a),-Math.cos(twin.a)],k=Math.sign(v[0]*s.u[0]+v[1]*s.u[1]);s.u=[v[0]*k,v[1]*k]}}
  // Straight along the platforms, then back to the surveyed track little by little.
  const shifted=track.map(q=>q.slice())
  for(const s of all){
    const along=q=>(q[0]-s.o[0])*s.u[0]+(q[1]-s.o[1])*s.u[1];let lo=s.i,hi=s.i
    while(lo>0&&along(track[lo])>-SPAN)lo--;while(hi<track.length-1&&along(track[hi])<SPAN)hi++
    for(let i=lo;i<=hi;i++){const d=along(track[i]);shifted[i]=[s.o[0]+s.u[0]*d,s.o[1]+s.u[1]*d]}
    for(const [from,dir] of [[lo,-1],[hi,1]]){const dx=shifted[from][0]-track[from][0],dz=shifted[from][1]-track[from][1];for(let n=1;n*2<EASE;n++){const i=from+dir*n;if(!track[i])break;const k=n*2/EASE,w=1-k*k*(3-2*k);shifted[i]=[shifted[i][0]+dx*w,shifted[i][1]+dz*w]}}
  }
  const slim=p=>{if(p.length<3)return p;let far=0,at=0;const [a,b]=[p[0],p.at(-1)],l=hypot(a,b)||1;for(let i=1;i<p.length-1;i++){const d=Math.abs((p[i][0]-a[0])*(b[1]-a[1])-(p[i][1]-a[1])*(b[0]-a[0]))/l;if(d>far){far=d;at=i}}return far<.04?[a,b]:[...slim(p.slice(0,at+1)).slice(0,-1),...slim(p.slice(at))]}
  const cut=(a,b)=>slim(shifted.slice(Math.max(0,a),b)).map(q=>q.map(v=>Math.round(v*100)/100))
  const voies=out.voies[id]={avant:cut(all[0].i-(TAIL/2|0),near(track,hand[0])-20),apres:apres.length?cut(near(track,hand[1])+20,all.at(-1).i+(TAIL/2|0)):[]}
  for(const s of all){
    const a=Math.atan2(s.u[0],-s.u[1]),nom=NAMES[s.nom]||s.nom,portes=[]
    if(!given.has(s.nom))for(const p of doorsAt){
      const mine=els.filter(e=>e.tags?.station==='subway'&&e.tags.name).reduce((b,e)=>hypot(spot(e),p)<hypot(spot(b),p)?e:b)
      if(hypot(p,s.o)>260||mine.tags.name.replace(/^Station /,'').replace(/\W/g,'')!==s.nom.replace(/\W/g,'')&&hypot(spot(mine),s.e)>40)continue
      const f=facade(p);if(!f){console.log('  sans façade :',nom,p.map(r1).join());continue}
      const dx=f.x-s.o[0],dz=f.z-s.o[1],c=Math.cos(a),n=Math.sin(a)
      portes.push({rues:streets(f),lieu:[r1(f.x),r1(f.z),r3(f.nx),r3(f.nz)],local:[r1(dx*c+dz*n),r1(dz*c-dx*n)],ecart:r1(Math.hypot(f.x-p[0],f.z-p[1]))})
    }
    given.add(s.nom)
    // Named after their street; a cross street, then a side, tells twins apart.
    const twins=f=>portes.some((q,i)=>portes.some((o,j)=>i<j&&f(q)===f(o)))
    for(const q of portes)q.nom=q.rues[0]
    for(const q of portes)if(portes.some(o=>o!==q&&o.rues[0]===q.rues[0]))q.nom=q.rues[0]+(q.rues[1]?' / '+q.rues[1]:'')
    if(twins(q=>q.nom))for(const n of new Set(portes.map(q=>q.nom))){
      const g=portes.filter(q=>q.nom===n);if(g.length<2)continue
      const wide=Math.max(...g.map(q=>q.lieu[0]))-Math.min(...g.map(q=>q.lieu[0])),deep=Math.max(...g.map(q=>q.lieu[1]))-Math.min(...g.map(q=>q.lieu[1])),k=wide>deep?0:1
      g.sort((a,b)=>a.lieu[k]-b.lieu[k]).forEach((q,i)=>{q.nom=n+', '+(g.length===2||i===0||i===g.length-1?(k?['côté nord','côté sud']:['côté ouest','côté est'])[i?1:0]:'porte '+(i+1))})
    }
    out.stations.push({nom,ligne:id,o:s.o,a:Math.round(a*1e5)/1e5,portes:portes.map(q=>[q.nom,...q.lieu,...q.local])})
    console.log(id,nom,s.o.join(),(a*57.2958).toFixed(1)+'°',portes.map(q=>q.nom+' ('+q.ecart+' m)').join(' | '))
  }
  console.log(id,'voies',voies.avant.length,'+',voies.apres.length)
}
writeFileSync(new URL('../ville/metro.json',import.meta.url),JSON.stringify(out).replace(/\{"nom"/g,'\n{"nom"')+'\n')

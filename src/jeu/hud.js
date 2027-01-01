import {sights} from './monuments.js'
import {spot} from './cast.js'
import {rails,cycle,along,areas,roads,roadsNear,nearestRoad,buildings,box,quartiers,limits,metro,bixi,beyond,LIMIT} from './city.js'
import {entrances,lines as metros} from './metro.js'
import {stations as gas} from './gas.js'
import {ahead,metres} from './gps.js'
import {plain} from './touch.js'
import {dist,delta,missions,specs,treasures,short} from './game.js'

export const el=id=>document.getElementById(id)
const text=(id,v)=>{const o=el(id);if(o.textContent!==String(v))o.textContent=v}
export const tactile=()=>document.body.classList.contains('tactile')
export const say=t=>tactile()?plain(t):t
const show=(id,v)=>{const o=el(id);if(o.hidden===!!v)o.hidden=!v}
const line=(ctx,p)=>{ctx.moveTo(p[0].x,p[0].z);for(let i=1;i<p.length;i++)ctx.lineTo(p[i].x,p[i].z)}
const TAU=Math.PI*2
const ink={land:'#2b2826',park:'#3f5a3a',water:'#33626c',alley:'#4a4340',street:'#8f867b',main:'#c9bda9',house:'#38322f',route:'#ffc62e'}
const green=areas.filter(a=>[1,5].includes(a.kind)).map(a=>({...a,box:box(a.p)}))
const fill=(ctx,a)=>{ctx.beginPath();for(const p of [a.p,...a.holes]){line(ctx,p);ctx.closePath()}ctx.fillStyle=a.kind===5?ink.water:ink.park;ctx.fill('evenodd')}
function pin(ctx,x,y,r,color,label){
  ctx.fillStyle=color;ctx.strokeStyle='#17140f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.stroke()
  if(label){ctx.fillStyle='#17140f';ctx.font='700 '+r*1.35+'px "Barlow Condensed"';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x,y+r*.08)}
}
function arrow(ctx,x,y,a,s){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle='#fff';ctx.strokeStyle='#17140f';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(s*.75,s*.8);ctx.lineTo(0,s*.42);ctx.lineTo(-s*.75,s*.8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}
// A contact's face, as on a sticker.
export function face(ctx,x,y,r,l,ring='#17140f'){
  const has=k=>l.avec.includes(k),u=r/10,box=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x+a*u,y+b*u,w*u,h*u)}
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle='#f4ead8';ctx.fill();ctx.clip()
  if(l.coiffure==='long')box(-5.4,-5.5,10.8,11,l.cheveux)
  if(l.coiffure==='chignon')box(-2,-9.4,4,3.4,l.cheveux)
  box(-8,5.4,16,6,has('dossard')?'#f07a1c':l.haut);if(has('tablier'))box(-3.6,6,7.2,5,'#e9e2d2');if(has('foulard'))box(-4.4,4.4,8.8,2.4,l.accent)
  box(-1.8,2.5,3.6,3.6,l.peau);box(-4.4,-5,8.8,9.2,l.peau)
  if(l.coiffure!=='chauve'){box(-4.8,-6.6,9.6,2.8,l.cheveux);box(-4.8,-5,1.2,4,l.cheveux);box(3.6,-5,1.2,4,l.cheveux)}
  if(has('tuque')){box(-5,-7.6,10,4,l.accent);box(-5.3,-4.6,10.6,1.5,'#f4ead8')}
  if(has('casquette')){box(-5,-7,10,3.4,l.accent);box(-5,-4,12,1.2,l.accent)}
  if(has('barbe'))box(-4.4,1.4,8.8,3.4,l.cheveux)
  box(-2.8,-1.6,1.4,1.7,'#1b1613');box(1.4,-1.6,1.4,1.7,'#1b1613')
  if(has('lunettes')){ctx.strokeStyle='#1b1613';ctx.lineWidth=.8*u;ctx.strokeRect(x-3.9*u,y-2.6*u,3.3*u,3.3*u);ctx.strokeRect(x+.6*u,y-2.6*u,3.3*u,3.3*u)}
  if(has('moustache'))box(-2.6,1.3,5.2,1.2,l.cheveux);else box(-1.5,2.4,3,.7,'#7a3b2e')
  ctx.restore();ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.lineWidth=r*.16;ctx.strokeStyle=ring;ctx.stroke()
}
const marks=metro.filter(m=>beyond(m.x,m.z)<=LIMIT)
// BIXI stations: a small red badge, a white bicycle, and the name once there is room.
const docks=bixi.filter(b=>beyond(b.x,b.z)<=LIMIT)
export const stands=()=>docks.map(b=>({x:b.x,z:b.z,bixi:true,get name(){const q=nearestRoad(b);return 'Station BIXI'+(q?.road.name?' · '+short(q.road.name):'')}}))
const stickers=new Map()
function sticker(size){
  const key=Math.round(size*2)/2;if(stickers.has(key))return stickers.get(key)
  const c=document.createElement('canvas'),u=key/20,named=key>=30,h=named?28:20;c.width=Math.ceil(24*u);c.height=Math.ceil((h+4)*u)
  const x=c.getContext('2d');x.scale(u,u);x.translate(2,2);x.lineCap=x.lineJoin='round'
  const plate=(d,color)=>{x.fillStyle=color;x.beginPath();x.roundRect(-d,-d,20+2*d,h+2*d,5+d);x.fill()}
  plate(1.6,'#17140f');plate(.4,'#fff');plate(-.6,'#d8232a')
  x.strokeStyle='#fff';x.lineWidth=key<16?2.2:1.6
  for(const w of [5.4,14.6]){x.beginPath();x.arc(w,12.6,3.1,0,TAU);x.stroke()}
  // Low frame, tall handlebar: the shape of a BIXI.
  x.beginPath();x.moveTo(5.4,12.6);x.lineTo(7.6,7.4);x.moveTo(6.4,7);x.lineTo(8.8,7);x.moveTo(5.4,12.6);x.lineTo(9.6,12.6);x.lineTo(13.4,8);x.moveTo(14.6,12.6);x.lineTo(12.8,5.2);x.lineTo(14.9,4.6);x.stroke()
  if(named){x.fillStyle='#fff';x.font='700 9.5px "Barlow Condensed"';x.textAlign='center';x.textBaseline='middle';x.fillText('BIXI',10,22.4)}
  stickers.set(key,c);return c
}
// `size` is the badge's width; under 9 pixels a bicycle is only a smudge.
function badge(ctx,x,y,size){
  if(size<9){ctx.fillStyle='#d8232a';ctx.strokeStyle='#fff';ctx.lineWidth=size*.12;ctx.beginPath();ctx.arc(x,y,size/2,0,TAU);ctx.fill();ctx.stroke();return}
  const c=sticker(size);ctx.drawImage(c,Math.round(x-c.width/2),Math.round(y-c.height/2))
}
export function points(g,close=true){
  const list=[]
  if(!g.jobs.active)for(const m of g.jobs.available)list.push({...m.place,color:g.jobs.done.includes(m.id)?'#8f867b':'#ff6a45',label:m.contact[0],mission:m,look:m.look,edge:m===g.jobs.contact,name:m.contact+' · '+m.name})
  list.push({x:g.home.x,z:g.home.z,color:'#4fe0b0',label:'P',home:true,name:'Planque'})
  for(const s of gas)list.push({x:s.x,z:s.z,color:'#f2b632',label:'E',name:'Essence '+s.name+' · '+s.street})
  for(const o of g.pins)if(!o.pack.failed)list.push({x:o.x,z:o.z,color:o.color,label:o.label,name:o.name})
  for(const m of sights)list.push({x:m.door?.x??m.x,z:m.door?.z??m.z,color:'#ffe08a',label:'★',sight:true,name:m.name})
  // From afar one mark per station; close up, every door.
  if(close)for(const e of entrances)list.push({x:e.x,z:e.z,color:'#4d9ae8',label:'M',name:'Métro '+e.st.name+' · '+e.name})
  else for(const m of marks)list.push({x:m.x,z:m.z,color:'#4d9ae8',label:'M',name:'Métro '+m.name})
  return list
}
export function radar(g,heading){
  const c=el('radar'),ctx=c.getContext('2d'),p=g.player,half=c.width/2,s=g.car&&!g.riding?1.35:2,R=half/s+20
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=ink.land;ctx.fillRect(0,0,c.width,c.height)
  ctx.translate(half,half);ctx.scale(s,s);ctx.rotate(-heading);ctx.translate(-p.x,-p.z);ctx.lineCap=ctx.lineJoin='round'
  for(const a of green)if(a.box[0]<p.x+R&&a.box[2]>p.x-R&&a.box[1]<p.z+R&&a.box[3]>p.z-R)fill(ctx,a)
  const near=[...roadsNear(p.x,p.z,R)]
  for(const [test,color,extra] of [[r=>r.cls===5,ink.alley,0],[r=>r.cls===4,ink.street,0],[r=>r.cls<4,ink.main,1]]){
    ctx.strokeStyle=color
    for(const r of near)if(test(r)){ctx.lineWidth=Math.max(3,r.width*.85+extra);ctx.beginPath();line(ctx,r.p);ctx.stroke()}
  }
  velo(ctx,1.5)
  rail(ctx,3)
  subway(ctx,4)
  if(g.path&&g.target){ctx.strokeStyle='#17140f';ctx.lineWidth=11;ctx.beginPath();line(ctx,g.path);ctx.stroke();ctx.strokeStyle=ink.route;ctx.lineWidth=7;ctx.beginPath();line(ctx,g.path);ctx.stroke()}
  ctx.setTransform(1,0,0,1,0,0)
  const cs=Math.cos(-heading),sn=Math.sin(-heading)
  const put=(o,r,color,label,edge)=>{
    let x=((o.x-p.x)*cs-(o.z-p.z)*sn)*s,y=((o.x-p.x)*sn+(o.z-p.z)*cs)*s;const d=Math.hypot(x,y),m=half-r-8
    if(d>m){if(!edge)return;x*=m/d;y*=m/d}
    if(o.bixi)badge(ctx,half+x,half+y,r*2);else pin(ctx,half+x,half+y,r,color,label)
  }
  for(const b of docks)if(dist(b,p)<R)put({x:b.x,z:b.z,bixi:true},11)
  treasures.forEach(t=>{if(!g.found.has(t.id)&&dist(t,p)<90)put(t,7,'#ffc436')})
  for(const q of points(g))put(q,15,q.color,q.label,q.edge)
  for(const k of g.cops)put(k,11,Math.sin(g.clock*12+k.id)>0?'#ff4335':'#4d86ff','',true)
  for(const r of g.jobs.rivals)put(r,10,r.target?'#ff6a45':'#b98cff','',!!r.target)
  if(g.target&&(g.jobs.active||g.jobs.taxi||g.destination))put(g.target,13,ink.route,'',true)
  arrow(ctx,half,half,p.a-heading,17)
  const x=half-Math.sin(heading)*(half-20),y=half-Math.cos(heading)*(half-20)
  ctx.fillStyle='#f4ead8';ctx.font='700 25px "Barlow Condensed"';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#17140f';ctx.lineWidth=6;ctx.strokeText('N',x,y);ctx.fillText('N',x,y)
}

// ——— Full map
const paths={};for(const [k,test] of [['alley',r=>r.cls===5],['street',r=>r.cls===4],['main',r=>r.cls<4]]){paths[k]=new Path2D();for(const r of roads)if(test(r))line(paths[k],r.p)}
const track=new Path2D();for(const p of rails)line(track,p)
// Bike network, from protected tracks to shared streets.
const veloways={own:new Path2D(),lane:new Path2D(),shared:new Path2D()}
for(const q of cycle)line(veloways.own,q.p)
for(const r of roads){
  if(r.shared)line(veloways.shared,r.p)
  for(const [f,o] of [[r.left,-1],[r.right,1]])if(f&&f.kind!==6)line(veloways[f.kind===3?'own':f.kind===2?'lane':'shared'],r.p.length>1?Array.from({length:Math.ceil(r.length/18)+1},(_,i,n=Math.ceil(r.length/18))=>along(r,r.length*i/n,1,o*r.width*.3)):r.p)
}
const VELO=[['own','#46d17f','Piste protégée ou séparée',[]],['lane','#46d17f','Bande cyclable',[3,1.6]],['shared','#9fd8b4','Voie partagée ou vélorue',[.1,2.4]]]
function velo(ctx,w){for(const [k,c,,d] of VELO){ctx.strokeStyle=c;ctx.lineWidth=k==='shared'?w*.8:w;ctx.setLineDash(d.map(v=>v*w));ctx.stroke(veloways[k])}ctx.setLineDash([])}
const edge=new Path2D(),zone=new Path2D();for(const [a,b] of limits)line(edge,[a,b]);for(const q of quartiers)for(const {p} of q.rings){line(zone,p);zone.closePath()}
const labels=roads.filter(r=>r.name&&r.cls<5&&r.length>45).sort((a,b)=>a.cls-b.cls||b.length-a.length).map(r=>{const m=r.length/2;let i=1;while(r.at[i]<m)i++;const a=r.p[i-1],b=r.p[i];let t=Math.atan2(b.z-a.z,b.x-a.x);if(t>Math.PI/2-.02)t-=Math.PI;if(t<=-Math.PI/2-.02)t+=Math.PI;return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,t,name:short(r.name),cls:r.cls}})
// Tracks: a dark line with pale ties, as on paper maps.
function rail(ctx,w){ctx.lineCap='butt';ctx.strokeStyle='#17140f';ctx.lineWidth=w*1.7;ctx.stroke(track);ctx.strokeStyle='#d8cdb9';ctx.lineWidth=w;ctx.setLineDash([w*2.4,w*2]);ctx.stroke(track);ctx.setLineDash([]);ctx.lineCap='round'}
// Metro lines, as far as the installed city goes.
const tubes=metros.map(({color,track,stations,tail=-Infinity})=>{
  const path=new Path2D();let run=[]
  const close=()=>{if(run.length>1)line(path,run);run=[]}
  if(stations.length)for(const q of track)if(q.z>tail&&beyond(q.x,q.z)<60)run.push(q);else close()
  close();return {color,path}
})
function subway(ctx,w){ctx.lineWidth=w;ctx.globalAlpha=.75;for(const {color,path} of tubes){ctx.strokeStyle=color;ctx.stroke(path)}ctx.globalAlpha=1}
export const camera={x:0,z:0,s:.5}
// Districts on the map: a tint each, their limits, and their name from afar.
const TINTS=['#ffc62e','#7fd8ca','#e9a08f','#b9a3e3','#9fd07a','#8fb8ea']
const regions=quartiers.map((q,i)=>{
  const shape=new Path2D();let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9
  for(const {p,box:[a,b,c,d]} of q.rings){line(shape,p);shape.closePath();x0=Math.min(x0,a);z0=Math.min(z0,b);x1=Math.max(x1,c);z1=Math.max(z1,d)}
  return {name:q.nom,tint:TINTS[i%TINTS.length],shape,x0,z0,x1,z1,x:(x0+x1)/2,z:(z0+z1)/2}
})
const whole=['x0','z0','x1','z1'].map((k,i)=>Math[i<2?'min':'max'](...regions.map(r=>r[k])))
// The scale that shows every district at once.
// What the tabs and the card leave of the screen; `at` puts a place in its middle.
export function frame(){
  const m=el('map').getBoundingClientRect(),c=el('card').getBoundingClientRect(),aside=innerWidth>innerHeight&&innerHeight<560
  const l=c.width&&aside?c.right:0,t=c.width?58:0,b=c.width?aside?0:m.bottom-c.top:70,w=m.width-l,h=m.height-t-b
  return {w,h,at:(p,s)=>({x:p.x-l/2/s,z:p.z-(t-b)/2/s,s})}
}
const fit=()=>{const b=frame();return Math.min(b.w/(whole[2]-whole[0]),b.h/(whole[3]-whole[1]))*.94}
export const widest=()=>Math.min(.16,fit()*.8)
export function showCity(){Object.assign(camera,frame().at({x:(whole[0]+whole[2])/2,z:(whole[1]+whole[3])/2},fit()))}
export function atlas(g){
  const c=el('map'),b=c.getBoundingClientRect(),k=Math.min(2,devicePixelRatio)
  if(c.width!==Math.round(b.width*k)||c.height!==Math.round(b.height*k)){c.width=Math.round(b.width*k);c.height=Math.round(b.height*k)}
  const ctx=c.getContext('2d'),W=c.width,H=c.height,s=camera.s*k,X=x=>(x-camera.x)*s+W/2,Y=z=>(z-camera.z)*s+H/2
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#1f1c1b';ctx.fillRect(0,0,W,H)
  ctx.setTransform(s,0,0,s,W/2-camera.x*s,H/2-camera.z*s);ctx.lineCap=ctx.lineJoin='round'
  ctx.fillStyle=ink.land;ctx.fill(zone);for(const a of green)fill(ctx,a)
  const far=camera.s<.36
  if(far)for(const r of regions){ctx.globalAlpha=.2;ctx.fillStyle=r.tint;ctx.fill(r.shape)}ctx.globalAlpha=1
  if(camera.s>1.1){const w=W/2/s,h=H/2/s;ctx.fillStyle=ink.house;ctx.beginPath();buildings.forEach(o=>{const q=o.box??=box(o.p);if(q[2]<camera.x-w||q[0]>camera.x+w||q[3]<camera.z-h||q[1]>camera.z+h)return;line(ctx,o.p);ctx.closePath()});ctx.fill()}
  if(camera.s>.7){ctx.strokeStyle=ink.alley;ctx.lineWidth=Math.max(3,1.2/s);ctx.stroke(paths.alley)}
  ctx.strokeStyle=ink.street;ctx.lineWidth=Math.max(6,1.6/s);ctx.stroke(paths.street)
  ctx.strokeStyle=ink.main;ctx.lineWidth=Math.max(10,2.6/s);ctx.stroke(paths.main)
  if(camera.s>.3)velo(ctx,Math.max(1.6,1.7*k/s))
  rail(ctx,Math.max(2.4,1.5*k/s))
  subway(ctx,Math.max(4,3*k/s))
  for(const r of regions){ctx.globalAlpha=far?.9:.45;ctx.strokeStyle=r.tint;ctx.lineWidth=(far?2:1.5)/s*k;ctx.stroke(r.shape)}ctx.globalAlpha=1
  ctx.strokeStyle='#ff6a4588';ctx.lineWidth=2.5/s*k;ctx.setLineDash([14/s,9/s]);ctx.stroke(edge);ctx.setLineDash([])
  const way=g.preview||g.target&&g.path
  if(way?.length){ctx.beginPath();line(ctx,way);ctx.strokeStyle='#17140f';ctx.lineWidth=Math.max(12,9*k/s);ctx.stroke();ctx.strokeStyle=ink.route;ctx.lineWidth=Math.max(7,5*k/s);ctx.stroke()}
  ctx.setTransform(1,0,0,1,0,0)
  // From afar mere dots, under the names; then badges that grow.
  const wide=(camera.s<.15?3.4:Math.min(30,11+Math.log2(camera.s/.15)*5.5))*k
  for(const b of docks){const x=X(b.x),y=Y(b.z);if(x>-wide&&y>-wide&&x<W+wide&&y<H+wide)badge(ctx,x,y,wide)}
  const used=[],size=12.5*k;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
  if(far)for(const r of regions){
    const x=X(r.x),y0=Y(r.z),big=Math.min(34,Math.max(17,(r.x1-r.x0)*camera.s*.13))*k
    ctx.font='700 '+big+'px "Barlow Condensed"';const w=ctx.measureText(r.name).width
    // Neighbours' names must not run into each other: step up or down.
    const half=w/2+6*k,tall=big*.55,y=[0,1,-1,2,-2,3,-3].map(n=>y0+n*big*.6).find(y=>!used.some(q=>Math.abs(q.x-x)<q.a+half&&Math.abs(q.y-y)<q.h+tall))??y0
    used.push({x,y,a:half,h:tall});ctx.strokeStyle='#1f1c1b';ctx.lineWidth=6*k;ctx.strokeText(r.name,x,y);ctx.fillStyle=r.tint;ctx.fillText(r.name,x,y)
  }
  for(const l of labels){
    if(l.cls>3&&camera.s<.85||l.cls>2&&camera.s<.42||camera.s<.2)continue
    const x=X(l.x),y=Y(l.z);if(x<0||y<0||x>W||y>H)continue
    ctx.font=(l.cls<4?'700 ':'500 ')+size+'px "Barlow Condensed"';const w=ctx.measureText(l.name).width
    const a=Math.abs(Math.cos(l.t))*w/2+size*.7,h=Math.abs(Math.sin(l.t))*w/2+size*.7
    if(used.some(q=>Math.abs(q.x-x)<q.a+a&&Math.abs(q.y-y)<q.h+h||q.name===l.name&&Math.hypot(q.x-x,q.y-y)<430*k))continue
    used.push({x,y,a,h,name:l.name});ctx.save();ctx.translate(x,y);ctx.rotate(l.t);ctx.strokeStyle='#1f1c1b';ctx.lineWidth=4*k;ctx.strokeText(l.name,0,0);ctx.fillStyle='#f4ead8';ctx.fillText(l.name,0,0);ctx.restore()
  }
  // Faces last: they are what one looks for.
  const marks=points(g,camera.s>.9),picked=camera.pick
  for(const o of marks)if(!o.mission&&(!far||o.label==='P'||o.label==='M'||o.sight))pin(ctx,X(o.x),Y(o.z),(far&&(o.label==='M'||o.sight)?7:11)*k,o.color,o.label)
  for(const o of marks)if(o.mission&&o.mission!==camera.mission){ctx.globalAlpha=g.jobs.done.includes(o.mission.id)?.55:1;face(ctx,X(o.x),Y(o.z),15*k,o.look);ctx.globalAlpha=1}
  if(g.destination)pin(ctx,X(g.destination.x),Y(g.destination.z),8*k,ink.route)
  if(g.jobs.target)pin(ctx,X(g.jobs.target.x),Y(g.jobs.target.z),8*k,ink.route)
  arrow(ctx,X(g.player.x),Y(g.player.z),g.player.a,11*k)
  if(picked){
    const x=X(picked.x),y=Y(picked.z);ctx.fillStyle=ink.route;ctx.strokeStyle='#17140f';ctx.lineWidth=2.5*k;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-9*k,y-17*k);ctx.lineTo(x+9*k,y-17*k);ctx.closePath();ctx.fill();ctx.stroke()
    if(camera.mission)face(ctx,x,y-34*k,22*k,camera.mission.look,ink.route);else pin(ctx,x,y-27*k,13*k,ink.route,'')
  }
  if(camera.s<=.3||W<900*k||el('menu').classList.contains('pick'))return
  // Bike lanes and stations, once they show.
  ctx.translate(12*k,H-114*k);ctx.shadowColor='#000';ctx.shadowBlur=5*k;ctx.textAlign='left';ctx.font='600 '+13*k+'px "Barlow Condensed"'
  VELO.forEach(([,c,name,d],i)=>{const y=(28+i*22)*k;ctx.strokeStyle=c;ctx.lineWidth=3.4*k;ctx.lineCap='round';ctx.setLineDash(d.map(v=>v*3.4*k));ctx.beginPath();ctx.moveTo(24*k,y);ctx.lineTo(52*k,y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#f4ead8';ctx.fillText(name,62*k,y)})
  ctx.fillText('Station BIXI',62*k,94*k);ctx.shadowBlur=0;badge(ctx,38*k,94*k,17*k)
}
export function mapPoint(e){const b=el('map').getBoundingClientRect();return {x:camera.x+(e.clientX-b.left-b.width/2)/camera.s,z:camera.z+(e.clientY-b.top-b.height/2)/camera.s}}

const controls={
  car:[['↑ ↓ ← →','Conduire'],['Maj','Turbo'],['Espace','Déraper'],['F','Bagel'],['E','Descendre'],['T','Taxi'],['G','GPS mission'],['V','Son'],['M','Carte']],
  bike:[['↑ ↓ ← →','Pédaler'],['Maj','Sprint'],['F','Bagel'],['E','Descendre'],['G','GPS mission'],['M','Carte']],
  train:[['↑','Accélérer'],['↓','Freiner'],['E','Laisser les commandes'],['V','Son'],['M','Carte']],
  metro:[['↑ ↓ ← →','Marcher, monter à bord'],['Maj','Courir'],['C','S’accroupir'],['E','Sortir, près d’une porte'],['M','Carte']],
  place:[['↑ ↓ ← →','Marcher'],['Maj','Presser le pas'],['C','S’accroupir'],['E','Sortir, près d’une porte'],['M','Carte']],
  foot:[['↑ ↓ ← →','Marcher'],['Maj','Courir'],['Espace','Sauter'],['F','Frapper / bagel'],['E','Interagir'],['R','Mon char'],['G','GPS mission'],['V','Son'],['M','Carte']]
}
let mode='',chat=null
export function update(g){
  const p=g.player,j=g.jobs,now=g.car?g.riding?'bike':'car':g.metro?.cab?'train':g.metro?'metro':g.place?'place':'foot'
  if(now!==mode){mode=now;el('hud').dataset.mode=now==='metro'||now==='place'?'foot':now;el('help').innerHTML=controls[now].map(([k,l])=>'<span><kbd>'+k+'</kbd>'+l+'</span>').join('')}
  text('cash',g.cash.toLocaleString('fr-CA')+' $');text('street',g.street)
  const h=Math.floor(g.sky===1?11:g.sky===2?18.9:g.sky===3?23:g.hour),m=g.sky?0:Math.floor(g.hour%1*60);text('time',h+' h '+String(m).padStart(2,'0'))
  if(el('stars').dataset.n!==String(g.heat)){el('stars').dataset.n=g.heat;el('stars').innerHTML=Array.from({length:5},(_,i)=>'<i'+(i<g.heat?' class="on"':'')+'>★</i>').join('')}
  show('alert',g.heat);if(g.heat)text('alert',g.caught>.4?'Arrestation dans '+Math.ceil(2.6-g.caught)+' s':g.evasion?'Hors de vue · '+Math.ceil(g.hideTime-g.evasion)+' s':'Sème la police')
  el('health').firstElementChild.style.transform='scaleX('+Math.max(0,g.health/100)+')';el('health').classList.toggle('low',g.health<35)
  text('ammo',g.ammo+(g.ammo>1?' bagels':' bagel'))
  const b=g.metro?.board;text('speed',Math.round(Math.abs(b?b.v:p.speed)*3.6));el('boost').firstElementChild.style.transform='scaleX('+g.boost+')'
  if(g.car){el('engine').firstElementChild.style.transform='scaleX('+Math.max(0,g.car.health/100)+')';el('engine').classList.toggle('low',g.car.health<35);text('model',specs[g.car.style].name)}
  const contact=j.contact
  document.body.classList.toggle('filmed',!!g.chat)
  text('kind',j.active?j.active.name:j.taxi?'Taxi · course '+(j.fares+1)+(j.taxi.rider?' · '+j.taxi.pay+' $':''):g.destination?'GPS':contact?'Quelqu’un te cherche':'La ville est à toi')
  text('objective',j.active?j.text:j.taxi?(j.taxi.rider?'Dépose le client : '+j.taxi.to.name:'Va chercher le client'):g.destination?.mission?g.destination.mission.contact:g.destination?g.destination.name||'Ruelle':contact?contact.contact:treasures.length-g.found.size+' bagels dorés à trouver')
  const goal=g.target,far=goal?dist(p,goal):0
  const away=metres(g.guided&&!g.sheltered&&ahead(g.path,p)?.total||far),there=g.destination?.mission&&far<15
  text('detail',say(j.active&&j.current?.foot&&g.car&&far<30?'Arrête-toi et descends avec E : la suite se fait à pied':j.active?(goal?away:''):j.text?j.text+(goal?' · '+away:''):(goal?there?g.heat?'Sème la police avant de lui parler':'Arrête-toi et appuie sur E':away+(g.destination?.mission?' · '+goal.name:contact&&!g.destination?' · '+contact.place.name+' · G : m’y guider':''):'Explore les ruelles')))
  const left=j.taxi?.rider?j.taxi.time:j.time;text('clock',left>0?Math.floor(left/60)+':'+String(Math.floor(left%60)).padStart(2,'0'):'');el('clock').classList.toggle('low',left<15)
  el('detail').classList.toggle('brake',b?.tip==='Freine !')
  if(b){text('kind',b.line.name+' · '+b.to);text('objective',b.next);text('detail',b.tip);text('model','Métro')}
  const a=g.action,over=j.result&&g.clock<j.resultUntil&&!j.active;show('prompt',a&&!a.quiet&&!(over&&a.type==='talk'));if(a)el('prompt').lastElementChild.textContent=a.label
  show('go',j.hold>0);if(j.hold>0)text('go',Math.ceil(j.hold))
  el('hit').style.opacity=Math.min(.75,g.flash)
  const c=g.chat,said=c||(g.said?.t>=0?g.said:null),last=c&&c.beat===c.lines.length-1
  show('subtitle',!!said);if(said){text('who',said.name);text('speech',said.lines[said.beat])}
  const stage=c?(last?'fin':'suite'):''
  if(chat!==c||el('choices').dataset.stage!==stage){
    chat=c;el('choices').dataset.stage=stage;show('choices',!!c)
    if(c)el('choices').replaceChildren(...[last?['E',c.choices[0].label,c.pay,'next']:['E','Suite','','next'],['Échap',c.choices[1].label,'','later']].map(([key,label,extra,what])=>{
      const b=document.createElement('button'),k=document.createElement('kbd');k.textContent=key;b.append(k,label);b.dataset.choice=what
      if(extra){const i=document.createElement('i');i.textContent=extra;b.append(i)}return b}))
  }
  const named=(j.active||j.taxi)&&g.clock<j.titled&&!c;show('named',named);if(named)text('named',j.active?.name||'Taxi !')
  const r=j.result,on=r&&g.clock<j.resultUntil&&!j.active;show('result',on&&!c)
  if(on){el('result').className=r.won?'won':'lost';text('verdict',r.title);text('result-text',r.won?'':r.text);text('result-pay',r.pay?'+'+r.pay.toLocaleString('fr-CA')+' $':'');show('retry',!!r.retry)}
}
export function pinTarget(g,project){
  const q=g.target,on=q&&!g.metro&&(g.jobs.active||g.jobs.taxi||g.destination)
  if(!on){show('pin',false);return}
  const s=project({x:q.x,z:q.z,y:q.line?4.6:6.4});show('pin',s.show)
  if(s.show){el('pin').style.left=s.x+'%';el('pin').style.top=s.y+'%';text('pin',Math.round(dist(q,g.player))+' m')}
}
// The key to talk hangs by the person, not in the middle of the screen.
export function promptAt(g,project){
  const a=g.action,q=a?.type==='talk'&&spot(a.mission),s=q&&project({x:q.x,z:q.z,y:2.15}),b=el('prompt')
  b.classList.toggle('there',!!s?.show)
  b.style.left=s?.show?Math.max(12,Math.min(88,s.x))+'%':'';b.style.top=s?.show?Math.max(24,s.y)+'%':''
}

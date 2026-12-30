import {spot} from './cast.js'
import {rails,cycle,along,areas,roads,roadsNear,buildings,box,quartiers,limits,metro,beyond} from './city.js'
import {entrances,track as orange} from './metro.js'
import {stations as gas} from './gas.js'
import {maneuver,metres} from './gps.js'
import {dist,delta,missions,specs,treasures,short} from './game.js'

export const el=id=>document.getElementById(id)
const text=(id,v)=>{const o=el(id);if(o.textContent!==String(v))o.textContent=v}
const show=(id,v)=>{const o=el(id);if(o.hidden===!!v)o.hidden=!v}
const line=(ctx,p)=>{ctx.moveTo(p[0].x,p[0].z);for(let i=1;i<p.length;i++)ctx.lineTo(p[i].x,p[i].z)}
const TAU=Math.PI*2
const ink={land:'#2b2826',park:'#3f5a3a',water:'#33626c',alley:'#4a4340',street:'#8f867b',main:'#c9bda9',house:'#38322f',route:'#ffc62e'}
const green=areas.filter(a=>[1,5].includes(a.kind)).map(a=>({...a,box:box(a.p)}))
const fill=(ctx,a)=>{ctx.beginPath();line(ctx,a.p);ctx.closePath();ctx.fillStyle=a.kind===5?ink.water:ink.park;ctx.fill()}
function pin(ctx,x,y,r,color,label){
  ctx.fillStyle=color;ctx.strokeStyle='#17140f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.stroke()
  if(label){ctx.fillStyle='#17140f';ctx.font='700 '+r*1.35+'px "Barlow Condensed"';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x,y+r*.08)}
}
function arrow(ctx,x,y,a,s){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle='#fff';ctx.strokeStyle='#17140f';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(s*.75,s*.8);ctx.lineTo(0,s*.42);ctx.lineTo(-s*.75,s*.8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}
export function points(g,close=true){
  const list=[]
  if(!g.jobs.active)for(const m of g.jobs.available)list.push({...m.place,color:g.jobs.done.includes(m.id)?'#8f867b':'#ff6a45',label:m.contact[0],edge:m===g.jobs.contact,name:m.contact+' · '+m.name})
  list.push({x:g.home.x,z:g.home.z,color:'#4fe0b0',label:'P',name:'Planque'})
  for(const s of gas)list.push({x:s.x,z:s.z,color:'#f2b632',label:'E',name:'Essence '+s.name+' · '+s.street})
  for(const o of g.pins)if(!o.pack.failed)list.push({x:o.x,z:o.z,color:o.color,label:o.label,name:o.name})
  // From afar one mark per station; close up, every door.
  if(close)for(const e of entrances)list.push({x:e.x,z:e.z,color:'#4d9ae8',label:'M',name:'Métro '+e.st.name+' · '+e.name})
  else for(const m of metro)list.push({x:m.x,z:m.z,color:'#4d9ae8',label:'M',name:'Métro '+m.name})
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
    pin(ctx,half+x,half+y,r,color,label)
  }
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
const orangePath=new Path2D();line(orangePath,orange.filter(q=>beyond(q.x,q.z)<60))
function subway(ctx,w){ctx.strokeStyle='#f0852d';ctx.lineWidth=w;ctx.globalAlpha=.75;ctx.stroke(orangePath);ctx.globalAlpha=1}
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
const fit=()=>{const b=el('map').getBoundingClientRect();return Math.min(b.width/(whole[2]-whole[0]),b.height/(whole[3]-whole[1]))*.92}
export const widest=()=>Math.min(.16,fit()*.8)
export function showCity(){camera.x=(whole[0]+whole[2])/2;camera.z=(whole[1]+whole[3])/2;camera.s=fit()}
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
  if(g.path&&g.target){ctx.strokeStyle=ink.route;ctx.lineWidth=Math.max(7,5*k/s);ctx.beginPath();line(ctx,g.path);ctx.stroke()}
  ctx.setTransform(1,0,0,1,0,0)
  const used=[],size=12.5*k;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
  if(far)for(const r of regions){
    const x=X(r.x),y=Y(r.z),big=Math.min(34,Math.max(17,(r.x1-r.x0)*camera.s*.13))*k
    ctx.font='700 '+big+'px "Barlow Condensed"';const w=ctx.measureText(r.name).width
    used.push({x,y,a:w/2+6*k,h:big*.7});ctx.strokeStyle='#1f1c1b';ctx.lineWidth=6*k;ctx.strokeText(r.name,x,y);ctx.fillStyle=r.tint;ctx.fillText(r.name,x,y)
  }
  for(const l of labels){
    if(l.cls>3&&camera.s<.85||l.cls>2&&camera.s<.42||camera.s<.2)continue
    const x=X(l.x),y=Y(l.z);if(x<0||y<0||x>W||y>H)continue
    ctx.font=(l.cls<4?'700 ':'500 ')+size+'px "Barlow Condensed"';const w=ctx.measureText(l.name).width
    const a=Math.abs(Math.cos(l.t))*w/2+size*.7,h=Math.abs(Math.sin(l.t))*w/2+size*.7
    if(used.some(q=>Math.abs(q.x-x)<q.a+a&&Math.abs(q.y-y)<q.h+h||q.name===l.name&&Math.hypot(q.x-x,q.y-y)<430*k))continue
    used.push({x,y,a,h,name:l.name});ctx.save();ctx.translate(x,y);ctx.rotate(l.t);ctx.strokeStyle='#1f1c1b';ctx.lineWidth=4*k;ctx.strokeText(l.name,0,0);ctx.fillStyle='#f4ead8';ctx.fillText(l.name,0,0);ctx.restore()
  }
  for(const o of points(g,camera.s>.9))if(!far||o.label!=='E')pin(ctx,X(o.x),Y(o.z),10*k,o.color,o.label)
  if(g.destination)pin(ctx,X(g.destination.x),Y(g.destination.z),8*k,ink.route)
  if(g.jobs.target)pin(ctx,X(g.jobs.target.x),Y(g.jobs.target.z),8*k,ink.route)
  arrow(ctx,X(g.player.x),Y(g.player.z),g.player.a,11*k)
  // Legend
  ctx.fillStyle='#171310e0';ctx.fillRect(12*k,12*k,196*k,76*k);ctx.textAlign='left';ctx.font='600 '+13*k+'px "Barlow Condensed"'
  VELO.forEach(([,c,name,d],i)=>{const y=(28+i*22)*k;ctx.strokeStyle=c;ctx.lineWidth=3.4*k;ctx.lineCap='round';ctx.setLineDash(d.map(v=>v*3.4*k));ctx.beginPath();ctx.moveTo(24*k,y);ctx.lineTo(52*k,y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#f4ead8';ctx.fillText(name,62*k,y)})
}
export function mapPoint(e){const b=el('map').getBoundingClientRect();return {x:camera.x+(e.clientX-b.left-b.width/2)/camera.s,z:camera.z+(e.clientY-b.top-b.height/2)/camera.s}}

const controls={
  car:[['↑ ↓ ← →','Conduire'],['Maj','Turbo'],['Espace','Déraper'],['F','Bagel'],['E','Descendre'],['T','Taxi'],['G','GPS mission'],['M','Carte']],
  bike:[['↑ ↓ ← →','Pédaler'],['Maj','Sprint'],['F','Bagel'],['E','Descendre'],['G','GPS mission'],['M','Carte']],
  metro:[['↑ ↓ ← →','Marcher, monter à bord'],['Maj','Courir'],['C','S’accroupir'],['E','Sortir, près d’une porte'],['M','Carte']],
  place:[['↑ ↓ ← →','Marcher'],['Maj','Presser le pas'],['C','S’accroupir'],['E','Sortir, près d’une porte'],['M','Carte']],
  foot:[['↑ ↓ ← →','Marcher'],['Maj','Courir'],['Espace','Sauter'],['F','Frapper / bagel'],['E','Interagir'],['R','Mon char'],['G','GPS mission'],['M','Carte']]
}
let mode='',chat=null
export function update(g){
  const p=g.player,j=g.jobs,now=g.car?g.riding?'bike':'car':g.metro?'metro':g.place?'place':'foot'
  if(now!==mode){mode=now;el('hud').dataset.mode=now==='metro'||now==='place'?'foot':now;el('help').innerHTML=controls[now].map(([k,l])=>'<span><kbd>'+k+'</kbd>'+l+'</span>').join('')}
  text('cash',g.cash.toLocaleString('fr-CA')+' $');text('street',g.street)
  const h=Math.floor(g.sky===1?11:g.sky===2?18.9:g.sky===3?23:g.hour),m=g.sky?0:Math.floor(g.hour%1*60);text('time',h+' h '+String(m).padStart(2,'0'))
  if(el('stars').dataset.n!==String(g.heat)){el('stars').dataset.n=g.heat;el('stars').innerHTML=Array.from({length:5},(_,i)=>'<i'+(i<g.heat?' class="on"':'')+'>★</i>').join('')}
  show('alert',g.heat);if(g.heat)text('alert',g.caught>.4?'Arrestation dans '+Math.ceil(2.6-g.caught)+' s':g.evasion?'Hors de vue · '+Math.ceil(g.hideTime-g.evasion)+' s':'Sème la police')
  el('health').firstElementChild.style.transform='scaleX('+Math.max(0,g.health/100)+')';el('health').classList.toggle('low',g.health<35)
  text('ammo',g.ammo+(g.ammo>1?' bagels':' bagel'))
  text('speed',Math.round(Math.abs(p.speed)*3.6));el('boost').firstElementChild.style.transform='scaleX('+g.boost+')'
  if(g.car){el('engine').firstElementChild.style.transform='scaleX('+Math.max(0,g.car.health/100)+')';el('engine').classList.toggle('low',g.car.health<35);text('model',specs[g.car.style].name)}
  const contact=j.contact
  document.body.classList.toggle('filmed',!!g.chat)
  text('kind',j.active?j.active.name:j.taxi?'Taxi · course '+(j.fares+1):g.destination?'GPS':contact?'Quelqu’un te cherche':'La ville est à toi')
  text('objective',j.active?j.text:j.taxi?(j.taxi.rider?'Course à '+j.taxi.pay+' $':'Client en attente'):g.destination?.mission?g.destination.mission.contact:g.destination?g.destination.name||'Ruelle':contact?contact.contact:treasures.length-g.found.size+' bagels dorés à trouver')
  const goal=g.target,far=goal?dist(p,goal):0
  const away=metres(leg??far),there=g.destination?.mission&&far<15
  text('detail',j.active&&j.current?.foot&&g.car&&far<30?'Arrête-toi et descends avec E : la suite se fait à pied':j.active?(goal?away:''):j.text?j.text+(goal?' · '+away:''):(goal?there?g.heat?'Sème la police avant de lui parler':'Arrête-toi et appuie sur E':away+(g.destination?.mission?' · '+goal.name:contact&&!g.destination?' · '+contact.place.name+' · G : m’y guider':''):'Explore les ruelles'))
  const left=j.taxi?.rider?j.taxi.time:j.time;text('clock',left>0?Math.floor(left/60)+':'+String(Math.floor(left%60)).padStart(2,'0'):'');el('clock').classList.toggle('low',left<15)
  directions(g)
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
  const named=j.active&&g.clock<j.titled&&!c;show('named',named);if(named)text('named',j.active.name)
  const r=j.result,on=r&&g.clock<j.resultUntil&&!j.active;show('result',on&&!c)
  if(on){el('result').className=r.won?'won':'lost';text('verdict',r.title);text('result-text',r.won?'':r.text);text('result-pay',r.pay?'+'+r.pay.toLocaleString('fr-CA')+' $':'');show('retry',!!r.retry)}
}
// The next turn, in large type.
let asked=0,leg=null
function directions(g){
  const now=performance.now();if(now-asked<120)return;asked=now
  const m=g.guided&&!g.sheltered&&!(g.jobs.hold>0)&&g.path?maneuver(g.path,g.player):null,on=m&&m.total>18;leg=on?m.total:null;show('gps',on);if(!on)return
  el('gps').dataset.turn=m.type
  text('turn',m.type==='demi-tour'?'Fais demi-tour':m.type==='arrivee'?'Tout droit':m.d<14?'À '+m.type:'À '+m.type+' dans '+metres(m.d))
  text('onto',m.type==='arrivee'?'Arrivée dans '+metres(m.total):m.name||'Ruelle')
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

// Story jobs and the taxi. Missions come from the packs; their contacts and
// businesses are fictional, and every place is a real intersection.
import {corner,delta,route,measure,dist,nearestRoad,along,roads,beyond,generator,quartiers} from './city.js'
import {packs,refused} from './packs.js'
import {steps,sample} from './steps.js'
import {look} from './cast.js'
import {ahead,sampler} from './gps.js'

export const short=n=>n.replace(/^(Rue|Avenue|Boulevard) (de la |de l'|des |du |de |d')?/,'').replace(/ (Est|Ouest)$/,'')
// A place is a real corner, ["street","street"], or {x,z,nom}.
export function place(l){
  if(Number.isFinite(l?.x)&&Number.isFinite(l?.z))return {x:l.x,z:l.z,name:l.nom||''}
  if(!Array.isArray(l)||l.length!==2)throw Error('lieu illisible : '+JSON.stringify(l))
  const n=corner(...l);if(!n)throw Error('intersection introuvable : '+l.join(' / '))
  return {x:n.x,z:n.z,name:short(l[0])+' / '+short(l[1])}
}

// Where a new game begins, and the default hideout. A private pack may move it.
const usual=['Avenue du Mont-Royal Est','Rue Rivard'],mover=packs.findLast(p=>p.prive&&p.manifest.depart)
export let corners=mover?.manifest.depart||usual,start
try{start=place(corners)}catch(e){if(!mover)throw e;refused.push({id:mover.id+'/départ',nom:mover.nom,why:e.message});start=place(corners=usual)}
// Where else to begin: each district offers a few corners, "departs" in its pack.json.
export const departures=[]
for(const p of quartiers)for(const d of p.departs)try{departures.push({title:d.nom,...place(d.lieu)})}
catch(e){refused.push({id:p.id+'/départ',nom:d.nom||p.nom,why:e.message})}

// ——— Missions, from missions.json to what the game plays. The keys of a step
// are kept for the pack that defines its type, in `data`.
const TYPES={aller:'go',semer:'escape',cones:'cones',poursuite:'chase',course:'race'}
const full=(p,id)=>id.includes('/')?id:p.id+'/'+id
const need=(o,...keys)=>{for(const k of keys)if(o[k]==null||o[k]==='')throw Error('il manque « '+k+' »')}
function step(p,e){
  need(e,'type','texte')
  const type=TYPES[e.type]||full(p,e.type)
  if(type==='go')need(e,'lieu');if(type==='escape')need(e,'police');if(type==='cones')need(e,'lieux');if(type==='chase'||type==='race')need(e,'parcours')
  return {type,text:e.texte,data:e,clock:e.chrono,ammo:e.bagels,heat:e.police,foot:!!e.aPied,
    ...(e.lieu?{at:place(e.lieu)}:{}),...(e.lieux?{sites:e.lieux.map(place)}:{}),...(e.parcours?{path:e.parcours.map(place)}:{}),
    ...(type==='chase'?{hits:e.coups||4,color:parseInt((e.couleur||'#17171c').slice(1),16),lost:e.perdu||'La cible t’a semé.'}:{})}
}
export const missions=[]
for(const p of packs)for(const m of p.missions||[])try{
  need(m,'id','nom','contact','lieu','paie','intro','etapes','fin')
  if(!m.etapes.length)throw Error('aucune étape')
  if(missions.some(o=>o.id===full(p,m.id)))throw Error('id en double')
  missions.push({id:full(p,m.id),pack:p,name:m.nom,contact:m.contact,look:look(m.contact,m.allure),place:place(m.lieu),pay:m.paie,needs:(m.apres||[]).map(id=>full(p,id)),brief:m.intro,steps:m.etapes.map(e=>step(p,e)),end:m.fin})
}catch(e){refused.push({id:p.id+'/'+m.id,nom:m.nom||p.nom,why:e.message})}

export class Jobs{
  constructor(game){
    this.game=game;this.active=null;this.step=0;this.time=0;this.done=[]
    this.rivals=[];this.cones=[];this.progress=0;this.taxi=null;this.fares=0;this.result=null
    this.kinds=Object.create(steps) // packs add theirs before the first mission
  }
  get current(){return this.active?.steps[this.step]}
  // Missions whose pack still stands and whose steps are all known here.
  get all(){return missions.filter(m=>!m.pack.failed&&m.steps.every(s=>this.kinds[s.type]&&!this.kinds[s.type].pack?.failed))}
  open(m){return m.needs.every(id=>this.done.includes(id))}
  get available(){return this.all.filter(m=>this.open(m))}
  // Whoever waits on a sidewalk now: contacts, or the taxi's next client.
  get waiting(){return this.taxi?this.taxi.rider?[]:[this.taxi.client]:this.active?[this.active]:this.available}
  // Missions left to do, closest first.
  todo(p){return this.available.filter(m=>!this.done.includes(m.id)).sort((a,b)=>dist(a.place,p)-dist(b.place,p))}
  get contact(){
    // Only the next story contact shouts for attention; older ones stay on the map.
    return this.available.find(m=>!this.done.includes(m.id))||null
  }
  begin(m){
    const g=this.game
    this.stopTaxi()
    g.clearHeat();g.setDestination(null)
    this.active=m;this.step=-1;this.time=0;this.result=null
    this.advance()
  }
  // Taken up again from a saved game: at the start of the step one had reached.
  // Steps of a pack may lean on those before them: such a mission starts over.
  resume({id,etape,temps}){
    const g=this.game,m=this.available.find(m=>m.id===id);if(!m)return
    const n=m.steps[etape]&&m.steps.every(s=>!s.type.includes('/'))?etape:0
    if(!n){this.begin(m);return}
    this.stopTaxi();g.setDestination(null)
    this.active=m;this.step=n-1;this.time=temps>0?Math.max(25,temps):0;this.result=null
    this.advance()
    // The one being chased is still close by.
    const r=this.current?.type==='chase'&&this.rivals[0]
    if(r){let d=Infinity,at=0;for(let s=0;s<r.line.total;s+=5){const e=dist(sample(r,s),g.player);if(e<d){d=e;at=s}}r.s=Math.min(at+35,r.line.total);Object.assign(r,sample(r,r.s))}
  }
  advance(){
    const g=this.game
    if(this.step>=0)this.kinds[this.current.type].end?.(this.current,this)
    if(++this.step>=this.active.steps.length){this.finish(true);return}
    const s=this.current
    this.progress=0
    if(s.clock)this.time=s.clock
    this.kinds[s.type].begin?.(s,this)
    if(!this.active)return
    if(!this.step)this.titled=g.clock+5
    g.event('','gate')
  }
  finish(won,why=''){
    const g=this.game,m=this.active
    for(const c of this.cones)c.gone=true
    this.kinds[this.current?.type]?.end?.(this.current,this)
    this.cones=[];this.rivals=[];this.active=null;this.time=0;this.hold=0
    if(won){
      const first=!this.done.includes(m.id),pay=first?m.pay:Math.round(m.pay*.4)
      if(first)this.done.push(m.id)
      g.cash+=pay;g.event('','win');g.say(m.contact,m.end,3.6)
      this.result={won,title:'réussie',name:m.name,text:m.end,pay}
    }else{g.event('','alert');this.result={won,title:'ratée',name:m.name,text:why,pay:0,retry:m}}
    this.resultUntil=g.clock+6.5
    g.tell('mission',{id:m.id,won})
  }
  get target(){
    const s=this.current
    if(this.taxi)return this.taxi.rider?this.taxi.to:this.taxi.from
    return s&&this.kinds[s.type].target?.(s,this)||null
  }
  get text(){
    const s=this.current
    if(this.taxi){
      const t=this.taxi,near=dist(this.game.player,t.rider?t.to:t.from)<32
      return near?t.rider?'Arrête-toi ici':'Arrête-toi, on va monter':'Suis les flèches'
    }
    if(!s)return ''
    return this.kinds[s.type].text?.(s,this)??s.text
  }
  get position(){
    // Compare the distance left on the shared racing line.
    const s=this.current
    if(s?.type!=='race')return 1
    const line=this.rivals[0].line,gate=line.gates[this.progress]
    const mine=gate-dist(this.game.player,s.path[this.progress])
    return 1+this.rivals.filter(r=>r.s>mine).length
  }
  update(dt){
    const g=this.game,s=this.current
    if(this.taxi)this.drive(dt)
    if(!s)return
    if(this.hold>0){this.hold-=dt;return}
    if(this.time>0){this.time-=dt;if(this.time<=0){this.finish(false,'Trop tard : le temps est écoulé.');return}}
    for(const r of this.rivals)this.move(r,dt)
    if(g.metro)return // nothing up there can be reached from the tunnel
    this.kinds[s.type].update(s,dt,this)
  }
  move(r,dt){
    const {line}=r,s=this.current
    let goal=r.pace
    if(r.target){
      // Keep the chase catchable, but never let the target idle.
      const d=dist(r,this.game.player)
      goal=(d>140?11:d>60?16:20.5)*(1-r.hits*.09)
      if(r.stun>0){r.stun-=dt;goal=3}
    }else if(s?.type==='race')goal*=1+Math.max(-.1,Math.min(.1,(line.gates[this.progress]-r.s-dist(this.game.player,s.path[this.progress]))/700))
    const turn=Math.abs(Math.atan2(Math.sin(sample(r,r.s+13).a-r.a),Math.cos(sample(r,r.s+13).a-r.a)))
    goal*=1-Math.min(.55,turn*.5)
    r.speed+=Math.max(-26*dt,Math.min(11*dt,goal-r.speed))
    r.s+=r.speed*dt
    if(r.s>line.total)r.s=r.target?r.s-line.total:line.total
    const f=sample(r,r.s+1.5),b=sample(r,r.s-1.5),k=1-Math.exp(-dt*7)
    r.x+=((f.x+b.x)/2-r.x)*k;r.z+=((f.z+b.z)/2-r.z)*k
    const a=Math.atan2(f.x-b.x,b.z-f.z)
    r.a+=Math.atan2(Math.sin(a-r.a),Math.cos(a-r.a))*k
  }
  toggleTaxi(){
    const g=this.game
    if(this.taxi){this.stopTaxi('Taxi terminé');return}
    if(this.active||!g.car||g.car.style===5){g.message(this.active?'Finis d’abord ta mission':'Il te faut un char pour faire du taxi','warn');return}
    g.setDestination(null);this.fares=0;this.fare();this.titled=g.clock+4;g.event('','gate')
  }
  stopTaxi(message){if(this.taxi){this.taxi=null;if(message)this.game.message(message)}}
  fare(){
    const p=this.game.player
    const from=pickup(p,90,320),id='taxi/'+(this.clients=(this.clients||0)+1)
    this.taxi={from,rider:false,time:0,client:{id,place:from,look:look(id+Math.random())}}
  }
  drive(dt){
    const g=this.game,t=this.taxi,p=g.player
    if(!g.car){this.stopTaxi('Taxi terminé');return}
    const stopped=Math.abs(p.speed)<3
    if(!t.rider){
      if(dist(p,t.from)<11&&stopped){
        t.rider=true;t.to=pickup(p,500,1500)
        const l=measure(route(p,t.to));t.time=l/10+18;t.pay=Math.round(8+l*.045)
        g.event('','ok');g.say('Client',t.to.name+'. '+ASKS[Math.floor(Math.random()*ASKS.length)])
      }
      return
    }
    t.time-=dt
    if(t.time<=0){this.stopTaxi('Trop long : le client est parti sans payer. T pour recommencer');g.event('','alert');return}
    if(dist(p,t.to)<12&&stopped){
      const tip=Math.round(t.time*.6);this.fares++
      const pay=(t.pay+tip)*(1+Math.min(10,this.fares-1)*.1)
      g.cash+=Math.round(pay);g.message('Course payée   +'+Math.round(pay)+' $','win');this.fare()
    }
  }
}
const ASKS=['Pis pèse dessus, je suis en retard.','Passe pas par les cônes, s’il te plaît.','Je te laisse choisir le chemin.','Mon bus est jamais passé.','Fais attention aux nids-de-poule.','Tu prends-tu la carte ?']
// Somewhere to stop, on a way that starts in front of the player rather than behind.
function pickup(p,min,max){
  let best=null
  for(let i=0;i<14;i++){
    const q=curb(p,min,max),way=ahead(route(p,q),p),off=way&&way.length>12?Math.abs(delta(sampler(way)(10).a,p.a)):0
    if(!best||off<best.off)best={q,off}
    if(off<.6)break
  }
  return best.q
}
function curb(p,min,max){
  // Draw among the streets around, however large the city.
  const near=roads.filter(r=>r.cls!==5&&r.name&&r.length>=30&&dist(p,r.p[0])<max+r.length)
  for(let i=0;i<400&&near.length;i++){
    const r=near[Math.floor(Math.random()*near.length)]
    const q=along(r,r.length/2,1,r.width/2-1),d=dist(p,q)
    if(d>min&&d<max&&!beyond(q.x,q.z))return {x:q.x,z:q.z,name:r.name}
  }
  return {...start}
}
// Golden bagels hidden in the back alleys, ten to a district. Suburbs have few
// alleys or none: quiet residential streets make up the number.
export const treasures=[]
for(const q of quartiers){
  let n=0
  const hide=(own,where)=>{
    const random=generator(1642+own.length)
    for(let i=0;i<4000&&n<10&&own.length;i++){
      const r=own[Math.floor(random()*own.length)],o=where(r,20+random()*20)
      if(treasures.every(t=>dist(t,o)>240)){treasures.push({id:q.id+'/'+r.seed,x:o.x,z:o.z});n++}
    }
  }
  const own=c=>roads.filter(r=>r.q===q&&!r.fringe&&r.cls===c&&r.length>45)
  hide(own(5),along);if(n<10)hide(own(4),(r,s)=>along(r,s,1,r.width/2+1.3))
}

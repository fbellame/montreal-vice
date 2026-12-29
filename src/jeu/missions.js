// Story jobs and the taxi. Contacts and businesses are fictional; every place
// is a real intersection resolved from the street graph.
import {corner,monument,route,measure,dist,nearestRoad,along,roads,beyond,generator,nodes,quartiers} from './city.js'

const at=(a,b)=>{const n=corner(a,b);if(!n)throw Error('Intersection introuvable : '+a+' / '+b);return {x:n.x,z:n.z,name:short(a)+' / '+short(b)}}
export const short=n=>n.replace(/^(Rue|Avenue|Boulevard) (de la |de l'|des |du |de |d')?/,'').replace(/ (Est|Ouest)$/,'')
const MR='Avenue du Mont-Royal Est',SD='Rue Saint-Denis',SL='Boulevard Saint-Laurent'
const seconds=(points,speed,extra)=>Math.ceil(measure(route(points[0],points[1]))/speed+extra)
const tour=points=>points.slice(1).reduce((s,p,i)=>s+measure(route(points[i],p)),0)

// Where a new game begins, and the default hideout.
export const start=at(MR,'Rue Rivard')
const kitchen=at('Rue Saint-Viateur Ouest','Rue Waverly')
const drops=[at('Avenue Fairmount Ouest','Rue Clark'),at(SL,'Avenue Laurier Ouest'),at(SD,'Avenue Laurier Est'),at(MR,'Avenue Christophe-Colomb')]
const works=[at('Rue Rachel Est','Rue Saint-Hubert'),at('Rue Marie-Anne Est','Rue Berri'),at('Rue Rachel Est','Rue Drolet')]
const depot=at(MR,'Rue Fabre'),den=at('Rue Marie-Anne Est','Rue Garnier')
const alley=[at(SL,'Rue Prince-Arthur Ouest'),at('Rue Saint-Dominique','Rue Roy Est'),at('Avenue Coloniale','Avenue Duluth Est'),at('Rue Rachel Est','Rue De Bullion'),at('Avenue de l\'Hôtel-de-Ville','Rue Marie-Anne Est'),at('Rue Drolet',MR),at('Rue Drolet','Rue Rachel Est'),at('Avenue Duluth Est','Rue Drolet'),at(SD,'Rue Roy Est')]
const chase=[at(SD,'Rue Rachel Est'),at(SD,'Boulevard Saint-Joseph Est'),at('Boulevard Saint-Joseph Est','Rue de Brébeuf'),at('Rue De Brébeuf',MR),at(MR,'Avenue Papineau'),at('Avenue Papineau','Rue Rachel Est'),at('Rue Rachel Est','Avenue du Parc-La Fontaine'),at('Rue Rachel Est',SD)]
const heist=[at(SL,'Avenue des Pins Est'),at(SL,'Avenue du Mont-Royal Ouest'),at('Avenue du Parc','Avenue du Mont-Royal Ouest')]
// The monument sits off the roadway, so aim for the nearest point of the avenue.
const statue=nearestRoad(monument)
const summit={x:statue.x,z:statue.z,name:'Monument à George-Étienne Cartier'}

export const missions=[
  {id:'bagels',name:'Livraison tiède',contact:'Ginette',place:start,pay:600,
    brief:'Mon livreur est coincé derrière un camion de déménagement. Va chercher la fournée dans le Mile End et livre-la avant qu’elle refroidisse. Un bagel froid, c’est un beigne triste.',
    steps:[
      {type:'go',at:kitchen,text:'Va chercher la fournée dans le Mile End'},
      ...drops.map((p,i)=>({type:'go',at:p,text:'Livraison '+(i+1)+' sur 4 : '+p.name,...(i?{}:{clock:Math.ceil(tour([kitchen,...drops])/10+35)}),ammo:i===3?6:0}))
    ],end:'Encore tièdes ! Garde le reste du sac : lancé avec F, un bagel de la veille assomme son homme.'},
  {id:'cones',name:'Cône-traband',contact:'Réjean',place:at(SD,'Avenue Duluth Est'),pay:900,
    brief:'Trois chantiers, zéro ouvrier depuis 2019. Les cônes ont pris racine. Rentre dedans. Tous. La Ville croira à un coup de vent.',
    steps:[{type:'cones',sites:works,clock:Math.ceil(tour([at(SD,'Avenue Duluth Est'),...works])/8+55),text:'Renverse tous les cônes des trois chantiers'},{type:'escape',heat:2,text:'Un voisin a filmé. Sème la police'}],
    end:'On voit enfin la rue ! Ça va durer au moins une semaine.'},
  {id:'depot',name:'Le coup du dépanneur',contact:'Ti-Guy',place:at(MR,'Avenue De Lorimier'),pay:1500,
    brief:'Le proprio du dep m’a « emprunté » ma collection de cartes de hockey. Elle est derrière le comptoir. Tu entres, tu prends la mallette, tu ne touches pas aux chips.',
    steps:[{type:'go',at:depot,foot:true,text:'Descends et prends la mallette à pied'},{type:'escape',heat:3,text:'L’alarme ! Sème la police'},{type:'go',at:den,text:'Livre la mallette à Ti-Guy'}],
    end:'Ma recrue de 1971 ! Bon, il a mangé dessus. Mais quand même.'},
  {id:'tail',name:'Filature sur Saint-Denis',contact:'Maude',place:at('Rue Rachel Est','Rue Rivard'),pay:2000,
    brief:'Un gars en Safari noire revend des vignettes de stationnement contrefaites. Rattrape-le et arrête son char : quatre bons coups de pare-chocs, ou des bagels.',
    steps:[{type:'chase',path:chase,text:'Rattrape la Safari noire et percute-la'},{type:'go',at:at(SL,'Rue Marie-Anne Est'),text:'Rapporte les vignettes à Maude'}],
    end:'Secteur 14, valide jusqu’en 2094. C’est presque de l’art.'},
  {id:'race',name:'Grand Prix des ruelles',contact:'Zoé',place:alley[0],pay:2600,
    brief:'Pas de commanditaire, pas de bourse fédérale. Trois chars, huit portes, des rues étroites. Le premier rendu sur Saint-Denis gagne. Attention aux cordes à linge.',
    steps:[{type:'race',path:alley.slice(1),text:'Passe les portes et finis premier'}],
    end:'Mon beau-frère pleure dans son char. Belle course.'},
  {id:'boss',name:'Minuit sur la Main',contact:'Ginette',place:at(SL,'Avenue Duluth Est'),pay:5000,
    brief:'La Ville veut remplacer tous les fours à bois du quartier par des micro-ondes. Les trois dossiers sont dans des bureaux sur la Main. Ramasse-les et apporte tout au monument, au pied du mont Royal.',
    steps:[...heist.map((p,i)=>({type:'go',at:p,text:'Ramasse le dossier '+(i+1)+' sur 3',heat:i?1:2})),{type:'escape',heat:4,text:'Tout le poste de quartier est dehors. Disparais'},{type:'go',at:summit,text:'Rejoins le monument au pied de la montagne'}],
    end:'Le bagel est sauvé. Le Plateau t’appartient. Enfin, jusqu’au 1er juillet.'}
]

export class Jobs{
  constructor(game){
    this.game=game;this.active=null;this.step=0;this.time=0;this.done=[]
    this.rivals=[];this.cones=[];this.progress=0;this.taxi=null;this.fares=0;this.result=null
  }
  get current(){return this.active?.steps[this.step]}
  get available(){return missions.filter((m,i)=>i<=this.unlocked)}
  get unlocked(){let n=0;while(n<missions.length&&this.done.includes(missions[n].id))n++;return n}
  get contact(){
    // Only the next story contact shouts for attention; older ones stay on the map.
    return missions[this.unlocked]||null
  }
  begin(m){
    const g=this.game
    this.stopTaxi()
    g.clearHeat()
    this.active=m;this.step=-1;this.time=0;this.result=null
    this.advance()
  }
  advance(){
    const g=this.game
    if(++this.step>=this.active.steps.length){this.finish(true);return}
    const s=this.current
    this.progress=0
    if(s.clock)this.time=s.clock
    if(s.type==='escape'){this.time=0;g.wanted(s.heat-g.heat)}
    if(s.type==='cones')this.cones=s.sites.flatMap(p=>g.placeCones(p,6))
    if(s.type==='chase'){
      const line=s.path.slice(1).reduce((r,p,i)=>[...r,...route(s.path[i],p).slice(r.length?1:0)],[])
      this.rivals=[runner(line,1.5,2,0x17171c,19)];this.rivals[0].target=true;this.rivals[0].hits=0
      this.rivals[0].s=Math.min(35,this.rivals[0].line.total)
    }
    if(s.type==='race'){
      const from=this.active.place
      const line=[from,...s.path].slice(1).reduce((r,p,i)=>[...r,...route([from,...s.path][i],p).slice(r.length?1:0)],[])
      this.rivals=[[-1.7,0,0x1d9bd8,14.6],[1.7,1,0x8fce3f,13.9]].map(v=>runner(line,...v))
      const car=g.car||g.summon();g.car=car
      const pose=sample(this.rivals[0],0)
      Object.assign(car,{x:pose.x-Math.sin(pose.a)*6,z:pose.z+Math.cos(pose.a)*6,a:pose.a,speed:0,drift:0})
      this.hold=3
    }
    g.event('','gate')
  }
  finish(won,why=''){
    const g=this.game,m=this.active
    for(const c of this.cones)c.gone=true
    this.cones=[];this.rivals=[];this.active=null;this.time=0;this.hold=0
    if(won){
      const first=!this.done.includes(m.id),pay=first?m.pay:Math.round(m.pay*.4)
      if(first)this.done.push(m.id)
      g.cash+=pay;g.event('','win')
      this.result={won,title:'Mission réussie',name:m.name,text:m.end,pay}
    }else{g.event('','alert');this.result={won,title:'Mission échouée',name:m.name,text:why,pay:0,retry:m}}
    this.resultUntil=g.clock+6.5
  }
  get target(){
    const s=this.current,g=this.game
    if(this.taxi)return this.taxi.rider?this.taxi.to:this.taxi.from
    if(!s)return null
    if(s.type==='go')return s.at
    if(s.type==='race')return s.path[this.progress]
    if(s.type==='chase')return this.rivals[0]
    if(s.type==='cones'){
      let best=null
      for(const c of this.cones)if(!c.hit&&(!best||dist(c,g.player)<dist(best,g.player)))best=c
      return best
    }
    return null
  }
  get text(){
    const s=this.current
    if(this.taxi)return this.taxi.rider?'Dépose le client : '+this.taxi.to.name:'Va chercher le client'
    if(!s)return ''
    if(s.type==='cones')return s.text+' · '+this.cones.filter(c=>c.hit).length+' / '+this.cones.length
    if(s.type==='chase')return s.text+' · '+this.rivals[0].hits+' / 4'
    if(s.type==='race')return 'Porte '+(this.progress+1)+' sur '+s.path.length+' · position '+this.position+' / 3'
    return s.text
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
    const g=this.game,p=g.player,s=this.current
    if(this.taxi)this.drive(dt)
    if(!s)return
    if(this.hold>0){this.hold-=dt;return}
    if(this.time>0){this.time-=dt;if(this.time<=0){this.finish(false,'Trop tard : le temps est écoulé.');return}}
    for(const r of this.rivals)this.move(r,dt)
    if(g.metro)return // nothing up there can be reached from the tunnel
    if(s.type==='go'&&dist(p,s.at)<(s.foot?4:8)&&(s.foot?!g.car:Math.abs(p.speed)<60)){
      if(s.ammo)g.ammo+=s.ammo
      if(s.heat)g.wanted(s.heat)
      this.advance()
    }else if(s.type==='escape'&&!g.heat)this.advance()
    else if(s.type==='cones'&&this.cones.every(c=>c.hit)){this.time=0;this.advance()}
    else if(s.type==='race'&&dist(p,s.path[this.progress])<10){
      g.event('','gate')
      if(++this.progress===s.path.length){
        const place=1+this.rivals.filter(r=>r.s>=r.line.total).length
        this.progress--
        this.finish(place===1,'Tu finis '+place+'e. Coupe mieux tes virages et garde du turbo.')
      }
    }else if(s.type==='chase'){
      const r=this.rivals[0]
      if(r.hits>=4){this.rivals=[];g.loose.push(Object.assign(g.spawn(r.x,r.z,r.a,2,r.color),{health:20}));this.advance()}
      else if(dist(p,r)>330)this.finish(false,'La Safari t’a semé.')
    }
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
    this.fares=0;this.fare()
  }
  stopTaxi(message){if(this.taxi){this.taxi=null;if(message)this.game.message(message)}}
  fare(){
    const p=this.game.player
    this.taxi={from:pickup(p,90,320),rider:false,time:0,look:Math.floor(Math.random()*6)}
  }
  drive(dt){
    const g=this.game,t=this.taxi,p=g.player
    if(!g.car){this.stopTaxi('Taxi terminé');return}
    const stopped=Math.abs(p.speed)<1.5
    if(!t.rider){
      if(dist(p,t.from)<8&&stopped){
        t.rider=true;t.to=pickup(p,500,1500)
        const l=measure(route(p,t.to));t.time=l/10+18;t.pay=Math.round(8+l*.045)
        g.event('','ok')
      }
      return
    }
    t.time-=dt
    if(t.time<=0){this.stopTaxi('Le client est parti sans payer');g.event('','alert');return}
    if(dist(p,t.to)<10&&stopped){
      const tip=Math.round(t.time*.6);this.fares++
      const pay=(t.pay+tip)*(1+Math.min(10,this.fares-1)*.1)
      g.cash+=Math.round(pay);g.message('Course payée   +'+Math.round(pay)+' $','win');this.fare()
    }
  }
}
function pickup(p,min,max){
  for(let i=0;i<400;i++){
    const r=roads[Math.floor(Math.random()*roads.length)]
    if(r.cls===5||!r.name||r.length<30)continue
    const q=along(r,r.length/2,1,r.width/2-1),d=dist(p,q)
    if(d>min&&d<max&&!beyond(q.x,q.z))return {x:q.x,z:q.z,name:short(r.name)}
  }
  return {...start}
}
function runner(points,lane,style,color,pace){
  const at=[0]
  for(let i=1;i<points.length;i++)at.push(at[i-1]+dist(points[i],points[i-1]))
  const line={points,at,total:at.at(-1)}
  const r={line,lane,style,color,pace,s:0,speed:0,drift:0,health:100}
  // Where each checkpoint falls on the line, in order.
  line.gates=[];let from=0
  for(const g of alley.slice(1)){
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
// Golden bagels hidden in the back alleys, ten to a district.
export const treasures=[]
for(const q of quartiers){
  const lanes=roads.filter(r=>r.q===q&&!r.fringe&&r.cls===5&&r.length>45),random=generator(1642+lanes.length)
  for(let i=0,n=0;i<4000&&n<10&&lanes.length;i++){
    const r=lanes[Math.floor(random()*lanes.length)],o=along(r,20+random()*20)
    if(treasures.every(t=>dist(t,o)>240)){treasures.push({id:q.id+'/'+r.seed,x:o.x,z:o.z});n++}
  }
}

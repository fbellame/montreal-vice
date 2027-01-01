import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-500.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/racing-sans-one/latin-400.css'
import '@fontsource/yellowtail/latin-400.css'
import './style.css'
import {Game,missions,paints,treasures,short,dist} from './game.js'
import {nearestRoad,nodes,quartiers,tend,work,ready} from './city.js'
import {start,corners} from './missions.js'
import {title} from './title.js'
import {packs,prive,mine,refused,turn,onFail} from './packs.js'
import {add,remove} from './mine.js'
import {audio,wake,sound,state,toggle,tryOut,tune,fx} from '../audio.js'
import {metres} from './gps.js'
import {carte} from './carte-view.js'
import {touch} from './touch-view.js'
import {el,say,tactile,update,radar,atlas,promptAt,showCity,widest,camera,mapPoint,pinTarget} from './hud.js'
import {view} from './view.js'
import {snapshot,restore,usable} from './partie.js'
import {tour,visits} from './tournee.js'
import {venue} from './monuments.js'

// Fonts and the cover are a nicety: never hold the game up for them.
await Promise.race([Promise.all(['500 12px "Barlow Condensed"','600 34px "Barlow Condensed"','700 12px "Barlow Condensed"','700 30px Barlow','34px "Racing Sans One"','32px Yellowtail'].map(f=>document.fonts.load(f)).concat(el('loading').firstElementChild.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,3000))])
await new Promise(r=>setTimeout(r,30))
let until=0,open='title',tab='map',photo=false,look=0,drag=null,last=performance.now()
// The district one starts in has to stand before the game does.
const KEY='montreal-vice:v1'
let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY))}catch{}
// A pack just added that has a place to begin moves the hideout there, once.
const FRESH='montreal-vice:nouveau'
try{
  const id=sessionStorage.getItem(FRESH);sessionStorage.removeItem(FRESH)
  if(saved&&id&&packs.some(p=>p.id===id&&p.manifest.depart===corners)){saved.home={...start,set:false};localStorage.setItem(KEY,JSON.stringify(saved))}
}catch{}
const num=(v,max=1e9)=>Number.isFinite(v)&&v>=0&&v<=max
const asleep=q=>{until=performance.now()+4000;el('toast').textContent='Chargement impossible : '+q.nom+'. Nouvel essai…';el('toast').className='warn';el('toast').hidden=false}
async function settle(p){while(!ready(p)){tend(p,asleep,150);work(40);await new Promise(r=>setTimeout(r))}}
const left=usable(saved?.ou) // where the last game stopped
await settle(left||num(saved?.home?.x+1e5)&&num(saved?.home?.z+1e5)?left||saved.home:start)
const game=new Game((text,kind)=>{
  if(open==='title')return
  fx(kind);if(!text)return
  el('toast').textContent=say(text);el('toast').className=kind;el('toast').hidden=false;until=performance.now()+(kind==='win'?3600:2300)
})
// ——— Progress stays in this browser
if(saved&&num(saved.cash)&&Array.isArray(saved.done)&&num(saved.home?.x+1e5)&&num(saved.home?.z+1e5)){
  game.cash=Math.round(saved.cash);// Missions of an absent pack stay done; the first saves had no pack names.
  game.jobs.done=[...new Set(saved.done.filter(id=>typeof id==='string').map(id=>id.includes('/')?id:'base/'+id))]
  if(saved.memory&&typeof saved.memory==='object')game.memory=saved.memory
  game.home={x:saved.home.x,z:saved.home.z,name:String(saved.home.name||'Planque'),set:!!saved.home.set}
  game.found=new Set((Array.isArray(saved.found)?saved.found:[]).filter(i=>treasures.some(t=>t.id===i)))
  Object.assign(game.owned,{kit:!!saved.owned?.kit,tank:!!saved.owned?.tank})
  for(const [k,max] of [['paint',paints.length-1],['season',2],['sky',3],['radio',3],['ammo',99],['hour',23.99]])if(num(saved[k],max))game[k]=saved[k]
  // Games from before Vice 514 kept the old default: they tune in to it once.
  if(!saved.vice514&&game.radio)game.radio=3
  for(const k of ['traffic','parked','peds'])if(num(saved.density?.[k],3))game.setDensity(k,saved.density[k])
  game.first.color=paints[game.paint][1]
}else saved=null
let written=''
const visit=tour(game)
function save(){
  if(open==='title')return
  const {cash,home,owned,paint,season,sky,radio,ammo,hour,density}=game,data=JSON.stringify({vice514:true,density,cash,home,owned,paint,season,sky,radio,ammo,hour:Math.round(hour*100)/100,suivi:game.destination?.mission?.id,done:game.jobs.done,memory:game.memory,found:[...game.found],ou:visit.on?visit.before:snapshot(game)})
  if(data!==written)try{localStorage.setItem(KEY,data);written=data}catch{}
}
setInterval(save,2500);addEventListener('pagehide',save)
// A phone may drop a hidden page without another word.
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
if(saved)game.begin(left||game.home)
if(saved?.suivi)game.follow(game.jobs.available.find(m=>m.id===saved.suivi)||null)
const draw=view(game),canvas=document.querySelector('body>canvas')

// ——— Title screen
const broken=mine.map(m=>refused.find(r=>r.id===m.id&&r.why!=='coupé')).find(Boolean),there=mine.filter(m=>packs.some(p=>p.added&&p.id===m.id&&!p.failed))
const note=broken?broken.nom+' ne marche pas : '+broken.why:there.length?there.map(m=>'✓ '+m.nom).join(' · '):'N’ajoute que des packs de confiance'
const front=title({game,draw,start,saved,left:saved&&left,resume:()=>{
  if(saved&&left){const m=game.destination?.mission;restore(game,left);if(m&&!game.jobs.active)game.follow(m)}
  front.play()
  if(saved&&left)game.message(game.jobs.active?'On reprend : '+game.jobs.active.name:'On reprend où tu étais')
},visit:()=>{front.play();visitFrom(saved&&left||undefined)},prive,note,add:async file=>{
  const {id}=await add(file);turn(id,true);try{sessionStorage.setItem(FRESH,id)}catch{}
  location.reload()
},play:()=>{
  // The bars of a phone's browser take a third of the picture.
  wake();if(tactile())document.documentElement.requestFullscreen?.({navigationUI:'hide'})?.catch?.(()=>{})
  open=null;game.showcase=false;el('title').hidden=true;el('hud').hidden=false;draw.warm();last=performance.now();document.activeElement?.blur()
  if(location.hash!=='#nue')game.message('Bienvenue à Montréal')
}})
const play=front.play

// ——— The tour of the landmarks
function arrive(){const v=visit.here;look=0;keys.clear();game.message(v.note);guide()}
function visitFrom(before){if(visit.start(before))arrive();else game.message('Finis d’abord ce que tu as commencé','warn')}
function visitNext(){if(!visit.on)return;if(!visit.next)leaveTour();else if(visit.go())arrive();else game.message('Sème la police avant de continuer','warn')}
async function leaveTour(){
  const b=visit.before;if(!visit.on)return
  if(game.heat)game.clearHeat()
  game.begin(b);await settle(b);if(!visit.on)return // the streets first, then what stood in them
  visit.end();restore(game,b);draw.warm();last=performance.now();look=0;keys.clear();guide();game.message('De retour où tu étais')
}
let guided=null
function guide(){
  const now=visit.on?visit.at:-1;if(now===guided)return
  guided=now;el('tour').hidden=!visit.on;document.body.classList.toggle('touring',visit.on);if(!visit.on)return
  el('tour-count').textContent='Visite '+(visit.at+1)+' sur '+visits.length;el('tour-name').textContent=visit.here.name;el('tour-note').textContent=visit.here.note
  el('tour-next').querySelector('span').textContent=visit.next?'Suivant : '+visit.next.short:'Fin de la visite';el('tour-end').hidden=!visit.next
}
el('tour-next').onclick=()=>{visitNext();el('tour-next').blur()};el('tour-end').onclick=()=>{leaveTour();el('tour-end').blur()}

onFail(p=>game.message('Pack « '+p.nom+' » désactivé : il est en panne','warn'))

// ——— Menu
const button=(label,run,cls='')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=()=>{run();panel()};return b}
const row=(title,note,...actions)=>{const d=document.createElement('div');d.className='row';const t=document.createElement('div'),s=document.createElement('strong'),q=document.createElement('p');s.textContent=title;q.textContent=say(note);t.append(s,q);d.append(t,...actions);return d}
const buy=(price,run)=>()=>{if(game.cash<price){game.message('Il te manque '+(price-game.cash)+' $','warn');return}game.cash-=price;run();game.message('Installé   −'+price+' $','win')}
function panel(){
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',b.dataset.tab===tab)
  document.querySelector('[data-tab=keys]').textContent=tactile()?'Gestes':'Touches'
  el('menu').dataset.page=tab;el('purse').textContent=game.cash.toLocaleString('fr-CA')+' $'
  // The garage shows the car itself; the other pages, the street as it changes.
  game.showcase=open==='menu'&&tab==='garage'&&game.car===game.first&&!game.sheltered?'garage':false
  const box=el('panel'),was=box.scrollTop;box.replaceChildren()
  if(tab==='map'){
    map.open(!mapped);mapped=true
  }else if(tab==='garage'){
    const colors=document.createElement('div');colors.className='paints'
    paints.forEach(([name,c],i)=>{const b=button('',()=>{if(game.paint===i)return;buy(150,()=>{game.paint=i;game.first.color=c})()},game.paint===i?'on':'');b.style.background='#'+c.toString(16).padStart(6,'0');b.title=name;b.setAttribute('aria-label',name);colors.append(b)})
    box.append(row('Peinture de la Vortex',paints[game.paint][0]+' · 150 $ la couche'),colors,
      row('Kit moteur','Plus d’accélération et de vitesse',game.owned.kit?'Installé':button('1 200 $',buy(1200,()=>game.owned.kit=true))),
      row('Double bonbonne','Le turbo dure deux fois plus longtemps',game.owned.tank?'Installé':button('1 600 $',buy(1600,()=>game.owned.tank=true))),
      row('Remise en état','Carrosserie et moteur de la Vortex',button('100 $',buy(100,()=>{game.first.health=100;game.first.dead=false}))),
      row('Sac de bagels','Douze bagels de la veille',button('40 $',buy(40,()=>game.ammo+=12))))
  }else if(tab==='options'){
    const set=(title,key,names)=>{const d=document.createElement('div');d.className='choice';names.forEach((n,i)=>d.append(button(n,()=>game[key]=i,game[key]===i?'on':'')));box.append(row(title,''),d)}
    // Sound first: what one looks for most often.
    const level=(title,key)=>{
      const l=document.createElement('label'),t=document.createElement('strong'),o=document.createElement('output'),r=document.createElement('input');l.className='slide';t.textContent=title
      const say=()=>{o.textContent=audio[key]?Math.round(audio[key]*100)+' %':'Coupé'};Object.assign(r,{type:'range',min:0,max:100,step:5});r.value=Math.round(audio[key]*100)
      r.oninput=()=>{tune({[key]:r.value/100});say()};if(key==='effects')r.onchange=tryOut;say();l.append(t,o,r);box.append(l)
    }
    const how=state(),head=document.createElement('strong');head.textContent='Son';head.className='packs';box.append(head)
    box.append(row(how==='off'?'Le son est coupé':how==='on'?'Le son est activé':'Le son attend un geste',how==='off'?'':how==='on'?'Rien n’arrive ? Monte le volume de l’appareil, puis essaie.':'Touche « Essayer ».',button(how==='off'?'Activer':'Couper',()=>silence()),...(how==='off'?[]:[button('Essayer',()=>{tryOut();setTimeout(()=>{if(open==='menu'&&tab==='options')panel()},250)})])))
    set('Musique de fond','radio',stations)
    if(game.radio)level('Volume de la musique','music')
    level('Volume des bruits','effects')
    const town=document.createElement('strong');town.textContent='Ville';town.className='packs';box.append(town)
    // One slider per crowd; the streets change as it moves.
    const slide=(title,kind,max,note)=>{
      const l=document.createElement('label'),s=document.createElement('strong'),o=document.createElement('output'),r=document.createElement('input');l.className='slide'
      const say=()=>{o.textContent=note(game.density[kind])}
      Object.assign(r,{type:'range',min:0,max:max*100,step:5});r.value=Math.round(game.density[kind]*100)
      r.oninput=()=>{game.setDensity(kind,r.value/100);say()};s.textContent=title;say();l.append(s,o,r);box.append(l)
    }
    const percent=v=>Math.round(v*100)+' %'
    slide('Circulation automobile','traffic',3,v=>v?percent(v)+' · '+game.population.traffic+' chars en marche':'Aucune')
    slide('Voitures stationnées','parked',2,v=>v?percent(v):'Aucune')
    slide('Piétons','peds',3,v=>v?percent(v)+' · '+game.population.peds+' personnes':'Aucun')
    set('Saison','season',['Été','Automne','Hiver']);set('Lumière','sky',['Cycle','Jour','Fin du jour','Nuit'])
    // Packs: what is in the game, and what was left out.
    const flip=(id,on)=>button(on?'Activer':'Couper',()=>{save();turn(id,on);location.reload()})
    const drop=id=>mine.some(m=>m.id===id)?[button('Retirer',async()=>{save();await remove(id);location.reload()})]:[]
    const title=document.createElement('strong');title.textContent='Packs';title.className='packs';box.append(title)
    for(const p of packs)if(!p.failed)box.append(row(p.nom,[p.prive?'Privé':'',[p.manifest.auteurs].flat().filter(Boolean).map(a=>a.github||a.nom||a).join(', ')].filter(Boolean).join(' · '),flip(p.id,false),...drop(p.id)))
    for(const r of refused)box.append(row(r.nom,r.why==='coupé'?'Coupé':'Ne marche pas : '+r.why,...(r.id.includes('/')?[]:[flip(r.id,r.why==='coupé'),...drop(r.id)])))
    const s=document.createElement('small');s.textContent='Données : © les contributeurs d’OpenStreetMap (ODbL) · Ville de Montréal, arbres publics et limites des quartiers (CC BY 4.0). Contacts et missions fictifs.';box.append(s)
  }else{
    const d=document.createElement('dl');for(const [k,v] of tactile()?gestures:[['↑ ↓ ← →','Flèches, ZQSD ou WASD'],['Maj','Turbo ou course'],['Espace','Frein à main, saut à pied'],['E','Interagir, monter, descendre ; à bord du métro, conduire'],['F','Frapper de près, lancer un bagel de loin (ou clic)'],['T','Taxi'],['G','GPS vers la mission la plus proche ; encore G pour la suivante'],['R','Remettre le char sur la rue, ou le faire livrer'],['C','S’accroupir'],['L','Regarder derrière'],['K','Changer de saison'],['N','Changer de lumière'],['B','Musique : l’autre station, ou aucune'],['V','Couper ou remettre le son'],['P','Mode photo'],['M','Carte']]){const t=document.createElement('dt'),x=document.createElement('dd');t.textContent=k;x.textContent=v;d.append(t,x)}
    box.append(d);if(tactile())box.append(row('Mode photo','Touche l’image pour en sortir',(b=>{b.onclick=()=>{toggleMenu();press('KeyP')};return b})(button('Ouvrir',()=>{}))))
  }
  box.scrollTop=was
}
const gestures=[['Pouce gauche','Volant en char, marche à pied. À fond : courir'],['Gaz','Monte le pouce jusqu’à Turbo, ou glisse-le sur Frein, sans le lever'],['Glisser','À droite de l’écran : regarder autour'],['Coup vers le haut','Sauter, à pied'],['Coup vers le bas','S’accroupir ou se relever'],['Toucher','Un contact pour lui parler, un char tout près pour monter, un passant pour lui lancer un bagel'],['Sortir','Le char freine et tu descends'],['Conduire le métro','Une fois à bord : Gaz, puis Frein pour arrêter au quai'],['GPS','La mission la plus proche ; encore pour la suivante'],['Dépanner','Remettre le char sur la rue. À pied, « Mon char » le fait livrer'],['Carte','Fais défiler les missions, ou touche un visage ou une rue ; écarte deux doigts pour zoomer']]
const stations=['Aucune','Radio Ruelle','La Main 88','Vice 514']
// The loudspeaker, wherever it is drawn: in the street, in the menu, on the V key.
function speakers(){for(const b of document.querySelectorAll('[data-sound]')){b.classList.toggle('mute',audio.muted);b.setAttribute('aria-pressed',audio.muted);b.setAttribute('aria-label',audio.muted?'Remettre le son':'Couper le son')}}
function silence(){const off=toggle();speakers();if(open==='menu'){if(tab==='options')panel()}else game.message(off?'Son coupé':'Son activé')}
el('hush').onclick=silence
let mapped=false
function toggleMenu(){
  if(open==='title')return
  open=open==='menu'?null:'menu';keys.clear();thumbs.clear();el('menu').hidden=open!=='menu';el('hud').hidden=!!open;document.body.classList.toggle('paused',!!open)
  if(open){tab='map';mapped=false;panel()}
  else{game.showcase=false;game.preview=null;map.halt();refreshPath();document.activeElement?.blur()}
}
const map=carte({game,visit:()=>{toggleMenu();visitFrom()},close:()=>{if(open==='menu')toggleMenu()},dev:import.meta.env.DEV})
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;panel();el('panel').scrollTop=0}
el('continue').onclick=el('radar-button').onclick=toggleMenu
const zoom=(k,e)=>{map.halt();const b=e&&mapPoint(e);camera.s=Math.max(widest(),Math.min(5,camera.s*k));if(b){const c=mapPoint(e);camera.x+=b.x-c.x;camera.z+=b.z-c.z}atlas(game)}
el('center').onclick=()=>map.me();el('city').onclick=()=>map.city()
el('map').addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0016),e)},{passive:false})
let pan=null
const tips=new Map(),spread=()=>{const [a,b]=[...tips.values()];return {d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2}}
const lift=e=>tips.delete(e.pointerId)
el('map').addEventListener('pointercancel',e=>{lift(e);pan=null})
el('map').onpointerdown=e=>{tips.set(e.pointerId,e);if(tips.size===2)pan=null;if(tips.size>1)return;el('map').setPointerCapture(e.pointerId);pan={x:e.clientX,y:e.clientY,cx:camera.x,cz:camera.z,far:0}}
el('map').onpointermove=e=>{
  if(tips.size===2&&tips.has(e.pointerId)){const a=spread();tips.set(e.pointerId,e);const b=spread();camera.x-=(b.clientX-a.clientX)/camera.s;camera.z-=(b.clientY-a.clientY)/camera.s;zoom(b.d/a.d,b);return}
  if(open==='title')front.hover(e);if(!pan)return;const dx=e.clientX-pan.x,dy=e.clientY-pan.y;pan.far=Math.max(pan.far,Math.hypot(dx,dy));if(pan.far>5){map.halt();camera.x=pan.cx-dx/camera.s;camera.z=pan.cz-dy/camera.s;atlas(game)}}
el('map').onpointerup=e=>{
  lift(e)
  const click=pan&&pan.far<=5;pan=null;if(!click)return
  if(open==='title'){front.pick(e);return}
  map.touch(e)
}
import {route} from './city.js'
function refreshPath(){game.path=game.target?route(game.player,game.target):null}

// ——— Input
const keys=new Set(),held=(...c)=>c.some(k=>keys.has(k))
function press(code){
  wake()
  if(open==='title')return
  if(photo){if(code==='KeyP'||code==='Escape'){photo=false;el('hud').hidden=false}return}
  if(game.chat){if(code==='KeyE'||code==='Enter'||code==='Space')game.next();else if(code==='Escape'||code==='Digit2')game.answer(1);else if(code==='Digit1')game.answer(0);keys.clear();return}
  if(code==='KeyM'||code==='Escape'){toggleMenu();return}
  if(code==='KeyV'){silence();return}
  if(open){if(tab==='map'){if(code==='ArrowLeft')map.turn(-1);else if(code==='ArrowRight')map.turn(1);else if(code==='Enter')map.go()}return}
  if(code==='KeyN'){game.sky=(game.sky+1)%4;game.message(['Cycle jour et nuit','Plein jour','Fin du jour','Nuit'][game.sky]);return}
  if(code==='KeyK'){game.season=(game.season+1)%3;game.message(['Été','Automne','Hiver : ça glisse !'][game.season]);return}
  if(code==='KeyB'){game.radio=(game.radio+1)%stations.length;game.message(game.radio?stations[game.radio]+(venue(game)?', à la sortie':''):'Sans musique');return}
  if(code==='KeyP'){photo=true;keys.clear();el('hud').hidden=true;return}
  if(code==='KeyG'){game.cycle();return}
  if(code==='KeyT'){game.jobs.toggleTaxi();return}
  if(code==='KeyR'){game.reset();return}
  if(code==='KeyC'){game.crouch();return}
  if(code==='KeyJ'&&visit.on){visitNext();return}
  if(code==='KeyF'){game.fire();return}
  if(code==='KeyE'){keys.clear();game.interact();return}
  if(code==='Enter'&&!el('retry').hidden&&!el('result').hidden){el('retry').click();return}
  if(code==='Space'&&!game.car&&!game.metro?.cab){game.jump();return}
  keys.add(code)
}
addEventListener('keydown',e=>{
  if(e.target.type==='range'&&e.code.startsWith('Arrow'))return
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(open==='title'){front.key(e);return}
  if((e.code==='Enter'||e.code==='Space')&&e.target.closest?.('#menu button,#menu a,#choices button'))return
  if(e.code==='Space'||e.code.startsWith('Arrow')||e.code==='Enter')e.preventDefault()
  if(!e.repeat)press(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>keys.clear())
el('prompt').onclick=()=>press('KeyE')
el('choices').onclick=e=>{const b=e.target.closest('[data-choice]');if(b)b.dataset.choice==='next'?game.next():game.answer(1)}
el('retry').onclick=()=>{const m=game.jobs.result?.retry;if(!m)return;game.jobs.result=null;game.clearHeat();game.begin(m.place);game.jobs.begin(m)}
const thumbs=touch({game,draw,press})
canvas.addEventListener('pointerdown',e=>{if(!open&&game.chat){game.next();return}if(open)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,a:look,id:e.pointerId,far:0,t:performance.now()}})
canvas.addEventListener('pointermove',e=>{if(e.pointerId!==drag?.id)return;drag.far=Math.max(drag.far,Math.abs(e.clientX-drag.x));look=drag.a-(e.clientX-drag.x)*Math.PI*2/innerWidth})
canvas.addEventListener('pointerup',()=>{if(drag&&drag.far<5&&performance.now()-drag.t<260){if(!photo)game.fire();else if(tactile())press('KeyP')}})
canvas.addEventListener('lostpointercapture',()=>drag=null)
addEventListener('resize',()=>{if(open==='menu'||front.mapped)atlas(game)})

// ——— Loop
const speaker={get player(){return game.player},get car(){return game.riding?null:game.car},get clock(){return game.clock},get heat(){return game.heat},get inside(){return game.sheltered},get venue(){return venue(game)},get rail(){return game.metro?.ride?.v||0},ops:{flying:false,get radio(){return game.radio}}}
let tick=0,tended=0,waiting=false
function frame(now){
  const dt=Math.min(.08,Math.max(.001,(now-last)/1000));last=now
  if((tended-=dt)<=0){tended=.4;tend(game.player,asleep)}
  // Far jumps (a hideout across town, a slow network) wait for the streets to stand.
  if(!ready(game.player)){
    waiting=true;el('loading').hidden=open==='title';work(40);sound(speaker,true);if(now>until)el('toast').hidden=true;requestAnimationFrame(frame);return
  }
  if(waiting){waiting=false;el('loading').hidden=true;game.traffic=[];game.peds=[];game.refresh();game.populate(true);if(open!=='title')draw.warm();last=performance.now()}
  work(4)
  sound(speaker,!!open||photo,open==='menu')
  if(open!=='menu'){
    if(!open&&!photo){
      const k={up:held('ArrowUp','KeyW','KeyZ'),down:held('ArrowDown','KeyS'),left:held('ArrowLeft','KeyA','KeyQ'),right:held('ArrowRight','KeyD'),brake:held('Space'),turbo:held('ShiftLeft','ShiftRight')}
      const t=thumbs.input();for(const i in t)k[i]=typeof t[i]==='boolean'?t[i]||k[i]:t[i]
      for(let n=dt;n>1e-5;n-=1/90)game.update(Math.min(n,1/90),k)
      if(!drag)look*=Math.exp(-dt*5)
    }
    // The street lives behind the title too.
    if(open==='title'){front.tick(now);for(let n=dt;n>1e-5;n-=1/60)game.update(Math.min(n,1/60),{})}
    const heading=draw(dt,held('KeyL')?Math.PI:thumbs.on&&!open&&!photo?thumbs.look(dt):look)
    visit.tick();guide()
    if(!open){update(game);thumbs.draw(dt);pinTarget(game,draw.project);promptAt(game,draw.project);if((tick^=1))radar(game,heading)}
  }
  else if(tab==='map')map.tick(dt)
  else draw(dt)
  if(now>until)el('toast').hidden=true
  requestAnimationFrame(frame)
}
el('loading').hidden=true;speakers();front.show()
if(import.meta.env.DEV||location.hash==='#test')Object.assign(window,{game,visit,draw,play,dist,nearestRoad,quartiers,route,packs,refused,nodes})
requestAnimationFrame(frame)

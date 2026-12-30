import '@fontsource/barlow/500.css'
import '@fontsource/barlow/700.css'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/racing-sans-one'
import '@fontsource/yellowtail'
import './style.css'
import {Game,missions,paints,treasures,short,dist} from './game.js'
import {nearestRoad,nodes,quartiers,tend,work,ready} from './city.js'
import {start} from './missions.js'
import {title} from './title.js'
import {packs,prive,refused,turn,onFail} from './packs.js'
import {wake,sound,toggle,fx} from '../audio.js'
import {metres} from './gps.js'
import {touch} from './touch-view.js'
import {el,say,tactile,update,radar,atlas,promptAt,showCity,widest,camera,mapPoint,pinTarget} from './hud.js'
import {view} from './view.js'

// Fonts are a nicety: never hold the game up for them.
await Promise.race([Promise.all(['500 12px "Barlow Condensed"','600 34px "Barlow Condensed"','700 12px "Barlow Condensed"','700 30px Barlow','34px "Racing Sans One"','32px Yellowtail'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,3000))])
await new Promise(r=>setTimeout(r,30))
let until=0,open='title',tab='jobs',photo=false,look=0,drag=null,last=performance.now(),mute=false
// The district one starts in has to stand before the game does.
const KEY='montreal-vice:v1'
let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY))}catch{}
const num=(v,max=1e9)=>Number.isFinite(v)&&v>=0&&v<=max
const asleep=q=>{until=performance.now()+4000;el('toast').textContent='Chargement impossible : '+q.nom+'. Nouvel essai…';el('toast').className='warn';el('toast').hidden=false}
async function settle(p){while(!ready(p)){tend(p,asleep);work(40);await new Promise(r=>setTimeout(r))}}
await settle(num(saved?.home?.x+1e5)&&num(saved?.home?.z+1e5)?saved.home:start)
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
  for(const [k,max] of [['paint',paints.length-1],['season',2],['sky',3],['radio',2],['ammo',99],['hour',23.99]])if(num(saved[k],max))game[k]=saved[k]
  for(const k of ['traffic','parked','peds'])if(num(saved.density?.[k],3))game.setDensity(k,saved.density[k])
  game.first.color=paints[game.paint][1]
}else saved=null
let written=''
function save(){
  if(open==='title')return
  const {cash,home,owned,paint,season,sky,radio,ammo,hour,density}=game,data=JSON.stringify({density,cash,home,owned,paint,season,sky,radio,ammo,hour:Math.round(hour*100)/100,suivi:game.destination?.mission?.id,done:game.jobs.done,memory:game.memory,found:[...game.found]})
  if(data!==written)try{localStorage.setItem(KEY,data);written=data}catch{}
}
setInterval(save,2500);addEventListener('pagehide',save)
if(saved)game.begin(game.home)
if(saved?.suivi)game.follow(game.jobs.available.find(m=>m.id===saved.suivi)||null)
const draw=view(game),canvas=document.querySelector('body>canvas')

// ——— Title screen
const front=title({game,draw,start,saved,prive,play:()=>{
  // The bars of a phone's browser take a third of the picture.
  if(tactile())document.documentElement.requestFullscreen?.({navigationUI:'hide'})?.catch?.(()=>{})
  wake();open=null;game.showcase=false;el('title').hidden=true;el('hud').hidden=false;draw.warm();last=performance.now();document.activeElement?.blur()
  if(location.hash!=='#nue')game.message('Bienvenue à Montréal')
}})
const play=front.play

onFail(p=>game.message('Pack « '+p.nom+' » désactivé : il est en panne','warn'))

// ——— Menu
const button=(label,run,cls='')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=()=>{run();panel();atlas(game)};return b}
const row=(title,note,...actions)=>{const d=document.createElement('div');d.className='row';const t=document.createElement('div'),s=document.createElement('strong'),q=document.createElement('p');s.textContent=title;q.textContent=say(note);t.append(s,q);d.append(t,...actions);return d}
const buy=(price,run)=>()=>{if(game.cash<price){game.message('Il te manque '+(price-game.cash)+' $','warn');return}game.cash-=price;run();game.message('Installé   −'+price+' $','win')}
const lead=m=>()=>{game.follow(m);refreshPath();toggleMenu();game.message('GPS : '+m.contact+' · '+m.name)}
const guide=p=>()=>{if(!game.setDestination(p))game.message('Hors de la ville jouable','warn');else toggleMenu()}
function panel(){
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',b.dataset.tab===tab)
  document.querySelector('[data-tab=keys]').textContent=tactile()?'Gestes':'Touches'
  const box=el('panel'),j=game.jobs;box.replaceChildren()
  if(tab==='jobs'){
    if(j.active)box.append(row(j.active.name,j.text,button('Abandonner',()=>j.finish(false,'Tu as laissé tomber.'))))
    if(game.destination&&!j.active)box.append(row('GPS',(m=>m?m.contact+' · '+m.name:game.destination.name||'Ruelle')(game.destination.mission),button('Arrêter',()=>game.setDestination(null)),...game.destination.mission?[]:[button('En faire ma planque',()=>{game.setHome(game.destination);game.setDestination(null);game.message('Nouvelle planque : '+game.home.name,'win')})]))
    // What can be done now, closest first; then what is done; then what waits.
    const near=(a,b)=>dist(a.place,game.player)-dist(b.place,game.player),over=m=>j.done.includes(m.id)
    for(const m of [...j.todo(game.player),...j.available.filter(over).sort(near)])box.append(row((over(m)?'✓ ':'')+m.name,m.contact+' · '+m.place.name+' · '+metres(dist(m.place,game.player)),...(j.active?[]:[
      // For those who test a pack: be there at once.
      ...(import.meta.env.DEV?[button('Sauter là',()=>{game.follow(m);game.begin(m.place);toggleMenu()})]:[]),
      game.destination?.mission===m?button('GPS actif',()=>toggleMenu(),'on'):button('Y aller',lead(m))])))
    for(const m of j.all.filter(m=>!j.open(m)))box.append(row('🔒 Mission à débloquer','Termine d’abord : '+m.needs.filter(id=>!j.done.includes(id)).map(id=>{const o=missions.find(o=>o.id===id);return o?j.open(o)?o.name:'la mission précédente':'une mission d’un pack absent'}).join(', ')))
    box.append(row('Taxi','En char, appuie sur T : va chercher le client, arrête-toi pour qu’il monte, puis dépose-le à temps. Chaque course de suite paie plus. T pour arrêter.',...(j.active?[]:[button(j.taxi?'Arrêter':'Commencer',()=>{const was=j.taxi;j.toggleTaxi();if(!was&&j.taxi)toggleMenu()})])))
    box.append(row('Planque',game.home.name,button('Y aller',guide(game.home))),row('Bagels dorés',game.found.size+' sur '+treasures.length+' trouvés dans les ruelles : dix par quartier. Ils apparaissent sur le radar de près.'))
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
    set('Saison','season',['Été','Automne','Hiver']);set('Lumière','sky',['Cycle','Jour','Fin du jour','Nuit']);set('Radio','radio',stations)
    box.append(row('Son',mute?'Coupé':'Activé',button(mute?'Activer':'Couper',()=>mute=toggle())))
    // Packs: what is in the game, and what was left out.
    const flip=(id,on)=>button(on?'Activer':'Couper',()=>{save();turn(id,on);location.reload()})
    const title=document.createElement('strong');title.textContent='Packs';title.className='packs';box.append(title)
    for(const p of packs)if(!p.failed)box.append(row(p.nom,[p.prive?'Privé':'',[p.manifest.auteurs].flat().filter(Boolean).map(a=>a.github||a.nom||a).join(', ')].filter(Boolean).join(' · '),flip(p.id,false)))
    for(const r of refused)box.append(row(r.nom,r.why==='coupé'?'Coupé':'Ne marche pas : '+r.why,...(r.id.includes('/')?[]:[flip(r.id,r.why==='coupé')])))
    const s=document.createElement('small');s.textContent='Données : © les contributeurs d’OpenStreetMap (ODbL) · Ville de Montréal, arbres publics et limites des quartiers (CC BY 4.0). Contacts et missions fictifs.';box.append(s)
  }else{
    const d=document.createElement('dl');for(const [k,v] of tactile()?gestures:[['↑ ↓ ← →','Flèches, ZQSD ou WASD'],['Maj','Turbo ou course'],['Espace','Frein à main, saut à pied'],['E','Interagir, monter, descendre'],['F','Frapper de près, lancer un bagel de loin (ou clic)'],['T','Taxi'],['G','GPS vers la mission la plus proche ; encore G pour la suivante'],['R','Remettre le char sur la rue, ou le faire livrer'],['C','S’accroupir'],['L','Regarder derrière'],['K','Changer de saison'],['N','Changer de lumière'],['B','Radio'],['V','Son'],['P','Mode photo'],['M','Carte']]){const t=document.createElement('dt'),x=document.createElement('dd');t.textContent=k;x.textContent=v;d.append(t,x)}
    box.append(d);if(tactile())box.append(row('Mode photo','Touche l’image pour en sortir',button('Ouvrir',()=>{toggleMenu();press('KeyP')})))
  }
}
const gestures=[['Pouce gauche','Volant en char, marche à pied. À fond : courir'],['Gaz','Monte le pouce jusqu’à Turbo, ou glisse-le sur Frein, sans le lever'],['Glisser','À droite de l’écran : regarder autour'],['Coup vers le haut','Sauter, à pied'],['Coup vers le bas','S’accroupir ou se relever'],['Toucher','Un contact pour lui parler, un char tout près pour monter, un passant pour lui lancer un bagel'],['GPS','La mission la plus proche ; encore pour la suivante'],['Dépanner','Remettre le char sur la rue. À pied, « Mon char » le fait livrer'],['Radar','Carte et menu']]
const stations=['Silence','Radio Ruelle','La Main 88']
function toggleMenu(){
  if(open==='title')return
  open=open==='menu'?null:'menu';keys.clear();thumbs.clear();el('menu').hidden=open!=='menu'
  if(open){showCity();panel();atlas(game);el('legend').textContent=tactile()?'Touche pour tracer un itinéraire · écarte deux doigts pour zoomer':'Clique pour tracer un itinéraire · molette pour zoomer · glisse pour déplacer'}
  else document.activeElement?.blur()
}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;panel()}
el('continue').onclick=el('radar-button').onclick=toggleMenu
const zoom=(k,e)=>{const b=e&&mapPoint(e);camera.s=Math.max(widest(),Math.min(5,camera.s*k));if(b){const c=mapPoint(e);camera.x+=b.x-c.x;camera.z+=b.z-c.z}atlas(game)}
el('zoom-in').onclick=()=>zoom(1.5);el('zoom-out').onclick=()=>zoom(1/1.5);el('center').onclick=()=>{camera.x=game.player.x;camera.z=game.player.z;camera.s=Math.max(camera.s,.62);atlas(game)};el('city').onclick=()=>{showCity();atlas(game)}
el('map').addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0016),e)},{passive:false})
let pan=null
const tips=new Map(),spread=()=>{const [a,b]=[...tips.values()];return {d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2}}
const lift=e=>tips.delete(e.pointerId)
el('map').addEventListener('pointercancel',e=>{lift(e);pan=null})
el('map').onpointerdown=e=>{tips.set(e.pointerId,e);if(tips.size===2)pan=null;if(tips.size>1)return;el('map').setPointerCapture(e.pointerId);pan={x:e.clientX,y:e.clientY,cx:camera.x,cz:camera.z,far:0}}
el('map').onpointermove=e=>{
  if(tips.size===2&&tips.has(e.pointerId)){const a=spread();tips.set(e.pointerId,e);const b=spread();camera.x-=(b.clientX-a.clientX)/camera.s;camera.z-=(b.clientY-a.clientY)/camera.s;zoom(b.d/a.d,b);return}
  if(open==='title')front.hover(e);if(!pan)return;const dx=e.clientX-pan.x,dy=e.clientY-pan.y;pan.far=Math.max(pan.far,Math.hypot(dx,dy));if(pan.far>5){camera.x=pan.cx-dx/camera.s;camera.z=pan.cz-dy/camera.s;atlas(game)}}
el('map').onpointerup=e=>{
  lift(e)
  const click=pan&&pan.far<=5;pan=null;if(!click)return
  if(open==='title'){front.pick(e);return}
  if(game.jobs.active||game.jobs.taxi){game.message('Termine d’abord ta course ou ta mission','warn');return}
  // On a contact's pin, the GPS leads to the mission itself.
  const at=mapPoint(e),m=game.jobs.available.find(m=>dist(m.place,at)*camera.s<16)
  if(m)game.follow(m)
  else if(!game.setDestination(at)){game.message('Hors de la ville jouable','warn');return}
  game.path=null;game.timers.path=0;tab='jobs';refreshPath();panel();atlas(game)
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
  if(code==='KeyV'){mute=toggle();game.message(mute?'Son coupé':'Son activé');return}
  if(open)return
  if(code==='KeyN'){game.sky=(game.sky+1)%4;game.message(['Cycle jour et nuit','Plein jour','Fin du jour','Nuit'][game.sky]);return}
  if(code==='KeyK'){game.season=(game.season+1)%3;game.message(['Été','Automne','Hiver : ça glisse !'][game.season]);return}
  if(code==='KeyB'){game.radio=(game.radio+1)%3;game.message(stations[game.radio]);return}
  if(code==='KeyP'){photo=true;keys.clear();el('hud').hidden=true;return}
  if(code==='KeyG'){game.cycle();return}
  if(code==='KeyT'){game.jobs.toggleTaxi();return}
  if(code==='KeyR'){game.reset();return}
  if(code==='KeyC'){game.crouch();return}
  if(code==='KeyF'){game.fire();return}
  if(code==='KeyE'){keys.clear();game.interact();return}
  if(code==='Enter'&&!el('retry').hidden&&!el('result').hidden){el('retry').click();return}
  if(code==='Space'&&!game.car){game.jump();return}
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
const speaker={get player(){return game.player},get car(){return game.riding?null:game.car},get clock(){return game.clock},get heat(){return game.heat},get inside(){return game.sheltered},get rail(){return game.metro?.ride?.v||0},ops:{flying:false,get radio(){return game.radio}}}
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
  sound(speaker,!!open||photo)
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
    if(!open){update(game);thumbs.draw(dt);pinTarget(game,draw.project);promptAt(game,draw.project);if((tick^=1))radar(game,heading)}
  }
  if(now>until)el('toast').hidden=true
  requestAnimationFrame(frame)
}
el('loading').hidden=true;front.show()
if(import.meta.env.DEV||location.hash==='#test')Object.assign(window,{game,draw,play,dist,nearestRoad,quartiers,route,packs,refused,nodes})
requestAnimationFrame(frame)

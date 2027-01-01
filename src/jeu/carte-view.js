// The map screen: the city fills it, and one destination at a time is offered.
import {route} from './city.js'
import {dist} from './game.js'
import {stops} from './carte.js'
import {atlas,camera,el,face,frame,mapPoint,points,stands,showCity,widest} from './hud.js'

export function carte({game,close,visit,dev}){
  let list=[],at=0,picked=null,goal=null
  const stop=()=>list[at]
  // Only what is offered is lit, with the way that leads there.
  function show(fly=true){
    const s=stop();camera.pick=s.place||null;camera.mission=s.mission||null
    game.preview=s.place&&s.kind!=='active'&&s.kind!=='fare'?route(game.player,s.place):null
    el('card').dataset.kind=s.kind
    for(const [id,v] of [['card-who',s.who],['card-title',s.title],['card-sub',s.sub]])el(id).textContent=v
    el('card-pay').textContent=s.pay?(s.again?'Déjà réussie · ':'')+'+'+s.pay.toLocaleString('fr-CA')+' $':''
    const c=el('card-face');c.hidden=!s.look;if(s.look){const x=c.getContext('2d');x.clearRect(0,0,144,144);face(x,72,72,66,s.look)}
    const one=list.length<2;el('card-before').hidden=el('card-after').hidden=one
    const acts=[],on=game.destination&&s.place&&dist(game.destination,s.place)<2
    if(s.kind==='mission'||s.kind==='point'||s.kind==='home')acts.push(['Y aller',go,'main'])
    if(s.kind==='visit')acts.push(['Commencer la visite',visit,'main'])
    if(s.kind==='taxi')acts.push([game.car&&!game.riding?'Commencer':'Il te faut un char',go,'main'])
    if(on)acts.push(['Éteindre le GPS',()=>{game.setDestination(null);picked=null;open(false)}])
    if(s.kind==='point')acts.push(['En faire ma planque',()=>{game.setHome(s.place);game.message('Nouvelle planque : '+game.home.name,'win');picked=null;game.setDestination(null);open(false)}])
    if(s.kind==='active')acts.push(['Continuer',close,'main'],['Abandonner',()=>{game.jobs.finish(false,'Tu as laissé tomber.');close()}])
    if(s.kind==='fare')acts.push(['Continuer',close,'main'],['Arrêter le taxi',()=>{game.jobs.toggleTaxi();open(false)}])
    // For those who test a pack: be there at once.
    if(dev&&s.mission)acts.push(['Sauter là',()=>{game.follow(s.mission);game.begin(s.mission.place);close()}])
    el('card-acts').replaceChildren(...acts.map(([label,run,cls])=>{const b=document.createElement('button');b.textContent=label;b.className=cls||'';b.onclick=run;return b}))
    if(fly&&s.place){
      // Near enough to read the streets, far enough to see both ends.
      const v=frame(),p=game.player,sc=Math.max(widest(),Math.min(1.1,(v.w-120)/Math.abs(s.place.x-p.x),(v.h-100)/Math.abs(s.place.z-p.z)))
      goal=v.at({x:(s.place.x+game.player.x)/2,z:(s.place.z+game.player.z)/2},sc);goal.z-=30/sc // room for the face above its pin
    }
    atlas(game)
  }
  function go(){
    const s=stop()
    if(s.kind==='taxi'){if(game.car&&!game.riding){game.jobs.toggleTaxi();close()}return}
    if(s.kind==='active'||s.kind==='fare'){close();return}
    if(!s.place)return
    if(s.mission){game.follow(s.mission);game.message('GPS : '+s.mission.contact+' · '+s.mission.name)}
    else{game.setDestination(s.place);if(game.destination)game.destination.name=s.title;game.message('GPS : '+s.title)}
    close()
  }
  function open(fresh=true){
    if(fresh)picked=null
    list=stops(game,picked);const d=game.destination
    at=Math.max(0,list.findIndex(s=>d&&s.place&&(d.mission?s.mission===d.mission:s.kind==='point')))
    if(fresh)showCity()
    show()
  }
  const turn=n=>{at=(at+n+list.length)%list.length;show()}
  // A finger on the map: a face, a place with a name, or any street.
  function touch(e){
    if(game.jobs.active||game.jobs.taxi)return
    const p=mapPoint(e),q=[...points(game,camera.s>.9),...camera.s>.3?stands():[]].map(o=>({o,d:dist(o,p)*camera.s})).filter(o=>o.d<24).sort((a,b)=>a.d-b.d||!!a.o.bixi-!!b.o.bixi||!!b.o.mission-!!a.o.mission)[0]?.o
    const i=q?.mission?list.findIndex(s=>s.mission===q.mission):q?.home?list.findIndex(s=>s.kind==='home'):-1
    if(i>=0){at=i;show();return}
    const r=game.snap(q||p);if(!r){game.message('Hors de la ville jouable','warn');return}
    picked={x:r.x,z:r.z,name:q?.name||r.name};list=stops(game,picked);at=0;show(false)
  }
  let slide=null
  el('card').addEventListener('pointerdown',e=>{slide=e.clientX})
  el('card').addEventListener('pointerup',e=>{const d=slide===null?0:e.clientX-slide;slide=null;if(Math.abs(d)>45&&list.length>1)turn(d<0?1:-1)})
  el('card-before').onclick=()=>turn(-1);el('card-after').onclick=()=>turn(1)
  return {open,turn,go,touch,halt(){goal=null},
    tick(dt){
      if(!goal)return
      const k=1-Math.exp(-dt*9);camera.x+=(goal.x-camera.x)*k;camera.z+=(goal.z-camera.z)*k;camera.s*=(goal.s/camera.s)**k
      if(Math.abs(Math.log(goal.s/camera.s))<.004&&Math.hypot(goal.x-camera.x,goal.z-camera.z)*camera.s<.6){Object.assign(camera,goal);goal=null}
      atlas(game)
    },
    city(){const c={...camera};showCity();goal={x:camera.x,z:camera.z,s:camera.s};Object.assign(camera,c)},
    me(){goal=frame().at(game.player,Math.max(camera.s,.75))}}
}

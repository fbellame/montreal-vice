// The title screen: resume, or pick where to begin by looking at the place.
import {el,tactile,atlas,camera,mapPoint,showCity} from './hud.js'
import {departures,short} from './missions.js'
import {beyond,dist,nodes,quartierAt,ready} from './city.js'

// Real corners only, named by their two streets.
let corners=null
export function cornerNear(p){
  corners??=nodes.flatMap(n=>{
    if(beyond(n.x,n.z)>0)return []
    const names=[...new Set(n.links.filter(l=>l.road.name&&l.road.cls<5).sort((a,b)=>a.road.cls-b.road.cls).map(l=>l.road.name))]
    return names.length>1?[{x:n.x,z:n.z,name:short(names[0])+' / '+short(names[1])}]:[]
  })
  let best=null,d=Infinity
  for(const c of corners){const e=dist(c,p);if(e<d){d=e;best=c}}
  return best
}
// What the arrows go through: one's own corner first, then those of the districts.
export function choices(home,start){
  const list=[]
  for(const c of [{title:home.set?'Ta planque':'',...home},{title:'Le départ habituel',...start},...departures])if(!list.some(o=>dist(o,c)<30))list.push(c)
  return list
}
export function title({game,start,saved,left,resume,visit,prive,play,draw,note,add}){
  const root=el('title'),veil=el('veil'),list=choices(game.home,start)
  let at=0,arriving=0,leaving=0,hover=null,astray=!!left // behind the menu: where one left off, not the hideout
  const self={mapped:false,play}
  const stage=s=>{root.dataset.stage=s;(s==='menu'?el('resume'):el('leave')).focus({preventScroll:true})}
  const say=()=>{const c=list[at];el('spot-zone').textContent=quartierAt(c).nom;el('spot-name').textContent=c.title||c.name;el('spot-corner').textContent=c.title?c.name:''}
  // Cut to black, move the car, and lift the curtain once the street stands.
  function go(c){astray=false;veil.classList.add('on');clearTimeout(leaving);leaving=setTimeout(()=>{game.begin(c);arriving=performance.now()},210)}
  const turn=n=>{at=(at+n+list.length)%list.length;say();go(list[at])}
  function back(){
    if(self.mapped){self.mapped=false;el('menu').hidden=true;el('menu').classList.remove('pick');el('here').hidden=true;el('leave').focus({preventScroll:true});return}
    if(root.dataset.stage==='spot'){if(at){at=0;say();go(list[0])}stage('menu')}
  }
  function map(){
    self.mapped=true;hover=null;game.path=null;el('menu').classList.add('pick');el('menu').hidden=false;showCity();atlas(game)
    el('legend').textContent=(tactile()?'Touche':'Clique sur')+' ton coin de rue'
  }
  function leave(){
    const c=list[at],away=astray||!!arriving||veil.classList.contains('on')
    clearTimeout(leaving);if(away)game.begin(c)
    if(at)game.setHome(c,c.name)
    veil.classList.remove('on');arriving=0;play()
  }
  self.hover=e=>{
    hover=cornerNear(mapPoint(e));const b=el('map').getBoundingClientRect(),h=el('here'),x=(hover.x-camera.x)*camera.s+b.width/2
    h.hidden=false;h.textContent=hover.name;h.classList.toggle('left',x>b.width*.7);h.style.left=x+'px';h.style.top=(hover.z-camera.z)*camera.s+b.height/2+'px'
  }
  self.pick=e=>{self.hover(e);const c=hover,i=list.findIndex(o=>dist(o,c)<12);if(i<0)list.push(c);at=i<0?list.length-1:i;back();say();go(list[at])}
  self.key=e=>{
    const k=e.code,spot=root.dataset.stage==='spot'
    if(k==='Escape')back()
    else if(self.mapped)return
    else if(spot&&(k==='ArrowLeft'||k==='KeyA'||k==='KeyQ'))turn(-1)
    else if(spot&&(k==='ArrowRight'||k==='KeyD'))turn(1)
    else if(spot&&k==='KeyM')map()
    else if(!spot&&(k==='ArrowUp'||k==='ArrowDown')){const l=[...el('first').querySelectorAll('button')];l[(l.indexOf(document.activeElement)+(k==='ArrowDown'?1:-1)+l.length)%l.length].focus()}
    else if((k==='Enter'||k==='Space'||k==='KeyE')&&!e.repeat){const b=document.activeElement;(root.contains(b)&&b.tagName==='BUTTON'&&b.offsetParent?b:spot?el('leave'):el('resume')).click()}
    else return
    e.preventDefault()
  }
  self.tick=now=>{
    if(!arriving||!ready(game.player))return
    draw.stream(14);if(now-arriving>250&&(draw.stats().queue<20||now-arriving>1800)){arriving=0;veil.classList.remove('on')}
  }
  self.show=()=>{
    game.showcase=true;root.hidden=false;el('prive').hidden=!prive
    const n=game.jobs.done.length;el('resume').textContent=saved?'Continuer':'Jouer'
    const s=document.createElement('small');const m=left?.mission&&game.jobs.all.find(m=>m.id===left.mission.id)
    s.textContent=(left?.rue||game.home.name)+(m?' · '+m.name:'')+(saved?' · '+game.cash.toLocaleString('fr-CA')+' $'+(n?' · '+n+(n>1?' missions réussies':' mission réussie'):''):'');el('resume').append(s)
    stage('menu')
  }
  let slide=null
  root.addEventListener('pointerdown',e=>{slide=e.clientX})
  root.addEventListener('pointerup',e=>{const d=slide===null?0:e.clientX-slide;slide=null;if(root.dataset.stage==='spot'&&Math.abs(d)>50)turn(d<0?1:-1)})
  el('resume').onclick=resume;el('visit').onclick=visit;el('depart').onclick=()=>{say();stage('spot');if(astray)go(list[at])};el('before').onclick=()=>turn(-1);el('after').onclick=()=>turn(1)
  // A phone hands over the file itself; the page then starts again with the pack in.
  el('add-note').textContent=note;el('add-pack').onclick=()=>el('pack-file').click()
  el('pack-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return
    el('add-note').textContent='Un instant…'
    try{await add(file)}catch(e){el('add-note').textContent=e.message}
  }
  el('leave').onclick=leave;el('point').onclick=map;el('back').onclick=el('map-back').onclick=back
  return self
}

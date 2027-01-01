// The two thumbs on the glass: a floating stick on the left, pedals and
// gestures on the right, and the city itself, which can be touched.
import {spot} from './cast.js'
import {visible} from './city.js'
import {delta,dist} from './game.js'
import {el} from './hud.js'
import {follow,gesture,stick,under,wheel} from './touch.js'

const TAUGHT='montreal-vice:gestes'
const hints={
  car:['Glisse le pouce pour tourner','Garde le pouce sur Gaz, et monte jusqu’à Turbo'],
  bike:['Glisse le pouce pour tourner','Garde le pouce sur Pédaler, et monte pour sprinter'],
  foot:['Pousse pour marcher, à fond pour courir','Glisse pour regarder. D’un coup vers le haut : sauter'],
  train:['','Garde le pouce sur Gaz pour avancer, et sur Frein pour arrêter au quai'],
  inside:['Pousse pour marcher','Glisse pour regarder']
}
export function touch({game,draw,press}){
  const root=el('touch'),ring=el('stick'),fingers=new Map(),held=new Set()
  let mode='',yaw=0,turn=0,was=null,before=0,idle=9,shown=0,on=false,act='',taught={}
  try{taught=JSON.parse(localStorage.getItem(TAUGHT))||{}}catch{}
  const seated=()=>!!game.car||!!game.metro?.cab
  const buzz=ms=>{try{navigator.vibrate?.(ms)}catch{}}
  const learn=side=>{const k=mode+side;if(taught[k])return;taught[k]=1;try{localStorage.setItem(TAUGHT,JSON.stringify(taught))}catch{}}
  const set=v=>{if(v===on)return;on=v;self.on=v;document.body.classList.toggle('tactile',v);if(!v)clear()}
  const thumb=side=>[...fingers.values()].find(f=>f.side===side)
  const pedals=()=>{
    held.clear();for(const f of fingers.values())if(f.hold)held.add(f.hold)
    for(const b of root.querySelectorAll('[data-hold]'))b.classList.toggle('on',held.has(b.dataset.hold))
  }
  function clear(){fingers.clear();pedals();rest()}
  function rest(){ring.classList.remove('on');ring.style.left=ring.style.top='';ring.style.setProperty('--x','0px');ring.style.setProperty('--y','0px');ring.style.setProperty('--turn','0deg')}
  // The pedal nearest to the thumb: it slides from one to the next without lifting.
  function pedal(f,x,y){
    const list=[...root.querySelectorAll('[data-hold]')].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,size:r.width/2,hold:b.dataset.hold}})
    const next=under(list,x,y,60)?.hold||f.hold
    if(next!==f.hold){f.hold=next;buzz(6);if(next==='turbo'||mode==='train')learn(1);pedals()}
  }
  // Touch a person to throw them a bagel, a contact to talk, a car to get in.
  function tap(x,y){
    const at=(o,h)=>{const s=draw.project({x:o.x,z:o.z,y:(o.base||0)+h});return s.show?{x:s.x*innerWidth/100,y:s.y*innerHeight/100}:null}
    const a=game.action,thing=a?.type==='talk'?spot(a.mission)||a.mission.place:a?.type==='car'?a.car:a?.type==='chat'?a.ped:null
    const p=thing&&at(thing,a.type==='car'?.7:1.1),near=thing?Math.min(120,700/Math.max(3,dist(thing,game.player))):0
    if(p&&under([{...p,size:near*.5}],x,y)){buzz(10);press('KeyE');return}
    if(game.sheltered)return
    const list=[]
    for(const o of [...game.peds,...game.cops,...game.jobs.rivals,...game.traffic]){
      const d=dist(o,game.player);if(o.fall||d<1||d>46||!visible(game.player,o))continue
      const q=at(o,o.style===undefined?1.1:.8);if(q)list.push({...q,size:Math.min(60,(o.style===undefined?260:520)/d),o})
    }
    const hit=under(list,x,y,30);if(hit){buzz(10);game.fire(hit.o)}
  }
  root.addEventListener('pointerdown',e=>{
    e.preventDefault();try{root.setPointerCapture(e.pointerId)}catch{}
    const b=e.target.closest('button'),f={x:e.clientX,y:e.clientY,lx:e.clientX,t:performance.now(),far:0}
    if(b?.dataset.hold){f.side='pedal';f.hold=b.dataset.hold;fingers.set(e.pointerId,f);buzz(8);pedals();return}
    if(b){
      buzz(10);b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),130)
      if(b.dataset.tap==='KeyF')game.fire(null,game.car||thumb('left')?null:yaw);else if(b.dataset.tap==='out')game.getOut();else press(b.dataset.tap)
      return
    }
    f.side=e.clientX<innerWidth*.45&&!thumb('left')?'left':'right'
    fingers.set(e.pointerId,f)
    if(f.side==='left'){ring.classList.add('on');ring.style.left=f.x+'px';ring.style.top=f.y+'px'}
  })
  root.addEventListener('pointermove',e=>{
    const f=fingers.get(e.pointerId);if(!f)return
    const dx=e.clientX-f.x,dy=e.clientY-f.y;f.far=Math.max(f.far,Math.hypot(dx,dy))
    if(f.side==='pedal'){pedal(f,e.clientX,e.clientY);return}
    if(f.side==='right'){
      // Wait to know a flick from a look.
      if(f.far>10&&Math.abs(dx)>Math.abs(dy)*.6){const by=(e.clientX-f.lx)*.0068;if(seated())turn-=by;else yaw-=by;idle=0}
      f.lx=e.clientX;return
    }
    // The ring trails a thumb that wanders off, so that coming back answers at once.
    const reach=game.car?62:52,d=game.car?Math.abs(dx):Math.hypot(dx,dy)
    if(d>reach*1.25){const k=(d-reach*1.25)/d;f.x+=dx*k;if(!game.car)f.y+=dy*k;ring.style.left=f.x+'px';ring.style.top=f.y+'px'}
    f.dx=e.clientX-f.x;f.dy=e.clientY-f.y
    const s=stick(f.dx,f.dy,reach);ring.style.setProperty('--turn',wheel(f.dx)*110+'deg')
    const l=Math.min(1,52/Math.max(1,Math.hypot(f.dx,f.dy)));ring.style.setProperty('--x',f.dx*l+'px');ring.style.setProperty('--y',f.dy*l+'px')
    if(f.far>24&&s.n>.3)learn(0)
  })
  const up=e=>{
    const f=fingers.get(e.pointerId);if(!f)return
    fingers.delete(e.pointerId)
    if(f.side==='pedal'){pedals();return}
    if(f.side==='left')rest()
    if(e.type!=='pointerup')return
    const g=gesture({dx:e.clientX-f.x,dy:e.clientY-f.y,ms:performance.now()-f.t,far:f.far})
    if(g==='tap')tap(e.clientX,e.clientY)
    else if(f.side==='right'&&g&&!game.car){buzz(10);learn(1);g==='up'?game.jump():game.crouch()}
    else if(f.side==='right'&&f.far>60&&mode==='inside')learn(1)
  }
  root.addEventListener('pointerup',up);root.addEventListener('pointercancel',up);root.addEventListener('lostpointercapture',up)
  root.addEventListener('contextmenu',e=>e.preventDefault())
  addEventListener('blur',clear);document.addEventListener('visibilitychange',clear)
  // A screen one touches gets these controls, a keyboard takes them away.
  addEventListener('pointerdown',e=>{if(e.pointerType==='touch')set(true)},true)
  addEventListener('keydown',e=>{if(!matchMedia('(pointer:coarse)').matches&&/^(Arrow|Key|Space|Shift)/.test(e.code))set(false)})

  const self={on:false,clear,
    // What the thumbs ask for, in the words of the keyboard and a bit more.
    input(){
      if(!on)return {}
      if(game.chat){if(fingers.size)clear();return {}}
      const f=thumb('left'),k={}
      if(seated()){
        if(f)k.steer=wheel(f.dx||0)
        k.up=held.has('gas')||held.has('turbo');k.turbo=held.has('turbo');k.down=held.has('brake');k.brake=held.has('drift')
      }else if(f){const s=stick(f.dx||0,f.dy||0);if(s.n)k.go={a:yaw+s.a,n:s.n}}
      before=game.player.a
      return k
    },
    // Where the camera looks, relative to the player. On foot it is free.
    look(dt){
      const p=game.player,place=game.car||game.place||game.metro||game.walker
      if(place!==was?.place||Math.hypot(p.x-was.x,p.z-was.z)>4)yaw=p.a,turn=0
      was={place,x:p.x,z:p.z};idle+=dt
      if(seated()){if(!thumb('right'))turn*=Math.exp(-dt*4);yaw=p.a;return turn}
      const s=thumb('left'),going=s&&stick(s.dx||0,s.dy||0).n
      // A train in a curve carries the eyes along.
      if(game.metro?.ride&&!going)yaw+=delta(p.a,before)
      if(going&&idle>.7&&!game.sheltered)yaw=follow(yaw,p.a,dt)
      return delta(yaw,p.a)
    },
    draw(dt){
      if(!on)return
      const now=game.car?game.riding?'bike':'car':game.metro?.cab?'train':game.sheltered?'inside':'foot'
      if(now!==mode){mode=now;shown=0;root.dataset.mode=now;clear();for(const b of root.querySelectorAll('[data-'+(now==='bike'?'bike':'car')+']'))b.lastElementChild.textContent=b.dataset[now==='bike'?'bike':'car']}
      const a=game.action,label=a&&a.type!=='exit'?a.label:''
      if(label!==act){act=label;el('act').hidden=!label;el('act').textContent=label}
      const n=game.ammo+(game.ammo>1?' bagels':' bagel');if(el('left-bagels').textContent!==n)el('left-bagels').textContent=n
      root.style.setProperty('--boost',game.boost);root.classList.toggle('low',game.stance==='crouch')
      el('u-gps').classList.toggle('on',!!game.guided);el('u-taxi').classList.toggle('on',!!game.jobs.taxi)
      el('u-taxi').hidden=now!=='car'||!!game.jobs.active;el('u-car').hidden=now==='inside'||now==='train'
      const t=now==='foot'?'Mon char':'Dépanner';if(el('u-car').lastElementChild.textContent!==t)el('u-car').lastElementChild.textContent=t
      shown+=dt
      for(const i of [0,1]){const o=el('hint-'+i),v=!taught[now+i]&&shown<14&&!game.chat;if(o.hidden===v)o.hidden=!v;if(v&&o.textContent!==hints[now][i])o.textContent=hints[now][i]}
    }}
  if(matchMedia('(pointer:coarse)').matches)set(true)
  return self
}

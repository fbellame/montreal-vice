// A mission's contact in the street: a face that blinks and talks, hands that
// follow the words, and the camera that films the scene.
import * as T from 'three'
import {bearing,clamp,delta,dist} from './city.js'
import {spot} from './cast.js'

const cube=new T.BoxGeometry(1,1,1),paint=new Map()
const colour=c=>{if(!paint.has(c))paint.set(c,new T.MeshLambertMaterial({color:c}));return paint.get(c)}
const shade=(c,k)=>'#'+new T.Color(c).multiplyScalar(k).getHexString()
function person(l){
  const root=new T.Group(),has=k=>l.avec.includes(k)
  const joint=(parent,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
  const box=(parent,x,y,z,w,h,d,c)=>{const m=new T.Mesh(cube,colour(c));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m}
  const dark=shade(l.haut,.72)
  for(const s of [-1,1]){box(root,s*.12,.45,0,.19,.76,.22,l.bas);box(root,s*.12,.06,-.05,.2,.12,.34,'#2a2422')}
  const chest=joint(root,0,.84,0)
  box(chest,0,.28,0,.5,.6,.28,l.haut);box(chest,0,0,0,.46,.08,.27,shade(l.bas,.7))
  box(chest,0,.57,-.02,.24,.06,.26,dark)
  if(has('tablier')){box(chest,0,.14,-.155,.4,.62,.03,'#f1e8d6');box(chest,0,.02,-.175,.24,.13,.02,'#d9cbb0');for(const s of [-1,1])box(chest,s*.13,.5,-.148,.04,.16,.02,'#f1e8d6')}
  if(has('dossard')){box(chest,0,.28,0,.53,.52,.31,'#f26a1b');for(const s of [-1,1])box(chest,s*.14,.28,0,.06,.525,.32,'#f6f0c4');box(chest,0,.16,0,.535,.06,.32,'#f6f0c4')}
  if(has('foulard')){box(chest,0,.6,-.01,.32,.12,.32,l.accent);box(chest,.09,.42,-.16,.11,.3,.05,l.accent)}
  const arms=[-1,1].map(s=>{const arm=joint(chest,s*.32,.52,0),fore=joint(arm,0,-.28,0);box(arm,0,-.13,0,.14,.3,.19,l.haut);box(fore,0,-.1,0,.12,.24,.16,dark);box(fore,0,-.27,0,.11,.13,.13,l.peau);return {s,arm,fore}})
  const head=joint(chest,0,.62,0),lip=shade(l.peau,.55)
  box(head,0,.03,.01,.14,.12,.14,shade(l.peau,.85));box(head,0,.21,0,.3,.32,.29,l.peau)
  box(head,0,.185,-.16,.055,.09,.05,shade(l.peau,.92));for(const s of [-1,1])box(head,s*.16,.2,.01,.03,.08,.06,shade(l.peau,.9))
  const eyes=[-1,1].map(s=>{const g=joint(head,s*.075,.235,-.147);box(g,0,0,0,.062,.042,.01,'#fbf6ec');const o=box(g,0,0,-.006,.028,.036,.01,'#2b1d18');return {g,o}})
  const hair=l.coiffure==='chauve'?shade(l.peau,.6):l.cheveux
  const brows=[-1,1].map(s=>box(head,s*.075,.285,-.15,.078,.018,.02,shade(hair,.85)))
  const mouth=box(head,0,.105,-.147,.095,.016,.012,lip)
  if(has('moustache'))box(head,0,.135,-.158,.15,.034,.03,hair)
  if(has('barbe')){box(head,0,.055,-.03,.31,.07,.25,hair);for(const s of [-1,1])box(head,s*.135,.11,-.09,.045,.14,.13,hair)}
  if(has('lunettes')){for(const s of [-1,1])for(const [x,y,w,h] of [[0,.034,.1,.013],[0,-.034,.1,.013],[.046,0,.012,.08],[-.046,0,.012,.08]])box(head,s*.077+x,.235+y,-.168,w,h,.012,'#1d1a1c');box(head,0,.24,-.168,.05,.013,.012,'#1d1a1c');for(const s of [-1,1])box(head,s*.155,.24,-.08,.012,.014,.17,'#1d1a1c')}
  if(l.coiffure!=='chauve'){
    box(head,0,.385,.01,.33,.08,.32,hair);box(head,0,.25,.145,.33,.3,.06,hair);for(const s of [-1,1])box(head,s*.158,.32,.05,.03,.12,.2,hair)
    if(!has('casquette')&&!has('tuque'))box(head,.05,.355,-.145,.23,.06,.05,hair)
    if(l.coiffure==='long'){box(head,0,.06,.14,.36,.44,.08,hair);for(const s of [-1,1])box(head,s*.17,.14,.06,.045,.36,.16,hair)}
    if(l.coiffure==='chignon')box(head,0,.435,.1,.15,.1,.15,hair)
  }
  if(has('casquette')){box(head,0,.4,0,.35,.1,.34,l.accent);box(head,0,.365,-.23,.28,.025,.17,shade(l.accent,.8))}
  if(has('tuque')){box(head,0,.42,0,.35,.15,.34,l.accent);box(head,0,.355,0,.37,.07,.36,'#f1ece0');box(head,0,.53,0,.1,.1,.1,'#f1ece0')}
  const floor=new T.Mesh(new T.CircleGeometry(.42,20).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x120c14,transparent:true,opacity:.32,depthWrite:false}));floor.position.y=.03;root.add(floor)
  const seed=l.cheveux.length+parseInt(l.haut.slice(1),16)%97;let open=0
  // talk: 0 silent, 1 speaking. wave: calling the player over.
  root.live=(t,dt,{talk=0,wave=0,face=null}={})=>{
    const ease=1-Math.exp(-dt*9),sway=Math.sin(t*1.5+seed)
    chest.rotation.z=sway*.012;chest.rotation.x=talk*Math.sin(t*2.3)*.03;chest.position.y=.84+Math.sin(t*1.9+seed)*.006
    const turn=face==null?sway*.2:clamp(delta(face,-root.rotation.y),-.9,.9)
    head.rotation.y+=(-turn-head.rotation.y)*ease;head.rotation.x=talk*Math.sin(t*4.1)*.05;head.rotation.z=talk*Math.sin(t*2.7)*.045
    const syllable=talk*Math.max(0,Math.sin(t*15)*.6+Math.sin(t*23.7)*.55);open+=(syllable-open)*(1-Math.exp(-dt*28))
    mouth.scale.set(.095-open*.02,.016+open*.055,.012);mouth.position.y=.105-open*.014
    const blink=(t+seed)%3.7<.11?.12:1;for(const e of eyes)e.g.scale.y=blink
    brows.forEach((b,i)=>{b.position.y=.285+talk*Math.max(0,Math.sin(t*1.7+1))*.016;b.rotation.z=(i?-1:1)*.08})
    arms.forEach(({s,arm,fore})=>{
      const up=s>0?wave:0,gest=talk*(s>0?1:.6)*Math.max(0,Math.sin(t*1.9+s*1.1))
      const to=(o,k,v)=>o.rotation[k]+=(v-o.rotation[k])*ease
      to(arm,'x',gest*.55);to(arm,'z',s*.06+up*2.5);to(fore,'x',.12+gest*1.15);to(fore,'z',up*Math.sin(t*8)*.45)
    })
  }
  return root
}
export function castView(scene){
  const people=new Map(),sign=new T.MeshBasicMaterial({color:0xffc62e}),cone=new T.ConeGeometry(.2,.34,4).rotateX(Math.PI)
  let shot=null
  function people_(game,t,dt){
    const p=game.player,j=game.jobs,seen=new Set()
    if(!game.sheltered&&!j.taxi)for(const m of j.active?[j.active]:j.available){
      if(dist(m.place,p)>220)continue
      const q=spot(m,p,game.parked);if(!q)continue
      let o=people.get(m.id);if(!o){o=person(m.look);o.mark=new T.Mesh(cone,sign);o.mark.position.y=2.5;o.add(o.mark);people.set(m.id,o);scene.add(o)}
      const scene_=game.chat?.mission===m,near=dist(q,p)
      seen.add(m.id);o.visible=true;o.position.set(q.x,.13,q.z)
      o.rotation.y=-(scene_?q.a+clamp(delta(game.chat.angle,q.a),-.9,.9)*.8:q.a)
      o.mark.visible=!scene_&&!j.active;o.mark.position.y=2.35+Math.sin(t*3)*.07;o.mark.rotation.y=t*1.6;o.mark.scale.setScalar(clamp(near/22,1,5))
      o.live(t,dt,{talk:scene_&&game.chat.talking?1:0,wave:!scene_&&!j.active&&near<32&&near>4?1:0,face:scene_?game.chat.angle+(game.chat.beat%2?.12:-.12):near<14?bearing(q,p):null})
    }
    for(const [id,o] of people)if(!seen.has(id)){if(people.size>6){scene.remove(o);people.delete(id)}else o.visible=false}
  }
  // Two framings, cut on the lines: a close one, and one a little lower and wider.
  function film(game,cam,dt){
    const c=game.chat;if(!c?.at){shot=null;return false}
    const wide=c.beat%2===1,key=c.beat
    if(shot?.key!==key||shot.chat!==c)shot={key,chat:c,t:0}
    shot.t+=dt
    const tall=cam.aspect<.85,push=Math.min(1,shot.t/7),d=(wide?3:2.35)-push*.16,a=c.angle+(wide?.16:-.08),side=(wide?-.3:.3)*(tall?0:1)
    const x=c.at.x+Math.sin(a)*d,z=c.at.z-Math.cos(a)*d,h=wide?1.45:1.7,back=a+Math.PI
    cam.position.set(x,h,z);cam.fov=tall?52:38;cam.near=.1
    const tx=c.at.x+Math.cos(back)*side,tz=c.at.z+Math.sin(back)*side
    cam.up.set(0,1,0);cam.rotation.order='YXZ';cam.lookAt(tx,wide?1.52:1.55,tz)
    cam.updateProjectionMatrix();cam.updateMatrixWorld();return true
  }
  return {people:people_,film}
}

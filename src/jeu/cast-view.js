// A mission's contact in the street: a face that blinks and talks, hands that
// follow the words, and the camera that films the scene.
import * as T from 'three'
import {bearing,clamp,delta,dist} from './city.js'
import {spot} from './cast.js'
import {person,blink} from './corps.js'

function contact(l){
  const {root:body,hips,chest,head,eyes,brows,mouth,limbs}=person(l),root=new T.Group();root.add(body);body.scale.setScalar(1.07)
  const floor=new T.Mesh(new T.CircleGeometry(.42,20).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x120c14,transparent:true,opacity:.32,depthWrite:false}));floor.position.y=.03;root.add(floor)
  const seed=l.cheveux.length+parseInt(l.haut.slice(1),16)%97;let open=0
  for(const {side,thigh,boot} of limbs){thigh.rotation.z=side*.05;boot.rotation.z=-side*.05}
  // talk: 0 silent, 1 speaking. wave: calling the player over.
  root.live=(t,dt,{talk=0,wave=0,face=null}={})=>{
    const ease=1-Math.exp(-dt*9),sway=Math.sin(t*1.5+seed)
    chest.rotation.z=sway*.014;chest.rotation.x=talk*Math.sin(t*2.3)*.03-.02;hips.position.y=.755+Math.sin(t*1.9+seed)*.003;hips.position.x=sway*.006
    const turn=face==null?sway*.2:clamp(delta(face,-root.rotation.y),-.9,.9)
    head.rotation.y+=(-turn-head.rotation.y)*ease;head.rotation.x=talk*Math.sin(t*4.1)*.05;head.rotation.z=talk*Math.sin(t*2.7)*.045
    const syllable=talk*Math.max(0,Math.sin(t*15)*.6+Math.sin(t*23.7)*.55);open+=(syllable-open)*(1-Math.exp(-dt*28))
    mouth.scale.set(.036-open*.006,.0016+open*.019,.026);mouth.position.y=.1332-open*.004
    blink(eyes,t,seed)
    brows.forEach((b,i)=>{b.position.y=.2435+talk*Math.max(0,Math.sin(t*1.7+1))*.007;b.rotation.z=(i?-1:1)*.05})
    limbs.forEach(({side:s,arm,forearm:fore})=>{
      const up=s>0?wave:0,gest=talk*(s>0?1:.6)*Math.max(0,Math.sin(t*1.9+s*1.1))
      const to=(o,k,v)=>o.rotation[k]+=(v-o.rotation[k])*ease
      to(arm,'x',gest*.55);to(arm,'z',s*.1+up*2.4);to(fore,'x',.2+gest*1.15);to(fore,'z',up*Math.sin(t*8)*.45)
    })
  }
  return root
}
export function castView(scene){
  const people=new Map(),sign=new T.MeshBasicMaterial({color:0xffc62e}),cone=new T.ConeGeometry(.2,.34,4).rotateX(Math.PI)
  let shot=null
  function people_(game,t,dt){
    const p=game.player,j=game.jobs,seen=new Set()
    if(!game.sheltered)for(const m of j.waiting){
      if(dist(m.place,p)>220)continue
      const q=spot(m,p,game.parked);if(!q)continue
      let o=people.get(m.id);if(!o){o=contact(m.look);o.mark=new T.Mesh(cone,sign);o.mark.position.y=2.5;o.add(o.mark);people.set(m.id,o);scene.add(o)}
      const scene_=game.chat?.mission===m,near=dist(q,p)
      seen.add(m.id);o.visible=true;o.position.set(q.x,.13,q.z)
      o.rotation.y=-(scene_?q.a+clamp(delta(game.chat.angle,q.a),-.9,.9)*.8:q.a)
      o.mark.visible=!scene_&&!j.active;o.mark.position.y=2.35+Math.sin(t*3)*.07;o.mark.rotation.y=t*1.6;o.mark.scale.setScalar(clamp(near/22,1,5))
      o.live(t,dt,{talk:scene_&&game.chat.talking?1:0,wave:!scene_&&!j.active&&near<(j.taxi?90:32)&&near>4?1:0,face:scene_?game.chat.angle+(game.chat.beat%2?.12:-.12):near<14?bearing(q,p):null})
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

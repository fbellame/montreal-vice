// A body put together from its pieces (art/blender/gens.py): the player and the
// contacts of the missions. Each joint is a group that the owner turns.
import * as T from 'three'
import {groups,shape} from './modeles.js'
import {clamp} from './city.js'

const paint=new Map(),shapes=new Map()
const colour=c=>{const k=String(c);if(!paint.has(k))paint.set(k,new T.MeshLambertMaterial({color:c,vertexColors:true}));return paint.get(k)}
export function person(l){
  const has=k=>l.avec.includes(k),hat=has('casquette')||has('tuque')
  const dress={peau:l.peau,cheveux:l.cheveux,haut:l.haut,bas:l.bas,accent:l.accent,avant:l.manches??l.haut,soulier:l.souliers??'#3a302a',blanc:'#f6f1e8',iris:l.iris??'#3d2b1f',body:0xffffff}
  const joint=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
  const put=(parent,name,x=0,y=0,z=0,flip=false)=>{
    const g=joint(parent,x,y,z);if(flip)g.scale.x=-1
    for(const k of groups('gens',name)){
      const id=name+'/'+k;if(!shapes.has(id))shapes.set(id,shape('gens',name,k))
      const m=new T.Mesh(shapes.get(id),colour(dress[k]));m.castShadow=m.receiveShadow=true;g.add(m)
    }
    return g
  }
  const root=new T.Group(),hips=joint(root,0,.755),chest=joint(hips),head=joint(chest,0,.535)
  put(hips,'bassin');put(chest,'torse')
  for(const k of ['tablier','dossard','foulard'])if(has(k))put(chest,k)
  put(head,'tete')
  if(l.coiffure!=='chauve')put(head,!hat?l.coiffure:l.coiffure==='long'?'long-bas':'court-bas')
  for(const k of ['barbe','moustache','lunettes','casquette','tuque'])if(has(k))put(head,k)
  const mouth=put(head,'bouche',0,.1332,-.1);mouth.scale.set(.036,.0016,.02)
  const eyes=[-1,1].map(s=>put(head,'oeil',s*.034,.213,-.0805)),brows=[-1,1].map(s=>put(head,'sourcil',s*.036,.2435,-.1,s<0))
  const limbs=[-1,1].map(side=>{
    const flip=side<0,thigh=joint(hips,side*.092),shin=joint(thigh,0,-.36),boot=joint(shin,0,-.34),arm=joint(chest,side*.2,.475),forearm=joint(arm,0,-.28)
    put(thigh,'cuisse');put(shin,'jambe');put(boot,'pied',0,0,0,flip).rotation.y=-side*.1
    put(arm,'bras',0,0,0,flip);put(forearm,'avant-bras',0,0,0,flip);put(forearm,'main',0,0,0,flip);arm.rotation.z=side*.09
    return {side,thigh,shin,boot,arm,forearm}
  })
  return {root,hips,chest,head,eyes,brows,mouth,limbs}
}
// Blinking, once in a while and never quite together with anyone else.
export const blink=(eyes,t,seed)=>{const y=(t+seed)%3.7<.11?.12:1;for(const e of eyes)e.scale.y=y}

const standing={hips:.75,lean:0,leg:0,knee:0,arm:0,elbow:.16,stride:.62}
const running={hips:.76,lean:-.22,leg:.08,knee:-.24,arm:.22,elbow:1.25,stride:1.0}
const crouching={hips:.49,lean:-.46,leg:1,knee:-1.72,arm:.29,elbow:.58,stride:.25}
const crawling={hips:.29,lean:-1.46,leg:-1.24,knee:-.34,arm:2.68,elbow:.34,stride:.35}
const jumping={hips:.73,lean:-.17,leg:.52,knee:-.79,arm:.46,elbow:.86,stride:0}
const swimming={hips:-.21,lean:-1.24,leg:-1.28,knee:-.23,arm:1.4,elbow:.62,stride:1.48}
export function playerModel(){
  const {root,hips,chest,head,eyes,limbs}=person({peau:0xc98a66,cheveux:0x2a1a16,haut:0xfa466f,bas:0x2b2647,manches:0xc98a66,souliers:0xf3ead8,coiffure:'court',avec:[]})
  // A bagel on the back of the shirt.
  const bagel=new T.Mesh(new T.TorusGeometry(.062,.026,8,20),new T.MeshLambertMaterial({color:0xffc64a}));bagel.scale.z=.3;bagel.position.set(0,.34,.133);bagel.rotation.x=-.04;chest.add(bagel)
  const shade=document.createElement('canvas');shade.width=shade.height=64;{const x=shade.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffffc0');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64)}
  const shadow=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),color:0x120c1c,transparent:true,opacity:.6,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.15,1.15,1);root.add(shadow)
  let phase=0,stride=0,hipHeight=standing.hips
  const turn=(joint,target,blend)=>{joint.rotation.x+=(target-joint.rotation.x)*blend}
  root.pose=(p,walk,dt,ground)=>{
    const speed=Math.abs(p.speed),air=walk.airborne,crawl=walk.stance==='crawl',swim=walk.swimming
    const pose=swim?swimming:air?jumping:crawl?crawling:walk.stance==='crouch'?crouching:speed>5.5?running:standing
    const blend=1-Math.exp(-dt*17)
    stride+=(Math.min(1,speed/1.45)-stride)*blend
    phase+=swim?dt*(2.25+p.speed*1.21):p.speed*dt*(crawl?4:2.05)
    const step=Math.sin(phase)*stride*pose.stride,impact=walk.landing/.22,t=walk.game.clock
    hipHeight+=(pose.hips-impact*.16-hipHeight)*blend
    root.position.set(p.x,ground,p.z);root.rotation.y=-p.a
    hips.position.y=walk.height+hipHeight+(swim?Math.sin(phase*2)*.055:air?0:Math.abs(step)*.036-.012*stride)
    turn(chest,pose.lean-impact*.24-Math.sin(t*1.8)*.008,blend);turn(head,-pose.lean*.7,blend)
    chest.rotation.z+=((swim?step*.17:0)-chest.rotation.z)*blend
    // Shoulders turn against the hips.
    chest.rotation.y+=((air||crawl?0:-step*.14)-chest.rotation.y)*blend;head.rotation.y=-chest.rotation.y
    blink(eyes,t,1)
    for(const {side,thigh,shin,boot,arm,forearm} of limbs){
      const swing=side*step,split=air?side*.28:0
      const leg=pose.leg+swing*(swim?.3:1)+split+impact*.24
      const knee=pose.knee-Math.max(0,-swing)*(pose===running?1.35:.85)-.05*stride-impact*.4
      turn(thigh,leg,blend);turn(shin,knee,blend)
      turn(boot,crawl?0:clamp(-leg-knee,-.75,.75),blend)
      turn(arm,pose.arm-swing*.9-split,blend)
      turn(forearm,pose.elbow+Math.max(0,-swing)*.46,blend)
    }
    shadow.position.y=walk.floor+.04;shadow.visible=!swim
    shadow.scale.y+=((crawl?2.3:1.15)-shadow.scale.y)*blend
    shadow.material.opacity=.6/(1+Math.max(0,walk.height-walk.floor)*.8)
  }
  return root
}

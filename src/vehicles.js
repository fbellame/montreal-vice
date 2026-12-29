import * as T from 'three'
import {Batch,cylinder,clamp,glow,label} from './art.js'
const scarves={turquoise:0x55ffe2,coral:0xff956b}

function shell(parent,profile,color){
  const p=[]
  // Each section defines longitudinal position, half-widths and heights.
  const ring=([z,w,b,t,u])=>[[-w,b,z],[w,b,z],[u,t,z],[-u,t,z]]
  const quad=(a,b,c,d)=>p.push(...a,...b,...c,...a,...c,...d)
  let sec=profile.map(ring)
  for(let i=1;i<sec.length;i++)for(let j=0;j<4;j++){
    let k=(j+1)%4
    quad(sec[i-1][j],sec[i-1][k],sec[i][k],sec[i][j])
  }
  quad(...sec[0].slice().reverse());quad(...sec.at(-1))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals()
  const mesh=new T.Mesh(g,new T.MeshPhongMaterial({color,shininess:24,specular:0x553557,side:T.DoubleSide}))
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh)
}
const black=0x171027,glass=0x212046
export function carModel(color,style=0,hero=false){
  const root=new T.Group(),body=new T.Group(),b=new Batch()
  root.add(body)
  const cop=style===3,sport=style===0
  const height=sport?1.38:style===2?1.83:1.59
  const w=sport?1.19:1.12,back=style===2?2.01:1.61
  glow(root,0,.045,0,3.75,0x150d22,.9,false).scale.y=6.8
  shell(body,[[-2.35,w-.16,.29,.68,w-.18],[-1.68,w,.24,.89,w-.06],[-.86,w,.24,.94,w-.07],[1.48,w,.24,1.03,w-.06],[2.3,w-.05,.31,.97,w-.09]],color)
  shell(body,[[-1.22,w-.14,.86,.89,w-.15],[-.38,w-.1,.88,height,w-.35],[.68,w-.1,.9,height,w-.34],[back,w-.15,.92,1.02,w-.21]],glass)
  b.box(0,height+.018,.15,(w-.32)*2,.07,1.13,color)
  b.box(0,.32,0,w*1.94,.25,4.64,black)
  b.box(0,.57,2.298,w*1.84,.34,.05,black)
  b.box(0,.61,-2.347,w*1.64,.19,.04,black)
  b.box(0,.93,2.29,w*1.85,.1,.13,color)
  for(let s of [-1,1]){
    b.box(s*(w-.23),(height+1)/2,(back+.68)/2,.145,.119,Math.hypot(back-.68,height-1)+.09,color,Math.atan2(height-1,back-.68))
    b.box(s*(w-.11),.56,0,.1,.36,4.09,cop?0xf4eeee:color)
    b.box(s*w,1,-.75,.29,.128,.21,color)
    b.glow(s*(w-.36),.66,-2.38,.5,.113,.05,0xfff8bb)
    b.box(s*(w-.4),.77,2.34,.79,.255,.09,black)
    for(let i=0;i<3;i++)b.glow(s*(w-.15-i*.222),.77,2.396,.16,.155,.032,0xff2343,0,0,s*-.18)
    b.add(cylinder(10),s*.77,.31,2.38,.108,.165,.108,0xd4b9a7,Math.PI/2)
    b.add(cylinder(10),s*.77,.31,2.47,.078,.012,.078,black,Math.PI/2)
    if(cop)b.glow(s*.42,height+.14,.17,.81,.18,.27,s<0?0x245bff:0xff2244)
    for(let z of [-1.51,1.5]){
      b.add(cylinder(16),s*(w-.11),.4,z,.403,.36,.403,0x100d1c,0,0,Math.PI/2)
      b.add(cylinder(12),s*(w+.08),.4,z,.25,.032,.25,0xd6bdb5,0,0,Math.PI/2)
      b.add(cylinder(8),s*(w+.1),.4,z,.185,.033,.185,0x342644,0,0,Math.PI/2)
    }
    if(sport)b.box(s*.76,1.103,2.127,.083,.26,.16,black)
    if(hero)glow(body,s*.8,.77,2.43,1.04,0xff0022,.78)
  }
  if(sport){
    for(let s of [-1,1]){
      b.box(s*.937,.233,1.79,.42,.42,.59,0x0e0b13)
      b.box(s*.93,.448,2.345,.413,.058,.085,color)
      b.box(s*1.144,.91,1.075,.077,.05,1.68,color)
    }
    for(let i=-3;i<=3;i++)b.box(i*.136,.304,2.336,.038,.164,.18,0x302838)
    b.glow(0,.818,2.361,.817,.033,.039,0xff333a)
    b.box(0,1.236,2.15,2.45,.065,.265,black)
    b.glow(0,1.232,2.288,2.41,.031,.014,0xff4d42)
    for(let i=0;i<5;i++)b.box(0,1.056+i*.067,back-.05-i*.167,1.64,.042,.102,black,.3)
  }
  b.box(0,.59,2.36,.57,.23,.08,0xffdf8b)
  if(hero){
    for(const s of [-1,1]){
      b.box(.24*s,1.438,.15,.29,.012,1.13,black)
      b.box(.24*s,1.002,1.88,.29,.054,.76,black,.073)
      b.glow(s*.92,.355,2.36,.41,.04,.06,0x87faff)
      b.box(s*1.122,.37,2.17,.14,.17,.37,black)
    }
    b.glow(0,1.233,2.29,1.05,.042,.023,0xffffff)
    b.box(0,.55,2.345,.89,.345,.07,black)
  }
  if(hero)label(body,'RUSH',0,.59,2.412,.54,.2,'bold 172px sans-serif','#251832','#ffd774')
  b.build(body)
  return root
}
function torso(b,parent,shirt,base=0){
  b.box(0,1-base,0,.51,.62,.32,shirt);b.box(0,1.5-base,0,.35,.38,.35,0xc37c59)
  b.box(0,1.69-base,0,.4,.145,.4,0x23182d)
  b.box(0,1.55-base,-.19,.37,.1,.04,0x281933)
  b.box(0,1.1-base,.166,.19,.3,.02,0xffda70,0,0,-.27)
  b.build(parent)
}
export function person(shirt=0xfa466f){
  const root=new T.Group(),b=new Batch(),limbs=[]
  torso(b,root,shirt)
  for(let s of [-1,1]){
    let leg=new T.Group(),arm=new T.Group()
    leg.position.set(s*.135,.75,0);arm.position.set(s*.33,1.29,0)
    b.box(0,-.35,0,.209,.7,.26,0x282041);b.box(0,-.669,-.04,.223,.16,.367,0xffeed8)
    b.build(leg)
    b.box(0,-.18,0,.16,.35,.32,shirt);b.box(0,-.472,0,.15,.29,.19,0xc37c59)
    b.build(arm);root.add(leg,arm);limbs.push([arm,leg,s])
  }
  root.walk=t=>{for(let [a,l,s] of limbs){l.rotation.x=Math.sin(t)*s*.66;a.rotation.x=-l.rotation.x*.9}}
  glow(root,0,.045,0,1.55,0x190f29,.76,false)
  return root
}

const standing={hips:.75,lean:0,leg:0,knee:0,arm:0,elbow:.12,stride:.7}
const running={hips:.76,lean:-.22,leg:.08,knee:-.24,arm:.22,elbow:.98,stride:1.04}
const crouching={hips:.49,lean:-.46,leg:1,knee:-1.72,arm:.29,elbow:.58,stride:.25}
const crawling={hips:.29,lean:-1.46,leg:-1.24,knee:-.34,arm:2.68,elbow:.34,stride:.35}
const jumping={hips:.73,lean:-.17,leg:.52,knee:-.79,arm:.46,elbow:.86,stride:0}
const swimming={hips:-.21,lean:-1.24,leg:-1.28,knee:-.23,arm:1.4,elbow:.62,stride:1.48}

export function scarfModel(parent,neck){
  const group=new T.Group(),tail=new T.Group()
  const material=new T.MeshLambertMaterial()
  const collar=new T.Mesh(new T.BoxGeometry(.435,.12,.377),material)
  const cloth=new T.Mesh(new T.BoxGeometry(.126,.34,.032),material)
  collar.position.y=neck;tail.position.set(.13,neck,.204)
  cloth.position.y=-.155
  parent.add(group);group.add(collar,tail);tail.add(cloth)
  return (choice,t,speed)=>{
    group.visible=!!choice
    if(!choice)return
    material.color.setHex(scarves[choice])
    tail.rotation.x=-.26-Math.min(1,speed*.075)-Math.sin(t*9)*.13
    tail.rotation.z=.14+Math.sin(t*4.1)*.12
  }
}

export function playerModel(){
  const root=new T.Group(),hips=new T.Group(),chest=new T.Group(),b=new Batch()
  const shirt=0xfa466f,pants=0x282041,skin=0xc37c59,limbs=[]
  root.add(hips);hips.add(chest);hips.position.y=standing.hips
  torso(b,chest,shirt,.75)
  const scarf=scarfModel(chest,.587)
  for(const side of [-1,1]){
    const thigh=new T.Group(),shin=new T.Group(),boot=new T.Group()
    thigh.position.x=side*.135;shin.position.y=-.36;boot.position.y=-.34
    hips.add(thigh);thigh.add(shin);shin.add(boot)
    b.box(0,-.18,0,.218,.37,.26,pants);b.build(thigh)
    b.box(0,-.165,0,.198,.35,.233,pants);b.build(shin)
    b.box(0,.015,-.065,.223,.14,.367,0xffeed8);b.build(boot)
    const arm=new T.Group(),forearm=new T.Group()
    arm.position.set(side*.33,.53,0);forearm.position.y=-.28
    chest.add(arm);arm.add(forearm)
    b.box(0,-.135,0,.16,.285,.24,shirt);b.build(arm)
    b.box(0,-.13,0,.15,.28,.19,skin);b.build(forearm)
    limbs.push({side,thigh,shin,boot,arm,forearm})
  }
  const shadow=glow(root,0,.045,0,1.55,0x190f29,.76,false)
  let phase=0,stride=0,hipHeight=standing.hips
  const turn=(joint,target,blend)=>{joint.rotation.x+=(target-joint.rotation.x)*blend}
  root.pose=(p,walk,dt,ground)=>{
    const speed=Math.abs(p.speed),air=walk.airborne,crawl=walk.stance==='crawl'
    const swim=walk.swimming
    const pose=swim?swimming:air?jumping:crawl?crawling:walk.stance==='crouch'?crouching:speed>5.5?running:standing
    const blend=1-Math.exp(-dt*17)
    stride+=(Math.min(1,speed/1.45)-stride)*blend
    phase+=swim?dt*(2.25+p.speed*1.21):p.speed*dt*(crawl?4:2.05)
    const step=Math.sin(phase)*stride*pose.stride
    const impact=walk.landing/.22
    hipHeight+=(pose.hips-impact*.16-hipHeight)*blend
    root.position.set(p.x,ground,p.z);root.rotation.y=-p.a
    hips.position.y=walk.height+hipHeight+(swim?Math.sin(phase*2)*.055:air?0:Math.abs(step)*.036)
    turn(chest,pose.lean-impact*.24,blend)
    chest.rotation.z+=((swim?step*.17:0)-chest.rotation.z)*blend
    for(const {side,thigh,shin,boot,arm,forearm} of limbs){
      const swing=side*step,split=air?side*.28:0
      const leg=pose.leg+swing*(swim?.3:1)+split+impact*.24
      const knee=pose.knee-Math.max(0,-swing)*.64-impact*.4
      turn(thigh,leg,blend);turn(shin,knee,blend)
      turn(boot,crawl?0:clamp(-leg-knee,-.75,.75),blend)
      turn(arm,pose.arm-swing-split,blend)
      turn(forearm,pose.elbow+Math.max(0,swing)*.46,blend)
    }
    shadow.position.y=walk.floor+.04
    shadow.visible=!swim
    shadow.scale.y+=((crawl?2.6:1.55)-shadow.scale.y)*blend
    shadow.material.opacity=.76/(1+Math.max(0,walk.height-walk.floor)*.8)
    scarf(walk.game.people.scarf,walk.game.clock,speed)
  }
  return root
}

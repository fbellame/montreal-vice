// Every vehicle and passer-by in a few instanced draws. The shapes come from
// Blender (art/blender): a full one close by, two lighter ones further away.
import * as T from 'three'
import {whole,poses} from './modeles.js'
import {actor,env} from './materials.js'
import {halo,pool} from './props.js'
import {level,elevated} from './levels.js'
import {SCALE} from './game.js'

// Which parts take the colour of the instance, shine, or glow. Bytes; shine in quarters.
const FIN={paint:[1,1,0],mirror:[0,4,0],glow:[0,0,1],body:[0,0,0]}
const car=name=>{const g=whole('chars',name,'fin',k=>FIN[k]);return finish(g)}
const cloth=name=>finish(whole('gens',name,'fin',k=>[k==='body'||k==='soulier'?0:1,0,0]))
function finish(g){const a=g.attributes.fin,f=new Float32Array(a.array.length);for(let i=0;i<f.length;i++)f[i]=a.array[i]/(i%3===1?4:1);g.setAttribute('fin',new T.BufferAttribute(f,3));return g}
const skin=actor()
const wrap=new T.Object3D(),tint=new T.Color()
wrap.rotation.order='YXZ'
const TAU=Math.PI*2
class Swarm{
  constructor(scene,geometry,material,max,shadow=true){
    const m=this.mesh=new T.InstancedMesh(geometry,material,max);m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=shadow;m.count=0;this.max=max
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);this.n=0
  }
  put(matrix,color){if(this.n>=this.max)return;this.mesh.setMatrixAt(this.n,matrix);if(color!==undefined)this.mesh.setColorAt(this.n,color.isColor?color:tint.set(color));this.n++}
  flush(){const m=this.mesh;m.count=this.n;m.visible=this.n>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;this.n=0}
}
// People: the pieces of a body, each a swarm of its own, turned around its joint.
export function crowd(scene,max=170){
  const swarm=(name,n=max,shadow=true)=>new Swarm(scene,cloth('foule-'+name),skin,n,shadow)
  const torso=swarm('torse'),hips=swarm('bassin'),head=swarm('tete'),arm=swarm('bras',max*2),fore=swarm('avant',max*2),thigh=swarm('cuisse',max*2),shin=swarm('jambe',max*2),cap=swarm('casquette',30),hat=swarm('tuque')
  const hair=['court','long','chignon','frise','court'].map((k,i)=>i<4?swarm(k):null),low=['court-bas','long-bas'].map(k=>swarm(k));hair[4]=hair[0]
  const all=[torso,hips,head,arm,fore,thigh,shin,cap,hat,...hair.slice(0,4),...low]
  const M=new T.Matrix4(),B=new T.Matrix4(),L=new T.Matrix4(),A=new T.Matrix4(),E=new T.Euler(),Q=new T.Quaternion(),V=new T.Vector3(),ONE=new T.Vector3(1,1,1)
  const joint=(out,from,x,y,rx,rz=0)=>out.multiplyMatrices(from,L.compose(V.set(x,y,0),Q.setFromEuler(E.set(rx,0,rz)),ONE))
  function person(n,t,winter){
    let pitch=0,y=.02
    if(n.fall){const f=t-n.fall,up=n.officer?4.5:3.4;pitch=1.5*Math.min(1,f*5,Math.max(0,(up-f)*3));y+=.12*Math.sin(Math.min(1.57,f*5))+Math.max(0,Math.sin(Math.min(Math.PI,f*4)))*(n.thrown>1?.9:.25)}
    const walk=!n.still&&!n.fall,fast=n.flee>0||n.officer,s0=walk?Math.sin(n.phase)*(fast?.85:.5):0,breath=Math.sin(t*1.7+n.id)*.004
    wrap.position.set(n.x,y+(n.base||0)-(walk?Math.abs(s0)*.035:0),n.z);wrap.rotation.set(pitch,-(n.fall?(n.down??n.a):n.a),0);wrap.scale.setScalar(n.tall||1);wrap.updateMatrix();M.copy(wrap.matrix)
    joint(B,M,0,.75+breath,walk&&fast?-.16:walk?-.03:0,0)
    torso.put(B,n.color);hips.put(joint(A,M,0,.75,0),n.pants)
    const look=n.id%7,style=look<3?0:look<5?1:look-3
    joint(A,B,0,.535,walk&&fast?.1:0,0);head.put(A,n.skin)
    if(n.officer){cap.put(A,0x121a33);low[0].put(A,n.hair)}
    else if(winter){hat.put(A,n.color^0x222222);low[style===1?1:0].put(A,n.hair)}
    else hair[style].put(A,n.hair)
    const sleeves=winter||n.officer||n.id%3===0
    for(const s of [-1,1]){
      const w=s0*s
      joint(A,M,s*.092,.75,w);thigh.put(A,n.pants);shin.put(joint(new T.Matrix4(),A,0,-.36,-Math.max(0,-w)*(fast?1.5:.9)-(walk?.06:0)),n.pants)
      const lift=n.pause>0?-.7:n.flee>0&&!n.fall?-1.1:0
      joint(A,B,s*.2,.475,-w*.85-lift,s*.08);arm.put(A,n.color);fore.put(joint(new T.Matrix4(),A,0,-.28,(fast&&walk?1.2:.16)+Math.max(0,-w)*.5),sleeves?n.color:n.skin)
    }
  }
  return {person,flush(){for(const q of all)q.flush()}}
}
// Which models a style of vehicle can have; a car keeps its own by its number.
const MODELS=[['sport'],['berline','compacte'],['vus','fourgonnette','camionnette'],['police'],['bus'],['bixi']]
const NEAR=16,MIDDLE=48
export function fleet(scene){
  const sets={},wheels={},turned=new WeakMap()
  for(const [style,names] of MODELS.entries())for(const name of names){
    const k=style<4?SCALE:1,max=style===5?130:style===3||style===4?40:200
    sets[name]=['','-moyen','-loin'].map((l,i)=>new Swarm(scene,car(name+l).scale(k,k,k),skin,i?max:24))
    const p=poses[name];if(p?.roue)wheels[p.roue]??=new Swarm(scene,car(p.roue).scale(k,k,k),skin,220,false)
  }
  const under=new Swarm(scene,pool,new T.MeshBasicMaterial({map:halo,color:0x050407,transparent:true,opacity:.72,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),220,false);under.mesh.renderOrder=-2
  const W=new T.Matrix4(),R=new T.Matrix4(),E=new T.Euler(0,0,0,'YXZ')
  const beamMat=new T.MeshBasicMaterial({map:halo,color:0xfff0cc,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  const beams=new Swarm(scene,pool,beamMat,90,false),tail=new Swarm(scene,pool,new T.MeshBasicMaterial({map:halo,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending}),30,false)
  beams.mesh.renderOrder=-2;tail.mesh.renderOrder=-2
  const place=(c,y=0,tilt=0,roll=0)=>{
    if(c.base||elevated(c.x,c.z)){const b=c.base||0,s=Math.sin(c.a)*1.3,k=Math.cos(c.a)*1.3;tilt+=Math.atan2(level(c.x+s,c.z-k,b)-level(c.x-s,c.z+k,b),2.6);y+=b}
    wrap.position.set(c.x,y,c.z);wrap.rotation.set(tilt,-c.a,roll);wrap.scale.set(1,1,1);wrap.updateMatrix();return wrap.matrix}
  const {person,flush}=crowd(scene)
  return {
    draw(game,p,range,eye=p){
      const t=game.clock,night=env.night.value
      const car=c=>{
        if(Math.abs(c.x-p.x)>range||Math.abs(c.z-p.z)>range)return
        const mine=c===game.car,m=place(c,mine&&c.jolt>0?Math.sin((.5-c.jolt)*12)*.09:0,mine?Math.max(-.05,Math.min(.05,-(c.pitch||0))):0,c.style===5?-(c.lean||0):(c.drift||0)*.16)
        const names=MODELS[c.style],name=names[(c.look??=c.slot?Math.floor(Math.abs(c.slot.x*7+c.slot.z*3)):c.id||0)%names.length],set=sets[name],d=Math.hypot(c.x-eye.x,c.z-eye.z,eye.y*.5),lod=d<NEAR&&set[0].n<24?0:d<MIDDLE?1:2
        tint.set(c.style===3?0xf2f3f1:c.color);if(c.dead)tint.setRGB(-.05,-.045,-.042)
        set[lod].put(m,tint)
        if(lod<2&&c.style!==5&&!c.sink){
          const p=poses[name],k=c.style<4?SCALE:1,swarm=wheels[p.roue]
          // Wheels roll with the road covered and point where the car is turning.
          let w=turned.get(c);if(!w)turned.set(c,w={r:0,t,a:c.a,s:0})
          const dt=Math.min(.1,Math.max(0,t-w.t));if(dt>0){const v=c.speed||0;w.r=(w.r+v*dt/p.y)%TAU;const turn=Math.abs(v)>.6?Math.max(-.5,Math.min(.5,Math.atan2(Math.sin(c.a-w.a),Math.cos(c.a-w.a))/dt*2.9/v)):0;w.s+=(turn-w.s)*Math.min(1,dt*8);w.a=c.a;w.t=t}
          W.copy(m)
          for(const front of [true,false])for(const side of [-1,1]){
            E.set(side<0?w.r:-w.r,(front?-w.s:0)+(side<0?Math.PI:0),0);R.makeRotationFromEuler(E).setPosition(side*p.x*k,p.y*k,-(front?p.avant:p.arriere)*k);swarm.put(R.premultiply(W),c.dead?tint:0xffffff)
          }
        }
        if(d<90&&c.style!==5&&!c.sink){const l=c.style===4?14.5:6.6,w=c.style===4?4.3:3.5;wrap.position.y+=.035;wrap.scale.set(w,1,l);wrap.updateMatrix();under.put(wrap.matrix)}
        if(night>.05&&c.style!==5&&!c.dead&&(c.driven||mine||c.cop||c.line)){
          const h=c.style===4?10:7.2;wrap.position.set(c.x+Math.sin(c.a)*h,.05+level(c.x+Math.sin(c.a)*h,c.z-Math.cos(c.a)*h,c.base),c.z-Math.cos(c.a)*h);wrap.rotation.set(0,-c.a,0);wrap.scale.set(7,1,12);wrap.updateMatrix();beams.put(wrap.matrix)
        }
        if(c.siren){const red=Math.sin(t*15+c.id)>0;for(const s of [0,1]){wrap.position.set(c.x+(s?1:-1)*Math.cos(c.a)*2,.06+(c.base||0),c.z+(s?1:-1)*Math.sin(c.a)*2);wrap.scale.set(9,1,9);wrap.rotation.set(0,0,0);wrap.updateMatrix();tail.put(wrap.matrix,(s>0)===red?0xff2030:0x2050ff)}}
      }
      for(const l of [game.traffic,game.parked,game.loose,game.cops,game.jobs.rivals])l.forEach(car)
      for(const c of game.docks)if(!c.gone)car(c)
      for(const n of game.peds)person(n,t,game.season===2)
      beamMat.opacity=.42*night
      for(const s of Object.values(sets))for(const q of s)q.flush()
      for(const q of Object.values(wheels))q.flush()
      for(const q of [beams,tail,under])q.flush()
      flush()
    }
  }
}
export {Swarm}

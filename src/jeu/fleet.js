// Every vehicle and passer-by in a few instanced draws. Vehicle shapes come
// from the car builder in vehicles.js; buses, bikes and people are modelled here.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {carModel} from '../vehicles.js'
import {Batch,cylinder} from '../art.js'
import {env} from './materials.js'
import {halo,pool} from './props.js'
import {level,elevated} from './levels.js'
import {shelter} from './sidewalks.js'
import {SCALE} from './game.js'

const PAINT=0x010203,mark=new T.Color(PAINT)
function bake(root){
  const bins={paint:[],body:[],glow:[]},c=new T.Color(),m=new T.Matrix4()
  root.updateMatrixWorld(true)
  const push=(g,matrix,color,bright)=>{
    g=g.index?g.toNonIndexed():g.clone();for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k)
    g.applyMatrix4(matrix)
    const paint=!bright&&Math.abs(color.r-mark.r)+Math.abs(color.g-mark.g)+Math.abs(color.b-mark.b)<1e-4,n=g.attributes.position.count,a=new Float32Array(n*3)
    for(let i=0;i<n;i++)paint?a.set([1,1,1],i*3):a.set([color.r,color.g,color.b],i*3)
    g.setAttribute('color',new T.BufferAttribute(a,3));bins[bright?'glow':paint?'paint':'body'].push(g)
  }
  root.traverse(o=>{
    if(o.isInstancedMesh){
      for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);o.getColorAt(i,c);push(o.geometry,m.clone().premultiply(o.matrixWorld),c,o.material.isMeshBasicMaterial)}
    }else if(o.isMesh&&!o.material.map)push(o.geometry,o.matrixWorld,o.material.color,false)
  })
  return Object.fromEntries(Object.entries(bins).map(([k,v])=>[k,v.length?mergeGeometries(v):null]))
}
function bus(){
  const g=new T.Group(),b=new Batch(),dark=0x1a1d22
  b.box(0,1.65,0,2.5,2.7,11.6,PAINT);b.box(0,.62,0,2.54,.7,11.64,0x0a62b5);b.box(0,3.05,0,2.3,.22,11.2,0xe8e8e4)
  for(const s of [-1,1]){
    b.box(s*1.255,2.05,.2,.04,1.05,10.4,dark)
    for(let i=-4;i<5;i++)b.box(s*1.27,2.05,i*1.15+.2,.03,1.05,.08,0xe8e8e4)
    for(const z of [-3.6,3.4])b.add(cylinder(14),s*1.1,.5,z,.5,.34,.5,0x111114,0,0,Math.PI/2)
    b.glow(s*.95,.75,-5.83,.36,.22,.05,0xfff4c8);b.glow(s*1,.85,5.83,.24,.4,.05,0xff2a2a)
  }
  b.box(0,1.95,-5.81,2.2,1.35,.05,dark);b.box(0,2.1,5.81,1.9,.9,.05,dark);b.glow(0,2.83,-5.83,1.5,.26,.04,0xffa52a)
  b.build(g);return g
}
function bike(){
  const g=new T.Group(),b=new Batch(),grey=0x9aa0a4
  for(const z of [-.55,.55]){b.add(cylinder(16),0,.34,z,.34,.05,.34,0x17181a,0,0,Math.PI/2);b.add(cylinder(12),0,.34,z,.26,.056,.26,0xc9ccce,0,0,Math.PI/2);b.box(0,.68,z,.15,.03,.5,PAINT)}
  b.box(0,.5,0,.1,.12,.75,PAINT,.25);b.box(0,.72,.2,.07,.55,.07,PAINT,-.25);b.box(0,.98,.27,.2,.06,.28,0x1b1b1e)
  b.box(0,.8,-.42,.07,.75,.07,PAINT,.22);b.box(0,1.13,-.34,.62,.05,.05,grey);b.box(0,.86,-.62,.34,.24,.24,0x26282b);b.glow(0,.72,-.72,.08,.07,.04,0xffffff)
  b.build(g);return g
}
// Contacts and fares wait on the sidewalk, not in the roadway.
const spots=new WeakMap(),spot=o=>{if(!spots.has(o)){const q=shelter({x:o.x,z:o.z,base:0})||o;spots.set(o,{x:q.x,z:q.z})}return spots.get(o)}
const facing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
const wrap=new T.Object3D(),tint=new T.Color()
wrap.rotation.order='YXZ'
class Swarm{
  constructor(scene,geometry,material,max,shadow=true){
    const m=this.mesh=new T.InstancedMesh(geometry,material,max);m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=shadow;m.count=0;this.max=max
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);this.n=0
  }
  put(matrix,color){if(this.n>=this.max)return;this.mesh.setMatrixAt(this.n,matrix);if(color!==undefined)this.mesh.setColorAt(this.n,tint.set(color));this.n++}
  flush(){const m=this.mesh;m.count=this.n;m.visible=this.n>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;this.n=0}
}
// People: torso, head, hair, two legs and two arms.
export function crowd(scene,max=170){
  const box=(w,h,d,y)=>{const g=new T.BoxGeometry(w,h,d);g.translate(0,y,0);return g}
  const cloth=new T.MeshLambertMaterial(),limbs=max
  const torso=new Swarm(scene,mergeGeometries([box(.46,.6,.27,1.13),box(.4,.14,.25,.8)]),cloth,limbs),head=new Swarm(scene,mergeGeometries([box(.26,.3,.27,1.6),box(.12,.1,.12,1.44)]),cloth,limbs)
  const hair=new Swarm(scene,mergeGeometries([box(.3,.12,.31,1.74),box(.3,.22,.08,1.64).translate(0,0,.12)]),cloth,limbs)
  const leg=new Swarm(scene,mergeGeometries([box(.17,.76,.2,-.38),box(.18,.1,.32,-.76).translate(0,0,-.05)]),cloth,limbs*2),arm=new Swarm(scene,box(.13,.58,.16,-.26),cloth,limbs*2)
  const cap=new Swarm(scene,mergeGeometries([box(.32,.12,.33,1.79),box(.3,.03,.2,1.74).translate(0,0,-.22)]),cloth,30)
  const M=new T.Matrix4(),L=new T.Matrix4(),E=new T.Euler(),Q=new T.Quaternion(),V=new T.Vector3(),ONE=new T.Vector3(1,1,1)
  const joint=(x,y,rx,rz=0)=>L.compose(V.set(x,y,0),Q.setFromEuler(E.set(rx,0,rz)),ONE)
  function person(n,t,winter){
    let pitch=0,y=.02
    if(n.fall){const f=t-n.fall,up=n.officer?4.5:3.4;pitch=1.5*Math.min(1,f*5,Math.max(0,(up-f)*3));y+=.12*Math.sin(Math.min(1.57,f*5))+Math.max(0,Math.sin(Math.min(Math.PI,f*4)))*(n.thrown>1?.9:.25)}
    wrap.position.set(n.x,y+(n.base||0),n.z);wrap.rotation.set(pitch,-(n.fall?(n.down??n.a):n.a),0);wrap.scale.setScalar(n.tall||1);wrap.updateMatrix();M.copy(wrap.matrix)
    const swing=n.still||n.fall?0:Math.sin(n.phase)*(n.flee>0||n.officer?.95:.55)
    torso.put(M,n.color);head.put(M,n.skin);hair.put(M,winter&&!n.officer?n.color^0x222222:n.hair);if(n.officer)cap.put(M,0x121a33)
    for(const s of [-1,1]){
      leg.put(new T.Matrix4().multiplyMatrices(M,joint(s*.11,.78,swing*s)),n.pants)
      const lift=n.pause>0?-.7:n.flee>0&&!n.fall?-1.1:0
      arm.put(new T.Matrix4().multiplyMatrices(M,joint(s*.31,1.36,-swing*s+lift,s*.07)),winter||s*n.id%3?n.color:n.skin)
    }
  }
  return {person,flush(){for(const q of [torso,head,hair,leg,arm,cap])q.flush()}}
}
export function fleet(scene){
  const shine=new T.MeshPhongMaterial({vertexColors:true,shininess:55,specular:0x445058,side:T.DoubleSide}),flat=new T.MeshLambertMaterial({vertexColors:true}),bright=new T.MeshBasicMaterial({vertexColors:true})
  const shapes=[0,1,2,3].map(s=>{const g=bake(carModel(PAINT,s));for(const q of Object.values(g))q?.scale(SCALE,SCALE,SCALE);return g}).concat(bake(bus()),bake(bike()))
  const sets=shapes.map((g,s)=>[[g.paint,shine],[g.body,flat],[g.glow,bright]].filter(([q])=>q).map(([q,m])=>[new Swarm(scene,q,m,s<3?260:s===5?130:40,m!==bright),m===shine]))
  const beamMat=new T.MeshBasicMaterial({map:halo,color:0xfff0cc,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  const beams=new Swarm(scene,pool,beamMat,90,false),tail=new Swarm(scene,pool,new T.MeshBasicMaterial({map:halo,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending}),30,false)
  beams.mesh.renderOrder=-2;tail.mesh.renderOrder=-2
  const place=(c,y=0,tilt=0,roll=0)=>{
    if(c.base||elevated(c.x,c.z)){const b=c.base||0,s=Math.sin(c.a)*1.3,k=Math.cos(c.a)*1.3;tilt+=Math.atan2(level(c.x+s,c.z-k,b)-level(c.x-s,c.z+k,b),2.6);y+=b}
    wrap.position.set(c.x,y,c.z);wrap.rotation.set(tilt,-c.a,roll);wrap.scale.set(1,1,1);wrap.updateMatrix();return wrap.matrix}
  const {person,flush}=crowd(scene)
  return {
    draw(game,p,range){
      const t=game.clock,night=env.night.value
      const car=c=>{
        if(Math.abs(c.x-p.x)>range||Math.abs(c.z-p.z)>range)return
        const mine=c===game.car,m=place(c,mine&&c.jolt>0?Math.sin((.5-c.jolt)*12)*.09:0,mine?Math.max(-.05,Math.min(.05,-(c.pitch||0))):0,c.style===5?-(c.lean||0):(c.drift||0)*.16)
        const color=c.dead?0x3a3734:c.style===3?0xf2f3f1:c.color
        for(const [s,tinted] of sets[c.style])s.put(m,tinted?color:c.dead?0x555555:0xffffff)
        if(night>.05&&c.style!==5&&!c.dead&&(c.driven||mine||c.cop||c.line)){
          const h=c.style===4?10:7.2;wrap.position.set(c.x+Math.sin(c.a)*h,.05+level(c.x+Math.sin(c.a)*h,c.z-Math.cos(c.a)*h,c.base),c.z-Math.cos(c.a)*h);wrap.rotation.set(0,-c.a,0);wrap.scale.set(7,1,12);wrap.updateMatrix();beams.put(wrap.matrix)
        }
        if(c.siren){const red=Math.sin(t*15+c.id)>0;for(const s of [0,1]){wrap.position.set(c.x+(s?1:-1)*Math.cos(c.a)*2,.06+(c.base||0),c.z+(s?1:-1)*Math.sin(c.a)*2);wrap.scale.set(9,1,9);wrap.rotation.set(0,0,0);wrap.updateMatrix();tail.put(wrap.matrix,(s>0)===red?0xff2030:0x2050ff)}}
      }
      for(const l of [game.traffic,game.parked,game.loose,game.cops,game.jobs.rivals])l.forEach(car)
      for(const c of game.docks)if(!c.gone)car(c)
      for(const n of game.peds)person(n,t,game.season===2)
      const rider=game.jobs.taxi
      if(rider&&!rider.rider)person({id:3,...spot(rider.from),a:facing(spot(rider.from),p),phase:0,still:true,pause:1,color:0xe7c25c,pants:0x2a2d3a,skin:0xd9a27a,hair:0x2a1c14,fall:0,flee:0},t,false)
      const m=game.jobs.contact
      for(const c of game.jobs.available)if(!game.jobs.active&&Math.hypot(c.place.x-p.x,c.place.z-p.z)<120)person({id:4,...spot(c.place),a:facing(spot(c.place),p),phase:0,still:true,pause:c===m?1:0,color:c===m?0xe0382b:0x2f6f8f,pants:0x23232b,skin:0xe2b48c,hair:0x5a2f1c,fall:0,flee:0},t,false)
      beamMat.opacity=.42*night
      for(const s of sets)for(const [q] of s)q.flush()
      for(const q of [beams,tail])q.flush()
      flush()
    }
  }
}
export {Swarm}

import * as T from 'three'
import {playerModel} from './corps.js'
import {glow as halo} from '../art.js'
import {clearance,delta,clamp,dist,bearing,quartierAt,onArrival,onDeparture} from './city.js'
import {treasures} from './missions.js'
import {ground,land} from './ground.js'
import {show,scatter,tile} from './tuiles.js'
import {guards} from './garde-corps.js'
import {structures} from './passes.js'
import {level,roofed} from './levels.js'
import {buildChunk,porches,CHUNK,Boxes,cube,plain} from './buildings.js'
import {heroDetails} from './heroes.js'
import {saintDenis} from './saint-denis-view.js'
import {gasDetails} from './gas-view.js'
import {stations} from './gas.js'
import {entrances} from './metro.js'
import {metroDetails,metroView} from './metro-view.js'
import {furnish,thin,inventory,signals,shopSigns,cornerSigns,landmarks,poolMaterial} from './props.js'
import {fleet,Swarm} from './fleet.js'
import {sky} from './sky.js'
import {env} from './materials.js'
import {furnishScene} from './api-view.js'
import {gpsView} from './gps-view.js'
import {castView} from './cast-view.js'
import {monumentsView} from './monuments-view.js'

const FAR=950,DETAIL=165,FURNITURE=430,TREES=45
// Distance to the first bus on the way to the camera: it is tall enough to swallow it.
function behind(game,p,dx,dz,max){
  let best=max
  for(const c of game.cars){
    if(c.style!==4||c===game.car||Math.abs(c.base-p.base)>3||dist(c,p)>max+7)continue
    const sn=Math.sin(c.a),cs=Math.cos(c.a),x=p.x-c.x,z=p.z-c.z
    let near=0,far=best
    for(const [o,d,h] of [[x*sn-z*cs,dx*sn-dz*cs,6.1],[x*cs+z*sn,dx*cs+dz*sn,1.6]]){
      if(Math.abs(d)<1e-6){if(Math.abs(o)>h)far=-1;continue}
      const u=(-h-o)/d,v=(h-o)/d;near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v))
    }
    if(near<=far)best=Math.min(best,near)
  }
  return best
}
export function view(game){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  document.body.prepend(renderer.domElement)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.25,5200)
  cam.rotation.order='YXZ'
  const light=sky(scene),ties=land(scene),steel=structures(scene),marks=landmarks(scene),sights=monumentsView(scene);saintDenis(scene)
  let planned=0,queue=[]
  let tunnel=null // built on the first trip down
  const corners=cornerSigns(scene),cars=fleet(scene)
  let ratio=Math.min(devicePixelRatio,1.75)
  const resize=()=>{renderer.setPixelRatio(Math.min(ratio,Math.sqrt(3400000/(innerWidth*innerHeight))));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
  resize();addEventListener('resize',resize)

  // ——— Streaming. Each district keeps its own chunks, so that it can leave
  // whole. Nearest chunks first, a small budget each frame.
  const half=CHUNK/2,SMALL=100,districts=new Map()
  const drop=o=>{scene.remove(o);o.traverse(n=>{if(n.isInstancedMesh)n.dispose();else if(n.isMesh||n.isLineSegments)n.geometry.dispose()})}
  const split=(list,size)=>{
    const m=new Map()
    for(const b of list){const i=Math.floor(b.x/size),j=Math.floor(b.z/size),k=i+','+j;if(!m.has(k))m.set(k,{k,list:[],x:(i+.5)*size,z:(j+.5)*size});m.get(k).list.push(b)}
    return [...m.values()]
  }
  onArrival(function*(q){
    const fixed=new T.Group(),D={fixed,shells:new Map(),fine:new Map(),props:new Map()}
    D.tiles=yield* ground(q,fixed)
    const iron=new Boxes()
    for(const {x,z,a,l,from} of guards.get(q)||[]){
      for(const [y,h] of [[1.08,.08],[.72,.045],[.4,.045]])iron.add(x,y,z,l+.04,h,h,0x3a4a44,a)
      iron.add(from.x,.54,from.z,.08,1.08,.08,0x3a4a44,a)
    }
    D.tiles.push(...scatter(iron,300,o=>{const m=o.mesh(plain);fixed.add(m);return tile(m,450)}));yield
    D.by=inventory(q);yield
    D.chunks=split(q.buildings,CHUNK);D.spots=split(q.buildings,SMALL)
    D.cells=[...D.by.keys].map(k=>{const [i,j]=k.split(',').map(Number);return {k,x:i*CHUNK+half,z:j*CHUNK+half}});yield
    const glows=[heroDetails(fixed,Boxes,q.buildings),gasDetails(fixed,stations.filter(s=>s.q===q)),metroDetails(fixed,entrances.filter(e=>quartierAt(e)===q))]
    const lights=signals(fixed,q),signs=shopSigns(fixed,q.buildings)
    yield;const packs=furnishScene(q,fixed)
    D.live=(game,p,dt)=>{for(const g of glows)g();lights(game);signs(p);packs(game,dt)}
    scene.add(fixed);districts.set(q,D);planned=0
  })
  onDeparture(q=>{
    const D=districts.get(q);if(!D)return
    districts.delete(q);queue=[]
    D.fixed.traverse(n=>{if(n.material?.map&&n.material!==poolMaterial){n.material.map.dispose();n.material.dispose()}})
    drop(D.fixed);for(const m of [D.shells,D.props])for(const o of m.values())drop(o)
    for(const f of D.fine.values())if(f){scene.remove(f);f.dispose()}
  })
  function plan(p){
    queue=[];ties(p);steel(p);sights.plan(p)
    const far=(c,h)=>Math.max(0,Math.hypot(c.x-p.x,c.z-p.z)-h)
    show(marks,p)
    for(const D of districts.values()){
      show(D.tiles,p)
      for(const c of D.chunks){
        const d=far(c,half),s=D.shells.get(c.k)
        if(s)s.visible=d<FAR+60
        else if(d<FAR)queue.push([d,()=>{const m=buildChunk(c.list);D.shells.set(c.k,m);scene.add(m)}])
      }
      for(const c of D.cells){
        const d=far(c,half),f=D.props.get(c.k)
        if(f)thin(f,d>TREES)
        if(f&&d>FURNITURE+90){drop(f);D.props.delete(c.k)}
        else if(!f&&d<FURNITURE)queue.push([d+5,()=>{const g=furnish(D.by,c.k);thin(g,d>TREES);D.props.set(c.k,g);scene.add(g)}])
      }
      for(const c of D.spots){
        const d=far(c,SMALL/2),f=D.fine.get(c.k)
        if(f!==undefined&&d>DETAIL+50){if(f){scene.remove(f);f.dispose()}D.fine.delete(c.k)}
        else if(f===undefined&&d<DETAIL)queue.push([d+2,()=>{const m=porches(c.list);D.fine.set(c.k,m);if(m)scene.add(m)}])
      }
    }
    queue.sort((a,b)=>b[0]-a[0])
  }
  function stream(ms){const end=performance.now()+ms;while(queue.length&&performance.now()<end)queue.pop()[1]()}

  // ——— Actors and effects
  const me=playerModel();scene.add(me)
  const pose={airborne:false,stance:'stand',swimming:false,landing:0,height:0,floor:0,game:{people:{scarf:null},clock:0}}
  const gate=new T.Group(),beamGeo=new T.CylinderGeometry(1,1,1,40,1,true),beam=(color,power)=>new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{c:{value:new T.Color(color)},p:{value:power}},vertexShader:'varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float v;uniform vec3 c;uniform float p;void main(){gl_FragColor=vec4(c,pow(1.-v,2.)*p);}'})
  const ringGeo=new T.RingGeometry(.94,1,56).rotateX(-Math.PI/2)
  const marker=(color,r,h)=>{const g=new T.Group(),w=new T.Mesh(beamGeo,beam(color,.8)),o=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color,side:T.DoubleSide}));w.scale.set(r,h,r);w.position.y=h/2;o.scale.setScalar(r);o.position.y=.06;g.add(w,o);scene.add(g);return g}
  const target=marker(0xffc62e,6,3.4),house=marker(0x4fe0b0,3.4,2.6)
  const pointer=new T.Group();{const m=new T.Mesh(new T.ConeGeometry(.85,1.5,4),new T.MeshBasicMaterial({color:0xffc62e}));m.rotation.x=Math.PI;pointer.add(m);scene.add(pointer)}
  const arrows=gpsView(scene),cast=castView(scene)
  const orange=mergeCone(),cones=new Swarm(scene,orange,new T.MeshLambertMaterial({vertexColors:true}),260)
  const bagelGeo=new T.TorusGeometry(.17,.085,8,16),bagels=new Swarm(scene,bagelGeo,new T.MeshLambertMaterial(),40)
  const gold=new Swarm(scene,new T.TorusGeometry(.52,.24,10,22),new T.MeshPhongMaterial({color:0xffc436,emissive:0x7a4a00,shininess:90}),30)
  const works=new T.Group();scene.add(works);const barriers=new Map()
  const board=new T.MeshLambertMaterial({map:arrowBoard(),side:T.DoubleSide,alphaTest:.5}),boardGeo=new T.PlaneGeometry(1.5,1.5)
  const smoke=new Swarm(scene,new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({transparent:true,opacity:.42,depthWrite:false}),90,false),puffs=[]
  const flames=[-1,1].map(()=>halo(scene,0,0,0,1.3,0x3fb8ff))
  const flakes=(()=>{const n=2600,a=new Float32Array(n*3);for(let i=0;i<n*3;i++)a[i]=Math.random()*60;const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3))
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:env.time,snow:env.snow,eye:{value:new T.Vector3()},dry:{value:new T.Vector4()}},vertexShader:'uniform float time;uniform vec3 eye;uniform vec4 dry;varying float a;void main(){vec3 p=position;p.y-=time*(2.2+fract(position.x*7.)*1.6);p.x+=sin(time*.7+position.z)*1.4+time*.8;p=mod(p-eye,60.)-30.+eye;vec4 v=viewMatrix*vec4(p,1.);a=smoothstep(30.,18.,-v.z);if(p.x>dry.x&&p.x<dry.z&&p.z>dry.y&&p.z<dry.w)a=0.;gl_Position=projectionMatrix*v;gl_PointSize=min(9.,68./-v.z);}',fragmentShader:'uniform float snow;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.1,d)*a*snow*.85);}'})
    const p=new T.Points(g,m);p.frustumCulled=false;scene.add(p);return p})()
  const headlight=new T.SpotLight(0xfff0d0,0,48,.55,.75,1.1);scene.add(headlight,headlight.target)

  let floor=0,tip=0,stoop=1.62,heading=game.player.a,lift=3,range=7,slow=0,frames=0,spin=0
  plan(game.player);stream(500)
  // Behind the title: a slow crane shot of the car in its street, off to the right.
  function showcase(p){
    const s=performance.now()/1000,a=p.a-.3+Math.sin(s/11)*.2,tall=cam.aspect<.85,d=(tall?9.5:8)+Math.sin(s/7)*.6
    const x=p.x+Math.sin(a)*d,z=p.z-Math.cos(a)*d,side=tall?0:-2.4
    cam.position.set(x,(tall?2.6:2.2)+Math.sin(s/9)*.35+p.base,z);cam.fov=48;cam.rotation.order='YXZ'
    // Aim beside the car: the menu has the left of the picture.
    cam.lookAt(p.x-Math.cos(a)*side,p.base+(tall?game.showcase==='garage'?-1.3:.6:1.5),p.z-Math.sin(a)*side)
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  function draw(dt,look=0){
    const p=game.player,t=game.clock,car=game.car,bike=game.riding,foot=!car
    if((planned-=dt)<=0){planned=.3;plan(p)}
    stream(queue.length>14?7:3.5)
    if(Math.abs(delta(p.a,heading))>2.6&&dt<.05&&!car&&!look)heading=p.a
    heading+=delta(p.a+look-(car?car.drift*.35:0),heading)*(1-Math.exp(-dt*(look?14:6.5)))
    if(game.metro){
      tunnel??=metroView();heading=tunnel.draw(game,dt,cam,look);stoop=1.62;renderer.render(tunnel.scene,cam);pace(dt);return heading
    }
    if(game.place?.vast){heading=sights.inside(game,dt,cam,look);stoop=1.62;renderer.render(sights.room,cam);pace(dt);return heading}
    // Chase camera, pulled in by walls and raised when space is tight.
    const speed=Math.abs(p.speed),long=(foot?4.6:bike?4.9:car.style===4?13:7+Math.min(1.6,speed*.03))*(cam.aspect<.85?1.25:1)
    const sn=Math.sin(heading),cs=Math.cos(heading),free=Math.min(clearance(p.x,p.z,-sn,cs,long+.5,p.base),behind(game,p,-sn,cs,long+.5))-.5
    range+=(Math.max(.9,Math.min(long,free))-range)*(1-Math.exp(-dt*(free<range?22:4)))
    const tight=1-range/long,wanted=(foot?2.25:bike?2.5:car.style===4?5.6:2.75)+tight*2.6+(foot?game.height*.7:0)
    lift+=(wanted-lift)*(1-Math.exp(-dt*7))
    // Follow the street down under the tracks and up again, below any deck.
    floor=Math.abs(p.base-floor)>3?p.base:floor+(p.base-floor)*(1-Math.exp(-dt*12))
    const ex=p.x-sn*range,ez=p.z+cs*range,under=level(ex,ez,p.base),grade=(p.base-under)/Math.max(2,range)
    tip+=(Math.atan(grade)*.7-tip)*(1-Math.exp(-dt*6))
    let eye=Math.max(floor+lift,under+1.1)
    if(p.base<-2&&(roofed(ex,ez)||roofed(p.x,p.z)))eye=Math.min(eye,-1.4)
    const shake=game.shake*game.shake*.22
    cam.position.set(ex+(Math.random()-.5)*shake,eye+(Math.random()-.5)*shake,ez+(Math.random()-.5)*shake)
    cam.rotation.y=-heading;cam.rotation.x=-(foot?.13:.105)-tight*.62+tip;cam.rotation.z=car?-car.drift*.05:0
    // Rooms are too tight for a chase camera: look through the player's eyes.
    const inside=!!game.place
    if(inside){
      stoop+=((game.stance==='crouch'?.95:1.62)-stoop)*(1-Math.exp(-dt*9));heading+=delta(p.a+look,heading)*(1-Math.exp(-dt*16))
      cam.position.set(p.x,stoop+Math.sin(t*9)*.012*Math.min(1,speed),p.z);cam.rotation.set(-.1,-heading,0)
    }
    if(cam.near!==(inside?.05:.25))cam.near=inside?.05:.25
    const fov=inside?cam.aspect<.85?82:68:(game.nitro?74:60)+Math.min(9,speed*.16);cam.fov+=(fov-cam.fov)*(1-Math.exp(-dt*4))
    const filmed=cast.film(game,cam,dt)
    if(!filmed&&game.showcase)showcase(p)
    else if(!filmed){cam.updateProjectionMatrix();cam.updateMatrixWorld()}

    light(cam,game,p);for(const D of districts.values())D.live(game,p,dt);corners(p,t);poolMaterial.opacity=env.night.value*.5
    if(car){car.pitch=(car.pitch||0)+((clamp((car.speed-(car.was??car.speed))/Math.max(dt,.004),-30,20)*.0022)-(car.pitch||0))*.12;car.was=car.speed;const l=clamp(delta(car.a,car.wasA??car.a)/Math.max(dt,.004)*.16,-.45,.45);car.lean=(car.lean||0)+(l-(car.lean||0))*.15;car.wasA=car.a}
    cars.draw(game,p,260,cam.position)
    me.visible=(foot||bike)&&!inside&&!(filmed&&dist(p,cam.position)<1.8)
    if(me.visible){
      Object.assign(pose,{airborne:game.airborne,stance:bike?'crouch':game.stance,landing:game.landing,height:bike?.42:game.height});pose.game.clock=t
      const w=game.walker
      me.pose(bike?{x:car.x-Math.sin(car.a)*.18,z:car.z+Math.cos(car.a)*.18,a:car.a,speed:car.speed*.55}:w,pose,dt,foot&&game.fall>0?.16:.03)
      me.position.y+=p.base;me.rotation.order='YXZ';me.rotation.x+=((foot&&game.fall>0?1.45:0)-me.rotation.x)*Math.min(1,dt*12)
    }
    arrows(game,t);cast.people(game,t,dt);sights.live(t,dt)
    const goal=game.target
    target.visible=!!goal&&!goal.hits&&(game.jobs.active||game.jobs.taxi||!!game.destination)&&dist(goal,p)<500
    pointer.visible=!!goal&&dist(goal,p)<420&&(game.jobs.active||game.jobs.taxi||!!game.destination)
    if(goal){const cones=game.jobs.current?.type==='cones';if(cones)target.visible=false;target.position.set(goal.x,level(goal.x,goal.z),goal.z);pointer.position.set(goal.x,(cones?2.2:goal.line?3.6:5)+Math.sin(t*3.6)*.22,goal.z);pointer.rotation.y=t*1.8;pointer.scale.setScalar(clamp(dist(goal,p)/45,.6,2.2)*(cones?.6:1))}
    house.visible=!inside&&!game.showcase&&!game.jobs.active&&dist(game.home,p)<240;house.position.set(game.home.x,0,game.home.z)
    const M=new T.Object3D()
    for(const c of game.cones){if(Math.abs(c.x-p.x)>170||Math.abs(c.z-p.z)>170||c.hit&&t-c.hit>9)continue;M.position.set(c.x,c.y+(c.hit&&!c.y?.12:0),c.z);M.rotation.set(c.hit?Math.min(1.6,c.roll):0,0,c.hit?c.roll*.4:0);M.updateMatrix();cones.put(M.matrix)}
    cones.flush()
    M.scale.setScalar(1);for(const b of game.bagels){M.position.set(b.x,b.y+(b.base||0),b.z);M.rotation.set(t*14,b.a,t*9);M.updateMatrix();bagels.put(M.matrix,0xc98a45)}bagels.flush()
    treasures.forEach((o,i)=>{if(game.found.has(o.id)||dist(o,p)>200)return;M.position.set(o.x,1.2+Math.sin(t*2+i)*.14,o.z);M.rotation.set(0,t*2,0);M.updateMatrix();gold.put(M.matrix)});gold.flush()
    for(const s of game.sites){if(Math.abs(s.x-p.x)>200||Math.abs(s.z-p.z)>200){const b=barriers.get(s);if(b)b.visible=false;continue}const d=dist(s,p);let b=barriers.get(s);if(d<170&&!b){b=new T.Group();const m=new T.Mesh(boardGeo,board);m.position.y=1.7;m.rotation.y=Math.PI/4;const f=new Boxes();f.add(0,.55,1.2,1.7,.22,.09,0xf07a1c);f.add(0,.95,1.2,1.7,.22,.09,0xf4f1ea);f.add(-.7,.55,1.2,.08,1.1,.3,0x55585a);f.add(.7,.55,1.2,.08,1.1,.3,0x55585a);f.add(0,.45,0,.08,.9,.08,0x55585a);f.add(0,.07,-1.6,2,.14,2.4,0x6a5238);b.add(m,f.mesh(plain));b.position.set(s.x,0,s.z);b.rotation.y=-s.a;works.add(b);barriers.set(s,b)}if(b)b.visible=d<190}

    // Tyre smoke, engine smoke and nitro flames.
    const emit=(x,y,z,size,color,rise,base=p.base)=>{if(puffs.length<88)puffs.push({x:x+(Math.random()-.5)*.5,y:y+base,z:z+(Math.random()-.5)*.5,size,color,rise,age:0})}
    spin+=dt
    if(car&&spin>.035){spin=0
      // Spray, then bubbles.
      if(car.sink)for(let i=car.sink<.4?3:1;i--;)emit(car.x+(Math.random()-.5)*4.5,.05,car.z+(Math.random()-.5)*4.5,car.sink<.4?.17:.12,0xf4fbfc,car.sink<.4?3.4:.4,0)
      if(Math.abs(car.drift)>.13&&speed>8)for(const s of [-1,1])emit(car.x-Math.sin(car.a)*1.7+Math.cos(car.a)*s,.2,car.z+Math.cos(car.a)*1.7+Math.sin(car.a)*s,.42,game.season===2?0xffffff:0xc9c4bd,.7)
      for(const c of [car,...game.cops])if(c.health<42&&c.style!==5)emit(c.x+Math.sin(c.a)*1.6,.95,c.z-Math.cos(c.a)*1.6,.36,c.health<=0?0x1c1b1c:0x6d6a68,1.9,c.base)
    }
    for(let i=puffs.length;i--;){const q=puffs[i];q.age+=dt;if(q.age>1.25){puffs.splice(i,1);continue}q.y+=q.rise*dt;M.position.set(q.x,q.y,q.z);M.rotation.set(0,q.age,0);M.scale.setScalar(q.size*(1+q.age*1.7)*(1-Math.max(0,q.age-.75)*1.9));M.updateMatrix();smoke.put(M.matrix,q.color)}
    smoke.flush()
    flames.forEach((f,i)=>{f.visible=game.nitro&&!bike;if(f.visible){const s=i?1:-1,b=car.style===4?5.9:2.45;f.position.set(car.x-Math.sin(car.a)*b+s*.77*Math.cos(car.a),.33+car.base,car.z+Math.cos(car.a)*b+s*.77*Math.sin(car.a));f.scale.setScalar(1+Math.random()*.6)}})
    flakes.visible=env.snow.value>.02;flakes.material.uniforms.eye.value.copy(cam.position);flakes.material.uniforms.dry.value.set(...(game.place?.dry||[0,0,0,0]))
    headlight.intensity=car&&!bike&&!car.dead?env.night.value*85:0
    if(car){headlight.position.set(car.x+Math.sin(car.a)*2.2,1.1+car.base,car.z-Math.cos(car.a)*2.2);const hx=car.x+Math.sin(car.a)*22,hz=car.z-Math.cos(car.a)*22;headlight.target.position.set(hx,.1+level(hx,hz,car.base),hz)}
    // At night a light falls on whoever is talking.
    if(filmed){const c=game.chat,x=c.at.x+Math.sin(c.angle+.7)*4,z=c.at.z-Math.cos(c.angle+.7)*4;headlight.intensity=4+env.night.value*4;headlight.position.set(x,2.9,z);headlight.target.position.set(c.at.x,1.4,c.at.z)}
    renderer.render(scene,cam)
    pace(dt);return heading
  }
  // Trade resolution for smoothness on slower machines, never the reverse.
  function pace(dt){
    if(dt<.079){slow+=dt;if(++frames===90){if(slow/90>.027&&ratio>.8&&!document.hidden){ratio=Math.max(.8,ratio*.82);resize()}slow=frames=0}}
  }
  draw.scene=scene
  draw.stats=()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,queue:queue.length,ratio,geometries:renderer.info.memory.geometries})
  draw.project=o=>{const v=new T.Vector3(o.x,o.y||5.4,o.z).project(cam);return {x:(v.x+1)*50,y:(1-v.y)*50,show:v.z<1&&Math.abs(v.x)<.95&&Math.abs(v.y)<.9}}
  draw.warm=(ms=500)=>{plan(game.player);stream(ms)}
  draw.stream=stream
  return draw
}
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
function mergeCone(){
  const paint=(g,c)=>{const k=new T.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);g.setAttribute('color',new T.BufferAttribute(a,3));return g}
  return mergeGeometries([paint(new T.CylinderGeometry(.05,.2,.85,12).translate(0,.47,0),0xff5a12),paint(new T.CylinderGeometry(.115,.15,.17,12).translate(0,.55,0),0xf7f4ee),paint(new T.CylinderGeometry(.3,.3,.06,4).translate(0,.03,0),0x202024)])
}
function arrowBoard(){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.translate(128,128);x.rotate(Math.PI/4);x.fillStyle='#f07a1c';x.fillRect(-88,-88,176,176);x.strokeStyle='#17181b';x.lineWidth=7;x.strokeRect(-78,-78,156,156);x.rotate(-Math.PI/4)
  x.fillStyle='#17181b';x.font='700 44px "Barlow Condensed"';x.textAlign='center';x.fillText('TRAVAUX',0,2);x.fillText('2019 – ?',0,44)
  const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;return m
}

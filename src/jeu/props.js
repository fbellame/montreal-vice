// Trees, lamps, wires, signals and signs, streamed by chunk.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {trees,lamps,poles,heads,generator,nodes,along,busStops,monument,beyond,roads,LIMIT} from './city.js'
import {separators} from './cycling.js'
import {roadLevel} from './levels.js'
import './saint-denis.js' // stands its lamps before they are sorted below
import {CHUNK,chunkKey,Boxes,cube,plain} from './buildings.js'
import {surface,env} from './materials.js'
import {scatter,tile} from './tuiles.js'

const at=(g,x,y,z,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0)=>{g=g.clone();g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz)));return g.index?g.toNonIndexed():g}
const shade=(g,f)=>{const p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const v=f(p.getX(i),p.getY(i),p.getZ(i));c.push(v,v,v)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g}
function clump(seed,fine=1){
  const r=generator(seed),parts=[]
  for(const [x,y,z,s] of [[0,.66,0,.36],[.2,.52,.1,.29],[-.2,.56,.08,.29],[.03,.5,-.22,.29],[-.04,.82,.02,.22]]){
    const g=new T.IcosahedronGeometry(1,fine),p=g.attributes.position,memo=new Map()
    for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(2)).join();if(!memo.has(k))memo.set(k,.8+r()*.38);const m=memo.get(k);p.setXYZ(i,p.getX(i)*m,p.getY(i)*m,p.getZ(i)*m)}
    const k=fine?s:s*1.1;parts.push(at(g,x,y,z,k,k*.82,k))
  }
  const g=mergeGeometries(parts);g.computeVertexNormals()
  return shade(g,(x,y)=>.62+.5*y)
}
export const crown=clump(5)
// From afar: a quarter of the leaves, and limbs with three sides.
const farCrown=clump(5,0)
const fir=shade(mergeGeometries([[.36,.3,.46],[.58,.22,.36],[.8,.14,.26]].map(([y,r,h])=>at(new T.ConeGeometry(1,1,7,1,true),0,y,0,r,h,r))),(x,y)=>.6+.5*y)
// One unit is the height of the tree, so limbs keep a natural reach.
const limb=(n,open)=>(x,y,z,l,rx,rz,w)=>at(new T.CylinderGeometry(.3,1,1,n,1,open),x,y,z,w,l,w,rx,0,rz)
const timber=(n,limb,open)=>mergeGeometries([at(new T.CylinderGeometry(.6,1,1,n,1,open),0,.25,0,.021,.5,.021),
  limb(.1,.58,0,.32,0,-.75,.01),limb(-.11,.56,.02,.3,0,.8,.01),limb(0,.6,.11,.32,.7,0,.009),limb(.02,.62,-.11,.32,-.7,.1,.009),limb(0,.68,0,.4,0,0,.011),limb(.09,.76,.06,.22,.5,-.5,.006),limb(-.08,.78,-.05,.22,-.5,.5,.006)])
const bole=timber(7,limb(5,false),false),farBole=timber(4,limb(3,true),true)
export function thin(g,far){
  for(const m of g.children)if(m.geometry===crown||m.geometry===farCrown)m.geometry=far?farCrown:crown
    else if(m.geometry===bole||m.geometry===farBole)m.geometry=far?farBole:bole
}
export const leafMaterial=surface({
  options:{vertexColors:true,side:T.DoubleSide},
  vertex:`
  #ifdef USE_INSTANCING
    vec4 root=instanceMatrix*vec4(0.,0.,0.,1.);
    float evergreen=step(instanceColor.r/(instanceColor.g+.001),.32);
    transformed*=mix(max(.001,leaf),1.,evergreen);
    transformed.x+=sin(time*1.3+root.x*.3+position.y*3.)*.006*position.y;
  #endif`,
  color:`
    float ever=step(vColor.r/(vColor.g+.001),.32);
    float q=hash(floor(vWorld.xz*.12));
    vec3 au=mix(vec3(.72,.22,.05),vec3(.86,.55,.08),q);
    diffuseColor.rgb=mix(diffuseColor.rgb,au*(.55+.75*vColor.g),fall*(1.-ever));
    diffuseColor.rgb*=.86+.28*vnoise(vWorld.xz*1.7+vWorld.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.92,.97),snow*ever*.55*step(.5,vnoise(vWorld.xz*2.+vWorld.y)));
    // Never let foliage hide the player: thin it out right in front of the lens.
    float near=length(vWorld-cameraPosition);if(near<9.&&hash(gl_FragCoord.xy)>smoothstep(3.,9.,near))discard;`
})
const bark=surface({options:{},color:'diffuseColor.rgb*=.8+.4*vnoise(vec2(vWorld.x*9.+vWorld.z*9.,vWorld.y*2.));'})
const group=(list,q)=>{const m=new Map();for(const o of list)if(o.q===q){const k=chunkKey(o.x,o.z);if(!m.has(k))m.set(k,[]);m.get(k).push(o)}return m}
// What stands in a district, by chunk. Bike kerbs are known once its ground is painted.
export function inventory(q){
  const by={trees:group(trees,q),lamps:group(lamps,q),poles:group(poles,q),bus:group(busStops,q),heads:group(heads,q),curbs:group(separators,q)}
  by.keys=new Set(Object.values(by).flatMap(m=>[...m.keys()]));return by
}

const halo=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.4,'#ffffff66');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(c)})()
const pool=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
export const poolMaterial=new T.MeshBasicMaterial({map:halo,color:0xffc07a,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
const bulb=new T.MeshBasicMaterial({color:0xffffff})
export {halo,pool}

export function furnish(by,key){
  const g=new T.Group(),random=generator(key.length*977+Number(key.split(',')[0])*31+Number(key.split(',')[1])*17+9000)
  const list=by.trees.get(key)||[],green=[0x6d9a3f,0x5a8b3a,0x7da646,0x4f8038,0x87a850]
  const wood=new Boxes(),leaves=new Boxes(),needles=new Boxes()
  for(const t of list){
    const w=t.h*Math.max(.7,Math.min(1.5,t.girth/200/(t.h*.021))),yaw=random()*6.28,y=t.y||0
    if(t.kind===1){wood.add(t.x,y,t.z,t.h*.6,t.h*.5,t.h*.6,0x5a4636);needles.add(t.x,y,t.z,t.h,t.h,t.h,[0x2f5a48,0x37654d,0x2a5244][Math.floor(random()*3)],yaw);continue}
    wood.add(t.x,y,t.z,w,t.h,w,[0x6b5a4a,0x5d5046,0x7a6a58][Math.floor(random()*3)],yaw)
    const s=(t.kind===2?t.h*1.1:t.h)*(t.wide||1);leaves.add(t.x,y+t.h*.04,t.z,s*1.12,t.h,s*1.12,t.tint?t.tint:t.kind===2&&random()<.3?0xc97a9a:green[Math.floor(random()*green.length)],yaw)
  }
  if(wood.m.length)g.add(wood.mesh(bark,bole))
  if(leaves.m.length)g.add(leaves.mesh(leafMaterial,crown))
  if(needles.m.length)g.add(needles.mesh(leafMaterial,fir))
  const metal=new Boxes(),lit=new Boxes(),pools=new Boxes(),wires=[]
  for(const l of by.lamps.get(key)||[]){
    const dx=Math.sin(l.a),dz=-Math.cos(l.a)
    if(l.lantern){ // black post-top lantern
      metal.add(l.x,.4,l.z,.34,.8,.34,0x17191b);metal.add(l.x,2,l.z,.12,3.4,.12,0x17191b);metal.add(l.x,3.72,l.z,.34,.1,.34,0x17191b);metal.add(l.x,4.32,l.z,.56,.1,.56,0x17191b);metal.add(l.x,4.45,l.z,.32,.18,.32,0x17191b);metal.add(l.x,4.6,l.z,.07,.2,.07,0x17191b)
      for(const [i,j] of [[1,1],[1,-1],[-1,1],[-1,-1]])metal.add(l.x+i*.18,4.02,l.z+j*.18,.04,.56,.04,0x17191b)
      lit.add(l.x,4.02,l.z,.26,.48,.26,0xffe3b0);pools.add(l.x,.03,l.z,11,1,11,0xffffff);continue
    }
    if(l.tall){ // weathered steel mast standing on a pier of the balustrade
      metal.add(l.x,5.4,l.z,.2,8,.2,0xa9a69e);let px=0,py=9.4
      for(let i=1;i<=6;i++){const f=i/6*1.45,qx=2.7*(1-Math.cos(f)),qy=9.4+1.5*Math.sin(f),r=Math.hypot(qx-px,qy-py);metal.add(l.x+dx*(px+qx)/2,(py+qy)/2,l.z+dz*(px+qx)/2,.12,.12,r+.05,0xa9a69e,-l.a,Math.atan2(qy-py,qx-px));px=qx;py=qy}
      metal.add(l.x+dx*2.8,py-.02,l.z+dz*2.8,.32,.16,.8,0x3b3f41,-l.a);lit.add(l.x+dx*2.8,py-.12,l.z+dz*2.8,.22,.05,.55,0xffe3b0,-l.a);continue
    }
    metal.add(l.x,3.4,l.z,.12,6.8,.12,0x2d3433);metal.add(l.x,.35,l.z,.26,.7,.26,0x2d3433)
    metal.add(l.x+dx*.85,6.75,l.z+dz*.85,.08,.08,1.8,0x2d3433,-l.a);metal.add(l.x+dx*1.7,6.68,l.z+dz*1.7,.3,.14,.6,0x2d3433,-l.a)
    lit.add(l.x+dx*1.7,6.59,l.z+dz*1.7,.22,.05,.48,0xffe3b0,-l.a);pools.add(l.x+dx*2,.03,l.z+dz*2,15,1,15,0xffffff)
  }
  let last=null
  for(const p of by.poles.get(key)||[]){
    metal.add(p.x,4.4,p.z,.24,8.8,.24,0x6a5140);metal.add(p.x,8,p.z,1.9,.13,.13,0x5a4434,-p.a);metal.add(p.x+.25,6.6,p.z,.4,.8,.4,0x8a8d90)
    if(last&&Math.hypot(p.x-last.x,p.z-last.z)<48)for(const o of [-.8,.8]){
      const pt=(q,y)=>[q.x+Math.cos(q.a)*o,y,q.z+Math.sin(q.a)*o],a=pt(last,8.05),b=pt(p,8.05)
      const same=Math.cos(p.a-last.a)>0?1:-1,c=[p.x+Math.cos(p.a)*o*same,8.05,p.z+Math.sin(p.a)*o*same],m=[(a[0]+c[0])/2,7.35,(a[2]+c[2])/2]
      wires.push(...a,...m,...m,...c)
    }
    last=p
  }
  for(const s of by.bus.get(key)||[]){metal.add(s.x,1.4,s.z,.07,2.8,.07,0x8a9298);metal.add(s.x,2.55,s.z,.5,.62,.05,0x1b6fc0);metal.add(s.x,2.68,s.z,.34,.16,.07,0xffffff)}
  for(const h of by.heads.get(key)||[]){
    metal.add(h.x,2.7,h.z,.13,5.4,.13,0x3b3f41);metal.add(h.x,4.75,h.z,1.25,.42,.3,0x15171a);metal.add(h.x,4.2,h.z,.3,.42,1.25,0x15171a)
  }
  // Bike track kerbs and flexible posts.
  for(const c of by.curbs.get(key)||[]){
    if(c.curb)metal.add(c.x,c.y+.09,c.z,.24,.18,2.1,0xc6c1b6,-c.a,c.tilt)
    if(c.post){metal.add(c.x,c.y+.5,c.z,.09,.95,.09,0xf1efe8);metal.add(c.x,c.y+.78,c.z,.1,.12,.1,0x2f8f5b);metal.add(c.x,c.y+.03,c.z,.26,.06,.26,0x23262a)}
  }
  if(metal.m.length)g.add(metal.mesh(plain))
  if(lit.m.length){const m=lit.mesh(bulb,cube,false);m.receiveShadow=false;g.add(m)}
  if(pools.m.length){const m=pools.mesh(poolMaterial,pool,false);m.receiveShadow=false;m.renderOrder=-3;g.add(m)}
  if(wires.length)g.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(wires,3)),wire))
  return g
}
const wire=new T.LineBasicMaterial({color:0x26282c})

export function signals(scene,q){
  // One mesh per direction and colour: a whole city of lights for six draws.
  const off=[0x3a1210,0x3a2c0c,0x0d3018],on=[0xff3a28,0xffb52a,0x35e07a],sets=[]
  for(let axis=0;axis<2;axis++)for(let c=0;c<3;c++){
    const b=new Boxes(),o=(c-1)*.36
    for(const h of heads)if(h.q===q)axis?b.add(h.x,4.2,h.z+o,.36,.25,.25,0xffffff):b.add(h.x+o,4.75,h.z,.25,.25,.36,0xffffff)
    if(!b.m.length)continue
    const mat=new T.MeshBasicMaterial(),m=b.mesh(mat,cube,false);m.receiveShadow=false;scene.add(m);sets.push({mat,axis,c})
  }
  return game=>{const s=game.axis();for(const {mat,axis,c} of sets)mat.color.set((s[axis]===c?on:off)[c])}
}

// ——— Shop signs share atlas pages, so a commercial strip costs a few draws.
const COLS=8,ROWS=32,W=256,H=64
export function shopSigns(scene,buildings){
  const all=[]
  for(const b of buildings)if(b.signs.length&&b.front>=0){
    const u=b.p[b.front],v=b.p[(b.front+1)%b.p.length],L=Math.hypot(v.x-u.x,v.z-u.z),n=b.signs.length
    b.signs.slice().sort((a,c)=>a.t-c.t).forEach((s,i)=>{
      const w=Math.min(L/n-.25,1.1+s.name.length*.27,6.4);if(w<1)return
      const t=n>1?(i+.5)/n*L:Math.max(w/2+.1,Math.min(L-w/2-.1,s.t*L)),dx=(v.x-u.x)/L,dz=(v.z-u.z)/L
      all.push({x:u.x+dx*t+dz*.24,z:u.z+dz*t-dx*.24,dx,dz,w,name:s.name,y:b.kind===1||b.kind===0?3.42:3.7})
    })
  }
  const order=s=>Math.floor(s.x/260)*100000+Math.floor(s.z/260)*1000
  all.sort((a,b)=>order(a)-order(b))
  const pages=[]
  for(let i=0;i<all.length;i+=COLS*ROWS){
    const list=all.slice(i,i+COLS*ROWS)
    pages.push({list,x0:Math.min(...list.map(s=>s.x)),x1:Math.max(...list.map(s=>s.x)),z0:Math.min(...list.map(s=>s.z)),z1:Math.max(...list.map(s=>s.z)),mesh:null})
  }
  const looks=[['#1d2b2a','#f4e9d0'],['#f3ead6','#8c2f22'],['#8c2f22','#fff3da'],['#163a57','#f5f1e6'],['#e4b23c','#241b12'],['#2b2b2f','#ffd97a'],['#2f5d46','#f6efdc'],['#f7f5ef','#1f2430']]
  const fonts=['600 34px "Barlow Condensed"','500 32px Yellowtail','700 30px Barlow','34px "Racing Sans One"','600 34px "Barlow Condensed"']
  function paint(page){
    const c=document.createElement('canvas');c.width=COLS*W;c.height=ROWS*H;const x=c.getContext('2d');x.textAlign='center';x.textBaseline='middle'
    const pos=[],uv=[],nor=[],idx=[]
    page.list.forEach((s,i)=>{
      const cx=i%COLS*W,cy=Math.floor(i/COLS)*H,k=[...s.name].reduce((a,q)=>a+q.charCodeAt(0),0),[bg,fg]=looks[k%looks.length]
      x.fillStyle=bg;x.fillRect(cx,cy,W,H);x.strokeStyle=fg;x.lineWidth=2;x.globalAlpha=.55;x.strokeRect(cx+5,cy+5,W-10,H-10);x.globalAlpha=1
      x.fillStyle=fg;x.font=fonts[k%fonts.length];x.fillText(s.name,cx+W/2,cy+H/2+1,W-26)
      const h=.66,j=pos.length/3
      for(const [a,b] of [[1,0],[-1,0],[-1,1],[1,1]]){pos.push(s.x+s.dx*a*s.w/2,s.y-h/2+b*h,s.z+s.dz*a*s.w/2);nor.push(s.dz,0,-s.dx);uv.push((cx+(a>0?3:W-3))/c.width,1-(cy+(b?3:H-3))/c.height)}
      idx.push(j,j+1,j+2,j,j+2,j+3)
    })
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
    const m=new T.Mesh(g,new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:0,side:T.DoubleSide}));m.receiveShadow=true
    scene.add(m);return m
  }
  return p=>{
    for(const g of pages){
      const d=Math.hypot(Math.max(g.x0-p.x,0,p.x-g.x1),Math.max(g.z0-p.z,0,p.z-g.z1))
      if(d<170&&!g.mesh)g.mesh=paint(g)
      if(!g.mesh)continue
      g.mesh.visible=d<260;g.mesh.material.emissiveIntensity=.05+env.night.value*.75
      if(d>700){scene.remove(g.mesh);g.mesh.geometry.dispose();g.mesh.material.map.dispose();g.mesh.material.dispose();g.mesh=null}
    }
  }
}
export function plate(text,w=512,h=96,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');draw(x,w,h,text)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;return map
}
export function cornerSigns(scene){
  const corners=nodes.filter(n=>n.links.length>2&&new Set(n.links.filter(l=>l.road.cls<5&&l.road.name).map(l=>l.road.name)).size>1),live=new Map(),textures=new Map()
  const face=name=>{if(!textures.has(name))textures.set(name,plate(name,512,96,(x,w,h)=>{x.fillStyle='#f6f4ee';x.fillRect(0,0,w,h);x.fillStyle='#c8322b';x.fillRect(0,0,w,14);x.fillStyle='#17181b';x.font='600 58px "Barlow Condensed"';x.textAlign='center';x.textBaseline='middle';x.fillText(name,w/2,h/2+9,w-28)}));return textures.get(name)}
  const post=new T.CylinderGeometry(.045,.045,3.1,6),grey=new T.MeshLambertMaterial({color:0x7e8588}),panel=new T.PlaneGeometry(1.75,.33)
  let next=0
  return (p,t)=>{
    if(t<next)return
    next=t+.5
    for(const [n,g] of live)if(Math.hypot(n.x-p.x,n.z-p.z)>95){scene.remove(g);g.traverse(o=>{if(o.isMesh&&o.material!==grey)o.material.dispose()});live.delete(n)}
    for(const n of corners){
      if(live.has(n)||Math.abs(n.x-p.x)>80||Math.abs(n.z-p.z)>80)continue
      const g=new T.Group(),named=n.links.filter(l=>l.road.cls<5&&l.road.name),w=Math.max(...named.map(l=>l.road.width))/2+1.1
      const m=new T.Mesh(post,grey);m.position.y=1.55;g.add(m);g.position.set(n.x+w,0,n.z+w)
      const done=new Set()
      for(const l of named){
        if(done.has(l.road.name)||done.size>1)continue
        const s=new T.Mesh(panel,new T.MeshLambertMaterial({map:face(l.road.name),side:T.FrontSide})),back=s.clone(),a=along(l.road,1,l.dir).a
        s.position.y=back.position.y=2.95-done.size*.38;s.rotation.y=-a+Math.PI/2;back.rotation.y=s.rotation.y+Math.PI;g.add(s,back);done.add(l.road.name)
      }
      scene.add(g);live.set(n,g)
    }
  }
}

export function landmarks(scene){
  const b=new Boxes()
  // The angel monument on avenue du Parc.
  const {x,z}=monument,stone=0xcfc6b4,bronze=0x4f9480
  for(let i=0;i<5;i++)b.add(x,.25+i*.5,z,17-i*2.6,.5,17-i*2.6,stone)
  b.add(x,6,z,4.6,7.5,4.6,stone);b.add(x,10,z,5.6,.6,5.6,stone);b.add(x,17,z,2.5,14,2.5,stone);b.add(x,24.3,z,3.6,.7,3.6,stone)
  b.add(x,26.6,z,.9,4,.9,bronze);b.add(x,29,z,.62,.8,.62,bronze);b.add(x-.5,28,z-1.3,.18,3,2.2,bronze,0,.35);b.add(x-.5,28,z+1.3,.18,3,2.2,bronze,0,-.35);b.add(x+.6,29,z,1.6,.2,.2,bronze,0,0,.7)
  for(const [i,j] of [[1,1],[1,-1],[-1,1],[-1,-1]]){b.add(x+i*5.6,2.6,z+j*5.6,1.8,1.1,2.8,0x7a5a3a);b.add(x+i*5.6,3.5,z+j*5.6-1,1.1,1,1,0x7a5a3a)}
  // Barriers wherever a street leaves the borough.
  const stops=[]
  for(const r of roads){
    if(r.cls>4)continue
    for(let s=0,was=beyond(r.p[0].x,r.p[0].z)>LIMIT-6;s<r.length;){
      const q=along(r,s),d=beyond(q.x,q.z),now=d>LIMIT-6
      if(now!==was){stops.push({...q,y:roadLevel(r,q.x,q.z),w:r.width});was=now}
      // Every four metres near the limit; further away nothing can happen sooner.
      s+=4*Math.max(1,Math.floor(Math.abs(d-LIMIT+6)/4))
    }
  }
  const text=plate('',256,64,(x,w,h)=>{x.fillStyle='#f07a1c';x.fillRect(0,0,w,h);x.strokeStyle='#17181b';x.lineWidth=5;x.strokeRect(5,5,w-10,h-10);x.fillStyle='#17181b';x.font='700 38px "Barlow Condensed"';x.textAlign='center';x.textBaseline='middle';x.fillText('RUE BARRÉE',w/2,h/2+2)})
  const mat=new T.MeshLambertMaterial({map:text,side:T.DoubleSide}),geo=new T.PlaneGeometry(2.6,.65),signs=new T.InstancedMesh(geo,mat,stops.length),o3=new T.Object3D()
  for(const [i,s] of stops.entries()){
    for(let o=-s.w/2+.6;o<s.w/2;o+=1.2)b.add(s.x+Math.cos(s.a)*o,s.y+.85,s.z+Math.sin(s.a)*o,1.2,.24,.1,Math.round(o/1.2)%2?0xf07a1c:0xf4f1ea,-s.a)
    o3.position.set(s.x,s.y+1.6,s.z);o3.rotation.y=-s.a;o3.updateMatrix();signs.setMatrixAt(i,o3.matrix)
  }
  signs.frustumCulled=false;scene.add(signs)
  return scatter(b,400,o=>{const m=o.mesh(plain);scene.add(m);return tile(m,900)})
}

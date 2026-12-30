// The ground, painted bottom to top without depth so that streets meet cleanly
// at any angle. Each district brings its own coats; since every district lays
// its asphalt at the same moment, a street shows no seam where two of them meet.
import * as T from 'three'
import {looks,areas,paths,roads,rails,nodes,along,holes,generator,dist,distanceTo,extent} from './city.js'
import {roadLevel,passOf,passes} from './levels.js'
import {trim,markings} from './cycling.js'
import {surface} from './materials.js'
import {stations} from './gas.js'
import {paint} from './api-view.js'
import {tile,tileKey,show} from './tuiles.js'

const LOT=0,GRASS=1,CONCRETE=2,ASPHALT=3,PAINT=4,WATER=5,PLAZA=6,COURT=7,HOLE=8
export const BALLAST=9,WALL=10,STEEL=11
function coat(){
  // One pot per tile. Without at(), everything goes into the first.
  const pots=new Map()
  let pos,col,kind,idx
  const pot=k=>{if(!pots.has(k))pots.set(k,{pos:[],col:[],kind:[],idx:[]});({pos,col,kind,idx}=pots.get(k))}
  const at=(x,z)=>pot(tileKey(x,z))
  pot('')
  const tint=new T.Color()
  let k=0,c=[1,1,1]
  const pen=(type,hex)=>{k=type;tint.set(hex);c=[tint.r*255,tint.g*255,tint.b*255]}
  const v=(x,z)=>{pos.push(x,0,z);col.push(...c);kind.push(k);return pos.length/3-1}
  // Always facing up: from inside a cutting the plane must not be seen.
  const tri=(a,b,d)=>{
    const x=pos[a*3],z=pos[a*3+2],up=(pos[b*3+2]-z)*(pos[d*3]-x)-(pos[b*3]-x)*(pos[d*3+2]-z)
    up>0?idx.push(a,b,d):idx.push(a,d,b)
  }
  const quad=(ax,az,bx,bz,cx,cz,dx,dz)=>{const a=v(ax,az),b=v(bx,bz),e=v(cx,cz),d=v(dx,dz);tri(a,b,e);tri(a,e,d)}
  const disc=(x,z,r,n=10)=>{const o=v(x,z);let p=v(x+r,z);const first=p;for(let i=1;i<n;i++){const q=v(x+Math.cos(i/n*Math.PI*2)*r,z+Math.sin(i/n*Math.PI*2)*r);tri(o,q,p);p=q}tri(o,first,p)}
  const ribbon=(p,w,caps=true)=>{
    let u=0,v0=0
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<.01)continue
      const nx=-(b.z-a.z)/l*w/2,nz=(b.x-a.x)/l*w/2
      quad(a.x+nx,a.z+nz,b.x+nx,b.z+nz,b.x-nx,b.z-nz,a.x-nx,a.z-nz)
      // Round ends; a slight bend only needs its outer notch filled.
      const x=(b.x-a.x)/l,z=(b.z-a.z)/l,bend=u*z-v0*x
      if(i===1||!u&&!v0){if(caps)disc(a.x,a.z,w/2)}
      else if(u*x+v0*z<.94)disc(a.x,a.z,w/2)
      else if(Math.abs(bend)>.002){const o=bend>0?-w/2:w/2;tri(v(a.x,a.z),v(a.x-v0*o,a.z+u*o),v(a.x-z*o,a.z+x*o))}
      u=x;v0=z
    }
    if(caps)disc(p.at(-1).x,p.at(-1).z,w/2)
  }
  const fill=(p,holes=[])=>{
    const flat=p=>p.map(q=>new T.Vector2(q.x,q.z)),at=[p,...holes].flat().map(q=>v(q.x,q.z))
    for(const [a,b,d] of T.ShapeUtils.triangulateShape(flat(p),holes.map(flat)))tri(at[a],at[b],at[d])
  }
  const mesh=(order,{pos,col,kind,idx}=pots.get(''))=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.BufferAttribute(new Int8Array(pos.length).map((_,i)=>i%3===1?127:0),3,true))
    g.setAttribute('color',new T.BufferAttribute(new Uint8Array(col),3,true))
    g.setAttribute('kind',new T.BufferAttribute(new Uint8Array(kind),1))
    g.setIndex(idx);g.computeBoundingSphere()
    const m=new T.Mesh(g,paved??=pavement({side:T.FrontSide,depthTest:false,depthWrite:false}))
    m.renderOrder=order;m.receiveShadow=true;m.matrixAutoUpdate=false
    return m
  }
  const tiles=(order,reach)=>[...pots.values()].filter(p=>p.idx.length).map(p=>tile(mesh(order,p),reach))
  return {at,pen,quad,disc,ribbon,fill,mesh,tiles}
}
let paved=null
// How far things show: streets, their kerbs and paths, their paint.
const FAR=1150,EDGE=550,NEAR=420
const middle=r=>{const i=r.p.length>>1;return [(r.p[i-1].x+r.p[i].x)/2,(r.p[i-1].z+r.p[i].z)/2]}
// Keep the parts of a line where out() is false.
const cut=(p,out)=>{
  const runs=[[]]
  for(let i=0;i<p.length;i++){
    const n=i?Math.ceil(dist(p[i],p[i-1])/2):1
    for(let k=1;k<=n;k++){const q=i?{x:p[i-1].x+(p[i].x-p[i-1].x)*k/n,z:p[i-1].z+(p[i].z-p[i-1].z)*k/n}:p[0];out(q)?runs.at(-1).length&&runs.push([]):runs.at(-1).push(q)}
  }
  return runs.filter(r=>r.length>1)
}
export const [WEST,NORTH,EAST,SOUTH]=[extent[0]-4000,extent[1]-4000,extent[2]+4000,extent[3]+4000]
// What belongs to no district: bare land and the railway.
export function land(scene){
  const seen=[]
  const base=coat();base.pen(LOT,0x9c9484);base.quad(WEST,NORTH,WEST,SOUTH,EAST,SOUTH,EAST,NORTH);scene.add(base.mesh(-9))
  // Water belongs to the whole city: the river runs along districts that may not
  // be loaded. Above their parks, under their paths.
  const blue=coat();blue.pen(WATER,0x3f8f9b);for(const a of areas)if(a.kind===5)blue.fill(a.p,a.holes)
  const sea=blue.mesh(-7.95);sea.frustumCulled=false;scene.add(sea)
  // So do the few streets, like the Victoria bridge, that go far from their district.
  const long=roads.filter(r=>r.cls<5&&r.length>700&&r.p.some(o=>distanceTo(r.q,o)>900))
  for(const [type,hex,more,order,reach] of [[CONCRETE,0xb9b4aa,4.4,-7,FAR],[PAINT,0xd8d4ca,.34,-6.5,EDGE],[ASPHALT,0x4b4b50,0,-6,FAR]]){
    const c=coat();c.pen(type,hex);for(const r of long){c.at(...middle(r));c.ribbon(r.p,r.width+more)}
    for(const t of c.tiles(order,reach)){scene.add(t.mesh);seen.push(t)}
  }
  // Ballast, then ties. The steel itself is solid, see passes.js.
  const {at,pen,ribbon,tiles:spread}=coat(),bridges=passes.filter(P=>P.rail),lifted=q=>bridges.some(P=>{const v=P.local(q.x,q.z);return Math.abs(v.s)<60&&P.height(v.t)!==0})
  const lines=rails.flatMap(p=>p.some((q,i)=>i&&bridges.some(P=>dist(P,q)<400+dist(q,p[i-1])))?cut(p,lifted):[p])
  pen(BALLAST,0x847c72);for(const p of lines){at(p[p.length>>1].x,p[p.length>>1].z);ribbon(p,4.2)}
  for(const t of spread(-5.6,FAR)){scene.add(t.mesh);seen.push(t)}
  // Ties are too small to be seen from afar, and a yard has thousands: by
  // tiles, laid when one gets close.
  const SIDE=300,GAP=.72,tiles=new Map(),tile=v=>Math.floor(v/SIDE)
  for(const p of lines)for(let i=1,left=0;i<p.length;i++){
    const a=p[i-1],b=p[i],l=dist(a,b),n=Math.max(0,Math.ceil((l-left)/GAP))
    for(let I=tile(Math.min(a.x,b.x));I<=tile(Math.max(a.x,b.x));I++)for(let J=tile(Math.min(a.z,b.z));J<=tile(Math.max(a.z,b.z));J++){
      const k=I+','+J;if(!tiles.has(k))tiles.set(k,{I,J,x:(I+.5)*SIDE,z:(J+.5)*SIDE,list:[],mesh:null})
      tiles.get(k).list.push([a,b,l,left,n])
    }
    left+=n*GAP-l
  }
  const lay=o=>{
    const c=coat();c.pen(PAINT,0x54443a)
    for(const [a,b,l,left,n] of o.list)for(let i=0,x=(b.x-a.x)/l,z=(b.z-a.z)/l;i<n;i++){
      const X=a.x+x*(left+i*GAP),Z=a.z+z*(left+i*GAP);if(tile(X)!==o.I||tile(Z)!==o.J)continue
      c.quad(X-z*1.25-x*.12,Z+x*1.25-z*.12,X-z*1.25+x*.12,Z+x*1.25+z*.12,X+z*1.25+x*.12,Z-x*1.25+z*.12,X+z*1.25-x*.12,Z-x*1.25-z*.12)
    }
    return c.mesh(-5.5)
  }
  return p=>{show(seen,p);for(const o of tiles.values()){
    const d=Math.max(Math.abs(o.x-p.x),Math.abs(o.z-p.z))-SIDE/2
    if(d<260&&!o.mesh)scene.add(o.mesh=lay(o))
    else if(d>400&&o.mesh){scene.remove(o.mesh);o.mesh.geometry.dispose();o.mesh=null}
  }}
}
const SOILS={grass:[GRASS,0x6f9a4d],wood:[GRASS,0x4c6a35],dirt:[COURT,0x8d8272],asphalt:[ASPHALT,0x55555a],concrete:[CONCRETE,0xb9b4aa],brick:[PLAZA,0xa98a72],water:[WATER,0x3f8f9b],paint:[PAINT,0xdedbd2]}
// Returns its tiles, for show().
export function* ground(q,scene){
  const seen=[]
  let {at,pen,quad,disc,ribbon,fill,tiles}=coat()
  const next=(order,reach)=>{for(const t of tiles(order,reach)){scene.add(t.mesh);seen.push(t)};({at,pen,quad,disc,ribbon,fill,tiles}=coat())}
  const look={1:[GRASS,0x6f9a4d],2:[COURT,0x9c7a5c],3:[PLAZA,0xd6b483],4:[ASPHALT,0x55555a],6:[PLAZA,0xb9aea0]}
  for(const a of areas)if(a.q===q&&a.kind!==5){pen(...look[a.kind]);fill(a.p)}
  // Paved aprons where workshops and car parks open.
  pen(ASPHALT,0x55555a);for(const b of q.buildings)if([looks.school,looks.garage,looks.market,looks.audi].includes(b.look))ribbon([...b.p,b.p[0]],b.look===looks.school||b.look===looks.audi?20:9)
  for(const s of stations)if(s.q===q)for(const p of s.aprons)fill(p)
  paint(q,'ground',SOILS,{pen,fill,ribbon})
  // Areas overlap in the order they come: they stay in one piece.
  next(-8,Infinity);yield
  pen(PLAZA,0xc4b8a2);for(const p of paths)if(p.q===q&&p.length>1){at(...middle({p}));ribbon(p,2.1)}
  next(-7.9,EDGE);yield
  pen(ASPHALT,0x5d5a58);for(const r of roads)if(r.q===q&&r.cls===5){at(...middle(r));ribbon(r.p,r.width)}
  next(-7.5,FAR);yield
  const streets=roads.filter(r=>r.q===q&&r.cls<5)
  // Streets that dip or rise are drawn by passes.js; keep only their level parts.
  const level=new Map(streets.map(r=>[r,passOf(r)?cut(r.p,q=>Math.abs(roadLevel(r,q.x,q.z))>.01):[r.p]]))
  pen(CONCRETE,0xb9b4aa);for(const r of streets){at(...middle(r));for(const p of level.get(r))ribbon(p,r.width+4.4)}
  next(-7,FAR);yield
  pen(PAINT,0xd8d4ca);for(const r of streets){at(...middle(r));for(const p of level.get(r))ribbon(p,r.width+.34)}
  next(-6.5,EDGE);yield
  pen(ASPHALT,0x4b4b50);for(const r of streets){at(...middle(r));for(const p of level.get(r))ribbon(p,r.width)}
  next(-6,FAR);yield
  paint(q,'overlay',SOILS,{pen,fill,ribbon})
  next(-5.9,FAR)
  // Paint. All that belongs to a street goes in its tile, bottom to top.
  const stripe=(r,s,e,off,w,dir=1)=>{
    const steps=Math.max(1,Math.ceil((e-s)/12))
    for(let i=0;i<steps;i++){
      const a=along(r,s+(e-s)*i/steps,dir,off),b=along(r,s+(e-s)*(i+1)/steps,dir,off)
      if(passOf(r)&&(roadLevel(r,a.x,a.z)||roadLevel(r,b.x,b.z)))continue
      const nx=Math.cos(a.a)*w/2,nz=Math.sin(a.a)*w/2
      quad(a.x-nx,a.z-nz,a.x+nx,a.z+nz,b.x+nx,b.z+nz,b.x-nx,b.z-nz)
    }
  }
  for(const r of streets){
    at(...middle(r))
    const mid=(r.l-r.r)/2,free=r.width-r.l-r.r,a=trim(r,r.a),b=trim(r,r.b),s=a?a+3.6:0,e=r.length-(b?b+3.6:0)
    if(e-s>4){
      if(!r.one&&r.cls<4){
        pen(PAINT,0xe2ad35)
        if(r.cls<3){stripe(r,s,e,mid-.14,.12);stripe(r,s,e,mid+.14,.12)}
        else for(let t=s;t<e-2;t+=6)stripe(r,t,Math.min(e,t+3),mid,.13)
      }
      pen(PAINT,0xdedbd2)
      if(r.one&&free>8.4&&r.cls<4||!r.one&&free>14.5)for(const off of r.one?[mid]:[mid-free/4+.4,mid+free/4-.4])for(let t=s;t<e-2;t+=7)stripe(r,t,Math.min(e,t+2.6),off,.12)
    }
    pen(PAINT,0xe4e1d8)
    for(const [cut,dir] of [[a,1],[b,-1]]){
      if(!cut||r.length<cut+7)continue
      const n=nodes[dir>0?r.a:r.b]
      if(!(n.signal||r.cls<4))continue
      for(let o=-r.width/2+.7;o<r.width/2-.4;o+=1.15)stripe(r,cut,cut+2.6,o,.58,dir)
      if(!r.one)stripe(r,cut+3.3,cut+3.65,-r.width/4,r.width/2-.4,dir)
      else if(dir<0)stripe(r,cut+3.3,cut+3.65,0,r.width-.6,dir)
    }
  }
  // Repairs and potholes. No Montréal street is complete without them.
  yield
  for(const r of streets){
    const random=generator(r.seed);at(...middle(r))
    for(let s=14;s<r.length-14;s+=22+random()*60){pen(ASPHALT,random()<.5?0x3f3f44:0x5a5a5e);const w=.7+random()*1.6;stripe(r,s,s+1+random()*7,(random()-.5)*(r.width-w-1),w)}
  }
  markings((type,hex,p,P)=>{if(P)return;pen(type,hex);quad(...p[0],...p[1],...p[2],...p[3])},q,o=>at(...middle(o)))
  yield
  for(const h of holes)if(h.q===q){at(...middle(h.on));pen(HOLE,0x34343a);disc(h.x,h.z,h.r*1.25,9);pen(HOLE,0x1d1c20);disc(h.x+.08,h.z+.05,h.r*.85,8)}
  next(-5,NEAR);return seen
}
// One shader for everything underfoot, shared with ramps and bridges.
export const pavement=options=>surface({
    options:{vertexColors:true,...options},
    head:'attribute float kind;varying float vKind;',vertex:'vKind=kind;',
    fragHead:'varying float vKind;',
    color:`
    vec2 g=vWorld.xz;float near=1.-smoothstep(25.,90.,length(vWorld-cameraPosition));
    float n=vnoise(g*.35),f=mix(.5,hash(floor(g*14.)),near),mid=vnoise(g*2.3);
    int k=int(vKind+.5);vec3 c=diffuseColor.rgb;
    if(k==0){c=mix(c,vec3(.17,.27,.08),smoothstep(.42,.62,vnoise(g*.16)+.15*mid)*.85);c*=.86+.2*mid+.08*f;}
    else if(k==1)c*=.78+.3*n+.16*mid+.1*f;
    else if(k==2){vec2 j=abs(fract(g/1.6)-.5);c*=.93+.09*n+.05*f;c*=1.-.2*near*step(.485,max(j.x,j.y));}
    else if(k==3)c*=.86+.16*n+.09*mid+.2*(f-.5);
    else if(k==4)c*=.9+.14*mid;
    else if(k==5){float w=sin(g.x*.9+time*1.1+sin(g.y*.7))+sin(g.y*1.7-time*.9);c=mix(c*(.9+.07*w),vec3(.6,.75,.8),smoothstep(1.5,2.,w)*.35);}
    else if(k==9)c*=.62+.7*hash(floor(g*9.))*near+.35*(1.-near)+.2*n;
    else if(k==10){float y=vWorld.y,u=g.x+g.y;c*=.84+.2*vnoise(vec2(u*.35,y*.8))+.06*f;c*=1.-.3*near*max(step(.985,fract(u/2.4)),step(.97,fract(y/1.25)));c*=mix(1.,.72,smoothstep(.45,.8,vnoise(vec2(u*1.6,y*.18))));}
    else if(k==11)c*=.8+.3*vnoise(vec2((g.x+g.y)*.8,vWorld.y*2.))-.18*step(.92,fract((g.x+g.y)/1.5));
    else if(k==7)c=mix(c,vec3(.2,.33,.1),smoothstep(.45,.5,n)*.4)*(.9+.14*mid);
    else c*=.9+.12*mid+.06*f;
    float s=(k==3||k==8)?.34*smoothstep(.35,.75,vnoise(g*.5)+.2*mid):k==4?.3:k==2?.72:k==5?.85:k==9?.6:k>9?.0:.97;
    c=mix(c,(k==3?vec3(.52,.52,.55):vec3(.86,.9,.96))*(.92+.1*mid),snow*s);
    diffuseColor.rgb=c;`
})

// The bike network: tracks, painted lanes, contraflow, shared lanes, bike
// streets, their markings and separators. Marks are handed to a painter as flat
// quads, with the pass they belong to when the street is not at ground level.
import {roads,cycle,nodes,along,nearestRoad,dist} from './city.js'
import {passes,passOf,roadLevel,elevated} from './levels.js'

export const trim=(r,end)=>{
  // Distance from a junction's centre to where markings may start again.
  const others=nodes[end].links.filter(l=>l.road!==r&&l.road.cls<5)
  return others.length>1||others.length&&nodes[end].links.length>2?Math.max(...others.map(l=>l.road.width))/2+.9:0
}
const TINT=0x46705a,CROSS=0x3f9463,WHITE=0xeeebe2,YELLOW=0xe2ad35
const ASPHALT=3,PAINT=4,PLAZA=6,CONCRETE=2
// Glyphs as strokes: across, then forward, in metres.
const wheel=(x,y,r=.27,n=10)=>Array.from({length:n},(_,i)=>[x+Math.cos(i/n*6.283)*r,y+Math.sin(i/n*6.283)*r,x+Math.cos((i+1)/n*6.283)*r,y+Math.sin((i+1)/n*6.283)*r])
const bicycle=[...wheel(-.37,.28),...wheel(.37,.28),[-.37,.28,-.14,.7],[-.14,.7,.25,.7],[.25,.7,0,.28],[0,.28,-.37,.28],[0,.28,-.17,.84],[-.28,.84,-.06,.84],[.37,.28,.23,.88],[.23,.88,.42,.92]]
const chevrons=[[-.42,1.2,0,1.5],[0,1.5,.42,1.2],[-.42,1.55,0,1.85],[0,1.85,.42,1.55]]
const arrow=[[0,1.15,0,1.85],[-.25,1.55,0,1.88],[0,1.88,.25,1.55]]
const diamond=[[0,2.1,.32,2.7],[.32,2.7,0,3.3],[0,3.3,-.32,2.7],[-.32,2.7,0,2.1]]
const letters=[[-.75,0,-.75,.7],[-.75,.7,-.4,.7],[-.4,.7,-.4,.38],[-.4,.38,-.75,.38],[-.6,.38,-.38,0],[-.2,0,-.2,.7],[-.2,.7,.15,.7],[-.2,.36,.1,.36],[-.2,0,.15,0],[.32,.7,.52,0],[.52,0,.72,.7]]

const passFor=(a,b)=>{
  // A path that follows a sunken street goes down with it; one crossing does not.
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,l=dist(a,b)||1
  for(const P of passes){
    if(P.rail||P.viaduct)continue
    const {t,s}=P.local(x,z)
    if(t>P.t0&&t<P.t1&&s>P.edge(P.left,t)-1&&s<P.edge(P.right,t)+1&&Math.abs((b.x-a.x)*P.d.x+(b.z-a.z)*P.d.z)/l>.75)return P
  }
  return null
}
export const separators=[]
const divide=(q,x,z,a,P,curb,post)=>{
  // Kerbs lie along the slope of the street they protect.
  const y=(u,v)=>P?P.height(P.local(u,v).t):0,s=Math.sin(a),c=Math.cos(a)
  separators.push({q,x,z,y:y(x,z),a,tilt:Math.atan2(y(x+s,z-c)-y(x-s,z+c),2),curb,post})
}
// For one district, for the whole city, or only 'passes': what is not at ground
// level. That last one leaves the separators as they are.
// `about` is told each street or path before its marks come.
export function markings(put,only=null,about=()=>{}){
  const deep=only==='passes';if(deep)only=null
  let q0=only
  const separate=(...o)=>{if(!deep)divide(...o)}
  if(!deep){const rest=only?separators.filter(s=>s.q!==only):[];separators.length=0;for(const s of rest)separators.push(s)}
  // Offset lines share their corner points, so ribbons bend without gaps.
  const normals=p=>p.map((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],l=dist(a,b)||1;return {x:-(b.z-a.z)/l,z:(b.x-a.x)/l}})
  const shift=(q,n,o)=>[q.x+n.x*o,q.z+n.z*o]
  const band=(L,from,to,kind,hex,on=()=>true,top=0)=>{
    for(let i=1;i<L.p.length;i++)if(on(i))put(kind,hex,[shift(L.p[i-1],L.n[i-1],from),shift(L.p[i],L.n[i],from),shift(L.p[i],L.n[i],to),shift(L.p[i-1],L.n[i-1],to)],L.at(i),top)
  }
  const resample=(p,step)=>{
    const out=[p[0]]
    for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.max(1,Math.round(dist(a,b)/step));for(let k=1;k<=n;k++)out.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n})}
    return out
  }
  const glyph=(strokes,x,z,a,scale,P,hex=WHITE,w=.075)=>{
    const c=Math.cos(a),s=Math.sin(a),at=(u,v)=>[x+(u*c+v*1.35*s)*scale,z+(u*s-v*1.35*c)*scale]
    for(const [u0,v0,u1,v1] of strokes){
      const l=Math.hypot(u1-u0,v1-v0)||1,nx=-(v1-v0)/l*w/2,ny=(u1-u0)/l*w/2
      put(PAINT,hex,[at(u0+nx,v0+ny),at(u1+nx,v1+ny),at(u1-nx,v1-ny),at(u0-nx,v0-ny)],P,2)
    }
  }
  const dash=(L,o,hex,every=2,w=.1)=>band(L,o-w/2,o+w/2,PAINT,hex,i=>i%(every*2)<every,1)

  for(const q of cycle){
    if(only&&q.q!==only)continue
    q0=q.q
    const wide=q.width/2,L={p:resample(q.p,1.5)}
    L.n=normals(L.p)
    const low=L.p.some(o=>elevated(o.x,o.z)),memo=[];L.at=i=>low?memo[i]??=passFor(L.p[i-1],L.p[i]):null
    if(deep&&!low)continue
    about(q)
    if(q.tunnel&&!(low&&L.p.some((_,i)=>i&&L.at(i))))continue
    if(q.crossing){
      if(q.marked||q.rev)band(L,-wide,wide,PAINT,CROSS)
      for(const o of [-wide,wide])dash(L,o,WHITE,1,.3)
      continue
    }
    const [kind,hex]=q.surface==='gravel'?[PLAZA,0xb09f7d]:q.surface==='paving'?[CONCRETE,0xa9a497]:[ASPHALT,TINT]
    band(L,-wide,wide,kind,hex)
    if(q.surface==='gravel')continue
    for(const o of [-wide+.09,wide-.09])band(L,o-.05,o+.05,PAINT,WHITE,undefined,1)
    if(q.two&&q.width>1.9)dash(L,0,YELLOW,2)
    // Symbols, one per direction, and the REV name now and then.
    for(let i=5,k=0;i<L.p.length-2;i+=30,k++){
      const o=L.p[i],n=L.n[i],a=Math.atan2(n.z,n.x),P=L.at(i),lane=q.two&&q.width>1.9?wide/2:0
      glyph([...bicycle,...arrow],o.x+n.x*lane,o.z+n.z*lane,a,lane?.8:1,P)
      if(lane)glyph([...bicycle,...arrow],o.x-n.x*lane,o.z-n.z*lane,a+Math.PI,.8,P)
      if(q.rev&&k%3===1){const e=L.p[Math.min(L.p.length-1,i+5)];glyph(letters,e.x,e.z,a,1,P,WHITE,.1)}
    }
    for(let i=2;i<L.p.length-1;i+=2){
      const o=L.p[i],n=L.n[i],r=nearestRoad(o,r=>r.cls<5,14)
      // Only beside a parallel carriageway, on the side facing it.
      if(!r||r.d<1||Math.abs(Math.cos(r.a)*n.x+Math.sin(r.a)*n.z)<.93||r.s<trim(r.road,r.road.a)+3||r.s>r.road.length-trim(r.road,r.road.b)-3)continue
      const side=(r.x-o.x)*n.x+(r.z-o.z)*n.z>0?1:-1,x=o.x+n.x*side*(wide+.2),z=o.z+n.z*side*(wide+.2)
      if(r.d-wide-.2>r.road.width/2+.4)continue
      separate(q0,x,z,Math.atan2(n.z,n.x),L.at(i),true,i%4===0)
    }
  }
  for(const r of roads){
    if(r.cls===5||only&&r.q!==only||!(r.left||r.right||r.shared)||deep&&!passOf(r))continue
    q0=r.q;about(r)
    const cut=a=>a?a+4:0,s=cut(trim(r,r.a)),e=r.length-cut(trim(r,r.b)),P=passOf(r)||null
    const at=(x,z)=>P&&roadLevel(r,x,z)?P:null
    const line=(from,to)=>{const n=Math.max(1,Math.round((to-from)/1.5)),p=[];for(let i=0;i<=n;i++)p.push(along(r,from+(to-from)*i/n));const L={p,n:p.map(q=>({x:Math.cos(q.a),z:Math.sin(q.a)}))};L.at=i=>at(p[i].x,p[i].z);return L}
    const mid=(r.l-r.r)/2,free=r.width-r.l-r.r
    const symbol=(q,strokes,offset,dir,scale)=>glyph(strokes,q.x+Math.cos(q.a)*offset,q.z+Math.sin(q.a)*offset,q.a+(dir<0?Math.PI:0),scale,at(q.x,q.z))
    const L=e-s>3?line(s,e):null
    for(const [f,sgn,room] of [[r.left,-1,r.l],[r.right,1,r.r]]){
      if(!f||f.kind===6||!L)continue
      if(f.kind===1||f.kind===4){
        const o=r.one?mid:mid+sgn*free/4
        for(let d=s+6;d<e-4;d+=42)symbol(along(r,d),f.kind===4?[...bicycle,...diamond]:[...bicycle,...chevrons],o,f.dir,1.15)
        continue
      }
      const k=room/(f.width+f.buffer),w=f.width*k,b=f.buffer*k,outer=sgn*(r.width/2),edge=sgn*(r.width/2-w)
      band(L,outer,edge,ASPHALT,TINT)
      band(L,edge-.06,edge+.06,PAINT,WHITE,undefined,1)
      if(b>.3){
        const far=edge-sgn*b;band(L,far-.05,far+.05,PAINT,WHITE,undefined,1)
        if(f.kind===2)for(let d=s+1;d<e-1.5;d+=2.6){const u=along(r,d),v=along(r,d+.9),n=o=>[u.x+Math.cos(u.a)*o,u.z+Math.sin(u.a)*o],m=o=>[v.x+Math.cos(v.a)*o,v.z+Math.sin(v.a)*o],y=along(r,d+.18),g=o=>[y.x+Math.cos(y.a)*o,y.z+Math.sin(y.a)*o],h=along(r,d+1.08);put(PAINT,WHITE,[n(edge),m(far),[h.x+Math.cos(h.a)*far,h.z+Math.sin(h.a)*far],g(edge)],at(u.x,u.z),1)}
      }
      const c=(outer+edge)/2
      if(f.two&&w>1.9)dash(L,c,YELLOW,2)
      for(let d=s+4;d<e-3;d+=44){
        const q=along(r,d),scale=Math.min(1,w/1.35)
        if(f.two&&w>1.9){symbol(q,[...bicycle,...arrow],c+w/4,1,.75);symbol(q,[...bicycle,...arrow],c-w/4,-1,.75)}
        else symbol(q,[...bicycle,...arrow],c,f.dir,scale)
      }
      if(f.post||f.kind===3)for(let d=s+2,i=0;d<e-2;d+=3,i++){
        if(f.kind===2&&i%2)continue
        const q=along(r,d,1,edge-sgn*Math.max(.18,b/2));separate(q0,q.x,q.z,q.a,P,f.kind===3,f.post||i%2===0)
      }
      // Carry the lane across the junction with short dashes.
      for(const [from,to] of [[0,s],[e,r.length]])if(to-from>1.5){const J=line(from,to);for(const o of [outer-sgn*.1,edge])dash(J,o,WHITE,1,.18)}
    }
    if(r.shared&&L)for(let d=s+5;d<e-4;d+=30)symbol(along(r,d),[...bicycle,...chevrons],mid,1,1.7)
  }
}

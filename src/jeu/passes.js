// Solid parts of the railway: cuttings, retaining walls, bridge decks,
// embankments, the Rosemont viaduct, and the rails themselves.
import * as T from 'three'
import {rails,dist} from './city.js'
import {passes,THICK} from './levels.js'
import {pavement,BALLAST,WALL,STEEL,WEST,NORTH,EAST,SOUTH} from './ground.js'
import {markings} from './cycling.js'
import {Boxes,plain} from './buildings.js'
import {scatter,show,tile} from './tuiles.js'

const CONCRETE=2,ASPHALT=3,PAINT=4,SKY=[0,1,0]
export function structures(scene){
  const pos=[],nor=[],col=[],kind=[],idx=[],C=new T.Color(),metal=new Boxes()
  let k=0,c
  const pen=(type,hex)=>{k=type;C.set(hex);c=[C.r*255,C.g*255,C.b*255]}
  // A quad facing the given normal, whatever the order of its corners.
  const quad=(p,n)=>{
    const o=pos.length/3
    for(const q of p){pos.push(...q);nor.push(n[0]*127,n[1]*127,n[2]*127);col.push(...c);kind.push(k)}
    const [a,b,d]=p,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]]
    const f=(u[1]*v[2]-u[2]*v[1])*n[0]+(u[2]*v[0]-u[0]*v[2])*n[1]+(u[0]*v[1]-u[1]*v[0])*n[2]
    f>0?idx.push(o,o+1,o+2,o,o+2,o+3):idx.push(o,o+2,o+1,o,o+3,o+2)
  }
  const openings=[]
  for(const P of passes){
    const at=(t,s,y)=>{const q=P.world(t,s);return [q.x,y,q.z]},n=P.left.length-1
    const L=t=>P.edge(P.left,t),R=t=>P.edge(P.right,t),N=P.n,D=P.d
    const right=[N.x,0,N.z],left=[-N.x,0,-N.z],fore=[D.x,0,D.z],back=[-D.x,0,-D.z]
    const rail=(t0,s0,t1,s1,y0,y1,h,color)=>{
      // A guard rail with posts between two points of the strip.
      const a=P.world(t0,s0),b=P.world(t1,s1),l=dist(a,b);if(l<.05)return
      const yaw=Math.atan2(-(b.z-a.z),b.x-a.x),pitch=Math.atan2(y1-y0,l),x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(y0+y1)/2
      for(const e of [.55,1])metal.add(x,y+h*e,z,l+.05,.06,.06,color,yaw,0,pitch)
      metal.add(a.x,y0+h/2,a.z,.07,h,.07,color,yaw)
    }
    // Surface, in lanes that never overlap: walk, kerb, roadway, kerb, walk.
    for(let i=0;i<n;i++){
      const a=P.t0+i*P.step,b=a+P.step,m=(a+b)/2,ya=P.height(a),yb=P.height(b)
      const strip=(f,g)=>quad([at(a,f(a),ya),at(b,f(b),yb),at(b,g(b),yb),at(a,g(a),ya)],SKY)
      const dim=!P.up&&P.covered(m,0)
      if(P.rail){pen(BALLAST,dim?0x5e5851:0x847c72);strip(L,R)}
      else{
        pen(CONCRETE,dim?0x8d8982:0xb9b4aa);strip(L,t=>L(t)+2);strip(t=>R(t)-2,R)
        pen(PAINT,0xd8d4ca);strip(t=>L(t)+2,t=>L(t)+2.2);strip(t=>R(t)-2.2,t=>R(t)-2)
        pen(ASPHALT,dim?0x38383d:0x4b4b50);strip(t=>L(t)+2.2,t=>R(t)-2.2)
        const both=P.roads.length>1&&P.roads.some(r=>r.one),mid=t=>(L(t)+R(t))/2,up=.02
        const line=(o,w)=>quad([at(a,mid(a)+o,ya+up),at(b,mid(b)+o,yb+up),at(b,mid(b)+o+w,yb+up),at(a,mid(a)+o+w,ya+up)],SKY)
        pen(PAINT,0xe2ad35);if(P.name==='Rue Saint-Denis'){} // a raised median, see saint-denis-view.js
        else if(both&&P.name!=='Rue Clark'){line(-.24,.12);line(.12,.12)}else if(i%2)line(-.06,.12)
      }
      for(const [f,out,sgn] of [[L,left,-1],[R,right,1]]){
        const s=f(m),h=P.height(m)
        if(!P.up){
          pen(WALL,dim?0x8e8a83:0xb3aea4);quad([at(a,f(a),ya),at(b,f(b),yb),at(b,f(b),0),at(a,f(a),0)],out.map(v=>-v))
          if(h<-.35&&!P.covered(m,s)){
            // Coping, then the guard rail one leans on to watch cars go by.
            pen(CONCRETE,0xcac5ba);const e=t=>f(t)+sgn*.35
            quad([at(a,f(a),.32),at(b,f(b),.32),at(b,e(b),.32),at(a,e(a),.32)],SKY)
            quad([at(a,f(a),0),at(b,f(b),0),at(b,f(b),.32),at(a,f(a),.32)],out.map(v=>-v));quad([at(a,e(a),0),at(b,e(b),0),at(b,e(b),.32),at(a,e(a),.32)],out)
            if(P.name==='Rue Saint-Denis'){
              // White concrete balustrade: plinth, balusters, handrail, piers.
              const u=P.world(a,f(a)+sgn*.2),v=P.world(b,f(b)+sgn*.2),l=dist(u,v),yaw=Math.atan2(-(v.z-u.z),v.x-u.x),x=(u.x+v.x)/2,z=(u.z+v.z)/2,white=0xdedacf
              metal.add(x,.55,z,l+.02,.46,.34,white,yaw);metal.add(x,1.28,z,l+.02,.17,.42,0xcfcabd,yaw)
              const k=Math.max(1,Math.round(l/.42));for(let j=0;j<k;j++)metal.add(u.x+(v.x-u.x)*(j+.5)/k,.98,u.z+(v.z-u.z)*(j+.5)/k,.17,.46,.2,white,yaw)
              if(i%Math.max(1,Math.round(9/P.step))===0){metal.add(u.x,.78,u.z,.85,1.56,.62,white,yaw);metal.add(u.x,1.6,u.z,1,.12,.76,0xcfcabd,yaw)}
            }else rail(a,f(a)+sgn*.17,b,f(b)+sgn*.17,.32,.32,.8,0x3a4a44)
          }
        }else{
          const solid=P.solid(m,s),low=t=>solid?0:P.height(t)-1.1
          pen(solid||!P.rail?WALL:STEEL,solid||!P.rail?0xaaa59b:0x4f5c54);quad([at(a,f(a),low(a)),at(b,f(b),low(b)),at(b,f(b),yb),at(a,f(a),ya)],out)
          if(!P.rail){
            pen(WALL,0xc2bdb2);quad([at(a,f(a),ya),at(b,f(b),yb),at(b,f(b),yb+.8),at(a,f(a),ya+.8)],out)
            const e=t=>f(t)-sgn*.3;quad([at(a,e(a),ya),at(b,e(b),yb),at(b,e(b),yb+.8),at(a,e(a),ya+.8)],out.map(v=>-v));quad([at(a,f(a),ya+.8),at(b,f(b),yb+.8),at(b,e(b),yb+.8),at(a,e(a),ya+.8)],SKY)
          }else if(Math.abs(ya)>.3)rail(a,f(a),b,f(b),ya,yb,1,0x3d4642)
        }
      }
      if(P.up&&!P.solid(m,0)){pen(WALL,0x77736c);quad([at(a,L(a),ya-1.1),at(b,L(b),yb-1.1),at(b,R(b),yb-1.1),at(a,R(a),ya-1.1)],[0,-1,0])}
      // End faces where an embankment opens for a street.
      if(P.up&&i&&P.solid(m,0)!==P.solid(m-P.step,0)){pen(WALL,0x9d988e);quad([at(a,L(a),0),at(a,R(a),0),at(a,R(a),ya-.1),at(a,L(a),ya-.1)],P.solid(m,0)?back:fore)}
      if(P.viaduct&&!P.solid(m,0)&&i%6===0){
        // Paired columns, skipped where they would stand in a street or on tracks.
        for(const s of [L(m)+2.4,R(m)-2.4]){
          const q=P.world(m,s);if(P.others.some(o=>o.kind!=='tunnel'&&Math.abs(m-o.t-o.m*s)<o.w+1.4))continue
          metal.add(q.x,(P.height(m)-1.1)/2,q.z,1.1,P.height(m)-1.1,1.1,0xa8a399,Math.atan2(-D.z,D.x))
        }
      }
    }
    if(P.up)continue
    for(const q of P.decks){
      const edge=(k,s)=>q.t+q.m*s+k*q.w,l=L(q.t),r=R(q.t),steps=6,grade=q.kind==='rail'
      pen(WALL,0x6b6861)
      for(let i=0;i<steps;i++){const a=l+(r-l)*i/steps,b=l+(r-l)*(i+1)/steps;quad([at(edge(-1,a),a,-THICK),at(edge(1,a),a,-THICK),at(edge(1,b),b,-THICK),at(edge(-1,b),b,-THICK)],[0,-1,0])}
      for(const k of [-1,1]){
        const nrm=(v=>{const e=Math.hypot(1,q.m);return [k*(D.x-N.x*q.m)/e,0,k*(D.z-N.z*q.m)/e]})(),flip=nrm.map(v=>-v)
        const o=k*.28,y1=grade?1.05:.12
        // Railway spans are riveted plate girders; the others are concrete.
        pen(grade?STEEL:WALL,grade?0x51625a:0xbdb8ad)
        quad([at(edge(k,l),l,-THICK),at(edge(k,r),r,-THICK),at(edge(k,r),r,y1),at(edge(k,l),l,y1)],nrm)
        quad([at(edge(k,l)-o,l,0),at(edge(k,r)-o,r,0),at(edge(k,r)-o,r,y1),at(edge(k,l)-o,l,y1)],flip)
        quad([at(edge(k,l),l,y1),at(edge(k,r),r,y1),at(edge(k,r)-o,r,y1),at(edge(k,l)-o,l,y1)],SKY)
        if(!grade)for(let i=0;i<8;i++){const a=l+(r-l)*i/8,b=l+(r-l)*(i+1)/8;rail(edge(k,a),a,edge(k,b),b,y1,y1,1,0x3a4a44)}
      }
    }
    // The sky side of a cutting: everything between two decks.
    const mark=[{t:P.t0,m:0,w:0},...P.decks,{t:P.t1,m:0,w:0}]
    for(let i=1;i<mark.length;i++){
      const a=mark[i-1],b=mark[i],side=f=>{
        const s=f((a.t+b.t)/2),t0=Math.max(P.t0,a.t+a.m*s+a.w),t1=Math.min(P.t1,b.t+b.m*s-b.w),r=[]
        for(let j=0;j<=16;j++){const t=t0+(t1-t0)*j/16;r.push(P.world(t,f(t)))}
        return t1-t0>.05?r:null
      }
      const l=side(L),r=side(R);if(l&&r)openings.push([...l,...r.reverse()])
    }
  }
  markings((type,hex,p,P,top)=>{
    if(!P)return
    pen(type,hex);quad(p.map(([x,z])=>[x,P.height(P.local(x,z).t)+.03+top*.012,z]),SKY)
  },'passes')
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(nor),3,true))
  g.setAttribute('color',new T.BufferAttribute(new Uint8Array(col),3,true))
  g.setAttribute('kind',new T.BufferAttribute(new Uint8Array(kind),1))
  g.setIndex(idx)
  const body=new T.Mesh(g,pavement({side:T.FrontSide,shadowSide:T.DoubleSide}));body.castShadow=body.receiveShadow=true;body.frustumCulled=false;scene.add(body)

  // The painted ground has no depth. This invisible sheet gives it some, with
  // openings so that cuttings show through and nothing else below does.
  const box=[[WEST,NORTH],[EAST,NORTH],[EAST,SOUTH],[WEST,SOUTH]].map(([x,z])=>new T.Vector2(x,z)),rings=openings.map(o=>{const r=o.map(q=>new T.Vector2(q.x,q.z));return T.ShapeUtils.isClockWise(r)?r:r.reverse()})
  const flat=[...box,...rings.flat()],sheet=new T.BufferGeometry(),order=[]
  for(const [i,j,e] of T.ShapeUtils.triangulateShape(box,rings)){const [p,q,r]=[flat[i],flat[j],flat[e]],up=(q.y-p.y)*(r.x-p.x)-(q.x-p.x)*(r.y-p.y);up>0?order.push(i,j,e):order.push(i,e,j)}
  sheet.setAttribute('position',new T.Float32BufferAttribute(flat.flatMap(q=>[q.x,-.09,q.y]),3));sheet.setIndex(order)
  const veil=new T.Mesh(sheet,new T.MeshBasicMaterial({colorWrite:false}));veil.renderOrder=-4;veil.frustumCulled=false;scene.add(veil)

  const fixed=scatter(metal,400,o=>{const m=o.mesh(plain);scene.add(m);return tile(m,900)})

  // Steel: two heads per track, following every change of level. By tiles, laid
  // when one gets close.
  const TILE=500,SIGHT=1100,tiles=new Map(),lines=passes.filter(P=>P.rail)
  const lift=q=>{for(const P of lines){const v=P.local(q.x,q.z);if(Math.abs(v.s)<60){const h=P.height(v.t);if(h)return h}}return 0}
  for(const p of rails)for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],k=Math.floor((a.x+b.x)/2/TILE)+','+Math.floor((a.z+b.z)/2/TILE)
    if(!tiles.has(k))tiles.set(k,{list:[],box:[1e9,1e9,-1e9,-1e9],mesh:null})
    const t=tiles.get(k),o=t.box;t.list.push([a,b]);t.box=[Math.min(o[0],a.x,b.x),Math.min(o[1],a.z,b.z),Math.max(o[2],a.x,b.x),Math.max(o[3],a.z,b.z)]
  }
  const lay=list=>{
    const steel=new Boxes()
    for(const [a,b] of list){
      const l=dist(a,b),deep=lines.some(P=>{const u=P.local(a.x,a.z),v=P.local(b.x,b.z);return Math.min(Math.abs(u.s),Math.abs(v.s))<60&&Math.max(u.t,v.t)>P.t0&&Math.min(u.t,v.t)<P.t1}),m=deep?Math.ceil(l/3):1,yaw=Math.atan2(-(b.z-a.z),b.x-a.x)
      const pt=f=>{const q={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f};q.y=deep?lift(q):0;return q},nx=-(b.z-a.z)/l,nz=(b.x-a.x)/l
      for(let j=0;j<m;j++){
        const u=pt(j/m),v=pt((j+1)/m),pitch=Math.atan2(v.y-u.y,l/m)
        for(const s of [-.72,.72])steel.add((u.x+v.x)/2+nx*s,(u.y+v.y)/2+.09,(u.z+v.z)/2+nz*s,l/m+.04,.16,.08,0x9b8f86,yaw,0,pitch)
        if(u.y||v.y)for(let e=0;e<4;e++){const f=(e+.5)/4;steel.add(u.x+(v.x-u.x)*f,u.y+(v.y-u.y)*f+.02,u.z+(v.z-u.z)*f,.24,.06,2.5,0x54443a,yaw,0,pitch)}
      }
    }
    return steel.mesh(plain,undefined,false)
  }
  return p=>{show(fixed,p);for(const t of tiles.values()){
    const [x0,z0,x1,z1]=t.box,d=Math.hypot(Math.max(x0-p.x,0,p.x-x1),Math.max(z0-p.z,0,p.z-z1))
    if(d<SIGHT&&!t.mesh)scene.add(t.mesh=lay(t.list))
    else if(d>SIGHT+200&&t.mesh){scene.remove(t.mesh);t.mesh.dispose();t.mesh=null}
  }}
}

// Real footprints, extruded and dressed by a facade shader. Brick, stone,
// windows, doors and shopfronts are drawn per wall in metres.
import {MODELLED} from './monuments-liste.js'
import * as T from 'three'
import {generator,storey} from './city.js'
import {surface} from './materials.js'
import {heroes,facades,party,ZINC} from './heroes.js'

const bricks=[0x9a4a36,0x8b3f30,0xa85a40,0x7d3a30,0xb26a4a,0x94503c,0x8a8a86,0xa19c92,0x77787a,0xc0a884,0xb8a48c,0x6d4436]
const painted=[0xd9cdb8,0x5c7f86,0x93a58c,0xc98a5a,0xe0d6c4]
const trims=[0xeae3d2,0x2e4a3c,0x3a2a26,0x5a7f6d,0xd9d0bd,0x2b3440,0x7c2f28]
export const CHUNK=200
export const chunkKey=(x,z)=>Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK)

export function styleOf(b){
  const r=generator(b.id*2654435+911);r();r()
  const n=r(),c=b.kind===2?0x8e8a82:b.kind===3?[0x9a8c7c,0x8d8f92,0xa5583f,0xb9b3a6][Math.floor(r()*4)]:b.kind===4?[0x8f8a80,0x7a6a58,0xa9a297][Math.floor(r()*3)]:n<.86?bricks[Math.floor(r()*bricks.length)]:painted[Math.floor(r()*painted.length)]
  return {color:b.color??c,trim:b.trim??trims[Math.floor(r()*trims.length)],seed:Math.floor(r()*255),r}
}
const wallMaterial=surface({
  options:{vertexColors:true},
  head:'attribute vec4 aWall;attribute vec4 aInfo;attribute vec3 aTrim;varying vec4 vWall;varying vec4 vInfo;varying vec3 vTrim;',
  vertex:'vWall=aWall;vInfo=aInfo;vTrim=aTrim;',
  fragHead:'varying vec4 vWall;varying vec4 vInfo;varying vec3 vTrim;\nfloat box(vec2 p,vec2 c,vec2 h,float e){vec2 d=abs(p-c)-h;return 1.-smoothstep(-e,e,max(d.x,d.y));}',
  color:`
  int kind=int(vInfo.x+.5);bool front=vInfo.y>.5&&vInfo.y<1.5;float seed=vInfo.z;
  vec3 c=diffuseColor.rgb;float u=vWall.x,y=vWall.y,L=vWall.z,H=vWall.w;
  float px=max(fwidth(u),fwidth(y)),e=max(.012,px*.75);
  if(vInfo.y>1.5){ // roofs, cornices
    if(vInfo.y>2.5)c=mix(c,vec3(.86,.9,.96),snow*.9)*(.9+.14*vnoise(vWorld.xz*.6));
  }else{
    if(kind>4){${facades}}else{
    // Brick courses, faded out with distance.
    float row=floor(y/.2),bx=fract(u/.42+.5*mod(row,2.)),by=fract(y/.2);
    float fine=1.-smoothstep(.03,.12,px);
    float mortar=max(step(.95,bx),step(.86,by));
    c*=.93+.14*vnoise(vec2(u*.6,y*.6)+seed)+fine*(.13*(hash(vec2(floor(u/.42+.5*mod(row,2.)),row))-.5)-.0);
    c=mix(c,c*.72+.05,mortar*fine*.6);
    float bays=max(1.,floor(L/(kind==3?3.1:2.45))),bw=L/bays,bay=floor(u/bw),fl=floor(y/3.3),ly=y-fl*3.3,lx=u-(bay+.5)*bw;
    float h=hash(vec2(bay+seed*3.1,fl+seed*1.7));
    vec3 dir=normalize(vWorld-cameraPosition);
    vec3 face=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    // Old panes are never quite flat: each one tilts the street a little differently.
    vec3 bent=normalize(face+vec3(h-.5,(vnoise(vec2(u*1.3+seed,y*.9))-.5)*.6,fract(h*7.)-.5)*.07);
    vec3 glass=mix(vec3(.045,.06,.075),mirrored(reflect(dir,bent),zenith,horizon,night),.24+.6*pow(1.-abs(dot(dir,face)),3.));
    bool shop=front&&kind==1&&y<3.95;
    float topY=H-.95;
    if(shop){
      float n=max(1.,floor(L/3.4)),w=L/n,sx=mod(u,w)-w/2.;
      float pane=box(vec2(sx,y),vec2(0.,1.62),vec2(w/2.-.17,1.16),e);
      float door=step(.72,hash(vec2(floor(u/w),seed)));
      vec3 inside=mix(glass*1.15,vec3(.34,.27,.2),.4*(1.-smoothstep(.4,2.6,y)));
      float bar=max(step(abs(abs(sx)-w*.17),.035)*door,step(abs(y-2.35),.035));
      c=mix(vTrim,inside,pane*(1.-bar));
      lamp+=pane*(1.-bar)*vec3(1.,.72,.42)*night*(.45+.35*hash(vec2(floor(u/w),seed+4.)))*(.6+.4*vnoise(vec2(u*2.,y*3.)));
      c*=1.-pane*.45*(1.-smoothstep(.0,.55,2.78-y));
      c=mix(c,mix(vTrim*.8,vec3(.12),.35),step(2.92,y));
    }else if(kind==4){
      if(front||L>2.5&&L<7.&&seed>90.){float d=box(vec2(u,y),vec2(L/2.,1.1),vec2(min(1.25,L/2.-.3),1.08),e);c=mix(c,vTrim*(.75+.25*step(.12,fract(y/.52))),d);}
    }else if(kind==2){
      float n=max(1.,floor(L/4.2)),w=L/n,sx=mod(u,w)-w/2.,top=7.4+sqrt(max(0.,1.-pow(sx/.95,2.)))*.95;
      float win=step(abs(sx),.95)*step(2.6,y)*step(y,top);
      vec3 stain=.5+.5*cos(vec3(0.,2.1,4.2)+hash(floor(vec2(sx*3.,y*2.)))*6.);
      if(L>4.)c=mix(c,stain*.24,win);lamp+=(L>4.?win:0.)*stain*night*.55;
    }else if(y<topY){
      bool side=!front&&hash(vec2(floor(L*3.),seed))<.42;
      bool ground=fl<.5;
      bool isDoor=front&&ground&&(vInfo.w>98.?abs(bay-floor(bays/2.))<.5:bays<2.?true:mod(bay+floor(seed),2.)<.5);
      float hw=kind==3?1.05:.52+.09*hash(vec2(seed,2.)),lo=ground?1.:.72,hi=2.62;
      if(front&&!ground&&kind==0&&hash(vec2(bay,seed))<.4)lo=.08;
      if(L<2.)hw=0.;
      if(!side||kind==3){
        if(isDoor){
          float d=box(vec2(lx,ly),vec2(0.,1.24),vec2(.5,1.18),e),t=box(vec2(lx,ly),vec2(0.,1.3),vec2(.62,1.34),e);
          float pick=hash(vec2(bay,seed+9.));
          vec3 dc=pick<.2?vec3(.42,.07,.05):pick<.4?vec3(.05,.2,.27):pick<.6?vec3(.07,.22,.12):pick<.8?vec3(.5,.3,.05):vec3(.2,.09,.04);
          float g2=box(vec2(lx,ly),vec2(0.,1.72),vec2(.3,.42),e);
          c=mix(c,vTrim,t);c=mix(c,dc,d);c=mix(c,glass,g2);lamp+=g2*step(h,.6)*vec3(1.,.7,.4)*night*.7;
        }else if(hw>0.){
          float arch=(seed>150.&&kind==0)?.24*(1.-pow(lx/hw,2.)):0.;
          float w=step(abs(lx),hw)*step(lo,ly)*step(ly,hi-.2+arch);
          float stone=max(box(vec2(lx,ly),vec2(0.,lo-.09),vec2(hw+.12,.09),e),step(abs(lx),hw+.14)*step(hi-.2+arch,ly)*step(ly,hi+.05+arch));
          float in1=step(abs(lx),hw-.075)*step(lo+.075,ly)*step(ly,hi-.28+arch);
          float bar=max(step(abs(ly-(lo+hi)*.5-.05),.03),kind==3?step(abs(abs(lx)-.36),.03):0.);
          vec3 frame=mix(vec3(.85),vTrim,step(.5,hash(vec2(seed,7.))));
          c=mix(c,kind==0||kind==1?mix(vec3(.62,.6,.55),c,.25):c*.8,stone*(front?1.:.6));
          c=mix(c,frame,w);
          float curtain=step(.55,h)*step(abs(lx),hw)*smoothstep(-.2,.2,abs(lx)-hw*.45);
          c=mix(c,mix(glass,vec3(.5,.47,.42),curtain*.5),in1*(1.-bar));
          // Set back in the wall: the lintel and one side cast their shade, the sill its own below.
          float top=hi-.2+arch;c*=1.-w*.5*max(1.-smoothstep(.0,.26,top-ly),1.-smoothstep(.0,.13,lx+hw));
          c*=1.-.32*(1.-w)*step(abs(lx),hw+.13)*step(ly,lo-.17)*smoothstep(lo-.42,lo-.17,ly);
          float on=step(h,.36);
          lamp+=in1*(1.-bar)*on*mix(vec3(1.,.62,.3),vec3(.95,.8,.6),hash(vec2(h,seed)))*night*(.55+.35*curtain);
        }
      }
    }else if(front&&kind<2)c=mix(c*.95,vTrim,.0);
    if(front&&kind<2)c*=1.-.34*smoothstep(H-1.9,H-.75,y); // under the cornice
    }
    c*=mix(.72,1.,smoothstep(0.,.9,y)); // grime and contact shade
    c=mix(c,vec3(.86,.9,.96),snow*(1.-smoothstep(.12,.3,y+.12*vnoise(vec2(u,seed))))*.9);
  }
  diffuseColor.rgb=c;`
})
export function buildChunk(list){
  const pos=[],nor=[],col=[],wall=[],info=[],trim=[],idx=[]
  const C=new T.Color(),D=new T.Color()
  let c,t,rise=0
  const vert=(x,y,z,n,w,i)=>{pos.push(x,y+rise,z);nor.push(n[0]*127,n[1]*127,n[2]*127);col.push(...c);trim.push(...t);wall.push(...w);info.push(...i);return pos.length/3-1}
  const face=(a,b,d,e)=>idx.push(a,b,d,a,d,e)
  // A mansard: each free side leans in, party walls stay flush with the neighbour.
  const slope=(b,M)=>{
    const n=b.p.length,H=b.height,E=b.p.map((u,i)=>{const v=b.p[(i+1)%n],L=Math.hypot(v.x-u.x,v.z-u.z)||1,m=[(v.z-u.z)/L,0,-(v.x-u.x)/L];return {u,v,L,m,d:party(m,u,v)?0:M.inset}})
    const inner=b.p.map((q,i)=>{
      const a=E[(i+n-1)%n],e=E[i],det=a.m[0]*e.m[2]-a.m[2]*e.m[0]
      if(Math.abs(det)<.3){const d=Math.min(a.d,e.d);return {x:q.x-e.m[0]*d,z:q.z-e.m[2]*d}}
      return {x:q.x-(a.d*e.m[2]-e.d*a.m[2])/det,z:q.z-(a.m[0]*e.d-e.m[0]*a.d)/det}
    })
    C.set(M.color);c=[C.r*255,C.g*255,C.b*255];t=c
    const k=[ZINC,0,0,1],put=(P,m,L,h)=>face(vert(...P[1],m,[L,0,L,h],k),vert(...P[0],m,[0,0,L,h],k),vert(...P[3],m,[0,h,L,h],k),vert(...P[2],m,[L,h,L,h],k))
    E.forEach((e,i)=>{
      if(e.L<.05)return
      const a=inner[i],z=inner[(i+1)%n],lean=e.d?[e.m[0]*.95,.3,e.m[2]*.95]:e.m
      put([[e.u.x,H,e.u.z],[e.v.x,H,e.v.z],[z.x,H+M.h,z.z],[a.x,H+M.h,a.z]],lean,e.L,M.h)
      if(!e.d||e.L<5||M.pavilion==null)return
      // Taller pavilions crown the bays of one variant.
      const tx=(e.v.x-e.u.x)/e.L,tz=(e.v.z-e.u.z)/e.L,at=(s,o,y)=>[e.u.x+tx*s+e.m[0]*o,H+y,e.u.z+tz*s+e.m[2]*o]
      for(const [f,g,,variant] of heroes[b.look].wall(e.m,e.u,e.v,e.L)){
        if(variant!==M.pavilion)continue
        const s0=Math.max(.05,(f+g)/2-1.95),s1=Math.min(e.L-.05,(f+g)/2+1.95),h=M.h+.95,o=.22,i0=-.75
        put([at(s0,o,.1),at(s1,o,.1),at(s1-.15,i0,h),at(s0+.15,i0,h)],lean,s1-s0,h)
        put([at(s0,-2.6,.1),at(s0,o,.1),at(s0+.15,i0,h),at(s0+.15,-2.6,h)],[-tx,0,-tz],2,h)
        put([at(s1,o,.1),at(s1,-2.6,.1),at(s1-.15,-2.6,h),at(s1-.15,i0,h)],[tx,0,tz],2,h)
        put([at(s0+.15,i0,h),at(s1-.15,i0,h),at(s1-.15,-2.6,h),at(s0+.15,-2.6,h)],[0,1,0],s1-s0,1)
        put([at(s1,-2.6,.1),at(s0,-2.6,.1),at(s0+.15,-2.6,h),at(s1-.15,-2.6,h)],e.m.map(q=>-q),s1-s0,h)
      }
    })
    return inner
  }
  for(const b of list){
    if(b.look===MODELLED)continue // see monuments-view.js
    const M=heroes[b.look]?.mansard;rise=b.base
    const s=styleOf(b),H=b.height,top=H+(b.kind===4||M?0:.45)
    C.set(s.color);D.set(s.trim);const body=[C.r*255,C.g*255,C.b*255],accent=[D.r*255,D.g*255,D.b*255]
    c=body;t=accent
    b.p.forEach((u,i)=>{
      const v=b.p[(i+1)%b.p.length],L=Math.hypot(v.x-u.x,v.z-u.z)
      if(L<.05)return
      const n=[(v.z-u.z)/L,0,-(v.x-u.x)/L],q=[b.kind,i===b.front?1:0,s.seed,b.floors]
      const hero=heroes[b.look]
      if(hero){
        D.set(hero.trim);t=[D.r*255,D.g*255,D.b*255]
        for(const [a,e,kind,variant,color] of hero.wall(n,u,v,L)){
          C.set(color);c=[C.r*255,C.g*255,C.b*255]
          const A=[u.x+(v.x-u.x)*a/L,u.z+(v.z-u.z)*a/L],E=[u.x+(v.x-u.x)*e/L,u.z+(v.z-u.z)*e/L],l=e-a,k=[kind,0,variant,hero.floors||b.floors]
          face(vert(E[0],0,E[1],n,[l,0,l,top],k),vert(...[A[0],0,A[1]],n,[0,0,l,top],k),vert(A[0],top,A[1],n,[0,top,l,top],k),vert(E[0],top,E[1],n,[l,top,l,top],k))
        }
        return
      }
      face(vert(v.x,0,v.z,n,[L,0,L,top],q),vert(u.x,0,u.z,n,[0,0,L,top],q),vert(u.x,top,u.z,n,[0,top,L,top],q),vert(v.x,top,v.z,n,[L,top,L,top],q))
      if(i!==b.front||b.kind>1||L<3)return
      // Projecting cornice with a pediment on some houses.
      c=accent
      const dx=(v.x-u.x)/L,dz=(v.z-u.z)/L,flat=[b.kind,2,s.seed,0],w0=[0,0,0,0]
      const box=(a,e,y0,y1,out)=>{
        const A=[u.x+dx*a,u.z+dz*a],B=[u.x+dx*e,u.z+dz*e],o=[n[0]*out,n[2]*out],i0=[-n[0]*.3,-n[2]*.3]
        const P=(q,k,y,m)=>vert(q[0]+k[0],y,q[1]+k[1],m,w0,flat),up=[0,1,0],dn=[0,-1,0],back=[-n[0],0,-n[2]]
        face(P(B,o,y0,n),P(A,o,y0,n),P(A,o,y1,n),P(B,o,y1,n))
        face(P(B,o,y1,up),P(A,o,y1,up),P(A,i0,y1,up),P(B,i0,y1,up))
        face(P(A,o,y0,dn),P(B,o,y0,dn),P(B,i0,y0,dn),P(A,i0,y0,dn))
        face(P(A,i0,y0,back),P(B,i0,y0,back),P(B,i0,y1,back),P(A,i0,y1,back))
        const l=[-dx,0,-dz],r=[dx,0,dz]
        face(P(A,o,y0,l),P(A,i0,y0,l),P(A,i0,y1,l),P(A,o,y1,l))
        face(P(B,i0,y0,r),P(B,o,y0,r),P(B,o,y1,r),P(B,i0,y1,r))
      }
      box(0,L,top-.28,top+.06,.42);box(0,L,top-.75,top-.28,.17)
      if(s.seed%3===0&&L>4.5)box(L*.3,L*.7,top+.06,top+.85,.12)
      if(b.kind===1)box(0,L,3.86,4.02,.3)
      c=body
    })
    // Roof
    const crown=M?slope(b,M):b.p,Y=H+(M?M.h:0)
    C.set(b.kind===4?0x5b5650:s.seed%4?0x6c675f:0x8a8780);c=[C.r*255,C.g*255,C.b*255]
    const at=crown.map(q=>vert(q.x,Y,q.z,[0,1,0],[0,0,0,0],[b.kind,3,s.seed,0]))
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(crown.map(q=>new T.Vector2(q.x,q.z)),[])){
      const [p,q,r]=[crown[i],crown[j],crown[k]],up=(q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)
      up>0?idx.push(at[i],at[j],at[k]):idx.push(at[i],at[k],at[j])
    }
    if(b.kind===2){
      // A steeple, so that churches read from the end of the street.
      const f=b.front>=0?b.front:0,u=b.p[f],v=b.p[(f+1)%b.p.length],L=Math.hypot(v.x-u.x,v.z-u.z)||1
      const m={x:(u.x+v.x)/2-(v.z-u.z)/L*2.6,z:(u.z+v.z)/2+(v.x-u.x)/L*2.6},r=2.2
      const q=[2,2,s.seed,0],w=[0,0,0,0];c=body
      const ring=(y,k)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,e])=>[m.x+a*r*k,y,m.z+e*r*k])
      const N=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]],lo=ring(H-1,1),hi=ring(H+7,1)
      for(let i=0;i<4;i++){const j=(i+1)%4;face(vert(...lo[j],N[i],w,q),vert(...lo[i],N[i],w,q),vert(...hi[i],N[i],w,q),vert(...hi[j],N[i],w,q))}
      C.set(0x5fa08c);c=[C.r*255,C.g*255,C.b*255]
      const cap=ring(H+7,1.12)
      for(let i=0;i<4;i++){const j=(i+1)%4,n=[N[i][0]*.95,.3,N[i][2]*.95];idx.push(vert(...cap[j],n,w,q),vert(...cap[i],n,w,q),vert(m.x,H+16,m.z,n,w,q))}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(nor),3,true))
  g.setAttribute('color',new T.BufferAttribute(new Uint8Array(col),3,true))
  g.setAttribute('aTrim',new T.BufferAttribute(new Uint8Array(trim),3,true))
  g.setAttribute('aWall',new T.Float32BufferAttribute(wall,4))
  g.setAttribute('aInfo',new T.BufferAttribute(new Uint8Array(info),4))
  g.setIndex(idx);g.computeBoundingSphere()
  const m=new T.Mesh(g,wallMaterial);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false
  return m
}

// ——— Outside staircases and balconies, the borough's signature
const plain=surface({options:{},color:'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),snow*.55*step(.6,fract(vWorld.y*.0+.8)));'})
const cube=new T.BoxGeometry(1,1,1)
const iron=[0x23262a,0x23262a,0x2f4a3d,0xe2ddd0,0x4a2d26,0x5d6266]
export class Boxes{
  constructor(){this.m=[];this.c=[];this.o=new T.Object3D();this.o.rotation.order='YXZ';this.k=new T.Color()}
  add(x,y,z,w,h,d,color,yaw=0,pitch=0,roll=0){
    const o=this.o;o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(pitch,yaw,roll);o.updateMatrix()
    this.m.push(...o.matrix.elements);this.k.set(color);this.c.push(this.k.r,this.k.g,this.k.b)
  }
  mesh(material=plain,geometry=cube,shadow=true){
    const n=this.m.length/16,mesh=new T.InstancedMesh(geometry,material,n)
    mesh.instanceMatrix.array.set(this.m);mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(this.c),3)
    mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false
    if(n)mesh.computeBoundingSphere()
    return mesh
  }
}
export function porches(list){
  const B=new Boxes()
  for(const b of list){
    if(b.look||b.bare||b.base||b.kind!==0||b.front<0||b.floors<2||b.floors>4||b.setback<2.5)continue
    const s=styleOf(b),r=s.r,u=b.p[b.front],v=b.p[(b.front+1)%b.p.length],L=Math.hypot(v.x-u.x,v.z-u.z)
    if(L<4.6)continue
    const dx=(v.x-u.x)/L,dz=(v.z-u.z)/L,nx=dz,nz=-dx,yaw=Math.atan2(-dz,dx),metal=iron[Math.floor(r()*iron.length)]
    // Local frame: a along the wall, o outwards.
    const box=(a,y,o,w,h,d,c,pitch=0,roll=0)=>B.add(u.x+dx*a+nx*o,y,u.z+dz*a+nz*o,w,h,d,c,yaw,pitch,roll)
    const wood=[0x8a6a4a,0x6e6a64,0x9a8f7e][Math.floor(r()*3)]
    const units=Math.min(3,Math.max(1,Math.round(L/8.5)))
    for(let k=0;k<units;k++){
      const w=L/units,a0=w*k,wide=Math.min(w-.7,3+r()*1.6),deep=1.25,mid=a0+w/2,gap=mid-wide/2
      const left=r()<.5
      for(let f=1;f<b.floors;f++){
        const y=f*storey+.02
        box(mid,y,deep/2,wide,.13,deep,wood)
        for(const h of [.42,.95])box(mid,y+h,deep,wide,.045,.045,metal)
        const n=Math.floor(wide/.24)
        for(let i=0;i<=n;i++){const a=gap+wide*i/n;if(f===1&&(left?i*.24<1.05:wide-i*.24<1.05))continue;box(a,y+.5,deep,.026,.92,.026,metal)}
        for(const e of [gap,gap+wide]){box(e,y+.95,deep/2,.045,.045,deep,metal);for(let o=.2;o<deep;o+=.3)box(e,y+.5,o,.026,.92,.026,metal)}
      }
      for(const e of [gap+.05,gap+wide-.05])box(e,storey*(b.floors-1)/2+.5,deep,.09,storey*(b.floors-1)+1,.09,metal)
      // The flight up to the second storey.
      const rise=storey,steps=15,room=b.setback-deep-.35,run=Math.min(3.9,Math.max(0,room)),sw=.98
      if(run>2.1){
        const a=left?gap+.52:gap+wide-.52
        for(let i=0;i<steps;i++)box(a,rise*(1-(i+.6)/steps),deep+run*(i+.5)/steps,sw,.05,run/steps+.05,wood)
        const slope=Math.atan2(rise,run),len=Math.hypot(rise,run)
        for(const e of [-sw/2,sw/2]){
          box(a+e,rise/2,deep+run/2,.05,.2,len,metal,-slope)
          box(a+e,rise/2+.9,deep+run/2,.045,.045,len,metal,-slope)
          for(let i=1;i<steps;i+=2)box(a+e,rise*(1-i/steps)+.45,deep+run*i/steps,.026,.92,.026,metal)
        }
      }else if(w>6.4){
        // Shallow yard: the staircase turns and runs along the wall.
        const dir=left?1:-1,from=left?gap+wide:gap,free=left?a0+w-from:from-a0,rn=Math.min(3.4,free+wide*.55),o=deep+.05-sw/2+.55
        const base=left?from-wide*.5:from+wide*.5
        for(let i=0;i<steps;i++)box(base+dir*rn*(i+.5)/steps,rise*(1-(i+.6)/steps),o,rn/steps+.05,.05,sw,wood)
        const slope=Math.atan2(rise,rn),len=Math.hypot(rise,rn)
        for(const e of [-sw/2,sw/2]){box(base+dir*rn/2,rise/2,o+e,len,.2,.05,metal,0,-dir*slope);box(base+dir*rn/2,rise/2+.9,o+e,len,.045,.045,metal,0,-dir*slope)}
      }
    }
  }
  return B.m.length?B.mesh():null
}
export {plain,cube}

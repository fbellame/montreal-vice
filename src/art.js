import * as T from 'three'

let seed=783
export function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
export const pick=a=>a[Math.floor(rand()*a.length)]
export const clamp=T.MathUtils.clamp
export const TAU=Math.PI*2
export const cube=new T.BoxGeometry(1,1,1)
const lit=new T.MeshLambertMaterial(), flat=new T.MeshBasicMaterial()
const temp=new T.Object3D()
const geometries=new Map()
export function cylinder(n=8,top=1){
  let key=n+':'+top
  if(!geometries.has(key))geometries.set(key,new T.CylinderGeometry(top,1,1,n))
  return geometries.get(key)
}
// Bake an entire neighborhood or vehicle into a handful of draw calls.
export class Batch{
  constructor(){this.bins=new Map()}
  add(g,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,bright=false){
    let id=g.id*2+Number(bright)
    if(!this.bins.has(id))this.bins.set(id,{g,bright,items:[]})
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(rx,ry,rz)
    temp.updateMatrix()
    this.bins.get(id).items.push([temp.matrix.clone(),new T.Color(c)])
  }
  box(...args){this.add(cube,...args)}
  glow(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){this.box(x,y,z,w,h,d,c,rx,ry,rz,true)}
  pole(x,y,z,r,h,c,n=8,t=1){this.add(cylinder(n,t),x,y,z,r,h,r,c)}
  build(parent,shadows=true){
    for(let {g,bright,items} of this.bins.values()){
      const mesh=new T.InstancedMesh(g,bright?flat:lit,items.length)
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
      mesh.castShadow=shadows&&!bright;mesh.receiveShadow=!bright
      parent.add(mesh)
    }
    this.bins.clear()
  }
}
export function texture(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
const gradients={}
export function glow(parent,x,y,z,size,color,opacity=.6,additive=true){
  const key=additive?'shine':'shade'
  const map=gradients[key]??=texture(128,128,ctx=>{
    let g=ctx.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'white');g.addColorStop(.35,additive?'#ffffff47':'#ffffffdf');g.addColorStop(1,'#ffffff00')
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  })
  const mat={map,color,transparent:true,opacity,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending}
  let o=additive?new T.Sprite(new T.SpriteMaterial(mat)):new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(mat))
  if(!additive)o.rotation.x=-Math.PI/2
  o.position.set(x,y,z);o.scale.set(size,size,1);parent.add(o);return o
}
export function label(parent,txt,x,y,z,w,h,font,color,bg,angle=0,vertical=false){
  const map=texture(vertical?128:768,vertical?768:192,(ctx,W,H)=>{
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.shadowColor=color;ctx.shadowBlur=10
    ctx.font=font
    if(vertical)Array.from(txt).forEach((l,i)=>ctx.fillText(l,W/2,(i+.52)*H/txt.length,W*.94))
    else ctx.fillText(txt,W/2,H*.51,W*.96)
  })
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}))
  m.position.set(x,y,z);m.rotation.y=angle;parent.add(m);return m
}

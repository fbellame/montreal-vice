import * as T from 'three'

function texture(w,h,draw){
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

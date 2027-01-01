// The mountain: how high the ground stands, and the woods on it. Streets and
// what lines them stay at zero, see tools/horizon.mjs. No rendering here.
import {horizon} from '#quartiers'
import {hill,replaces,FAR} from './monuments-liste.js'
const {x:X,z:Z,pas:P,nx:NX,nz:NZ,h}=horizon.relief
const H=new Float32Array(h.length);let sum=0;h.forEach((d,i)=>{sum=i%NX?sum+d:d;H[i]=sum/10})
const at=(i,j)=>H[j*NX+i]
// The same two triangles per square as the mesh, so that feet touch the ground.
export const relief=(x,z)=>Math.max(mountain(x,z),hill(x,z))
function mountain(x,z){
  const u=(x-X)/P,v=(z-Z)/P,i=Math.floor(u),j=Math.floor(v)
  if(i<0||j<0||i>NX-2||j>NZ-2)return 0
  const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1),f=u-i,g=v-j
  return f+g<1?a+(b-a)*f+(c-a)*g:d+(c-d)*(1-f)+(b-d)*(1-g)
}
export function mesh(){
  const pos=[],idx=[],seen=new Map(),v=(i,j)=>{const k=j*NX+i;if(!seen.has(k)){seen.set(k,pos.length/3);pos.push(X+i*P,at(i,j),Z+j*P)}return seen.get(k)}
  for(let j=0;j<NZ-1;j++)for(let i=0;i<NX-1;i++){
    const [a,b,c,d]=[at(i,j),at(i+1,j),at(i,j+1),at(i+1,j+1)]
    if(a||b||c)idx.push(v(i,j),v(i,j+1),v(i+1,j))
    if(b||c||d)idx.push(v(i+1,j),v(i,j+1),v(i+1,j+1))
  }
  return {pos,idx}
}
// One tree about every fifteen metres, always the same ones.
export const woods=[]
for(let z=Z;z<Z+(NZ-1)*P;z+=15.5)for(let x=X;x<X+(NX-1)*P;x+=15.5){
  const r=k=>{const s=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return s-Math.floor(s)}
  const px=x+r(1)*13,pz=z+r(2)*13,y=mountain(px,pz);if(y<1.5||r(5)<.06)continue
  woods.push({x:px,z:pz,y,h:9+r(3)*7,kind:r(4)<.1?1:0})
}
// Those with a distant shape of their own (monuments-view.js) are left out.
export const towers=horizon.tours.filter(([x,z])=>!FAR.includes(replaces(0,x,z)?.id)).map(([x,z,w,d,h,a])=>({x,z,w,d,h,a:a/100}))

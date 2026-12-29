// Shared by the map tools: the common frame every district is drawn in, and
// who owns what. See docs/quartiers.md.
import {readFileSync} from 'node:fs'
export const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)))
export const ville=read('ville/ville.json')

const [LAT,LON]=ville.origine,TURN=ville.rotation*Math.PI/180
const kx=111320*Math.cos(LAT*Math.PI/180),ky=111132,sin=Math.sin(TURN),cos=Math.cos(TURN)
export const project=(lat,lon)=>{const e=(lon-LON)*kx,n=(lat-LAT)*ky;return [e*cos-n*sin,-(e*sin+n*cos)]}
export const unproject=(x,z)=>{const e=x*cos-z*sin,n=-x*sin-z*cos;return [LAT+n/ky,LON+e/kx]}
export const dm=v=>Math.round(v*10)
export function flat(p){
  // First vertex absolute, then differences, in decimetres: compresses very well.
  const r=[];let a=0,b=0
  for(const [x,z] of p){const u=dm(x),v=dm(z);r.push(u-a,v-b);a=u;b=v}
  return r
}
export function unflat(l){const r=[];let x=0,z=0;for(let i=0;i<l.length;i+=2){x+=l[i];z+=l[i+1];r.push([x/10,z/10])}return r}
export const inside=(x,z,p)=>{
  let c=false
  for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c
  return c
}
export function toSegment(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1e-9
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l))
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
export const box=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const [x,z] of p){a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z)}return [a,b,c,d]}

// The city's own division, in a fixed order: the first sector wins a tie.
export function division(){
  return read('ville/decoupage.json').map(s=>({...s,rings:s.limites.map(l=>{const p=unflat(l);return {p,b:box(p)}})}))
}
const holds=(s,x,z)=>s.rings.some(({p,b})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&inside(x,z,p))
export const ownerIn=all=>(x,z)=>all.find(s=>holds(s,x,z))?.nom??''
// Distance to a group of sectors, 0 inside.
export const gapTo=mine=>(x,z,far=Infinity)=>{
  if(mine.some(s=>holds(s,x,z)))return 0
  let d=far
  for(const s of mine)for(const {p,b} of s.rings){
    if(Math.max(b[0]-x,x-b[2],b[1]-z,z-b[3])>d)continue
    for(let i=0,j=p.length-1;i<p.length;j=i++)d=Math.min(d,toSegment(x,z,p[j],p[i]))
  }
  return d
}

// Large things are cut into tiles, each shown up to its own distance. The
// graphics card then leaves out what is behind the camera, and never even
// receives what one has not been near.
import {Boxes} from './buildings.js'

export const TILE=300
export const tileKey=(x,z,size=TILE)=>Math.floor(x/size)+','+Math.floor(z/size)
// A mesh and how far it shows. Hidden until show() decides.
export function tile(mesh,reach){
  const g=mesh.geometry;let b
  if(mesh.isInstancedMesh){mesh.computeBoundingBox();b=mesh.boundingBox}else{g.computeBoundingBox();b=g.boundingBox}
  mesh.visible=false
  return {mesh,reach,x0:b.min.x,z0:b.min.z,x1:b.max.x,z1:b.max.z}
}
export function show(tiles,p){
  for(const t of tiles)t.mesh.visible=Math.hypot(Math.max(t.x0-p.x,0,p.x-t.x1),Math.max(t.z0-p.z,0,p.z-t.z1))<t.reach
}
// Boxes, sorted by tile.
export function scatter(boxes,size,make){
  const m=new Map()
  for(let i=0;i<boxes.m.length/16;i++){
    const k=tileKey(boxes.m[i*16+12],boxes.m[i*16+14],size);if(!m.has(k))m.set(k,new Boxes())
    const b=m.get(k);for(let j=0;j<16;j++)b.m.push(boxes.m[i*16+j]);for(let j=0;j<3;j++)b.c.push(boxes.c[i*3+j])
  }
  return [...m.values()].map(make)
}

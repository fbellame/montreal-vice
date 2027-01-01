// Shapes modelled in Blender (art/blender), unpacked before anything is drawn.
// Every file is gzip: a table of contents, then plain arrays.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bytes,picture} from '#art'

async function open(name){
  const raw=await new Response(new Blob([await bytes(name)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const head=new DataView(raw).getUint32(0,true)
  return {items:JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,head))),raw,at:4+head}
}
async function foliage(){
  const image=await picture('feuilles'),t=new T.Texture(image)
  t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=!!image;return t
}
const [leaves,...kits]=await Promise.all([foliage(),...['chars','arbres','gens','rue','metro'].map(open)])
const [chars,arbres,gens,rue,metro]=kits,K={chars,arbres,gens,rue,metro}
export {leaves}
// Landmarks come in one by one, as the player gets near: see monuments-view.js.
export async function fetchKit(name){K[name]??=await open(name);return K[name]}
export const releaseKit=name=>{delete K[name]}

const linear=Uint16Array.from({length:256},(_,i)=>{const v=i/255;return Math.round((v<=.04045?v/12.92:((v+.055)/1.055)**2.4)*65535)})
export const groups=(kit,name)=>Object.keys(K[kit].items[name])
export const poses=K.chars.items.pose
export function shape(kit,name,group){
  const {items,raw,at}=K[kit],e=items[name][group],g=new T.BufferGeometry(),p=new Int16Array(raw,at+e.p,e.n*3),c=new Uint8Array(raw,at+e.c,e.n*3)
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(p,v=>v/32767*e.s),3))
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(raw,at+e.q,e.n*3).slice(),3,true))
  g.setAttribute('color',new T.BufferAttribute(Uint16Array.from(c,v=>linear[v]),3,true))
  if('u' in e)g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(raw,at+e.u,e.n*2).slice(),2,true))
  g.setIndex(new T.BufferAttribute(new (e.n<65536?Uint16Array:Uint32Array)(raw,at+e.i,e.t*3).slice(),1))
  return g
}
// All of a model in one geometry. mark(group) gives each part an attribute of its own.
export function whole(kit,name,key,mark){
  const list=groups(kit,name).map(k=>{
    const g=shape(kit,name,k),v=[mark(k)].flat(),n=g.attributes.position.count
    g.setAttribute(key,new T.BufferAttribute(Uint8Array.from({length:n*v.length},(_,i)=>v[i%v.length]),v.length));return g
  })
  return list.length>1?mergeGeometries(list):list[0]
}

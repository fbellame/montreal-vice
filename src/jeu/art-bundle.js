// The files of art/ as the browser gets them.
import chars from './art/chars.bin?url'
import arbres from './art/arbres.bin?url'
import gens from './art/gens.bin?url'
import rue from './art/rue.bin?url'
import metro from './art/metro.bin?url'
import feuilles from './art/feuilles.webp?url'
const urls={chars,arbres,gens,rue,metro,feuilles}
for(const [f,url] of Object.entries(import.meta.glob('./art/monuments/*.bin',{query:'?url',import:'default',eager:true})))urls[f.slice(6,-4)]=url
export async function bytes(name){
  // The offline copy carries everything in the page itself.
  const inside=document.getElementById('art-'+name)
  if(inside)return Uint8Array.from(atob(inside.textContent),c=>c.charCodeAt(0))
  const r=await fetch(urls[name]);if(!r.ok)throw Error(name+' : '+r.status)
  return r.arrayBuffer()
}
export const picture=async name=>createImageBitmap(new Blob([await bytes(name)],{type:'image/webp'}),{imageOrientation:'flipY',premultiplyAlpha:'none'})

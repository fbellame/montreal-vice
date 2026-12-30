// Packs the player adds from a file made by `npm run pack`. They stay in this
// browser, are never sent anywhere, and load like any private pack.
const isMap=o=>!!o&&typeof o==='object'&&!Array.isArray(o)
const NO='Ce fichier n’est pas un pack du jeu'
export function read(text){
  let o;try{o=JSON.parse(text)}catch{throw Error(NO)}
  const m=o?.manifest
  if(!isMap(o)||o.format!=='montreal-vice-pack'||!isMap(m)||!/^[a-z0-9-]+$/.test(m.id))throw Error(NO)
  if(m.besoins&&!Array.isArray(m.besoins)||o.missions&&!Array.isArray(o.missions)||o.code&&typeof o.code!=='string'||['retouches','assets'].some(k=>o[k]&&!isMap(o[k])))throw Error('Ce pack est abîmé')
  return o
}
// What packs.js expects. index.js and view.js share one module, as they may
// share what they import.
export function entry({manifest,missions,retouches,assets,code}){
  let both
  const load=()=>both??=(async()=>{
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    try{return await import(/* @vite-ignore */url)}finally{URL.revokeObjectURL(url)}
  })()
  const half=k=>code?async()=>({default:(await load())[k]}):undefined
  return {dossier:manifest.id,prive:true,added:true,manifest,missions,retouches,assets:assets||{},code:half('index'),vue:half('view')}
}

function store(mode,act){
  return new Promise((ok,no)=>{
    const q=indexedDB.open('montreal-vice',1)
    q.onupgradeneeded=()=>q.result.createObjectStore('packs')
    q.onerror=()=>no(q.error)
    q.onsuccess=()=>{
      const db=q.result,t=db.transaction('packs',mode),r=act(t.objectStore('packs'))
      t.oncomplete=()=>{db.close();ok(r.result)};t.onabort=()=>{db.close();no(t.error)}
    }
  })
}
export async function added(){
  try{return (await store('readonly',s=>s.getAll())).map(entry)}catch(e){console.warn('Packs ajoutés illisibles :',e);return []}
}
export async function add(file){
  const o=read(await file.text())
  try{await store('readwrite',s=>s.put(o,o.manifest.id))}catch{throw Error('Ce navigateur refuse de garder le pack. Essaie hors navigation privée')}
  // Asks not to be cleared after a long absence; browsers may refuse.
  navigator.storage?.persist?.().catch(()=>{})
  return o.manifest
}
export const remove=id=>store('readwrite',s=>s.delete(id))

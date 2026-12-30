// Districts as the browser gets them: any folder in quartiers/ with a map is
// part of the city. Streets come with the game, the rest when one gets close.
import ville from '../../ville/ville.json'
import horizon from '../../ville/horizon.json'
import souterrain from '../../ville/metro.json'
const fiches=import.meta.glob('../../quartiers/*/pack.json',{eager:true,import:'default'})
const rues=import.meta.glob('../../quartiers/*/rues.json',{eager:true,import:'default'})
const retouches=import.meta.glob('../../quartiers/*/retouches.json',{eager:true,import:'default'})
const decors=import.meta.glob('../../quartiers/*/decor.json',{eager:true,query:'?url',import:'default'})
export {ville,horizon,souterrain}
export const sources=Object.keys(rues).sort().map(path=>{
  const at=file=>path.replace('rues.json',file),pack=fiches[at('pack.json')]
  return {pack,rues:rues[path],retouches:retouches[at('retouches.json')]||{},async decor(){
    // The offline copy carries everything in the page itself.
    const inside=document.getElementById('decor-'+pack.id)
    if(inside){
      const bytes=Uint8Array.from(atob(inside.textContent),c=>c.charCodeAt(0))
      return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
    }
    const r=await fetch(decors[at('decor.json')]);if(!r.ok)throw Error(pack.id+' : '+r.status)
    return r.json()
  }}
})

// Packs: any folder in packs/, and districts that bring more than a map. Code is
// imported one pack at a time, so that a broken one does not take the rest down.
import prives from 'virtual:packs-prives'
import {added} from './mine.js'
const all={
  manifest:import.meta.glob(['../../packs/*/pack.json','../../quartiers/*/pack.json'],{eager:true,import:'default'}),
  missions:import.meta.glob(['../../packs/*/missions.json','../../quartiers/*/missions.json'],{eager:true,import:'default'}),
  retouches:import.meta.glob('../../packs/*/retouches.json',{eager:true,import:'default'}),
  code:import.meta.glob(['../../packs/*/index.js','../../quartiers/*/index.js']),
  files:import.meta.glob(['../../packs/*/assets/**','../../quartiers/*/assets/**'],{eager:true,query:'?url',import:'default'}),
  vue:import.meta.glob(['../../packs/*/view.js','../../quartiers/*/view.js'])
}
export const packs=[...Object.keys(all.manifest).sort().map(path=>{
  const at=(kind,file)=>all[kind][path.replace('pack.json',file)]
  const own=path.replace('pack.json','assets/'),assets=Object.fromEntries(Object.entries(all.files).filter(([f])=>f.startsWith(own)).map(([f,url])=>[f.slice(own.length),url]))
  return {assets,dossier:path.split('/').at(-2),quartier:path.includes('/quartiers/'),manifest:all.manifest[path],missions:at('missions','missions.json'),retouches:at('retouches','retouches.json'),code:at('code','index.js'),vue:at('vue','view.js')}
}).filter(p=>!p.quartier||p.missions||p.code||p.vue),...prives,...await added()]

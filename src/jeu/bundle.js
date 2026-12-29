// Districts as the browser gets them: any folder in quartiers/ with a map is
// part of the city. Streets come with the game, the rest when one gets close.
import ville from '../../ville/ville.json'
const packs=import.meta.glob('../../quartiers/*/pack.json',{eager:true,import:'default'})
const rues=import.meta.glob('../../quartiers/*/rues.json',{eager:true,import:'default'})
const retouches=import.meta.glob('../../quartiers/*/retouches.json',{eager:true,import:'default'})
const decors=import.meta.glob('../../quartiers/*/decor.json',{eager:true,query:'?url',import:'default'})
export {ville}
export const sources=Object.keys(rues).sort().map(path=>{
  const at=file=>path.replace('rues.json',file),pack=packs[at('pack.json')]
  return {pack,rues:rues[path],retouches:retouches[at('retouches.json')]||{},async decor(){
    // The offline copy carries everything in the page itself.
    const inside=document.getElementById('decor-'+pack.id)
    if(inside)return JSON.parse(inside.textContent)
    const r=await fetch(decors[at('decor.json')]);if(!r.ok)throw Error(pack.id+' : '+r.status)
    return r.json()
  }}
})

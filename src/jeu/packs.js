// The packs that take part in this game: which ones, in what order, and what
// happens when one breaks. See docs/packs.md.
import {packs as found} from '#quartiers'

export const API=1
// Packs left out, with the reason: shown in the settings.
export const refused=[]
const OFF='montreal-vice:packs',browser=typeof document!=='undefined'
export const off=new Set()
if(browser)try{for(const id of JSON.parse(localStorage.getItem(OFF))||[])off.add(id)}catch{}
export function turn(id,on){on?off.delete(id):off.add(id);try{localStorage.setItem(OFF,JSON.stringify([...off]))}catch{}}

let say=()=>{}
export const onFail=f=>{say=f}
// A pack that throws is out until the next start; the game and the others go on.
export function fail(p,e){
  if(p.failed)return
  p.failed=true;const why=e?.message||String(e)
  refused.push({id:p.id,nom:p.nom,why});console.error('Pack '+p.id+' désactivé :',e);say(p,why)
}
export function guard(p,f,...args){if(!p.failed)try{return f(...args)}catch(e){fail(p,e)}}

const known=new Map(),list=[]
for(const {dossier,manifest:m={},...rest} of found){
  const p={id:dossier,nom:m.nom||dossier,manifest:m,needs:m.besoins||[],...rest}
  const no=why=>refused.push({id:p.id,nom:p.nom,why})
  if(m.id!==dossier)no('pack.json doit porter l’id « '+dossier+' »')
  else if(known.has(p.id))no('un autre pack porte le même id')
  else if((m.api??1)>API)no('demande l’API '+m.api+', le jeu offre la '+API)
  else if(off.has(p.id))no('coupé')
  else known.set(p.id,p)
}
// Needed packs first, then the base story, then by name: the same order everywhere.
function visit(p,trail=[]){
  if(list.includes(p))return true
  if(trail.includes(p))return false
  for(const id of p.needs)if(!known.has(id)||!visit(known.get(id),[...trail,p])){
    if(known.delete(p.id))refused.push({id:p.id,nom:p.nom,why:'il lui faut le pack « '+id+' »'})
    return false
  }
  list.push(p);return true
}
for(const p of [...known.values()].sort((a,b)=>(b.id==='base')-(a.id==='base')||(a.id<b.id?-1:1)))visit(p)
for(const p of list)if(p.code)try{p.hooks=(await p.code()).default||{}}catch(e){fail(p,e)}
for(const p of list){const id=p.needs.find(id=>known.get(id).failed);if(id)fail(p,Error('le pack « '+id+' », dont il a besoin, est en panne'))}

export const packs=list.filter(p=>!p.failed)
// Built into this copy of the game, as opposed to added in this browser.
export const prive=packs.some(p=>p.prive&&!p.added)
export const mine=found.filter(p=>p.added).map(p=>({id:p.dossier,nom:p.manifest.nom||p.dossier}))
// Corrections to buildings, over those of the districts.
export const retouches=Object.assign({},...packs.map(p=>p.retouches))

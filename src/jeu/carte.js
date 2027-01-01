// The map as a place to choose from: what one can head for, one at a time.
import {dist,missions,treasures} from './game.js'
import {metres} from './gps.js'

const plural=(n,one,many)=>n+' '+(n>1?many:one)
// What the arrows go through, most useful first. `picked` is a point touched on the map.
export function stops(g,picked=null){
  const j=g.jobs,p=g.player,away=o=>metres(dist(o,p))
  if(j.active)return [{kind:'active',id:j.active.id,who:j.active.contact,look:j.active.look,title:j.active.name,sub:j.text,place:j.target}]
  if(j.taxi)return [{kind:'fare',id:'taxi',who:'Taxi',title:j.taxi.rider?'Dépose le client':'Va chercher le client',sub:(j.taxi.rider?j.taxi.to:j.taxi.from)?.name||'',place:j.target}]
  const mission=m=>{const again=j.done.includes(m.id);return {kind:'mission',id:m.id,mission:m,who:m.contact,look:m.look,title:m.name,sub:away(m.place)+' · '+m.place.name,pay:again?Math.round(m.pay*.4):m.pay,again,place:m.place}}
  const list=[],own=picked||(g.destination&&!g.destination.mission?g.destination:null)
  if(own)list.push({kind:'point',id:'point',who:'Ton point',title:own.name||'Ruelle',sub:away(own),place:own})
  list.push(...j.todo(p).map(mission))
  list.push({kind:'home',id:'home',who:'Ta planque',title:g.home.name,sub:away(g.home)+' · repos, santé, char et bagels refaits',place:g.home})
  list.push({kind:'visit',id:'visit',who:'À pied',title:'Visiter les monuments',sub:'Six lieux où entrer, l’un après l’autre. Tu reviens ensuite où tu étais.'})
  list.push({kind:'taxi',id:'taxi',who:'Quand tu veux',title:'Taxi',sub:'Va chercher un client, dépose-le à temps. Chaque course de suite paie plus.'})
  list.push(...j.available.filter(m=>j.done.includes(m.id)).sort((a,b)=>dist(a.place,p)-dist(b.place,p)).map(mission))
  const shut=j.all.filter(m=>!j.open(m))
  if(shut.length){
    const first=shut.flatMap(m=>m.needs).map(id=>missions.find(o=>o.id===id)).find(o=>o&&j.open(o)&&!j.done.includes(o.id))
    list.push({kind:'locked',id:'locked',who:'Bientôt',title:plural(shut.length,'mission à débloquer','missions à débloquer'),sub:first?'Commence par « '+first.name+' »':'Il manque un pack'})
  }
  list.push({kind:'gold',id:'gold',who:'Dans les ruelles',title:g.found.size+' bagels dorés sur '+treasures.length,sub:'Dix par quartier. Le radar les montre de près.'})
  return list
}

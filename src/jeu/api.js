// What a pack's index.js is given: city() furnishes the streets each time its
// district loads, game() sets up rules, places and actions for one game.
// Packs import nothing from src/, so the engine can change behind this file.
import * as city from './city.js'
import {level,passes} from './levels.js'
import {packs,guard,fail} from './packs.js'
import {place as locate} from './missions.js'

const {trees,lamps,poles,posts,walls,bixi,roads,corner,nearestRoad,route,indoors,dist,within,along,generator,quartierAt,beyond,onArrival,LIMIT}=city
const seedOf=id=>[...id].reduce((s,c)=>Math.imul(s,31)+c.charCodeAt(0)|0,7)
// Reading the city, for both hooks and for view.js.
export const reading=p=>({
  corner,nearestRoad,route,indoors,level,dist,within,along,generator,quartierAt,
  // The address of a file in the pack's assets/ folder.
  asset(f){const url=p.assets?.[f];if(!url)throw Error('fichier absent de assets/ : '+f);return url},
  place:l=>locate(l),random:generator(seedOf(p.id)),
  ...(p.manifest.instable?{engine:{city,passes}}:{})
})

// ——— City. Everything added carries its district and leaves with it.
const kerbside=new Map() // pack → {spaces, tests}
export const spaces=()=>[...kerbside.values()].filter(k=>!k.pack.failed).flatMap(k=>k.spaces)
export const noParking=(x,z)=>[...kerbside.values()].some(k=>!k.pack.failed&&k.tests.some(t=>t(x,z)))
const PAD=1.6,KINDS={trees,lamps,poles}
const finite=(what,...v)=>{if(!v.every(Number.isFinite))throw Error(what+' : position ou mesure invalide')}
function furnishing(p,q,undo){
  const own={pack:p,spaces:[],tests:[]};kerbside.set(p,own);undo.push(()=>kerbside.delete(p))
  const put=(list,o)=>{list.push(o);undo.push(()=>list.splice(list.indexOf(o),1));return o}
  const post=(x,z,r,kind,extra)=>{const o=city.post(x,z,r,kind,{q,pack:p.id,...extra});undo.push(()=>posts.remove(e=>e===o,x,z));return o}
  const wall=(a,b,{height=4,opaque=false}={})=>{
    finite('mur',a.x,a.z,b.x,b.z,height);const l=dist(a,b);if(l<.05)return
    const w={q,pack:p.id,x:a.x,z:a.z,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,l,thin:true,lo:-1,hi:height,opaque}
    walls.add(w,Math.min(a.x,b.x)-PAD,Math.min(a.z,b.z)-PAD,Math.max(a.x,b.x)+PAD,Math.max(a.z,b.z)+PAD)
    undo.push(()=>{for(const [k,c] of walls.cells)if(c.includes(w))walls.cells.set(k,c.filter(e=>e!==w))})
  }
  return {
    ...reading(p),post(x,z,r=.1,kind='sign'){finite('poteau',x,z,r);return post(x,z,r,kind)},wall,
    // A wall along a line of points.
    walls(line,options){for(let i=1;i<line.length;i++)wall(line[i-1],line[i],options)},
    // kind: 0 leafy, 1 conifer, 2 small and flowering. girth in centimetres.
    tree({x,z,h=7,girth=h*2.1,kind=0,...look}){finite('arbre',x,z,h,girth);post(x,z,Math.max(.13,girth/200),'tree');return put(trees,{...look,q,x,z,h,girth,kind})},
    lamp({x,z,a=0,...look}){finite('lampadaire',x,z,a);return put(lamps,Object.assign(post(x,z,.14,'lamp'),{a,...look}))},
    treesNear:(x,z,r)=>trees.filter(t=>Math.hypot(t.x-x,t.z-z)<r),
    // Take away what the district planted: clear('trees',(x,z)=>…)
    clear(what,test){
      const list=KINDS[what];if(!list)throw Error('clear : trees, lamps ou poles')
      const out=list.filter(o=>o.q===q&&test(o.x,o.z)),kind=what==='trees'?'tree':'lamp',held=[]
      for(const o of out)for(const e of new Set(posts.near(o.x,o.z,1)))if(e.kind===kind&&e.x===o.x&&e.z===o.z){held.push(e);posts.remove(c=>c===e,e.x,e.z)}
      city.prune(list,o=>out.includes(o))
      undo.push(()=>{list.push(...out);for(const e of held)posts.add(e,e.x-PAD,e.z-PAD,e.x+PAD,e.z+PAD)})
      return out.length
    },
    // Parked cars: {x,z,a,style,color,rank}; the lowest ranks are the first taken.
    parking(list){for(const s of list){finite('stationnement',s.x,s.z,s.a);own.spaces.push({rank:0,style:1,color:0xb8bcc0,...s})}},
    noParking(test){own.tests.push(test)},
    // Move the BIXI station standing near a point, and say how many docks it has.
    station(near,to){
      const b=bixi.find(b=>dist(b,near)<4||dist(b,to)<.1);if(!b)throw Error('aucune station BIXI à cet endroit')
      const was={...b};Object.assign(b,to,{bikes:null});undo.push(()=>Object.assign(b,was))
    }
  }
}
for(const p of packs){
  p.quartierDe=null
  const zone=p.manifest.zone
  if(!zone&&p.quartier)p.quartierDe=city.quartiers.find(q=>q.id===p.id)||null
  if(zone)try{const o=locate(zone.lieu);if(beyond(o.x,o.z)>LIMIT)throw Error('son quartier n’est pas installé');p.quartierDe=quartierAt(o)}catch(e){fail(p,e);continue}
  if(!p.hooks?.city)continue
  if(!p.quartierDe){fail(p,Error('pack.json : il manque « zone », qui dit dans quel quartier agir'));continue}
  onArrival(q=>{
    if(q!==p.quartierDe||p.failed)return
    // All of it or nothing: a pack that throws leaves the streets as they were.
    const undo=[]
    try{p.hooks.city(furnishing(p,q,undo))}catch(e){while(undo.length)undo.pop()();fail(p,e);return}
    for(const r of roads)if(r.q===q)r.slots=null
  })
}

// ——— Game
const PIN='#b98cff'
export function attach(game){
  game.places=[];game.actions=[];game.pins=[];game.listeners=[]
  for(const p of packs)if(p.hooks?.game)guard(p,p.hooks.game,rules(p,game))
}
function rules(p,game){
  const mine=(list,o)=>{list.push(Object.assign(o,{pack:p}));return o}
  return {
    ...reading(p),
    get player(){const {x,z,a,speed}=game.player;return {x,z,a,speed,onFoot:!game.car,interior:game.place?.id||null}},
    get hour(){return game.hour},get season(){return game.season},get heat(){return game.heat},
    message:(text,kind)=>game.message(text,kind),
    pay(n){finite('pay',n);game.cash=Math.max(0,game.cash+Math.round(n))},
    wanted:n=>game.wanted(n),bagels(n){finite('bagels',n);game.ammo=Math.max(0,game.ammo+Math.round(n))},
    // A room of its own: doors in the city, walls and rooms inside.
    // {id,name,doors:[{out,in,enter,leave}],push(p),room(x,z),welcome,dry:[x0,z0,x1,z1]}
    interior(o){
      if(!o.id||!o.doors?.length||!o.push)throw Error('interior : il faut id, doors et push')
      return mine(game.places,{name:p.nom,...o,id:p.id+'/'+o.id})
    },
    // Something to do on E: {at,radius,label,run,test}
    action(o){if(!o.at||!o.label||!o.run)throw Error('action : il faut at, label et run');return mine(game.actions,{radius:2.5,...o})},
    pin(o){finite('pin',o.x,o.z);return mine(game.pins,{color:PIN,label:'•',...o})},
    // tick(dt), mission({id,won}), interior(id|null), quartier(id)
    on(name,run){mine(game.listeners,{name,run})},
    // A kind of step for missions.json: {begin,update,target,text,end}, each
    // given the step as written and {data,done(),fail(why)}.
    step(name,def){
      const id=p.id+'/'+name;if(!def.update)throw Error('step : il faut update')
      const at=job=>job.pocket?.of===job.current?job.pocket:job.pocket={of:job.current,data:{},done(){this.over=true},fail(why){this.lost=why||'Raté.'}}
      const call=(f,s,job,...a)=>{const c=at(job),v=guard(p,()=>def[f]?.(s.data,...a,c));if(p.failed){if(job.active)job.finish(false,'Le pack « '+p.nom+' » est tombé en panne.');return}return v}
      const settle=(c,job)=>{if(c.lost)job.finish(false,c.lost);else if(c.over)job.advance()}
      game.jobs.kinds[id]={pack:p,
        begin:(s,job)=>{call('begin',s,job)},update:(s,dt,job)=>{call('update',s,job,dt);if(job.active)settle(at(job),job)},
        target:(s,job)=>p.failed?null:guard(p,()=>def.target?.(s.data,at(job)))||s.at,text:(s,job)=>p.failed?s.text:guard(p,()=>def.text?.(s.data,at(job)))??s.text,
        end:(s,job)=>{if(!p.failed)guard(p,()=>def.end?.(s.data,at(job)))}
      }
    },
    // Kept with the player's progress: plain values only.
    save:{get:k=>game.memory[p.id]?.[k],set(k,v){(game.memory[p.id]??={})[k]=JSON.parse(JSON.stringify(v))}},
    ...(p.manifest.instable?{engine:{city,passes,game}}:{})
  }
}

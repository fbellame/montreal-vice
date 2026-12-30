// Open data behind the maps, downloaded once and kept in .cache/ (not in git).
import {existsSync,mkdirSync,readFileSync,writeFileSync,createWriteStream,renameSync} from 'node:fs'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {createInterface} from 'node:readline'
import {createReadStream} from 'node:fs'
import {createGunzip} from 'node:zlib'

const CACHE=new URL('../.cache/',import.meta.url)
const AGENT={'user-agent':'montreal-vice-map/1.0'}
const CITY='https://donnees.montreal.ca/dataset/'
const TREES=CITY+'b89fd27d-4b49-461b-8e54-fa2b34a628c4/resource/64e28fe6-ef37-437a-972d-d1d3f1f7d891/download/arbres-publics.csv'
const OUTREMONT=CITY+'b89fd27d-4b49-461b-8e54-fa2b34a628c4/resource/05f06958-fa34-4c74-be23-2573074bfd6e/download/inventaire-arbre-outremont_2026-07-17.csv'
const SECTORS=CITY+'f38c91a1-e33f-4475-a112-3b84b1c60c1e/resource/a80e611f-5336-4306-ba2a-fd657f0f00fa/download/quartierreferencehabitation.geojson'
// Mirrors keep the same history: a date gives the same map from any of them.
const SERVERS=['overpass-api.de','overpass.kumi.systems','overpass.private.coffee']
const pause=ms=>new Promise(r=>setTimeout(r,ms))

async function download(url,name){
  const file=new URL(name,CACHE)
  if(!existsSync(file)){
    console.log('téléchargement :',name)
    mkdirSync(CACHE,{recursive:true})
    const r=await fetch(url,{headers:AGENT});if(!r.ok)throw Error(url+' : '+r.status)
    const part=new URL(name+'.part',CACHE)
    await pipeline(Readable.fromWeb(r.body),createWriteStream(part));renameSync(part,file)
  }
  return file
}
export const sectors=async()=>JSON.parse(readFileSync(await download(SECTORS,'secteurs.geojson'))).features

// OpenStreetMap as it stood on the given date, by tiles: the public server
// refuses large requests, and a tile fetched once also serves the neighbours.
const STEP=.02
const WANTED=['way[building]','relation[building]','way[highway]','node[highway~"^(traffic_signals|bus_stop)$"]','way[leisure]','relation[leisure]','way[landuse]','relation[landuse]','way[natural~"^(water|wood)$"]','relation[natural~"^(water|wood)$"]','node[shop]','node[amenity]','way[amenity]','relation[amenity]','way[railway=rail]']
export async function osm(tileWanted,[south,west,north,east],date){
  const found=new Map(),tiles=[],dir=new URL('osm-'+date.slice(0,10)+'/',CACHE);mkdirSync(dir,{recursive:true})
  for(let i=Math.floor(south/STEP);i*STEP<north;i++)for(let j=Math.floor(west/STEP);j*STEP<east;j++){
    const box=[i*STEP,j*STEP,(i+1)*STEP,(j+1)*STEP].map(v=>Number(v.toFixed(2)))
    if(tileWanted(box))tiles.push({box,file:new URL(i+'_'+j+'.json',dir)})
  }
  const missing=tiles.filter(t=>!existsSync(t.file))
  for(const [k,{box,file}] of missing.entries()){
    const data='[out:json][timeout:80][date:"'+date+'"];('+WANTED.map(q=>q+'('+box.join()+');').join('')+');out body geom;'
    for(let tries=0;;tries++){
      let why
      try{
        const r=await fetch('https://'+SERVERS[tries%SERVERS.length]+'/api/interpreter',{method:'POST',headers:{...AGENT,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data}),signal:AbortSignal.timeout(100000)}),text=await r.text()
        const answer=r.ok&&text.startsWith('{')?JSON.parse(text):null
        // An overloaded server answers with a remark and a truncated list.
        if(answer&&!answer.remark&&answer.elements.length&&answer.osm3s.timestamp_osm_base>=date){writeFileSync(file,text);console.log('OSM',k+1+'/'+missing.length,answer.elements.length);break}
        why=answer?.remark||(answer?'réponse vide ou trop ancienne':r.status)
      }catch(e){why=e.message}
      if(tries===8)throw Error('OpenStreetMap ne répond pas ('+why+'). Relance la commande : les tuiles déjà reçues sont gardées.')
      await pause(1500*(tries+1))
    }
    await pause(1000)
  }
  for(const {file} of tiles)for(const e of JSON.parse(readFileSync(file)).elements)found.set(e.type+e.id,e)
  // The same order whatever the tiles, so that two people get the same files.
  return [...found.values()].sort((a,b)=>a.type<b.type?-1:a.type>b.type?1:a.id-b.id)
}

async function ask(name,data){
  const file=new URL(name,CACHE)
  if(!existsSync(file))for(let tries=0;;tries++){
    try{
      const r=await fetch('https://'+SERVERS[tries%SERVERS.length]+'/api/interpreter',{method:'POST',headers:{...AGENT,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data}),signal:AbortSignal.timeout(100000)}),text=await r.text()
      const answer=r.ok&&text.startsWith('{')?JSON.parse(text):null;if(!answer||answer.remark||!answer.elements.length)throw Error(answer?.remark||r.status)
      mkdirSync(CACHE,{recursive:true});writeFileSync(file,text);break
    }catch(e){if(tries===8)throw e}
    await pause(1500*(tries+1))
  }
  return JSON.parse(readFileSync(file)).elements
}
// Limits of former towns around the island, by their OpenStreetMap relation.
export const towns=(ids,date)=>ask('villes-'+ids.join('-')+'-'+date.slice(0,10)+'.json','[out:json][timeout:90][date:"'+date+'"];relation(id:'+ids.join()+');out geom;')

// Metro tracks, stops and entrances of the whole network, in one request.
export const subway=date=>ask('reseau-'+date.slice(0,10)+'.json','[out:json][timeout:90][date:"'+date+'"];('+['way[railway=subway]','node[railway=subway_entrance]','nwr[station=subway]','node[railway=stop]'].map(q=>q+'(45.44,-73.76,45.62,-73.49);').join('')+');out body geom;')

// Building outlines seen from the air by Microsoft (ODbL), for towns that
// OpenStreetMap has hardly drawn: lists of [longitude, latitude].
const OUTLINES='https://minedbuildings.z5.web.core.windows.net/global-buildings/2026-02-03/global-buildings.geojsonl/RegionName=Canada/quadkey=030230333/part-00179-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz'
export async function outlines([south,west,north,east]){
  const file=await download(OUTLINES,'empreintes-microsoft-2026-02-03.gz'),list=[]
  for await(const line of createInterface({input:createReadStream(file).pipe(createGunzip())})){
    if(!line)continue
    const p=JSON.parse(line).geometry.coordinates[0],[lon,lat]=p[0]
    if(lat>south&&lat<north&&lon>west&&lon<east)list.push(p)
  }
  return list
}

// From the province's own grid (NAD83, MTM zone 8), in metres, to degrees.
export function degrees(x,y){
  const a=6378137,f=1/298.257222101,e=f*(2-f),p=e/(1-e),q=(1-Math.sqrt(1-e))/(1+Math.sqrt(1-e))
  const m=y/.9999/(a*(1-e/4-3*e*e/64-5*e**3/256))
  const u=m+(1.5*q-27*q**3/32)*Math.sin(2*m)+(21*q*q/16-55*q**4/32)*Math.sin(4*m)+151*q**3/96*Math.sin(6*m)
  const s=Math.sin(u),c=Math.cos(u),t=(s/c)**2,k=p*c*c,n=a/Math.sqrt(1-e*s*s),r=a*(1-e)/(1-e*s*s)**1.5,d=(x-304800)/(n*.9999)
  const lat=u-n*s/c/r*(d*d/2-(5+3*t+10*k-4*k*k-9*p)*d**4/24),lon=(d-(1+2*t+k)*d**3/6)/c
  return [lat*180/Math.PI,-73.5+lon*180/Math.PI]
}

// Public trees: [latitude, longitude, trunk diameter, Latin name].
export async function trees([south,west,north,east]){
  const list=[]
  for(const file of [await download(TREES,'arbres.csv'),await download(OUTREMONT,'arbres-outremont.csv')]){
    let head=null
    for await(const line of createInterface({input:createReadStream(file,file.pathname.includes('outremont')?'latin1':'utf8')})){
      const cells=split(line)
      if(!head){head=cells.map(c=>c.replace('\ufeff','').toLowerCase());continue}
      // Outremont keeps its own list: decimal commas, capitals, and most often no degrees.
      const get=k=>cells[head.indexOf(k)]||'',number=k=>Number(get(k).replace(',','.'))
      let lat=number('latitude'),lon=number('longitude');if(!lat&&number('coord_x'))[lat,lon]=degrees(number('coord_x'),number('coord_y'))
      const latin=get('essence_latin');if(lat>south&&lat<north&&lon>west&&lon<east)list.push([lat,lon,number('dhp')||0,latin.charAt(0)+latin.slice(1).toLowerCase()])
    }
    if(!['latitude','longitude','dhp'].every(k=>head.includes(k)))throw Error('Colonnes inattendues : '+head)
  }
  return list
}
function split(line){
  const r=[];let s='',quoted=false
  for(const c of line)if(c==='"')quoted=!quoted;else if(c===','&&!quoted){r.push(s);s=''}else s+=c
  r.push(s);return r
}

// Districts and packs read from disk: tests and tools. The browser uses bundle.js.
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {basename,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=new URL('../../',import.meta.url),read=path=>JSON.parse(readFileSync(new URL(path,root)))
export const ville=read('ville/ville.json'),horizon=read('ville/horizon.json'),souterrain=read('ville/metro.json')
const skip=(process.env.SANS||'').split(',')
export const sources=readdirSync(new URL('quartiers/',root)).sort().filter(id=>!skip.includes(id)&&existsSync(new URL('quartiers/'+id+'/rues.json',root))).map(id=>({
  pack:read('quartiers/'+id+'/pack.json'),rues:read('quartiers/'+id+'/rues.json'),retouches:read('quartiers/'+id+'/retouches.json'),
  decor:()=>read('quartiers/'+id+'/decor.json')
}))
// PACKS=folder,folder adds packs from elsewhere: private ones, or test cases.
const folders=dir=>readdirSync(new URL(dir,root),{withFileTypes:true}).filter(e=>e.isDirectory()&&!skip.includes(e.name)).map(e=>fileURLToPath(new URL(dir+e.name,root)))
const load=(dir,extra)=>{
  const at=f=>resolve(dir,f),json=f=>existsSync(at(f))?JSON.parse(readFileSync(at(f))):undefined,code=f=>existsSync(at(f))?()=>import(pathToFileURL(at(f)).href):undefined
  const files=existsSync(at('assets'))?readdirSync(at('assets'),{recursive:true}):[]
  return {assets:Object.fromEntries(files.map(f=>[f,pathToFileURL(at('assets/'+f)).href])),dossier:basename(dir),manifest:json('pack.json'),missions:json('missions.json'),code:code('index.js'),...extra(json)}
}
export const packs=[
  ...folders('packs/').map(d=>load(d,json=>({retouches:json('retouches.json')}))),
  ...folders('quartiers/').map(d=>load(d,()=>({quartier:true}))).filter(p=>p.missions||p.code),
  ...(process.env.PACKS||'').split(',').filter(Boolean).map(d=>load(resolve(d),json=>({prive:true,retouches:json('retouches.json')})))
]

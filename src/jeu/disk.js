// Districts read from disk: tests and tools. The browser uses bundle.js.
import {existsSync,readFileSync,readdirSync} from 'node:fs'
const root=new URL('../../',import.meta.url),read=path=>JSON.parse(readFileSync(new URL(path,root)))
export const ville=read('ville/ville.json')
const skip=(process.env.SANS||'').split(',')
export const sources=readdirSync(new URL('quartiers/',root)).sort().filter(id=>!skip.includes(id)&&existsSync(new URL('quartiers/'+id+'/rues.json',root))).map(id=>({
  pack:read('quartiers/'+id+'/pack.json'),rues:read('quartiers/'+id+'/rues.json'),retouches:read('quartiers/'+id+'/retouches.json'),
  decor:()=>read('quartiers/'+id+'/decor.json')
}))

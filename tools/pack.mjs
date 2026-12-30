// Turn the folder of a private pack into one file, for « Ajouter mon pack » on
// the title screen, on a computer or a phone.
//   npm run pack -- ../mes-packs/chez-moi      writes prive/chez-moi.json
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {extname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
const TYPES={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.m4a':'audio/mp4','.glb':'model/gltf-binary','.json':'application/json','.txt':'text/plain'}
export async function pack(folder){
  const dir=resolve(folder),at=f=>join(dir,f),json=f=>existsSync(at(f))?JSON.parse(readFileSync(at(f),'utf8')):undefined
  const manifest=json('pack.json');if(!manifest)throw Error('Aucun pack.json dans '+dir)
  const halves=[['index','index.js'],['view','view.js']].filter(h=>existsSync(at(h[1])))
  let code
  if(halves.length){
    const ID='\0virtual:pack',out=await build({configFile:false,root:dir,publicDir:false,logLevel:'error',
      plugins:[{name:'pack',enforce:'pre',resolveId:id=>id.endsWith('virtual:pack')?ID:null,load:id=>id===ID?halves.map(([k,f])=>'export {default as '+k+'} from '+JSON.stringify(at(f))).join('\n'):null}],
      build:{write:false,lib:{entry:'virtual:pack',formats:['es'],fileName:'pack'},rolldownOptions:{output:{codeSplitting:false}}}})
    code=[out].flat()[0].output.find(o=>o.type==='chunk').code
  }
  const files=existsSync(at('assets'))?readdirSync(at('assets'),{recursive:true,withFileTypes:true}).filter(e=>e.isFile()&&!e.name.startsWith('.')).map(e=>join(e.parentPath,e.name)):[]
  const assets=Object.fromEntries(files.map(f=>[f.slice(at('assets').length+1).replaceAll('\\','/'),'data:'+(TYPES[extname(f).toLowerCase()]||'application/octet-stream')+';base64,'+readFileSync(f,'base64')]))
  return {format:'montreal-vice-pack',manifest,missions:json('missions.json'),retouches:json('retouches.json'),assets,code}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(!process.argv[2]){console.error('Quel dossier ? npm run pack -- ../mes-packs/chez-moi');process.exit(1)}
  const o=await pack(process.argv[2]),file=resolve(fileURLToPath(new URL('../prive',import.meta.url)),o.manifest.id+'.json')
  mkdirSync(resolve(file,'..'),{recursive:true});writeFileSync(file,JSON.stringify(o));console.log('Créé : '+file)
}

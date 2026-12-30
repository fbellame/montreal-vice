// Start a pack from a working example.
//   npm run nouveau -- <id> [mission|decor|interieur|facade|gameplay]
import {cpSync,existsSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const root=new URL('..',import.meta.url).pathname,types=readdirSync(join(root,'modeles')).filter(t=>!t.startsWith('.')),[id,type='mission']=process.argv.slice(2)
const stop=why=>{console.error(why);process.exit(1)}
if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id||''))stop('Usage : npm run nouveau -- cafe-duluth '+types.join('|'))
if(!types.includes(type))stop('Modèle inconnu : '+type+'. Choix : '+types.join(', '))
const dir=join(process.env.DANS||join(root,'packs'),id) // DANS: elsewhere, for a private pack
if(existsSync(dir)||existsSync(join(root,'quartiers',id)))stop('« '+id+' » existe déjà')
cpSync(join(root,'modeles',type),dir,{recursive:true})
for(const f of readdirSync(dir).filter(f=>!f.startsWith('.'))){const p=join(dir,f);writeFileSync(p,readFileSync(p,'utf8').replaceAll('mon-pack',id))}
console.log('Créé : packs/'+id+'/\n1. Remplis « auteurs » dans pack.json : ton pseudo GitHub, et ton modèle (choix dans tools/regles.json).\n2. Change l’exemple pour en faire ton idée. Lieux : npm run lieux -- "Rue A" "Rue B"\n3. npm run check -- '+id+'\n4. npm run image -- '+id)

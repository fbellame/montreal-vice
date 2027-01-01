import {defineConfig} from 'vite'
import {existsSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {basename,join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'

// Private packs, listed in packs.local.json, are served by `npm run dev` and
// built by `npm run build:prive`. `npm run build` never sees them: that is what
// goes online.
const ID='virtual:packs-prives'
function prives(on){
  const folders=on&&existsSync('packs.local.json')?JSON.parse(readFileSync('packs.local.json','utf8')).packs.map(d=>resolve(d)):[]
  for(const d of folders)if(!existsSync(join(d,'pack.json')))throw Error('packs.local.json : aucun pack.json dans '+d)
  return {folders,plugin:{
    name:'packs-prives',
    resolveId:id=>id===ID?'\0'+ID:null,
    load(id){
      if(id!=='\0'+ID)return
      const head=[]
      const list=folders.map((d,n)=>{
        const at=f=>JSON.stringify(join(d,f)),has=f=>existsSync(join(d,f)),json=f=>has(f)?readFileSync(join(d,f),'utf8'):'undefined'
        const files=has('assets')?readdirSync(join(d,'assets'),{recursive:true,withFileTypes:true}).filter(e=>e.isFile()&&!e.name.startsWith('.')).map(e=>join(e.parentPath,e.name).slice(join(d,'assets').length+1)):[]
        files.forEach((f,i)=>head.push('import a'+n+'_'+i+' from '+JSON.stringify(join(d,'assets',f)+'?url')))
        return '{dossier:'+JSON.stringify(basename(d))+',prive:true,manifest:'+json('pack.json')+',missions:'+json('missions.json')+',retouches:'+json('retouches.json')+
          ',code:'+(has('index.js')?'()=>import('+at('index.js')+')':'undefined')+',vue:'+(has('view.js')?'()=>import('+at('view.js')+')':'undefined')+
          ',assets:{'+files.map((f,i)=>JSON.stringify(f)+':a'+n+'_'+i).join(',')+'}}'
      })
      return head.join('\n')+'\nexport default ['+list.join(',\n')+']'
    }
  }}
}
// Every browser that runs the game reads woff2: leave the older copies out.
const fonts={name:'woff2-only',enforce:'pre',transform:(code,id)=>/@fontsource.*\.css/.test(id)?{code:code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g,''),map:null}:null}
// Besides the site, dist/ gets montreal-vice.html: everything in one file, to
// be opened with a double click and played offline.
const offline=prive=>({
  name:'offline-copy',
  apply:'build',
  writeBundle({dir}){
    const read=file=>readFileSync(join(dir,file),'utf8')
    // Maps and models travel inside the page, compressed: a file opened from disk cannot fetch others.
    const maps=readdirSync('quartiers').filter(id=>existsSync(join('quartiers',id,'decor.json'))).map(id=>'<script type="text/plain" id="decor-'+id+'">'+gzipSync(readFileSync(join('quartiers',id,'decor.json')),{level:9}).toString('base64')+'</script>').concat(readdirSync('src/jeu/art',{recursive:true}).filter(f=>/\.(bin|webp)$/.test(f)).map(f=>'<script type="text/plain" id="art-'+f.replace(/\..*/,'')+'">'+readFileSync(join('src/jeu/art',f)).toString('base64')+'</script>'),prive?[]:[['theme','music/montreal-vice-theme.mp3'],...readdirSync('music/monuments').filter(f=>f.endsWith('.mp3')).map(f=>[f.slice(0,-4),'music/monuments/'+f])].map(([id,f])=>'<script type="text/plain" id="music-'+id+'">'+readFileSync(f).toString('base64')+'</script>')).join('\n')
    const html=read('index.html')
      .replace(/(<img src=")([^"]+\.webp)"/,(_,tag,file)=>tag+'data:image/webp;base64,'+readFileSync(join(dir,file)).toString('base64')+'"')
      .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,(_,file)=>'<style>'+read(file)+'</style>')
      .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,(_,file)=>maps+'<script type="module">'+read(file).replace(/<\/script/gi,'<\\/script')+'</script>')
    // The private version is that one file and nothing else.
    if(prive)rmSync(dir,{recursive:true})
    if(prive)mkdirSync(dir)
    writeFileSync(join(dir,prive?'montreal-vice-prive.html':'montreal-vice.html'),html)
  }
})
export default defineConfig(({command,mode,isPreview})=>{
  const prive=command==='build'&&mode==='prive',{folders,plugin}=prives(prive||command==='serve'&&!isPreview)
  return {
    base:'./',
    server:{fs:{allow:['.',...folders]}},
    build:{
      outDir:prive?'prive':'dist',
      // The offline copy is a single file: no separate chunks, and what packs
      // bring along travels inside it.
      assetsInlineLimit:(file,content)=>!file.endsWith('/decor.json')&&!file.includes('/art/monuments/')&&(prive||/\/packs\/[^/]+\/assets\//.test(file)||content.length<100000),
      chunkSizeWarningLimit:3200,
      rolldownOptions:{output:{codeSplitting:false}}
    },
    plugins:[fonts,plugin,offline(prive)]
  }
})

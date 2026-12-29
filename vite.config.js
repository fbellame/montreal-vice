import {defineConfig} from 'vite'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

// Besides the site, dist/ gets montreal-vice.html: everything in one file, to
// be opened with a double click and played offline.
const offline={
  name:'offline-copy',
  apply:'build',
  writeBundle({dir}){
    const read=file=>readFileSync(join(dir,file),'utf8')
    // Maps travel inside the page: a file opened from disk cannot fetch others.
    const maps=readdirSync('quartiers').map(id=>'<script type="application/json" id="decor-'+id+'">'+readFileSync(join('quartiers',id,'decor.json'),'utf8').replace(/</g,'\\u003c')+'</script>').join('\n')
    const html=read('index.html')
      .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,(_,file)=>'<style>'+read(file)+'</style>')
      .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,(_,file)=>maps+'<script type="module">'+read(file).replace(/<\/script/gi,'<\\/script')+'</script>')
    writeFileSync(join(dir,'montreal-vice.html'),html)
  }
}
export default defineConfig({
  base:'./',
  build:{assetsInlineLimit:100000,chunkSizeWarningLimit:3200},
  plugins:[offline]
})

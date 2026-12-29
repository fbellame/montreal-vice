import {defineConfig} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

// Besides the site, dist/ gets montreal-vice.html: everything in one file, to
// be opened with a double click and played offline.
const offline={
  name:'offline-copy',
  apply:'build',
  writeBundle({dir}){
    const read=file=>readFileSync(join(dir,file),'utf8')
    const html=read('index.html')
      .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,(_,file)=>'<style>'+read(file)+'</style>')
      .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,(_,file)=>'<script type="module">'+read(file).replace(/<\/script/gi,'<\\/script')+'</script>')
    writeFileSync(join(dir,'montreal-vice.html'),html)
  }
}
export default defineConfig({
  base:'./',
  build:{assetsInlineLimit:100000,chunkSizeWarningLimit:3200},
  plugins:[offline]
})

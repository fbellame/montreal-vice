// Open the game in a browser without a window, walk up to a pack, take pictures
// and report what breaks there: scenes and façades are only checked here.
//   npm run image -- <id>…            pictures in .cache/images/
//   npm run image -- <id> 120,-340,1.57    from one's own spot: x, z, heading
//   npm run image                     only checks that the game starts
// Needs Google Chrome, or CHROME=/path/to/a/chromium.
import {mkdirSync,readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'
import {build,preview} from 'vite'
const root=fileURLToPath(new URL('..',import.meta.url)),out=join(root,'.cache/images'),args=process.argv.slice(2)
const ids=args.filter(a=>!a.includes(',')),spots=args.filter(a=>a.includes(',')).map(a=>a.split(',').map(Number)),problems=[]
for(const id of ids)if(!existsSync(join(root,'packs',id,'pack.json'))&&!existsSync(join(root,'quartiers',id,'pack.json'))){console.error('Aucun pack « '+id+' »');process.exit(1)}
process.chdir(root);mkdirSync(out,{recursive:true})
await build({logLevel:'error',build:{outDir:'.cache/image-dist',emptyOutDir:true}})
const server=await preview({logLevel:'error',build:{outDir:'.cache/image-dist'},preview:{port:4397,strictPort:false}})
let browser
try{browser=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),args:process.env.CI?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']:['--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[])]})}
catch(e){console.error('Impossible d’ouvrir Chrome : installe-le, ou donne son chemin avec CHROME=…\n'+e.message.split('\n')[0]);process.exit(1)}
const LONG=240000
let code=0
try{
  // Without a graphics card every pixel counts.
  const page=await browser.newPage({viewport:process.env.CI?{width:640,height:360}:{width:1280,height:720}});page.setDefaultTimeout(LONG)
  page.on('pageerror',e=>problems.push(e.message));page.on('console',m=>{if(m.type()==='error')problems.push(m.text().replace(/\n\s+at .*/g,'').slice(0,1500))})
  await page.goto(server.resolvedUrls.local[0]+'#test');await page.waitForSelector('#title:not([hidden])')
  await page.evaluate(()=>{game.sky=1;game.season=0;for(const k of ['traffic','peds'])game.setDensity(k,.3);play()})
  await page.waitForTimeout(1500);console.log('Le jeu démarre.')
  const shoot=async name=>{await page.evaluate(()=>{document.getElementById('hud').hidden=true});const path=join(out,name+'.png');await page.screenshot({path});console.log('  .cache/images/'+name+'.png')}
  const stand=async(x,z,a)=>{
    await page.evaluate(([x,z,a])=>{if(game.place)game.pass(game.place.doors[0]);game.clearHeat();game.car=null;Object.assign(game.walker,{x,z,a,speed:0,base:0})},[x,z,a])
    await page.waitForTimeout(400);await page.waitForFunction(()=>document.getElementById('loading').hidden,null,{timeout:LONG});await page.waitForTimeout(process.env.CI?4000:900)
  }
  for(const id of ids){
    const pack=JSON.parse(readFileSync(join(root,existsSync(join(root,'packs',id))?'packs':'quartiers',id,'pack.json')));console.log(id)
    const o=await page.evaluate(([id,zone])=>{
      const near=(a,b)=>{const n=nodes.find(n=>n.links.some(l=>l.road.name===a)&&n.links.some(l=>l.road.name===b));return n&&{x:n.x,z:n.z}}
      const m=game.jobs.all.find(m=>m.pack.id===id)
      return zone?Array.isArray(zone)?near(...zone):zone:m?m.place:null
    },[id,pack.zone?.lieu])
    if(spots.length)for(const [i,s] of spots.entries()){await stand(s[0],s[1],s[2]||0);await shoot(id+'-'+(i+1))}
    else if(o)for(const [n,dx,dz,a] of [['sud',0,13,0],['ouest',-13,0,Math.PI/2],['nord',0,-13,Math.PI],['est',13,0,-Math.PI/2]]){await stand(o.x+dx,o.z+dz,a);await shoot(id+'-'+n)}
    const rooms=await page.evaluate(id=>game.places.filter(p=>p.pack.id===id).map(p=>p.id),id)
    for(const r of rooms){
      const d=await page.evaluate(r=>{const p=game.places.find(p=>p.id===r);return p.doors[0].out},r);await stand(d.x,d.z,d.a)
      await page.evaluate(r=>{const p=game.places.find(p=>p.id===r);game.pass(p.doors[0],p)},r);await page.waitForTimeout(1200);await shoot(r.replace('/','-'))
    }
  }
  for(const r of await page.evaluate(()=>refused.filter(r=>r.why!=='coupé')))problems.push('Pack '+r.id+' désactivé : '+r.why)
}catch(e){problems.push(e.message.split('\n')[0])}
for(const p of new Set(problems))console.log('✖ '+p)
if(problems.length){code=1;if(problems.some(p=>/Shader/.test(p)))console.log('  Erreur de GLSL : elle efface les murs de toute la ville. Regarde « glsl » dans facades.')}
else console.log('Aucune erreur.')
await browser.close();server.httpServer.close();process.exit(code)

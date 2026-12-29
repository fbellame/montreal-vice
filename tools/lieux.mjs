// Find one's way in the city, to write packs.
//   npm run lieux -- rachel                          streets by name, and what they cross
//   npm run lieux -- "Rue Rachel Est" "Rue Drolet"   one corner and what stands around
//   npm run lieux -- 120 -340                        the same for a point
process.env.PACKS=''
const c=await import('../src/jeu/city.js')
const [a,b]=process.argv.slice(2),plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),r=v=>Math.round(v*10)/10
const stop=why=>{console.error(why);process.exit(1)}
if(!a)stop('Usage : npm run lieux -- rachel | "Rue A" "Rue B" | x z')
if(!b){
  const found=c.streetNames.filter(n=>plain(n).includes(plain(a)));if(!found.length)stop('Aucune rue ne contient « '+a+' »')
  for(const n of found){console.log('\n'+n);for(const [o,p] of c.crossings(n))console.log('  × '+o+'   x '+r(p.x)+'  z '+r(p.z))}
  process.exit()
}
c.loadAll()
const point=a.trim()!==''&&b.trim()!==''&&Number.isFinite(+a)&&Number.isFinite(+b),o=point?{x:+a,z:+b}:c.corner(a,b)
if(!o)stop('« '+a+' » et « '+b+' » ne se croisent pas. Essaie : npm run lieux -- "'+a+'"')
if(c.beyond(o.x,o.z)>0)stop('Ce point est hors des quartiers installés')
console.log('x '+r(o.x)+'  z '+r(o.z)+'   '+(c.quartierAt(o)?.nom||'')+(c.indoors(o.x,o.z)?'   (dans un bâtiment)':''))
console.log('\nRues : +x est, −z nord ; a est un cap en radians, 0 vers le nord, π/2 vers l’est')
for(const q of [...c.roadsNear(o.x,o.z,30)].filter(q=>q.cls<6&&c.nearestOn(q,o)<30))console.log('  '+(q.name||(q.cls===5?'ruelle':'sans nom'))+', largeur '+r(q.width)+' m')
console.log('\nBâtiments à moins de 45 m : contour, puis milieu de façade et cap pour en sortir')
for(const b of c.buildings.map(b=>[c.dist(b,o),b]).filter(([d])=>d<45).sort((a,b)=>a[0]-b[0]).slice(0,14).map(b=>b[1])){
  const u=b.p[b.front],v=b.p[(b.front+1)%b.p.length],l=u&&c.dist(u,v),n=u&&[(v.z-u.z)/l,-(v.x-u.x)/l]
  console.log('  '+(b.id>0?'way/'+b.id:'relation/'+-b.id)+'  '+b.floors+' étages'+(b.signs.length?'  « '+b.signs.map(s=>s.name).join(' », « ')+' »':'')+'\n    contour '+b.p.map(q=>r(q.x)+','+r(q.z)).join('  ')+(u?'\n    façade  x '+r((u.x+v.x)/2)+'  z '+r((u.z+v.z)/2)+'  a '+Math.round(Math.atan2(n[0],-n[1])*100)/100+'  largeur '+r(l):''))
}
const trees=c.trees.filter(t=>c.dist(t,o)<25);console.log('\nArbres à moins de 25 m : '+(trees.map(t=>r(t.x)+','+r(t.z)).join('  ')||'aucun'))

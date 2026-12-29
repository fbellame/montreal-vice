// Un kiosque et sa terrasse. Ici : ce qui bloque, sans affichage.
// Trouve ta place avec : npm run lieux -- "Rue A" "Rue B"
export const O={x:1799.3,z:187.8}
export const tables=[[-4,3.5],[0,4.5],[4,3.5]].map(([x,z])=>({x:O.x+x,z:O.z+z}))
export default {
  city(api){
    // Le tour du kiosque : 4 m sur 3 m.
    const coins=[[-2,-1.5],[2,-1.5],[2,1.5],[-2,1.5],[-2,-1.5]].map(([x,z])=>({x:O.x+x,z:O.z+z}))
    api.walls(coins,{height:3,opaque:true})
    for(const t of tables)api.post(t.x,t.z,.45)
    api.tree({x:O.x-6,z:O.z-3,h:6})
    api.lamp({x:O.x+5,z:O.z-2.5,lantern:true})
  }
}

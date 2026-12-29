// Une pièce où l'on entre par la rue. La pièce occupe la place du bâtiment :
// npm run lieux -- "Rue Rachel Est" "Rue Drolet" donne son contour et sa façade.
export const S={x0:-116.9,x1:-109.4,z0:451,z1:463}      // la pièce, d'un mur à l'autre
export const meubles=[[-111.2,453,-110.2,461],[-115.6,452,-114.4,453.2],[-115.6,460.8,-114.4,462]] // [x0,z0,x1,z1]
const PORTE=457.2
// Garde le joueur dans la pièce, hors des meubles.
export function push(p,r=.25){
  for(const [x0,z0,x1,z1] of meubles){
    const w=p.x-x0+r,e=x1+r-p.x,n=p.z-z0+r,s=z1+r-p.z,m=Math.min(w,e,n,s)
    if(m<=0)continue
    if(m===w)p.x-=w;else if(m===e)p.x+=e;else if(m===n)p.z-=n;else p.z+=s
  }
  p.x=Math.max(S.x0+r,Math.min(S.x1-r,p.x));p.z=Math.max(S.z0+r,Math.min(S.z1-r,p.z))
}
export default {
  game(api){
    api.interior({
      id:'comptoir',name:'Le comptoir',welcome:'Bienvenue au comptoir',push,
      // a : cap en radians, 0 vers le nord, π/2 vers l'est.
      doors:[{out:{x:-118.3,z:PORTE,a:-Math.PI/2},in:{x:-116.3,z:PORTE,a:Math.PI/2},enter:'Entrer au comptoir',leave:'Sortir sur Drolet'}],
      dry:[S.x0,S.z0,S.x1,S.z1]
    })
  }
}

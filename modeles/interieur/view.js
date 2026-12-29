import {S,meubles} from './index.js'

const H=2.9
export default {
  scene(api){
    // Le soleil n'entre pas ici : un matériau qui garde sa couleur, jour et nuit.
    const B=new api.Boxes(),x=(S.x0+S.x1)/2,z=(S.z0+S.z1)/2,w=S.x1-S.x0,d=S.z1-S.z0
    B.add(x,.02,z,w,.04,d,0x8a6240);B.add(x,H,z,w,.05,d,0xe9e2d2)
    for(const s of [-1,1]){B.add(x,H/2,z+s*d/2,w,H,.06,0xcfc3a8);B.add(x+s*w/2,H/2,z,.06,H,d,0xded3ba)}
    B.add(S.x0+.05,1.05,457.2,.08,2.1,.95,0x2f6b57)
    for(const [x0,z0,x1,z1] of meubles){B.add((x0+x1)/2,.5,(z0+z1)/2,x1-x0,1,z1-z0,0x6b4128);B.add((x0+x1)/2,1.03,(z0+z1)/2,x1-x0+.1,.06,z1-z0+.1,0xf1e6cf)}
    const piece=B.mesh(new api.THREE.MeshBasicMaterial(),api.cube,false)
    piece.visible=false;api.scene.add(piece)
    return image=>{piece.visible=image.interior==='mon-pack/comptoir'}
  }
}

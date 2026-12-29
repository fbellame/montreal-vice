import {O,tables} from './index.js'

const VERT=0x2f6b57,CREME=0xf1e6cf,BOIS=0x8a5a36
export default {
  ground(api){
    const [a,b,c,d]=[-7,-4,7,7]
    api.fill('brick',[[a,b],[c,b],[c,d],[a,d]].map(([x,z])=>({x:O.x+x,z:O.z+z})))
  },
  scene(api){
    // x, y, z du centre, puis largeur, hauteur, profondeur, couleur.
    const B=new api.Boxes()
    B.add(O.x,1.4,O.z,4,2.8,3,VERT)
    B.add(O.x,1.7,O.z+1.51,3,1.1,.06,CREME)
    B.add(O.x,3,O.z+.5,4.8,.18,4.6,CREME)
    for(const t of tables){B.add(t.x,.75,t.z,.9,.06,.9,BOIS);B.add(t.x,.37,t.z,.1,.74,.1,0x26292c)}
    api.scene.add(B.mesh())
  }
}

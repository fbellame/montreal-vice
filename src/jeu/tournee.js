// The tour: from one landmark one can enter to the next, without the drive.
// Where one was, the car and the mission under way wait until the tour ends.
import {halls,landmark} from './monuments.js'
import {snapshot} from './partie.js'

const NOTES={notredame:'Entre et lève les yeux : la voûte est pleine d’étoiles.',oratoire:'Derrière toi, le grand escalier. Devant, le dôme.',marie:'Le baldaquin est sous le dôme, au bout de l’allée.',stade:'Descends sur le terrain, ou monte dans les gradins.',centrebell:'La glace est au bout du couloir.',biosphere:'Pas de porte ici : marche tout droit, sous la sphère.'}
const SHORT={notredame:'Notre-Dame',marie:'Marie-Reine-du-Monde',centrebell:'Centre Bell',oratoire:'Oratoire',stade:'Stade olympique',biosphere:'Biosphère'}
const sphere=landmark.biosphere
// A few steps back, to see the place before walking in; the Centre Bell has a street behind.
const BACK={notredame:9,marie:5,oratoire:8,stade:14}
const all=[...halls.map(h=>{const {out,in:{a}}=h.doors[0],d=BACK[h.hall]||0;return {id:h.hall,name:h.name,at:{x:out.x-Math.sin(a)*d,z:out.z+Math.cos(a)*d,a,base:out.base||0}}}),
  {id:'biosphere',name:sphere.name,at:{x:sphere.x,z:sphere.z+37,a:0,base:0}}]
export const visits=['notredame','marie','centrebell','oratoire','stade','biosphere'].map(id=>({...all.find(v=>v.id===id),note:NOTES[id],short:SHORT[id]}))

// On foot, in front of the door, the car left on the nearest street.
function stand(game,v){
  game.begin(v.at);game.first.speed=0;game.car=null
  Object.assign(game.walker,v.at,{speed:0,drift:0})
}
export const tour=game=>({
  on:false,at:0,before:null,
  get here(){return visits[this.at]},get next(){return visits[this.at+1]||null},
  get free(){return !game.jobs.active&&!game.jobs.taxi&&!game.heat},
  // before: what to come back to, when it is not where one stands.
  start(before=this.before||snapshot(game)){
    if(!this.free)return false
    this.before=before;this.on=true;this.at=0;stand(game,this.here);return true
  },
  go(){if(!this.on||!this.next||!this.free)return false;this.at++;stand(game,this.here);return true},
  // The place to go back to; its streets must stand before restore() is called.
  end(){const b=this.before;this.on=false;this.before=null;return b},
  // A mission taken on the way ends the tour where one stands.
  tick(){if(this.on&&(game.jobs.active||game.jobs.taxi)){this.on=false;this.before=null}}
})

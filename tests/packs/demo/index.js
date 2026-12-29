// Exercises the whole API: tests/packs.test.js checks each part.
export const seen={ticks:0,places:[],missions:[]}
export default {
  city(api){
    const o=api.place(['Avenue du Mont-Royal Est','Rue Fabre'])
    seen.cleared=api.clear('trees',(x,z)=>Math.hypot(x-o.x,z-o.z)<60)
    api.tree({x:o.x+20,z:o.z+20,h:6,tint:0xff0000});api.lamp({x:o.x-20,z:o.z+20})
    api.walls([{x:o.x+30,z:o.z+30},{x:o.x+34,z:o.z+30}],{height:2})
    api.parking([{x:o.x+15,z:o.z-15,a:0}]);api.noParking((x,z)=>Math.hypot(x-o.x,z-o.z)<50)
  },
  game(api){
    seen.asset=api.asset('note.txt')
    const o=api.place(['Avenue du Mont-Royal Est','Rue Fabre'])
    api.pin({x:o.x,z:o.z,label:'D',name:'Démo'})
    api.action({at:{x:o.x+18,z:o.z},label:'Sonner',run(){api.pay(25);api.save.set('visites',(api.save.get('visites')||0)+1)}})
    api.interior({id:'caveau',name:'Le caveau',welcome:'Bienvenue au caveau',doors:[{out:{x:o.x-18,z:o.z,a:0},in:{x:o.x-18,z:o.z,a:0},enter:'Descendre',leave:'Remonter'}],room:()=>'Cave',
      push(p){p.x=Math.max(o.x-20,Math.min(o.x-16,p.x));p.z=Math.max(o.z-2,Math.min(o.z+2,p.z))}})
    api.on('tick',()=>seen.ticks++);api.on('interior',id=>seen.places.push(id));api.on('mission',m=>seen.missions.push(m))
    api.step('attendre',{update(s,dt,c){c.data.t=(c.data.t||0)+dt;if(c.data.t>s.duree)c.done()},text:(s,c)=>s.texte+' · '+Math.ceil(s.duree-(c.data.t||0)),end:(s,c)=>{seen.ended=true}})
    api.step('casse',{update(){throw Error('étape cassée')}})
  }
}

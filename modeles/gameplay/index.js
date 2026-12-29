// Une nouvelle règle : photographier des lieux, à pied et sans bouger.
const POSE=3
export default {
  game(api){
    // Le type d'étape « mon-pack/photo », utilisé dans missions.json.
    api.step('photo',{
      update(etape,dt,c){
        const p=api.player,pret=p.onFoot&&!p.interior&&Math.abs(p.speed)<.3&&api.dist(p,c.lieu??=api.place(etape.lieu))<8
        c.data.t=pret?(c.data.t||0)+dt:0
        if(c.data.t>=POSE){api.save.set('photos',(api.save.get('photos')||0)+1);c.done()}
      },
      text:(etape,c)=>etape.texte+(c.data.t?' · ne bouge plus '+Math.ceil(POSE-c.data.t):' · à pied, sans bouger')
    })
    // Et quelque chose à faire avec E, n'importe quand.
    const coin=api.place(['Rue Boyer','Avenue Laurier Est'])
    api.pin({x:coin.x,z:coin.z,label:'P',name:'Kiosque photo'})
    api.action({at:coin,radius:4,label:'Voir ton album',run(){api.message('Photos prises : '+(api.save.get('photos')||0))}})
  }
}

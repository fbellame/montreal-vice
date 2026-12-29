// Une façade dessinée pour un bâtiment. retouches.json dit lequel :
// npm run lieux -- "Rue Rachel Est" "Rue Drolet" donne les numéros « way/… ».
export default {
  facades:({party})=>({
    pierre:{
      trim:0x3c5b50,floors:2,
      // n : direction du mur ; u, v : ses deux bouts ; L : sa longueur en mètres.
      // Chaque tronçon : [de, à, variante, couleur]. Ici 0 = mur aveugle, 1 = travée.
      wall(n,u,v,L){
        if(party(n,u,v)||L<3)return [[0,L,0,0x9b938a]]
        const k=Math.floor(L/3),w=L/k
        return Array.from({length:k},(_,i)=>[i*w,(i+1)*w,1,0x9b938a])
      },
      // GLSL. Connus : c (couleur), u et y (m), L, H, fl (étage), ly (m dans l'étage),
      // variant, glass, vTrim, lamp (lumière émise), night, hash(vec2), vnoise(vec2).
      glsl:`
        float x=u-L*.5,rang=floor(y/.4);
        c*=.9+.16*hash(vec2(rang,floor(u/.8+.5*mod(rang,2.))));
        if(variant==1){
          float cadre=step(abs(x),.75)*step(.7,ly)*step(ly,2.7),vitre=step(abs(x),.62)*step(.82,ly)*step(ly,2.58);
          c=mix(c,vTrim,cadre);c=mix(c,glass,vitre);
          lamp+=vitre*night*step(.5,hash(vec2(fl,L)))*vec3(1.,.7,.4)*.6;
        }
        c=mix(c,vTrim,step(H-.35,y));`,
      mansard:{h:2.4,inset:.8,color:0x4d5559}
    }
  })
}

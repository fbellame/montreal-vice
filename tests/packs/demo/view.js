export default {
  facades:()=>({rose:{wall:(n,u,v,L)=>[[0,L,0,0xff66cc]],glsl:'c*=.8+.2*step(.5,fract(y));',mansard:{h:3,inset:.8,color:0x333333}}}),
  ground(api){const o=api.place(['Avenue du Mont-Royal Est','Rue Fabre']);api.fill('grass',[[30,30],[45,30],[45,45],[30,45]].map(([x,z])=>({x:o.x+x,z:o.z+z})),0xff00ff)},
  scene(api){const o=api.place(['Avenue du Mont-Royal Est','Rue Fabre']),B=new api.Boxes();B.add(o.x+12,2,o.z+12,2,4,2,0xff00ff);const m=B.mesh();api.scene.add(m);return f=>{m.visible=f.clock>=0}}
}

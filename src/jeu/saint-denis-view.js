// Draws what saint-denis.js lays out. Redrawn from observation.
import * as T from 'three'
import {dist} from './city.js'
import {Boxes,plain} from './buildings.js'
import {plate} from './props.js'
import {rails,median,sunk} from './saint-denis.js'

const WHITE=0xdedacf,STONE=0xcfcabd
export function saintDenis(scene){
  const B=new Boxes()
  // A box from a to b, y being its centre.
  const beam=(a,b,y,h,d,color)=>B.add((a.x+b.x)/2,y,(a.z+b.z)/2,dist(a,b)+.02,h,d,color,Math.atan2(-(b.z-a.z),b.x-a.x))
  const split=(a,b,step,run)=>{const n=Math.max(1,Math.round(dist(a,b)/step)),at=i=>({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n});for(let i=0;i<n;i++)run(at(i),at(i+1),i,n)}
  const pairs=(p,run)=>{for(let i=1;i<p.length;i++)run(p[i-1],p[i],i)}

  // Balustrade on level ground, matching the one above the cutting.
  for(const {a,b} of rails){
    beam(a,b,.42,.72,.34,WHITE);beam(a,b,1.28,.17,.42,STONE);beam(a,b,.04,.1,.5,STONE)
    split(a,b,.42,(u,v)=>B.add((u.x+v.x)/2,.98,(u.z+v.z)/2,.2,.46,.17,WHITE))
    // Stepped corner pier, the foot of a street lamp.
    B.add(b.x,.95,b.z,1.15,1.9,1.5,WHITE);B.add(b.x,1.02,b.z,.8,2.04,1.9,WHITE);B.add(b.x,.75,b.z+1.05,.7,1.5,.7,WHITE);B.add(b.x,2,b.z,.9,.16,1.2,STONE)
  }
  // Median, following the street down.
  const h=q=>sunk.height(sunk.local(q.x,q.z).t)
  pairs(median,(a,b)=>split(a,b,3,(u,v)=>{
    const l=dist(u,v),y=(h(u)+h(v))/2,yaw=Math.atan2(-(v.z-u.z),v.x-u.x),up=Math.atan2(h(v)-h(u),l)
    B.add((u.x+v.x)/2,y+.07,(u.z+v.z)/2,l+.04,.18,.84,0xbab29f,yaw,0,up);B.add((u.x+v.x)/2,y+.02,(u.z+v.z)/2,l+.04,.05,1.12,0xe2ad35,yaw,0,up)
  }))
  // Invented tags on the retaining walls.
  const words=['PLATO','NORD','514','RUELLE','ZOUF','KARO','MTL','PATOF'],inks=['#1c1e22','#2456b8','#d2442e','#2f8f9a','#5b3a86']
  for(const {edge,sgn} of rails)for(let i=0;i<7;i++){
    const t=sunk.f1+4+i*6.2,deep=-sunk.height(t);if(deep<1.5||sunk.covered(t,0))continue
    const word=words[(i*3+(sgn>0?1:0))%words.length],ink=inks[(i*2+(sgn>0?1:0))%inks.length],map=plate(word,512,170,(x,w,k)=>{x.clearRect(0,0,w,k);x.translate(w/2,k/2);x.rotate(-.05);x.transform(1,0,-.25,1,0,0);x.font='400 112px Yellowtail';x.textAlign='center';x.textBaseline='middle';x.lineWidth=5;x.strokeStyle=ink;x.fillStyle=ink;i%2?x.strokeText(word,0,0,w-70):x.fillText(word,0,0,w-70)})
    const m=new T.Mesh(new T.PlaneGeometry(3.6,1.2),new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})),q=sunk.world(t,sunk.edge(edge,t)-sgn*.05)
    m.position.set(q.x,-deep+1.35,q.z);m.rotation.y=sgn*Math.PI/2;m.receiveShadow=true;scene.add(m)
  }
  scene.add(B.mesh(plain))
}

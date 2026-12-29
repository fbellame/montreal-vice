// Gas stations: canopies, pumps, lit undersides and price signs.
import * as T from 'three'
import {Boxes,plain,cube} from './buildings.js'
import {plate} from './props.js'
import {env} from './materials.js'

// Fascia, band, lettering. Names only, no logos.
const brands={
  Esso:[0xf4f3ee,0x1f4fa0,'#1f4fa0','#f7f6f2','#d3222a'],
  Shell:[0xf7cf2e,0xd8322a,'#f7cf2e','#c5281f','#d8322a'],
  'Petro-Canada':[0xc8202c,0xf4f3ee,'#c8202c','#ffffff','#ffffff'],
  Ultramar:[0x1c3f86,0xf5c52c,'#1c3f86','#ffffff','#f5c52c'],
  Crevier:[0xf4f3ee,0xc62a2a,'#c62a2a','#ffffff','#ffffff']
}
const LOW=4.5,PALE=0xd9d8d2,DARK=0x24272b
export function gasDetails(scene,stations){
  if(!stations.length)return ()=>{}
  const B=new Boxes(),G=new Boxes(),cards=[],face=new T.PlaneGeometry(1,1)
  const card=(text,w,h,draw)=>{const m=new T.MeshLambertMaterial({map:plate(text,w,h,draw),emissive:0xffffff});m.emissiveMap=m.map;cards.push(m);return m}
  const hang=(m,x,y,z,yaw,w,h)=>{const q=new T.Mesh(face,m);q.position.set(x,y,z);q.rotation.y=yaw;q.scale.set(w,h,1);scene.add(q)}
  const text=(name,back,ink)=>(x,w,h)=>{x.fillStyle=back;x.fillRect(0,0,w,h);x.fillStyle=ink;x.font='700 '+h*.74+'px "Barlow Condensed"';x.textAlign='center';x.textBaseline='middle';x.fillText(name,w/2,h*.54)}
  const names={},prices={}
  stations.forEach(st=>{
    const [fascia,band,back,ink,line]=brands[st.name]
    names[st.name]??=card(st.name,512,80,text(st.name,st.name==='Esso'||st.name==='Crevier'?'#f4f3ee':back,st.name==='Esso'||st.name==='Crevier'?back:ink))
    for(const c of st.canopies){
      const put=(s,y,t,w,h,d,color,to=B)=>{const q=c.at(s,t);to.add(q.x,y,q.z,w,h,d,color,c.yaw)}
      put(0,LOW+.45,0,c.l-.1,.8,c.d-.1,PALE)
      for(const k of [-1,1]){
        put(0,LOW+.45,k*c.d/2,c.l+.1,.95,.12,fascia);put(k*c.l/2,LOW+.45,0,.12,.95,c.d+.1,fascia)
        put(0,LOW+.05,k*(c.d/2+.02),c.l+.16,.16,.12,band);put(k*(c.l/2+.02),LOW+.05,0,.12,.16,c.d+.16,band)
        // The name on every side: nobody has to guess which way the street is.
        const w=Math.min(4.6,c.d*.6),a=c.at(0,k*(c.d/2+.075)),b=c.at(k*(c.l/2+.075),0)
        hang(names[st.name],a.x,LOW+.55,a.z,c.yaw+(k<0?Math.PI:0),w,w*80/512)
        hang(names[st.name],b.x,LOW+.55,b.z,c.yaw+k*Math.PI/2,w,w*80/512)
      }
      for(const o of c.islands){
        put(o.s,.09,o.t,o.l,.18,o.d,0xc9c5ba)
        for(const k of [-1,1])for(let n=-1;n<=1;n++)put(o.s+(o.l>o.d?n*o.l*.3:k*1.3),LOW+.02,o.t+(o.l>o.d?k*1.5:n*o.d*.36),.9,.05,.9,0xffffff,G)
      }
      for(const o of c.columns)B.add(o.x,LOW/2,o.z,.3,LOW,.3,PALE,c.yaw)
      for(const o of c.pumps){
        const yaw=c.yaw+(o.turn?0:Math.PI/2),cs=Math.cos(yaw),sn=Math.sin(yaw),box=(a,y,b,w,h,d,color,to=B)=>to.add(o.x+cs*a+sn*b,y,o.z-sn*a+cs*b,w,h,d,color,yaw)
        box(0,.95,0,.95,1.55,.5,PALE);box(0,1.86,0,1,.3,.54,band===0xf4f3ee?fascia:band);box(0,.34,0,.97,.3,.52,DARK)
        for(const k of [-1,1]){
          box(0,1.42,k*.26,.6,.34,.02,0xffffff,G)
          for(const [j,color] of [[-1,0x2f8f4e],[0,0x23262a],[1,0xc6322c]]){box(j*.24,.98,k*.3,.09,.3,.12,color);box(j*.24,.7,k*.28,.03,.36,.03,DARK)}
        }
      }
    }
    if(!st.sign)return
    const {x,z,yaw}=st.sign,cs=Math.cos(yaw),sn=Math.sin(yaw)
    for(const k of [-1,1])B.add(x+cs*k*.75,1.5,z-sn*k*.75,.14,3,.14,PALE,yaw)
    B.add(x,4.1,z,1.9,2.9,.3,fascia,yaw);B.add(x,5.6,z,2,.12,.36,band,yaw)
    const cost=(1.52+(Math.abs(Math.round(st.x))*7%5)*.01+.009).toFixed(3).slice(0,-1).replace('.',',')
    const m=prices[st.name+cost]??=card('',256,384,(q,w,h)=>{
      q.fillStyle=back;q.fillRect(0,0,w,h);q.textAlign='center';q.textBaseline='middle';q.fillStyle=ink
      q.font='700 '+(st.name.length>8?46:66)+'px "Barlow Condensed"';q.fillText(st.name,w/2,62)
      q.fillStyle=line;q.fillRect(20,112,w-40,8);q.fillStyle='#14161a';q.fillRect(20,140,w-40,150)
      q.fillStyle='#ffd35a';q.font='700 104px "Barlow Condensed"';q.fillText(cost,w/2,220);q.fillStyle=ink;q.font='600 34px "Barlow Condensed"';q.fillText('ORDINAIRE  $ / L',w/2,336)})
    for(const k of [0,1])hang(m,x+(k?-1:1)*sn*.16,4.1,z+(k?-1:1)*cs*.16,yaw+k*Math.PI,1.8,2.7)
  })
  scene.add(B.mesh(plain))
  const lamp=new T.MeshBasicMaterial(),lit=G.mesh(lamp,cube,false);lit.receiveShadow=false;scene.add(lit)
  const day=new T.Color(0xc9ccc8),night=new T.Color(0xfff4da)
  return ()=>{const n=env.night.value;lamp.color.lerpColors(day,night,n);for(const m of cards)m.emissiveIntensity=.12+n*.75}
}

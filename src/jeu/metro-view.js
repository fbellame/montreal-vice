// The metro drawn from metro.js: doors on the street, then a scene of its own
// for everything underground, with its own light. Nothing of the city shows there.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Boxes,cube,plain} from './buildings.js'
import {generator,delta} from './city.js'
import {env,noise,surface} from './materials.js'
import {whole} from './modeles.js'
import {plate} from './props.js'
import {crowd} from './fleet.js'
import {stations,entrances,lines,turned,at,LENGTH,CAR,DOORS,DOOR,HALL,DECK,BED,TOP,LOW,EDGE,BACK,LANE,RUN,SIDE,BEYOND} from './metro.js'

const BLUE=0x0a5fb4,STEEL=0xa9adb0,INK=0x1b1d20,PALE=0xe9e7e0
const label=(text,w=512,h=96,back='#15171a',front='#fff',size=.6)=>plate(text,w,h,(x,W,H)=>{x.fillStyle=back;x.fillRect(0,0,W,H);x.fillStyle=front;x.font='600 '+Math.round(H*size)+'px "Barlow Condensed"';x.textAlign='center';x.textBaseline='middle';x.fillText(text,W/2,H*.53,W-24)})
const symbol=()=>plate('',256,256,(x,w)=>{x.fillStyle='#0a5fb4';x.fillRect(0,0,w,w);x.strokeStyle=x.fillStyle='#fff';x.lineWidth=16;x.beginPath();x.arc(128,128,92,0,7);x.stroke();x.fillRect(116,62,24,84);x.beginPath();x.moveTo(82,128);x.lineTo(174,128);x.lineTo(128,190);x.fill()})

// Models from art/blender/metro.py. Each vertex says what it is made of.
const PART={body:0,metal:1,verre:2,glow:3},kit={}
const model=name=>kit[name]??=whole('metro',name,'part',g=>PART[g])
const enamel=surface({head:'attribute float part;varying float vPart;',vertex:'vPart=part;',fragHead:'varying float vPart;',color:'lamp=vec3(1.,.92,.76)*step(2.5,vPart)*(.25+.95*night);',options:{vertexColors:true}})

// ——— On the street: a glazed porch and a sign post at each door
export function metroDetails(scene,entrances){
  if(!entrances.length)return ()=>{}
  const B=new Boxes(),G=new Boxes(),P=new Boxes(),O=new Boxes(),sign=new T.MeshLambertMaterial({map:symbol(),emissive:0xffffff,emissiveIntensity:.25});sign.emissiveMap=sign.map
  const cards=[],face=new T.PlaneGeometry(1,1)
  for(const e of entrances){
    const yaw=Math.atan2(e.nx,e.nz),c=Math.cos(yaw),s=Math.sin(yaw)
    const put=(x,y,z,w,h,d,color,to=B)=>to.add(e.x+c*x+s*z,y,e.z-s*x+c*z,w,h,d,color,yaw)
    for(const k of [-1,1])put(k*.68,1.22,.16,1.2,2.3,.03,0xffffff,G)
    put(0,1.4,.04,2.8,2.8,.06,INK);P.add(e.x,0,e.z,1,1,1,0xffffff,yaw+Math.PI)
    const m=new T.MeshLambertMaterial({map:label('MÉTRO  '+e.st.name.toUpperCase(),768,96),emissive:0xffffff,emissiveIntensity:.35});m.emissiveMap=m.map;cards.push(m)
    const card=new T.Mesh(face,m);card.scale.set(3.3,.42,1);card.position.set(e.x+e.nx*.36,3.37,e.z+e.nz*.36);card.rotation.y=yaw;scene.add(card)
    B.add(e.x+e.nx*.2,3.37,e.z+e.nz*.2,3.4,.5,.28,INK,yaw)
    if(!e.sign)continue
    const {x,z}=e.sign;O.add(x,0,z,1,1,1,0xffffff,yaw)
    for(const k of [-1,1]){const q=new T.Mesh(face,sign);q.scale.setScalar(.9);q.position.set(x+e.nx*k*.11,3.45,z+e.nz*k*.11);q.rotation.y=yaw+(k<0?Math.PI:0);scene.add(q)}
  }
  scene.add(B.mesh(plain),P.mesh(enamel,model('entree')));if(O.m.length)scene.add(O.mesh(enamel,model('totem')))
  const glass=new T.MeshBasicMaterial(),panes=G.mesh(glass,cube,false);panes.receiveShadow=false;scene.add(panes)
  const day=new T.Color(0x5d7078),night=new T.Color(0xffdfae)
  return ()=>{glass.color.lerpColors(day,night,env.night.value);sign.emissiveIntensity=.15+env.night.value*.7;for(const m of cards)m.emissiveIntensity=.2+env.night.value*.7}
}

// ——— Light underground: rows of lamps in the stations, pools in the tunnel
function paint(color='',{options={},tunnel='',parts=false}={}){
  const m=new T.MeshBasicMaterial({fog:false,...options})
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vWorld,vOwn,vN,vTrue;\n'+(parts?'attribute float part;varying float vPart;\n':'')+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 wp=vec4(transformed,1.);vec3 wn=normal;
      #ifdef USE_INSTANCING
        mat3 im=mat3(instanceMatrix);wn/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));wn=im*wn;wp=instanceMatrix*wp;
      #endif
      vOwn=wp.xyz;vWorld=(modelMatrix*wp).xyz;vN=wn;vTrue=mat3(modelMatrix)*wn;${parts?'vPart=part;':''}`)
    s.fragmentShader='varying vec3 vWorld,vOwn,vN,vTrue;\n'+(parts?'varying float vPart;\n':'')+noise+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 own=diffuseColor.rgb,n=normalize(vN),p=vOwn;float away=length(vWorld-cameraPosition),fine=1.-smoothstep(5.,22.,away),shine=0.;
      ${color}
      ${tunnel?`float l=mod(${tunnel},18.)-9.;l=9.-abs(l);float pool=exp(-l*l*.05)*(.35+.65*smoothstep(-13.5,-10.,p.y));
      diffuseColor.rgb*=(.07+.5*pool+.17/(1.+away*away*.06))*vec3(1.,.93,.8);diffuseColor.rgb*=1.-.75*smoothstep(50.,190.,away);`
      :`float row=.5+.5*cos(p.z*2.0944);diffuseColor.rgb*=(.7+.2*n.y+.06*abs(n.x))*(.88+.17*row)*vec3(1.03,1.,.95);diffuseColor.rgb+=shine*row*.09;`}
      ${parts?`vec3 see=normalize(vWorld-cameraPosition),m=normalize(vTrue),r=reflect(see,m);float edge=pow(1.-abs(dot(see,m)),4.),up=smoothstep(.82,.97,r.y),sky=smoothstep(-.3,.8,r.y);
      if(vPart>2.5)diffuseColor.rgb=own;
      else if(vPart>1.5)diffuseColor.rgb+=vec3(.52,.56,.6)*(.07+.5*edge)*sky+.3*up;
      else if(vPart>.5)diffuseColor.rgb=diffuseColor.rgb*(.42+.75*sky)+.38*up+.2*edge;
      else diffuseColor.rgb+=.1*edge*sky+.035*up;`:''}`)
  }
  m.customProgramCacheKey=()=>'metro'+color+tunnel+parts
  return m
}
const shell=(w,h,shift)=>paint(`
  if(n.y>.5){vec2 j=abs(fract(p.xz/1.2)-.5);diffuseColor.rgb*=.86+.16*vnoise(p.xz*1.3)+.16*fine*(hash(floor(p.xz*70.))-.5);diffuseColor.rgb*=1.-.22*fine*step(.492,max(j.x,j.y));shine=1.;}
  else if(n.y<-.5){vec2 j=abs(fract(p.xz/vec2(1.2,3.))-.5);diffuseColor.rgb*=1.-.3*step(.488,max(j.x,j.y))*fine;}
  else{float u=abs(n.x)>.5?p.z:p.x,r=floor(p.y/${h});u=u/${w}+${shift}*mod(r,2.);vec2 f=vec2(fract(u),fract(p.y/${h}));
    diffuseColor.rgb*=1.+.2*fine*(hash(vec2(floor(u),r))-.5);diffuseColor.rgb*=1.-.3*fine*max(step(f.x,.04),step(f.y,.12));}`)

export function metroView(){
  const scene=new T.Scene();scene.background=new T.Color(0x040405)
  const hemi=new T.HemisphereLight(0xfff6e6,0x6a6660,2.5),sun=new T.DirectionalLight(0xffffff,.9);sun.position.set(.4,1,.3);scene.add(hemi,sun)
  const bright=new T.MeshBasicMaterial(),flat=paint(),skin=paint('',{parts:true,options:{vertexColors:true}}),people=crowd(scene,60)
  const glass=new T.MeshBasicMaterial({color:0xbfd4dc,transparent:true,opacity:.07,depthWrite:false,side:T.DoubleSide})
  const outside=new T.MeshBasicMaterial()
  const face=new T.PlaneGeometry(1,1)

  // ——— Stations
  const groups=stations.map(st=>{
    const G=new T.Group(),W=new Boxes(),B=new Boxes(),L=new Boxes(),V=new Boxes(),D=new Boxes(),K={},r=generator(st.id*71+3),{c,z0,z1,line:{ends,cars}}=st
    G.position.set(st.px,st.dy,st.pz);G.rotation.y=-st.a
    const span=(x0,y0,z0,x1,y1,z1,color,to=W)=>to.add((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,Math.abs(x1-x0),y1-y0,Math.abs(z1-z0),color)
    const card=(map,w,h,x,y,z,ry)=>{const m=new T.Mesh(face,new T.MeshBasicMaterial({map}));m.scale.set(w,h,1);m.position.set(x,y,z);m.rotation.y=ry;G.add(m)}
    const stand=(name,x,y,z,yaw=0,w=1,h=1,d=1,pitch=0)=>(K[name]??=new Boxes()).add(x,y,z,w,h,d,0xffffff,yaw,pitch)
    const names=label(st.name.toUpperCase(),1024,128),FLOOR=0x8d8b86
    const near=(q,x,z)=>q.axis?q.y0+(q.y1-q.y0)*(q.axis==='x'?(x-q.x0)/(q.x1-q.x0):(z-q.z0)/(q.z1-q.z0)):q.y0

    // Rooms, corridors and flights: walls wherever no neighbour continues the floor.
    const zones=st.zones.filter(q=>['room','flight','hall'].includes(q.kind)),around=st.parts.flatMap(o=>o.zones.filter(q=>q.kind!=='steps').map(q=>o===st?q:turned(q,o,st)))
    for(const q of zones){
      const lo=Math.min(q.y0,q.y1),hi=Math.max(q.y0,q.y1),t=.16
      for(const [flatX,edge,out] of [[true,q.z0,-1],[true,q.z1,1],[false,q.x0,-1],[false,q.x1,1]]){
        const a=flatX?q.x0:q.z0,b=flatX?q.x1:q.z1,cuts=[]
        const open=q.kind==='hall'&&flatX&&st.halls.some(h=>out===h.dir&&edge===(h.dir>0?h.z1:h.z0));if(open)continue
        for(const o of around){
          if(o===q)continue
          const e=edge+out*.02,[u,v,m,n]=flatX?[o.x0,o.x1,o.z0,o.z1]:[o.z0,o.z1,o.x0,o.x1]
          if(e<m||e>n)continue
          const f=Math.max(a,u),g=Math.min(b,v),mid=(f+g)/2;if(g-f<.05)continue
          const y=flatX?near(q,mid,edge):near(q,edge,mid),y2=flatX?near(o,mid,e):near(o,e,mid)
          if(Math.abs(y-y2)<.3)cuts.push([f,g,Math.min(o.h,q.h)+y])
        }
        cuts.sort((m,n)=>m[0]-n[0])
        const wall=(u,v,y0,y1)=>{if(v-u<.01||y1-y0<.01)return;const m=edge,n=edge+out*t;flatX?span(u,y0,m,v,y1,n,st.wall):span(m,y0,u,n,y1,v,st.wall)}
        let from=a;for(const [f,g,y] of cuts){wall(from,f,lo-.3,hi+q.h);wall(f,g,y,hi+q.h);from=g}wall(from,b,lo-.3,hi+q.h)
        if(!q.axis){let s=a;for(const [f,g] of [...cuts,[b,b]]){if(f-s>.05){const m=edge-out*.012;flatX?span(s,lo,m,f,lo+.14,edge,INK,B):span(m,lo,s,edge,lo+.14,f,INK,B);flatX?span(s,lo+2.15,m,f,lo+2.3,edge,st.trim,B):span(m,lo+2.15,s,edge,lo+2.3,f,st.trim,B)}s=g}}
      }
      if(!q.axis){
        span(q.x0,q.y0-.25,q.z0,q.x1,q.y0,q.z1,FLOOR);span(q.x0,q.y0+q.h,q.z0,q.x1,q.y0+q.h+.2,q.z1,st.ceiling)
        const w=q.x1-q.x0,d=q.z1-q.z0,longX=w>d,n=Math.max(1,Math.round(Math.max(w,d)/3.4)),m=Math.max(1,Math.round(Math.min(w,d)/5))
        for(let i=0;i<n;i++)for(let j=0;j<m;j++){const u=(i+.5)/n,v=(j+.5)/m;stand('luminaire',q.x0+w*(longX?u:v),q.y0+q.h-.06,q.z0+d*(longX?v:u),longX?Math.PI/2:0,1,1,.7)}
      }else flight(q,q.h,st.ceiling)
    }
    // Steps under a smooth walking slope, with a rail on each side.
    function flight(q,h,ceiling,solid=false){
      const X=q.axis==='x',a=X?q.x0:q.z0,b=X?q.x1:q.z1,n=Math.round(Math.abs(q.y1-q.y0)/.17),run=b-a,rise=q.y1-q.y0,len=Math.hypot(run,rise)+.1,ang=Math.atan2(rise,run)
      const p0=X?q.z0:q.x0,p1=X?q.z1:q.x1,mid=(p0+p1)/2,low=Math.min(q.y0,q.y1)
      for(let i=0;i<n;i++){
        const u=a+run*i/n,v=a+run*(i+1)/n,y=q.y0+rise*(i+.5)/n,base=solid?low:y-.45
        X?span(u,base,p0,v,y,p1,FLOOR):span(p0,base,u,p1,y,v,FLOOR)
        const e=rise>0?u:v,k=rise>0?.05:-.05;X?span(Math.min(e,e+k),y,p0,Math.max(e,e+k),y+.006,p1,0xd9c46a,B):span(p0,y,Math.min(e,e+k),p1,y+.006,Math.max(e,e+k),0xd9c46a,B)
      }
      const slope=(o,y,w,t,color,to)=>X?to.add((a+b)/2,(q.y0+q.y1)/2+y,o,len,t,w,color,0,0,ang):to.add(o,(q.y0+q.y1)/2+y,(a+b)/2,w,t,len,color,0,-ang,0)
      if(ceiling!==undefined){slope(mid,h+.1,p1-p0+.1,.2,ceiling,W);slope(mid,h-.02,.2,.05,0xfff6e2,L)}
      for(const o of [p0+.09,p1-.09]){const y=(q.y0+q.y1)/2+.92;X?stand('rampe',(a+b)/2,y,o,Math.PI/2,.05,.05,len,-ang):stand('rampe',o,y,(a+b)/2,0,.05,.05,len,-ang)}
    }

    // The two platforms, their walls, and the vault: high by the stairs, low elsewhere.
    // Corridors that open through the long walls, by side: on a platform, or on the hall above it.
    const mouths=(k,y=DECK)=>around.filter(q=>q.kind==='room'&&Math.abs(q.y0-y)<.1&&Math.abs((k>0?q.x0:q.x1)-c-k*BACK)<.05)
    const clear=(k,z,r)=>!mouths(k).some(q=>z>q.z0-r&&z<q.z1+r)
    const high=st.halls.map(h=>h.dir>0?[Math.max(z0,h.z0),h.foot+3]:[h.foot-3,Math.min(z1,h.z1)])
    const cut=[];{let z=z0;for(const [a,b] of high.slice().sort((m,n)=>m[0]-n[0])){if(a>z)cut.push([z,a,LOW]);cut.push([a,b,TOP]);z=b}if(z<z1)cut.push([z,z1,LOW])}
    for(const [a,b,y] of cut){
      span(c-BACK,y,a,c+BACK,y+.25,b,st.ceiling)
      for(const k of [-1,1]){
        let from=a
        for(const q of [...[...mouths(k),...(y===TOP?mouths(k,HALL):[])].filter(q=>q.z0>=a&&q.z1<=b).sort((m,n)=>m.z0-n.z0),{z0:b,z1:b}]){
          if(q.z0>from){span(c+k*BACK,DECK,from,c+k*(BACK+.2),y,q.z0,st.wall);span(c+k*(BACK-.015),DECK,from,c+k*BACK,DECK+.16,q.z0,INK,B)}
          if(q.z1>q.z0){span(c+k*BACK,q.y0+q.h,q.z0,c+k*(BACK+.2),y,q.z1,st.wall);if(q.y0>DECK+.1)span(c+k*BACK,DECK,q.z0,c+k*(BACK+.2),q.y0-.25,q.z1,st.wall)}
          from=q.z1
        }
        span(c+k*(BACK-.015),DECK+3.1,a,c+k*BACK,DECK+3.35,b,st.trim,B)
      }
      // Over the platforms the lamps hang at one height, under decks and vaults alike.
      for(let z=Math.ceil(a/3)*3;z<b;z+=3)for(const k of [-1,1]){
        if(y===LOW)stand('luminaire',c+k*4.4,LOW-.07,z)
        else{stand('luminaire',c+k*3.6,TOP-.07,z);if(!st.halls.some(h=>z>h.z0-1&&z<h.z1+1))stand('luminaire',c+k*3.6,DECK+4.7,z)}
      }
    }
    for(const h of st.halls){
      const a=h.dir>0?h.z0:h.z1,inside=a>z0&&a<z1,end=h.foot+h.dir*3
      span(c-BACK,LOW,end,c+BACK,TOP,end+h.dir*.2,st.wall)
      if(inside)span(c-BACK,LOW,a,c+BACK,HALL,a-h.dir*.2,st.wall)
      // Underside and edge of the hall floor, then the glass balustrade between the flights.
      const lip=h.dir>0?h.z1:h.z0
      span(c-BACK,HALL-.5,h.z0,c+BACK,HALL-.25,h.z1,st.ceiling);span(c-BACK,HALL-.5,lip,c+BACK,HALL,lip-h.dir*.06,st.trim,B)
      V.add(c,HALL+.55,lip,LANE*2,1,.04,0xffffff);B.add(c,HALL+1.08,lip,LANE*2+.1,.07,.09,STEEL)
      for(let i=-4;i<=4;i++)B.add(c+i*LANE/4,HALL+.52,lip,.05,1.05,.05,STEEL)
      if(inside)for(let z=h.z0+2;z<h.z1;z+=3)for(const k of [-1,1])L.add(c+k*4.4,HALL-.52,z,.22,.05,1.9,0xfff6e2)
      for(const k of [-1,1]){
        const q=st.zones.find(q=>q.kind==='steps'&&q.z0===(h.dir>0?h.z1:h.foot)&&(q.x0-c)*k>0);flight(q,0,undefined,true)
        // Glass side of the flight.
        for(let i=1;i<12;i++){const z=lip+h.dir*RUN*i/12,y=HALL+(DECK-HALL)*i/12;B.add(c+k*LANE,y+.5,z,.04,.95,.04,STEEL)}
        const w=label((k*h.dir<0?'Quai  '+ends[k]+'  →':'←  Quai  '+ends[k]),768,96,'#f3b23a','#15171a',.56);card(w,3.1,.39,c+k*4.1,HALL+2.75,lip-h.dir*.4,h.dir>0?Math.PI:0)
      }
      // Ticket booth and gates.
      if(h.plain){
        // No gates between two lines: only which one is ahead.
        card(label(st.line.name.toUpperCase()+'  ·  '+ends[1]+'  /  '+ends[-1],1024,96,st.line.color,st.line.ink,.56),7,.62,c,HALL+2.9,h.dir>0?h.z0+.03:h.z1-.03,h.dir>0?0:Math.PI)
        continue
      }
      const [bx0,bz0,bx1,bz1]=h.booth
      span(bx0,HALL,bz0,bx1,HALL+1,bz1,st.trim,B);span(bx0,HALL+2.2,bz0,bx1,HALL+2.5,bz1,INK,B);V.add(c,HALL+1.6,h.dir>0?bz1:bz0,4,1.2,.03,0xffffff)
      for(const x of [bx0+.05,bx1-.05])for(const z of [bz0+.05,bz1-.05])B.add(x,HALL+1.6,z,.09,1.2,.09,INK)
      for(const k of [-1,1])stand('distributrice',k>0?bx1:bx0,HALL,(bz0+bz1)/2,-k*Math.PI/2)
      for(let i=-6;i<=6;i++){stand('tourniquet',c+i*1.2,HALL,h.gates,h.dir>0?Math.PI:0);L.add(c+i*1.2,HALL+1.03,h.gates-h.dir*.38,.1,.02,.13,i%3?0x5fe08a:0x4db4ff)}
      card(label('MÉTRO '+st.name.toUpperCase(),1024,128),5.6,.7,c,HALL+2.95,(h.dir>0?h.z0+.03:h.z1-.03),h.dir>0?0:Math.PI)
    }
    for(const [z,out] of [[z0,-1],[z1,1]]){
      const hall=st.halls.some(h=>(h.dir>0?h.z1:h.z0)===z),top=hall?HALL-.4:LOW
      for(const k of [-1,1])span(c+k*3.4,BED,z,c+k*(BACK+.1),top,z+out*.2,st.wall)
      span(c-3.4,-8.7,z,c+3.4,top,z+out*.2,st.wall);stand('portail',c,BED,z+out*.04,out<0?Math.PI:0)
    }
    // Track bed, platform edges, benches, names and coloured panels.
    for(let i=0;i<25;i++)stand('voie',c,BED,z0+(i+.5)*LENGTH/25)
    for(const k of [-1,1]){
      span(c+k*EDGE,BED,z0,c+k*BACK,DECK,z1,FLOOR);span(c+k*EDGE,DECK,z0,c+k*(EDGE+.5),DECK+.006,z1,0xe5bd3c,B);span(c+k*(EDGE-.03),DECK-.14,z0,c+k*EDGE,DECK,z1,PALE,B)
      // Marks on the floor where the doors stop.
      for(let n=0;n<cars;n++)for(const d of DOORS){const z=(z0+z1)/2+(n-(cars-1)/2)*CAR+d;span(c+k*(EDGE+.55),DECK,z-DOOR,c+k*(EDGE+1.25),DECK+.008,z+DOOR,0x2f6fae,B)}
      const ry=k>0?-Math.PI/2:Math.PI/2,x=c+k*(BACK-.03)
      for(let z=z0+9;z<z1-5;z+=13.5)if(clear(k,z,2))card(names,3.6,.45,x,DECK+2.45,z,ry)
      const tones=[st.trim,st.ceiling,PALE,0x2f5f86,0xd9a23c]
      for(let z=z0+15.6;z<z1-10;z+=13.5){
        const low=st.halls.some(h=>z>Math.min(h.z0,h.foot)-3&&z<Math.max(h.z1,h.foot)+3);if(low||!clear(k,z,2))continue
        for(let i=0;i<9;i++)for(let j=0;j<4;j++)if(r()<.8)B.add(x,DECK+1.1+j*.38,z+(i-4)*.38,.05+r()*.06,.35,.35,tones[Math.floor(r()*5)])
      }
      const way=label('Direction  '+ends[k],768,96,st.line.color,st.line.ink,.58)
      // Not above the stairs: one would walk through it.
      for(let z=z0+18;z<z1-8;z+=34)if(!st.halls.some(h=>z>Math.min(h.foot,h.dir>0?h.z1:h.z0)-.3&&z<Math.max(h.foot,h.dir>0?h.z1:h.z0)+.3))for(const f of [0,Math.PI]){card(way,2.6,.33,c+k*4.1,DECK+3.3,z+(f?-.04:.04),f);B.add(c+k*4.1,DECK+3.3,z,2.66,.37,.06,INK)}
    }
    // Signs to the other line: over the mouths of the corridors, on both sides.
    // Corridors from the platforms go down, those from the halls go up.
    for(const deeper of [true,false]){
      const to=st.parts.slice(1).filter(o=>o.dy<st.dy===deeper).sort((a,b)=>Math.abs(a.dy-st.dy)-Math.abs(b.dy-st.dy));if(!to.length)continue
      const w=label('CORRESPONDANCE   '+to.map(o=>o.line.name).join('  ·  '),1024,96,to[0].line.color,to[0].line.ink,.6)
      if(deeper)for(const k of [-1,1])for(const q of mouths(k))card(w,3.8,.36,c+k*(BACK-.04),DECK+3.62,(q.z0+q.z1)/2,k>0?-Math.PI/2:Math.PI/2)
      else for(const h of st.halls)if(h.plain)for(const q of around)if(q.kind==='room'&&q.z0<h.z1&&q.z1>h.z0)for(const k of [-1,1])if(Math.abs((k>0?q.x0:q.x1)-c-k*BACK)<.05)card(w,3.8,.36,c+k*(BACK-.04),HALL+3.14,(q.z0+q.z1)/2,k>0?-Math.PI/2:Math.PI/2)
    }
    for(const [x0,q0,x1,q1,k] of st.benches){stand('banc',c+k*(BACK-.33),DECK,(q0+q1)/2,k*Math.PI/2);stand('poubelle',c+k*(BACK-.26),DECK,q1+.9,k*Math.PI/2)}

    // Doors back up to the street.
    for(const e of entrances.filter(e=>e.st===st)){
      const {x,z}=st.local(e.door.x,e.door.z),o=st.local(st.px+e.door.ix,st.pz+e.door.iz),ix=Math.round(o.x),iz=Math.round(o.z),X=!!iz,ry=Math.atan2(ix,iz),off=d=>[x+ix*d,z+iz*d],put=(o,y,d,w,h,t,color,to=B)=>{const [a,b]=off(d);to.add(a+(X?o:0),y-st.dy,b+(X?0:o),X?w:t,h,X?t:w,color)}
      put(0,1.15,.02,2.1,2.3,.02,0xffffff,D)
      for(const o of [-1.08,0,1.08])put(o,1.18,.05,.09,2.36,.08,STEEL);for(const y of [.06,2.34])put(0,y,.05,2.2,.1,.08,STEEL);for(const o of [-.22,.22])put(o,1.1,.11,.05,.5,.05,INK)
      const [a,b]=off(.06);card(label('SORTIE   '+e.name,1024,110,'#15171a','#ffd45e',.52),3,.32,a,2.62-st.dy,b,ry)
    }
    const shellMat=[shell('.30','.10','.5'),shell('.22','.075','.5'),shell('.45','.45','0.')][st.tile]
    G.add(W.mesh(shellMat,cube,false),B.mesh(flat,cube,false),L.mesh(bright,cube,false),V.mesh(glass,cube,false),D.mesh(outside,cube,false))
    for(const name in K)G.add(K[name].mesh(skin,model(name),false))
    for(const m of G.children)if(m.isInstancedMesh)m.receiveShadow=false
    G.visible=false;scene.add(G);return G
  })

  // ——— Tunnels between the stations, in stretches the camera can cull
  // and draw simpler further out.
  const ring=mergeGeometries([model('tunnel'),model('voie')]),hoop=mergeGeometries([model('tunnel-loin'),model('voie-loin')]),stretches=[]
  for(const line of lines){
    if(!line.stations.length)continue
    // Lamps hang where the main coordinate of a stretch is a multiple of 18 m: the
    // shader finds them again without knowing the line.
    const {track}=line,dark={};for(const k of ['x','z'])dark[k]=paint('diffuseColor.rgb*=.8+.35*vnoise(vec2((p.x+p.z)*.5,p.y*1.4));',{tunnel:'p.'+k,options:{vertexColors:true}})
    const axisOf=q=>Math.abs(Math.sin(q.a))>Math.SQRT1_2?'x':'z',r=generator(66)
    // Trains turn round beyond the last stations: nothing to draw much further.
    const start=Math.max(8,line.stations[0].s-BEYOND-200),end=Math.min(track.at(-1).s-8,line.stations.at(-1).s+BEYOND+200)
    let B=new Boxes(),L=new Boxes(),n=0,axis='z'
    const flush=()=>{
      const list=[[B,dark[axis],ring],[B,dark[axis],hoop],[L,bright,cube]].map(([b,m,g])=>{if(!b.m.length)return null;const o=b.mesh(m,g,false);o.position.y=line.dy;o.updateMatrix();scene.add(o);return o})
      const o=list[0]||list[2];if(o)stretches.push({near:list[0],far:list[1],lamps:list[2],c:o.boundingSphere.center,r:o.boundingSphere.radius,y:line.dy})
      B=new Boxes();L=new Boxes()
    }
    const gap=s=>Math.min(...line.stations.map(o=>Math.abs(s-o.s)))-LENGTH/2
    for(let s=start;s<end;s+=6){
      const d=gap(s+3);if(d<1)continue
      // Cut the last piece flush with the platform ends.
      const st=d<6&&line.stations.find(o=>Math.abs(s+3-o.s)<LENGTH/2+6),len=st?9.5:6.3,p=at(st?st.s+Math.sign(s+3-st.s)*(LENGTH/2+4.75):s+3,0,line)
      if(axisOf(p)!==axis){flush();axis=axisOf(p)}
      B.add(p.x,BED,p.z,1,1,len/6.1,[0xffffff,0xf1f0ee,0xe5e3e0][Math.floor(r()*3)],-p.a)
      if(++n%20===0)flush()
    }
    flush()
    for(let i=1;i<track.length;i++){
      const o=track[i-1],q=track[i],k=axisOf(q),m=Math.floor(Math.max(o[k],q[k])/18)*18;if(q.s<start||q.s>end||m<=Math.min(o[k],q[k])||gap(q.s)<=2)continue
      const e=at(o.s+(q.s-o.s)*(m-o[k])/(q[k]-o[k]),0,line);for(const w of [-1,1])L.add(e.x+Math.cos(q.a)*w*3.36,BED+3.1,e.z+Math.sin(q.a)*w*3.36,.1,.14,.9,0xffe2ae,-q.a)
    }
    flush()
  }

  // ——— Trains: a car modelled once, placed as often as there are in sight
  const E=CAR/2-.12,FLEET=5,CARS=Math.max(...lines.map(l=>l.cars))
  const pile=(g,m,n)=>{const o=new T.InstancedMesh(g,m,n);o.frustumCulled=false;o.count=0;o.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(o);return o}
  const parts=Object.fromEntries([['voiture',4],['voiture-loin',FLEET*CARS],['bout',8],['bout-loin',FLEET*CARS*2],['nez',4],['nez-loin',FLEET*2],['porte',FLEET*CARS*12],['phare',FLEET*4],['poste',1],['manette',1]].map(([k,n])=>[k,pile(model(k),skin,n)]))
  const panes=pile(cube,glass,FLEET*CARS*8)
  // The full model close by, as long as there is room for one more.
  const pick=(name,d,reach)=>d<reach&&parts[name].count<parts[name].instanceMatrix.count?parts[name]:parts[name+'-loin']
  // Next-stop screens at both ends of every car.
  const screens=Array.from({length:FLEET},()=>{const c=document.createElement('canvas');c.width=512;c.height=64;const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return {c,map,text:'',mesh:pile(face,new T.MeshBasicMaterial({map}),CARS*2+2)}})
  const write=(s,text)=>{if(s.text===text)return;s.text=text;const x=s.c.getContext('2d');x.fillStyle='#0b0d10';x.fillRect(0,0,512,64);x.fillStyle='#ffb84a';x.font='600 40px "Barlow Condensed"';x.textAlign='center';x.textBaseline='middle';x.fillText(text,256,34,496);s.map.needsUpdate=true}
  const O=new T.Object3D(),K=new T.Color();O.rotation.order='YXZ'
  const put=(mesh,x,y,z,yaw,sx=1,sy=1,sz=1,color,pitch=0)=>{O.position.set(x,y,z);O.rotation.set(pitch,yaw,0);O.scale.set(sx,sy,sz);O.updateMatrix();if(color!==undefined)mesh.setColorAt(mesh.count,K.set(color));mesh.setMatrixAt(mesh.count++,O.matrix)}
  const all=[...Object.values(parts),panes,...screens.map(s=>s.mesh)]
  // The middle screen of the driver's desk.
  const dash=(()=>{const c=document.createElement('canvas');c.width=352;c.height=160;const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(face,new T.MeshBasicMaterial({map}));mesh.scale.set(.46,.21,1);mesh.rotation.order='YXZ';scene.add(mesh);return {c,map,mesh,text:'',push:0}})()
  function tell(b){
    const v=Math.round(b.v*3.6),left=Math.round(b.left/5)*5,text=v+b.next+left+b.tip.length;if(dash.text===text)return
    dash.text=text;const x=dash.c.getContext('2d'),ink=(t,px,c,u,y,w,a='left')=>{x.fillStyle=c;x.font='600 '+px+'px "Barlow Condensed"';x.textAlign=a;x.textBaseline='middle';x.fillText(t,u,y,w)}
    x.fillStyle='#0a1a26';x.fillRect(0,0,352,160);ink(String(v),104,'#f4f8fa',150,66,140,'right');ink('km/h',26,'#8fd0ff',158,92,60)
    ink(b.next,30,'#ffd45e',338,40,120,'right');ink(left+' m',34,'#f4f8fa',338,84,120,'right')
    x.fillStyle='#1d3a4e';x.fillRect(14,128,324,16);x.fillStyle=b.tip==='Freine !'?'#ff5a48':'#5fe08a';x.fillRect(14,128,324*Math.min(1,Math.max(0,1-b.left/600)),16);dash.map.needsUpdate=true
  }
  function convoy(list,game,dt){
    const m=game.metro,p=game.walker;dash.mesh.visible=false
    for(const m of all)m.count=0
    list.forEach((t,i)=>{
      const side=t.dir*SIDE,{cars:length,dy}=t.line,deck=DECK+dy,next=t.stay&&t.stop>=0?stations[t.stop].name:t.stop>=0?'Prochaine station : '+stations[t.stop].name:'Hors service',off=Math.abs(deck-p.base)
      const away=q=>Math.hypot(q.x-p.x,q.z-p.z)+off
      write(screens[i],next)
      for(let n=0;n<length;n++){
        const u=(n-(length-1)/2)*CAR,q=at(t.s+u,side,t.line),c=Math.cos(q.a),s=Math.sin(q.a),spot=(x,z)=>[q.x+c*x-s*z,q.z+s*x+c*z],d=away(q)
        put(pick('voiture',d,15),q.x,deck,q.z,-q.a)
        for(const k of [-1,1]){
          for(const d of DOORS)for(const e of [-1,1]){const [x,z]=spot(k*1.215,d+e*(DOOR/2+(k===t.dir?t.open*(DOOR-.06):0)));put(parts.porte,x,deck,z,-q.a)}
          for(const [m,l] of [[-7.1,2],[-2.6,3.4],[2.6,3.4],[7.1,2]]){const [x,z]=spot(k*1.23,m);put(panes,x,deck+1.42,z,-q.a,.01,1,l-.14)}
          // A cab at either end of the train, a way through everywhere else.
          const cab=k<0?n===length-1:n===0,[x,z]=spot(0,k*(cab?6.02:E-.17));put(screens[i].mesh,x,deck+(cab?1.96:2.17),z,-q.a+(k>0?Math.PI:0),1.9,.21,1)
          if(!cab)put(pick('bout',d,15),q.x,deck,q.z,-q.a+(k>0?Math.PI:0))
        }
      }
      for(const e of [-1,1]){
        // In the frame of the nose: x to its right, f ahead of it.
        const q=at(t.s+e*(length*CAR/2-.12),side,t.line),yaw=-q.a+(e<0?Math.PI:0),c=Math.cos(yaw),s=Math.sin(yaw),spot=(x,f)=>[q.x+c*x-s*f,q.z-s*x-c*f],mine=m.cab?.id===t.id&&e===t.dir
        if(mine){
          put(parts.poste,q.x,deck,q.z,yaw);dash.push+=(m.cab.push-dash.push)*(1-Math.exp(-dt*10))
          const [x,z]=spot(.58,-.42);put(parts.manette,x,deck+.9,z,yaw,1,1,1,undefined,-.45*dash.push)
          const [u,v]=spot(0,-.175);dash.mesh.position.set(u,deck+.988,v);dash.mesh.rotation.set(.36-Math.PI/2,yaw,0);dash.mesh.visible=true;tell(m.board);continue
        }
        put(pick('nez',away(q),28),q.x,deck,q.z,yaw)
        for(const k of [-1,1]){const [x,z]=spot(k*.9,.365);put(parts.phare,x,deck+.62,z,yaw-k*.42,1,1,1,e===t.dir?0xfff6d8:0xff2a20)}
        const [x,z]=spot(0,.33);put(screens[i].mesh,x,deck+2.2,z,yaw+Math.PI,1.3,.17,1)
      }
    })
    for(const m of all){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  }

  let heading=0,eye=1.62,floor=0,visit=null
  const day=new T.Color(0xdfeaf0),night=new T.Color(0x1b2433)
  return {
    scene,
    draw(game,dt,cam,look=0){
      const p=game.walker,m=game.metro,t=game.clock,speed=Math.abs(p.speed)
      if(visit!==m){visit=m;heading=p.a+look;floor=p.base;eye=1.62}
      heading+=delta(p.a+look,heading)*(1-Math.exp(-dt*16));floor+=(p.base-floor)*(1-Math.exp(-dt*18));eye+=((game.stance==='crouch'?.95:1.62)-eye)*(1-Math.exp(-dt*9))
      const v=m.ride?.v||0,sway=v*.00035
      cam.position.set(p.x,floor+eye+Math.sin(t*9)*.012*Math.min(1,speed)+Math.sin(t*23)*sway,p.z);cam.rotation.set(-.07,-heading,Math.sin(t*3.1)*v*.0002)
      cam.fov=cam.aspect<.85?82:70;cam.near=.05;cam.updateProjectionMatrix();cam.updateMatrixWorld()
      outside.color.lerpColors(day,night,env.night.value)
      const far=q=>Math.hypot(q.x-p.x,q.z-p.z)
      stations.forEach((s,i)=>groups[i].visible=far(s.mid)<500)
      const near=m.trains.map(t=>[far(at(t.s,0,t.line))+(Math.abs(DECK+t.line.dy-p.base)>7?150:0),t]).filter(q=>q[0]<430).sort((a,b)=>a[0]-b[0]).slice(0,FLEET).map(q=>q[1])
      for(const o of stretches){const d=Math.hypot(o.c.x-p.x,o.c.z-p.z,Math.max(0,Math.abs(o.y+DECK-p.base)-3)*12)-o.r,near=d<45,seen=d<520;if(o.near){o.near.visible=near;o.far.visible=seen&&!near}if(o.lamps)o.lamps.visible=seen}
      convoy(near,game,dt)
      for(const n of m.people)people.person(n,t,game.season===2)
      people.flush();return heading
    }
  }
}

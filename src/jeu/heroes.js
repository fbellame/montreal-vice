// Buildings modelled one by one, from observation, instead of drawn from the
// general facade rules. wall() dresses an edge: a list of
// [from, to, facade kind, variant, colour]. Kinds are read by buildings.js.
import * as T from 'three'
import {looks,indoors} from './city.js'
import {extra} from './packs-view.js'
import {env} from './materials.js'

export const BLOCK=5,GLASS=6,SCHOOL=7,LOFT=8,PANEL=9,MARKET=10,ZINC=12,DRUM=13
// Does this side touch a neighbour?
export const party=(n,u,v)=>indoors((u.x+v.x)/2+n[0]*.6,(u.z+v.z)/2+n[2]*.6)
const loft=color=>({trim:0x5a7384,wall:(n,u,v,L)=>[[0,L,LOFT,0,color]]})
export const heroes={
  [looks.school]:{trim:0xd8d6cf,wall:(n,u,v,L)=>{
    const x=(u.x+v.x)/2,z=(u.z+v.z)/2
    if(x>105&&z<-1021.6&&z>-1054&&L<9)return [[0,L,DRUM,0,0x9a938a]]
    return [[0,L,SCHOOL,x<26?2:1,0xb3936a]]
  }},
  [looks.audi]:{trim:0x3a3f42,wall:(n,u,v,L)=>[[0,L,PANEL,n[0]>.9||n[2]<-.3?1:0,0xe3e4e2]]},
  [looks.garage]:{trim:0xd5d9db,wall:(n,u,v,L)=>n[2]>.9?[[0,L,GLASS,0,0xc9cdd0]]:n[0]>.9&&u.z>-1000||n[0]>.9&&v.z>-1000?[[0,L-32,BLOCK,1,0xdcd9d0],[L-32,L,GLASS,0,0xc9cdd0]]:[[0,L,BLOCK,L>12?1:0,0xdcd9d0]]},
  [looks.vw]:{trim:0x25292c,wall:(n,u,v,L)=>[[0,L,PANEL,L>6&&(n[0]<-.9||n[2]<-.9)?1:0,0xb9c3cc]]},
  [looks.market]:{trim:0x50565b,wall:(n,u,v,L)=>{
    if(n[0]>.9&&L>40)return [[0,6,MARKET,1,0xc08a45],[6,17,MARKET,0,0xa8452c],[17,26.5,MARKET,2,0xc08a45],[26.5,28,MARKET,0,0xa8452c],[28,37.5,MARKET,2,0xc08a45],[37.5,L,MARKET,0,0xa8452c]]
    if(n[2]<-.9)return [[0,L-7,MARKET,1,0xa8452c],[L-7,L,MARKET,1,0xc08a45]].map(q=>q)
    return [[0,L,MARKET,3,0xb39a74]]
  }},
  [looks.gaspe]:loft(0xb79c78),[looks.viateur]:loft(0xa9a59c),[looks.casgrain]:loft(0xb9b2a4),[looks.north]:loft(0x9f9a92),
  ...extra.heroes
}
export const facades=`
    float n=max(1.,vInfo.w),fh=H/n,fl=floor(y/fh),ly=y-fl*fh,on=step(hash(vec2(floor(u/2.6)+seed+vWorld.x*0.,fl+L)),.42);
    vec3 dir=normalize(vWorld-cameraPosition);
    vec3 heaven=mix(vec3(.42,.52,.6),vec3(.05,.06,.12),night);
    vec3 glass=mix(vec3(.05,.07,.09),heaven,.2+.5*pow(1.-abs(dir.y),3.)*(.6+.4*vnoise(vec2(u*.35+seed,y*.3))));
    int variant=int(seed+.5);float fine=1.-smoothstep(.03,.12,px);
    // Showroom glazing with a row of parked cars behind it.
    vec3 hall=mix(glass,vec3(.3,.31,.32),.35+.4*night);
    float cx=mod(u,6.2)-3.1,body=box(vec2(cx,y),vec2(0.,1.12),vec2(2.15,.27),.05),cab=box(vec2(cx,y),vec2(-.15,1.55),vec2(1.35-(y-1.35)*1.1,.27),.05);
    vec3 paint=hash(vec2(floor(u/6.2),3.))<.5?vec3(.8,.82,.84):vec3(.5,.06,.05);
    hall=mix(hall,mix(paint,glass,.25),body);hall=mix(hall,vec3(.12,.14,.16),cab);
    hall=mix(hall,vec3(.04),1.-smoothstep(.3,.36,length(vec2(abs(cx)-1.35,y-.86))));
    // Brick in world metres, so that courses run on from one bay to the next.
    float along=abs(dir.x)+1.>0.?dot(vWorld.xz,abs(dFdx(vWorld.x))+abs(dFdy(vWorld.x))>abs(dFdx(vWorld.z))+abs(dFdy(vWorld.z))?vec2(1.,0.):vec2(0.,1.)):0.;
    float row=floor(y/.2),b=along/.42+.5*mod(row,2.);
    vec3 brick=c*(.92+.14*vnoise(vec2(along*.5,y*.5)));
    brick=mix(brick,brick*.76+.04,max(step(.95,fract(b)),step(.86,fract(y/.2)))*fine*.55)+fine*.05*(hash(vec2(floor(b),row))-.5);
    if(kind==5){ // painted split-face block on a dark base
      float r=floor(y/.42),q=along/.85+.5*mod(r,2.);
      c*=.9+.14*hash(vec2(floor(q),r))+.08*vnoise(vec2(along*3.,y*3.));c=mix(c,c*.8,max(step(.97,fract(q)),step(.94,fract(y/.42)))*fine);
      c=mix(c,vec3(.17,.18,.2),step(y,1.));
      if(variant==1){float w=box(vec2(mod(u,6.4)-3.2,ly),vec2(0.,fl<.5?2.:2.2),vec2(1.55,fl<.5?1.15:.75),e),m=step(abs(abs(mod(u,6.4)-3.2)-.52),.035);c=mix(c,mix(glass,vec3(.15),m),w);lamp+=w*on*night*vec3(.8,.78,.65)*.55;}
    }else if(kind==6){ // tall glass hall, aluminium grid
      float m=max(step(.485,abs(fract(u/2.4)-.5)),step(.475,abs(fract(y/1.95)-.5)));
      vec3 w=y<3.4?hall:glass*1.05;c=mix(w,c,max(m,step(H-.55,y)));c=mix(c,vTrim,step(y,.3));
      lamp+=(1.-m)*step(.3,y)*step(y,H-.55)*night*mix(vec3(.62,.62,.56),vec3(.35,.4,.42),step(3.4,y))*.7;
    }else if(kind==7){ // beige brick below, pale metal and ribbon windows above
      c=brick;float high=step(H*.6,y),mod9=hash(vec2(floor(along/9.),4.));
      float strip=step(H*.68,y)*step(y,H*.88),bar=max(step(.47,abs(fract(along/1.5)-.5)),step(abs(y-H*.77),.03));
      if(variant==1){
        vec3 tole=vTrim*(.86+.14*step(.5,fract(along/.3))*fine);
        c=mix(c,tole,high);float w=strip*step(mod9,.62);c=mix(c,mix(glass,vec3(.16,.13,.11),bar),w);lamp+=w*(1.-bar)*on*night*vec3(.85,.85,.72)*.6;
        float low=box(vec2(mod(along,7.5)-3.75,y),vec2(0.,1.9),vec2(1.9,.32),e)*step(.45,hash(vec2(floor(along/7.5),8.)));c=mix(c,glass*.8,low);
        c=mix(c,vec3(.86,.85,.82),step(abs(y-H*.6),.09));
      }else{
        float w=box(vec2(mod(along,5.4)-2.7,ly),vec2(0.,fh*.56),vec2(1.75,.62),e),mm=step(.46,abs(fract(along/.9)-.5));c=mix(c,mix(glass,vec3(.16,.12,.1),mm),w);lamp+=w*(1.-mm)*on*night*vec3(.85,.85,.72)*.6;
        c=mix(c,c*.72,step(fh-.3,ly));
      }
    }else if(kind==8){ // concrete frame, long ribbons of factory sash
      float n2=max(1.,floor(L/6.)),bw=L/n2,x=abs(mod(u,bw)-bw*.5),col=step(bw*.5-.3,x);
      c*=.88+.2*vnoise(vec2(u*.35,y*.12))*(.7+.5*vnoise(vec2(u*3.,y*.25)));
      float w=step(1.5,ly)*step(ly,fh-.5)*(1.-col);if(y<fh)w=step(.8,ly)*step(ly,fh-.7)*(1.-col);
      float bar=max(step(.47,abs(fract(u/bw*5.)-.5)),step(abs(ly-fh*.66),.04));
      vec3 blind=mix(glass*vec3(.9,1.05,1.2),vec3(.62,.66,.68),.5*step(.7,hash(vec2(floor(u/bw*5.),fl+seed))));
      c=mix(c,mix(blind,vTrim,bar*.8),w);c*=1.-.12*(1.-w)*(1.-col)*step(ly,1.5);
      lamp+=w*(1.-bar)*on*night*vec3(.95,.85,.62)*.6;
    }else if(kind==9){ // aluminium panels
      c*=.95+.08*hash(floor(vec2(u/2.4,y/1.35)));c=mix(c,c*.68,max(step(.985,fract(u/2.4)),step(.975,fract(y/1.35)))*fine);
      if(variant==1&&y<fh){
        float m=step(.485,abs(fract(u/2.4)-.5)),w=step(.35,y)*step(y,fh*.68);c=mix(c,mix(hall,vTrim,m),w);lamp+=w*(1.-m)*night*vec3(.62,.62,.58)*.75;
      }else if(variant==1){
        float w=box(vec2(mod(u,7.2)-3.6,ly),vec2(0.,1.8),vec2(2.5,1.),e),m=step(abs(mod(u,7.2)-3.6),.05);c=mix(c,mix(glass,vTrim,m),w);lamp+=w*on*night*vec3(.8,.78,.65)*.5;
      }
    }else if(kind==10){ // supermarket: red and ochre brick
      c=brick;
      if(variant==1){float w=step(.6,y)*step(y,3.)*step(.35,u)*step(u,L-.35),m=step(.475,abs(fract(u/1.4)-.5));
        vec3 shelf=mix(glass,mix(vec3(.5,.42,.3),vec3(.6,.62,.55),step(.5,fract(y*1.6))),.3);
        c=mix(c,mix(shelf,vec3(.7,.7,.68),m),w);lamp+=w*(1.-m)*night*vec3(.95,.92,.8)*.7;}
      if(variant==2)c=mix(c,vec3(.66,.67,.67)*(.88+.12*step(.5,fract(y/.16))*fine)*(1.-.35*step(.49,abs(fract(u/3.17)-.5))),step(3.6,y));
      c=mix(c,vTrim,step(H-.55,y));
    }else if(kind==12){ // standing-seam metal
      c*=.93+.08*vnoise(vec2(u*.7,y*.5));c=mix(c,c*.66,step(.9,fract(u/.42))*(1.-smoothstep(.06,.2,px)));
    }${extra.glsl}else{ // round workshop wing: concrete rings, corrugated panels, dark slots
      float t=y/H;vec3 tole=vec3(.74,.75,.74)*(.8+.2*step(.5,fract(along/.22))*fine);
      c*=.9+.14*vnoise(vec2(along*.6,y));
      float band=max(step(.3,t)*step(t,.56),step(.68,t)*step(t,.9));
      c=mix(c,tole,band);float slot=band*step(abs(u-L*.5),.55);c=mix(c,vec3(.07,.06,.05),slot);
      c=mix(c,vec3(.13,.125,.12),step(t,.2)*step(.35,abs(u-L*.5)));
    }
`
// ——— Volumes and signs, placed on an edge: a metres along, y up, o outwards
const plateOf=(w,h,draw)=>{const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);draw(c.getContext('2d'),c.width,c.height);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const write=(x,text,font,color,cx,cy,max)=>{x.font=font;x.fillStyle=color;x.textAlign='center';x.textBaseline='middle';x.fillText(text,cx,cy,max)}
const rings=(x,cx,cy,r,color)=>{x.strokeStyle=color;x.lineWidth=r*.2;for(let i=0;i<4;i++){x.beginPath();x.arc(cx+(i-1.5)*r*1.5,cy,r,0,7);x.stroke()}}
const badge=(x,w,h)=>{x.fillStyle='#2b3034';x.fillRect(0,0,w,h);rings(x,w/2,h/2,w*.125,'#e6e9ea')}
const board=(x,w,h)=>{x.fillStyle='#8f969b';x.fillRect(0,0,w,h);x.fillStyle='#24292c';x.fillRect(0,0,w,h*.3);rings(x,w/2,h*.15,w*.13,'#e6e9ea');write(x,'Audi','700 '+w*.24+'px Barlow, sans-serif','#c4001a',w/2,h*.42)}
const wolf=(x,w,h)=>{const r=w*.46;x.fillStyle='#e9edf0';x.beginPath();x.arc(w/2,h/2,r,0,7);x.fill();x.fillStyle='#16233f';x.beginPath();x.arc(w/2,h/2,r*.9,0,7);x.fill();x.save();x.beginPath();x.arc(w/2,h/2,r*.8,0,7);x.clip();x.strokeStyle='#e9edf0';x.lineWidth=r*.16;for(const p of [[-.42,-.9,0,-.08,.42,-.9],[-.85,-.55,-.36,.8,0,.08,.36,.8,.85,-.55]]){x.beginPath();for(let i=0;i<p.length;i+=2)x.lineTo(w/2+p[i]*r,h/2+p[i+1]*r);x.stroke()}x.restore()}
const superc=(x,w,h)=>{x.fillStyle='#d3141b';x.fillRect(0,0,w,h);x.font='italic 800 '+h*.66+'px Barlow, sans-serif';x.textBaseline='middle';const a=x.measureText('Super ').width,b=x.measureText('C').width,s=(w-a-b)/2;x.textAlign='left';x.fillStyle='#fff';x.fillText('Super ',s,h*.54);x.fillStyle='#ffd21f';x.fillText('C',s+a,h*.54)}

export function heroDetails(scene,Boxes,buildings){
  const B=new Boxes(),faces=[]
  const panel=(x,y,z,yaw,w,h,draw,glow=1)=>{const map=plateOf(w,h,draw),m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,transparent:true,emissive:0xffffff,emissiveMap:map}));m.position.set(x,y,z);m.rotation.y=yaw;m.userData.glow=glow;scene.add(m);faces.push(m)}
  for(const b of buildings){
    const hero=heroes[b.look];if(!hero)continue
    const edges=b.p.map((u,i)=>{
      const v=b.p[(i+1)%b.p.length],L=Math.hypot(v.x-u.x,v.z-u.z)||1,dx=(v.x-u.x)/L,dz=(v.z-u.z)/L,nx=dz,nz=-dx,yaw=Math.atan2(-dz,dx)
      const at=(a,o)=>[u.x+dx*a+nx*o,u.z+dz*a+nz*o]
      return {L,nx,nz,u,v,at,
        box(a,y,o,w,h,d,c){const [x,z]=at(a,o);B.add(x,y,z,w,h,d,c,yaw)},
        sign(a,y,w,h,draw,o=.14,glow=1){const [x,z]=at(a,o);panel(x,y,z,Math.atan2(nx,nz),w,h,draw,glow)}}
    })
    const side=(nx,nz)=>edges.filter(e=>e.nx*nx+e.nz*nz>.9).sort((a,c)=>c.L-a.L)
    const [E]=side(1,0),[W]=side(-1,0),[N]=side(0,-1),H=b.height
    const X=b.p.map(q=>q.x),Z=b.p.map(q=>q.z),x0=Math.min(...X),x1=Math.max(...X),z0=Math.min(...Z),z1=Math.max(...Z)
    if(hero.details){hero.details({b,edges,H,boxes:B,party});continue}
    // Coping all around, so the parapet has an edge against the sky.
    for(const e of edges)if(e.L>1)e.box(e.L/2,H+.5,-.12,e.L+.1,.14,.5,0x4c4e50)
    if(b.look===looks.school){
      const w=side(-1,0).sort((a,c)=>a.u.x-c.u.x)[0],m=w.L/2
      w.box(m,3.2,1.4,9,.3,2.9,0x9a938a);for(const o of [-4,4])w.box(m+o,1.55,2.4,.35,3.1,.35,0x9a938a)
      w.box(m,1.45,.1,6,2.7,.12,0x20262b);for(let i=-3;i<=3;i++)w.box(m+i,1.45,.18,.07,2.7,.08,0x8f9498)
      // The school's name stands low in the front garden.
      const [sx,sz]=w.at(m-13,14);B.add(sx,.75,sz,.3,1.1,6.4,0x9a938a);panel(sx-.17,.8,sz,-Math.PI/2,6,.8,(x,W,h)=>write(x,'École des métiers de l’équipement motorisé','600 '+h*.56+'px "Barlow Condensed", sans-serif','#26231f',W/2,h*.53,W*.97),.2)
      for(let i=0;i<5;i++)B.add(34+i*14,H+1,-1062+(i%2)*26,4,2,3,[0x9da2a4,0xb1b4b3][i%2])
      B.add(118,H+1.6,-996,17,3.2,9,0xc9cbca);for(const [x,z] of [[12,-1040],[52,-1050],[124,-1000]])B.add(x,H+2,z,.7,4,.7,0x6c7072)
    }
    if(b.look===looks.audi){
      E.sign(E.L/2,4.25,2.6,.95,badge,.12,.8)
      for(const e of edges)if(e.L>2)e.box(e.L/2,4.3,.12,e.L+.3,1.15,.3,0xeceded)
      E.sign(E.L/2,4.3,2.6,.95,badge,.3,.8)
    }
    if(b.look===looks.garage){
      const s=side(1,0).find(e=>Math.max(e.u.z,e.v.z)>-1000),S=side(0,1)[0]
      // Overhanging roof of the glass hall, entrance portal, rounded steel tower.
      const [rx,rz]=s.at(s.L-12,-9);B.add(rx,H+.75,rz,21,.35,27,0xd4d8da);B.add(rx,H+.3,rz,18,.7,24.4,0x9aa1a5)
      s.box(s.L-19,1.9,1,5.4,3.8,2.1,0xc6cbce);s.box(s.L-19,1.6,2.08,3,3,.06,0x1d2327);s.box(s.L-19,1.6,2.13,.07,3,.04,0xd5d9db)
      s.sign(s.L-15.4,2.6,1.5,.7,(x,w,h)=>write(x,'Audi','700 '+h*.8+'px Barlow, sans-serif','#c4001a',w/2,h*.55),.14,.5)
      for(let i=0;i<4;i++)s.box(s.L-19,.42-i*.12,2.9+i*.45,6+i*.9,.13,.95+i*.1,0x9b9184)
      const tower=new T.Mesh(new T.CylinderGeometry(3.6,3.6,H+1.7,28),new T.MeshLambertMaterial({color:0x9fb0c0}));tower.position.set(186.2,(H+1.7)/2,-1037);tower.castShadow=tower.receiveShadow=true;scene.add(tower)
      panel(189.95,H-.4,-1037,Math.PI/2,3.4,1.25,badge,.8);B.add(189.8,H-.4,-1037,.16,1.4,3.6,0x2b3034)
      const north=side(1,0).find(e=>e!==s&&e.L>20);if(north){north.box(north.L*.32,1.75,.05,4.6,3.5,.12,0x1b1e20);north.box(north.L*.32,3.6,.05,4.8,.25,.16,0x55595c)}
      // Pylon at the corner of the car park.
      B.add(194,2.7,-972,3,5.4,.5,0x8f969b);panel(194,2.7,-971.7,0,2.9,5.3,board,.7);panel(194,2.7,-972.3,Math.PI,2.9,5.3,board,.7)
      for(let i=0;i<4;i++)B.add((x0+x1)/2-4,H+1,z0+8+i*11,3,1.6,2.2,0x9da2a4)
    }
    if(b.look===looks.vw){
      W.box(W.L/2,3.95,.3,W.L*.62,.95,.7,0xd2dae0);W.sign(W.L/2,3.97,9,.75,(x,w,h)=>write(x,'Automobiles Popular','500 '+h*.8+'px Barlow, sans-serif','#2a3036',w/2,h*.54,w),.68,.4)
      W.sign(W.L-3,4,1.9,1.9,wolf,.72,.8);if(N)N.sign(3,4,1.9,1.9,wolf,.16,.8)
      B.add((x0+x1)/2,H+1,(z0+z1)/2,4,1.6,3,0x9da2a4)
    }
    if(b.look===looks.market){
      // Ochre corner tower carrying the sign, and a flat canopy around it.
      B.add(x1-4.2,H+.9,z0+3,8.6,2.8,6.2,0xc08a45);B.add(x1-4.2,H+2.4,z0+3,9,.35,6.6,0x50565b)
      E.sign(3,H+.9,5.4,1.5,superc,.32);N.sign(N.L-4.2,H+.9,6.6,1.8,superc,.3)
      E.box(7,3.35,1,15,.55,2.2,0x5d646a);N.box(N.L/2,3.35,1.2,N.L,.55,2.6,0x5d646a)
      for(let a=3;a<N.L;a+=5.6)N.box(a,1.6,2.3,.16,3.2,.16,0x50565b)
      N.box(N.L-3.4,1.4,.08,3.2,2.7,.12,0x232a2e);N.box(N.L-3.4,1.4,.16,.08,2.7,.08,0xc9cccd)
      for(let i=0;i<6;i++)N.box(N.L-7+i*.75,.5,3.1,.13,1,.13,0xe0b52c)
      for(let i=0;i<8;i++)N.box(4+i*.42,.62,1.1,.09,.75,.6,0xc9ced0)
      for(let i=0;i<6;i++)B.add(x0+7+(i%2)*14,H+1,z0+15+Math.floor(i/2)*21,3.4,2,2.6,[0x9da2a4,0xb1b4b3][i%2])
    }
    if([looks.gaspe,looks.viateur,looks.casgrain,looks.north].includes(b.look)){
      const cx=(x0+x1)/2,cz=(z0+z1)/2,long=z1-z0
      B.add(cx,H+2.4,cz,9,4.8,11,0x9b958a);B.add(cx+4,H+1.6,cz+long*.28,6,3.2,7,0x8d887e)
      for(let i=0;i<6;i++)B.add(cx-9+(i%2)*16,H+.9,z0+long*(i+1)/7,3.2,1.8,2.4,0xa3a7a8)
    }
  }
  if(B.m.length)scene.add(B.mesh())
  return ()=>{for(const m of faces)m.material.emissiveIntensity=(.04+env.night.value*.8)*m.userData.glow}
}

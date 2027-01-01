// What the great rooms are made of. Their light is baked by Blender; here come
// the grain of the wood, the veins of the marble, the drawing of the windows,
// what shines, the seats set out one by one, and the screens of the arenas.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {groups,shape} from './modeles.js'
import {noise} from './materials.js'

const vertex=`varying vec3 vAt,vN,vTo,vW;varying vec2 vUv2;
  void main(){vec4 p=vec4(position,1.);vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
    #endif
    vAt=p.xyz;vN=n;vec4 w=modelMatrix*p;vW=mat3(modelMatrix)*n;vTo=w.xyz-cameraPosition;
    #ifdef PANE
      vUv2=uv;
    #endif
    vC=color;
    #ifdef USE_INSTANCING_COLOR
      vC*=instanceColor;
    #endif
    gl_Position=projectionMatrix*viewMatrix*w;}`
const head=`varying vec3 vAt,vN,vTo,vW,vC;varying vec2 vUv2;uniform float time;uniform vec3 warm;
  ${noise}
  // The room as something polished sees it: dark below, warm above, with lamps.
  vec3 around(vec3 r){float a=atan(r.z,r.x),k=pow(vnoise(vec2(a*5.,r.y*7.)),5.);return mix(vec3(.16,.12,.09),warm,smoothstep(-.3,.85,r.y))+warm*k*3.2;}
  float line(float d,float w){float f=fwidth(d)+1e-5;return 1.-smoothstep(w-f,w+f,abs(d));}
  float seen(float size){return clamp(1.6-fwidth(vAt.x+vAt.y+vAt.z)/size*1.4,0.,1.);}`
const foot='gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
// Each material starts from the colour and the light it was given: c.
const LOOKS={
  body:'c*=.965+.07*vnoise(vAt.xz*1.7+vAt.y*2.3);',
  beton:'vec2 q=vec2(dot(vAt.xz,normalize(vec2(-n.z,n.x)+1e-4)),vAt.y);c*=.9+.12*vnoise(q*1.1)+.07*vnoise(q*9.);',
  bois:`vec3 m=abs(n);vec2 q=m.y>.6?vAt.xz:vec2(vAt.x+vAt.z,vAt.y);float g=vnoise(vec2(q.x*1.1,q.y*26.))*.6+vnoise(vec2(q.x*4.,q.y*70.))*.4;
    c*=1.+(g-.5)*.5*seen(.05);c+=c*around(r)*(.1+.5*f);`,
  dore:'float s=dot(c,vec3(.4,.5,.1));c=c*(.5+.42*around(r))+vec3(1.,.86,.55)*pow(max(0.,dot(r,normalize(vec3(.3,.9,.2)))),14.)*s*.9;c+=vec3(1.,.8,.45)*f*s*.5;',
  metal:'c=c*(.55+.5*around(r));c+=vec3(1.)*pow(max(0.,dot(r,normalize(vec3(-.2,.95,.25)))),18.)*dot(c,vec3(.33))*.8;',
  marbre:`vec2 q=vec2(vAt.x+vAt.y*.7,vAt.z+vAt.y*1.1);float v=abs(vnoise(q*1.3+vnoise(q*3.1)*1.6)-.5),w=abs(vnoise(q*3.3+7.+vnoise(q*5.)*1.2)-.5);
    c*=1.-.3*(1.-smoothstep(0.,.07,v))*.8-.12*(1.-smoothstep(0.,.05,w));c*=.92+.16*vnoise(q*.7);c+=around(r)*light*(.03+.28*f);`,
  sol:`float v=abs(vnoise(vAt.xz*2.1+vnoise(vAt.xz*4.7)*1.5)-.5);c*=1.-.14*(1.-smoothstep(0.,.06,v));c*=.94+.12*vnoise(vAt.xz*6.);
    c+=warm*light*f*.3;a=mirrorOn>.5?1.-clamp(.13+.55*f,0.,.6)*step(.5,n.y):1.;`,
  glace:`float s=abs(vnoise(vAt.xz*vec2(9.,2.)+vnoise(vAt.xz*3.)*3.)-.5);c*=.95+.05*smoothstep(0.,.1,s);c+=vec3(.9,.95,1.)*f*.16;a=mirrorOn>.5?1.-clamp(.12+.5*f,0.,.55):1.;`,
  gazon:'c*=.72+.34*vnoise(vAt.xz*31.)*seen(.05)+.17*(1.-seen(.05))+.22*vnoise(vAt.xz*2.3);',
  // Painted bands: chevrons round the columns, lozenges on the flats.
  peint:`float u=atan(n.z,n.x)/6.2832*6.,y=vAt.y;vec3 b=c;float z=fract(y*1.35+abs(fract(u)-.5)*.9);
    vec3 g=vec3(.95,.68,.22)*light,d=vec3(.10,.22,.34)*light;float near=seen(.12);
    c=mix(c,g,line(z-.5,.05)*near);c=mix(c,d,smoothstep(.55,.57,z)*(1.-smoothstep(.93,.95,z))*.75*near);vec2 o=vec2(fract(u)-.5,fract(y*1.35+.02)-.5);c=mix(c,g,(1.-smoothstep(.07,.09,length(o*vec2(1.,.8))))*near);c=mix(b*.9,c,.85);`,
  // The sky of the basilica: deeper towards the ridge, sown with gold stars.
  voute:`float k=clamp(abs(n.y),0.,1.);c=mix(c*vec3(.55,1.15,.95),c*vec3(.75,.85,1.15),smoothstep(.25,.9,k));
    vec2 q=vec2(atan(n.x,abs(n.y))*13.,vAt.z)/1.05;q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),w=fract(q)-.5;float t=atan(w.y,w.x),l=length(w),e=.14*(.62+.38*cos(t*5.+1.57))+.01;
    float star=1.-smoothstep(e,e+fwidth(l)*1.2+.004,l);c=mix(c,vec3(1.,.78,.36)*(.25+light*1.1)*(.75+.5*hash(i)),star*clamp(1.5-fwidth(l)*9.,0.15,1.));`,
  etoffe:'c*=.9+.16*vnoise(vec2((vAt.x+vAt.z)*17.,vAt.y*2.))+.03;',
  verre:'c=mix(c,around(r)*.6,.35+.5*f);',
  glow:'',
  vitrail:`
    vec3 s=floor(pow(vC,vec3(1./2.2))*255.+.5);s=mix(s,floor(mix(vC*12.92,1.055*pow(vC,vec3(1./2.4))-.055,step(.0031308,vC))*255.+.5),1.);
    int style=int(floor(s.r/16.));float seed=mod(s.r,16.);vec2 size=s.gb/10.,q=vUv2*size;q.x-=size.x*.5;float W=size.x,H=size.y;
    vec3 ruby=vec3(.72,.05,.07),blue=vec3(.06,.16,.68),gold=vec3(1.,.66,.16),green=vec3(.08,.42,.22),pale=vec3(.95,.9,.74),violet=vec3(.33,.1,.5),rose=vec3(.93,.66,.52);
    // Pieces of glass, held by lead.
    float cell=style==3?.3:style==2?.62:style==6?.12:.2;vec2 g=q/cell+seed*3.7,gi=floor(g),gf=fract(g);float d1=9.,d2=9.;vec2 id=gi;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),h=vec2(hash(gi+o),hash(gi+o+31.7));vec2 z=o+.15+.7*h-gf;float l=dot(z,z);if(l<d1){d2=d1;d1=l;id=gi+o;}else if(l<d2)d2=l;}
    float k=hash(id+seed),lead=(sqrt(d2)-sqrt(d1))*cell;c=pale;
    if(style==0){ // a saint under his canopy, one to each light
      float n_=max(1.,floor(W/.95+.5)),u=(fract((vUv2.x)*n_)-.5)*W/n_,w=W/n_,who=floor(vUv2.x*n_)+seed*3.;float h=q.y-H*.1,F=H*.56;
      c=mix(blue,vec3(.1,.34,.74),k);vec3 robe=hash(vec2(who,2.))<.35?ruby:hash(vec2(who,2.))<.7?green:violet,cape=hash(vec2(who,5.))<.5?gold:pale;
      float body=w*(.17+.16*smoothstep(F*.85,0.,h));if(h>0.&&h<F*.84&&abs(u)<body)c=mix(robe,robe*1.9,k*.5)*(.75+.35*sin(u*60.+h*3.));
      if(h>F*.1&&h<F*.8&&abs(u+.05*w)<body*.55&&u<w*.05)c=cape*(.7+.4*k);
      float hd=length(vec2(u,(h-F*.93)));if(hd<w*.25)c=gold*(.9+.3*k);if(hd<w*.13)c=rose;
      float hand=length(vec2(u-w*.08,h-F*.56));if(hand<w*.07)c=rose;
      if(q.y<H*.1)c=mix(ruby,gold,step(.5,fract(u/w*4.)))*(.7+.4*k);
      float top=q.y-H*.7;if(top>0.){c=mix(gold,pale,k)*.95;if(top>H*.05)c=mix(k<.5?ruby:blue,k<.8?blue:gold,step(.6,k));if(abs(u)<w*.2*(1.-top/(H*.3)))c=gold;}
      if(abs(u)>w*.4)c=k<.4?ruby:k<.75?gold:blue*1.3;lead=min(lead,min(abs(hd-w*.25),abs(hd-w*.13)));lead=min(lead,abs(abs(u)-w*.4));
    }else if(style==1){ // medallions on a mosaic
      float p=W*.72;vec2 m=vec2(q.x,mod(q.y-p*.15,p)-p*.5);float l=length(m),t=atan(m.y,m.x);c=k<.45?blue:k<.8?vec3(.1,.32,.72):ruby;
      if(l<W*.33)c=gold;if(l<W*.29)c=k<.5?ruby:violet;float pet=W*.2*(.7+.3*cos(t*6.+seed));if(l<pet)c=k<.6?pale:gold;if(l<W*.06)c=ruby;if(abs(q.x)>W*.42)c=fract(q.y*3.)<.5?ruby:gold;lead=min(lead,min(abs(l-W*.33),min(abs(l-W*.29),abs(l-pet))));
    }else if(style==2){ // the Oratory: great shards, blue at the foot, gold and ruby above
      float z=vUv2.y+.25*(k-.5);c=mix(mix(blue*.8,vec3(.12,.42,.85),k),mix(ruby,gold,step(.55,k)),smoothstep(.35,.75,z));if(k>.95)c=pale;if(k<.1)c=violet;float x=abs(q.x)-.05*W;if(x<0.||abs(q.y-H*.62)<.04*H&&abs(q.x)<W*.3)c=mix(gold,pale,k*.5);
    }else if(style==3||style==7){ // clear leaded panes against the sky
      vec2 m=q/vec2(.34,.42);float z=hash(floor(m)+seed);vec2 e=abs(fract(m)-.5);lead=(.5-max(e.x,e.y))*.34;c=style==3?mix(vec3(.5,.7,.95),vec3(.85,.93,1.),z):mix(vec3(.95,.88,.7),vec3(1.,.97,.88),z);if(style==3&&abs(q.x)>W*.36)c=vec3(.2,.38,.8);
    }else if(style==5){c=mix(vec3(.07,.2,.75),vec3(.3,.55,1.),smoothstep(1.,.1,vUv2.y)*(.6+.6*k));
    }else if(style==6){ // a painting: a scene in browns, figures in the light
      vec2 m=q/vec2(W,H);float sky=vnoise(m*vec2(4.,3.)+seed*5.);c=mix(vec3(.16,.1,.06),vec3(.55,.42,.25),smoothstep(.35,1.,m.y+.35*sky));c=mix(c,vec3(.3,.4,.5),smoothstep(.6,1.,m.y)*.5*sky);
      for(int i=0;i<5;i++){float j=float(i),x=(hash(vec2(j,seed))-.5)*.72,h=.34+.26*hash(vec2(seed,j+3.));vec2 z=vec2(m.x-x,m.y-.06);float b=.05+.055*(1.-z.y/h);vec3 t=hash(vec2(j+9.,seed))<.35?vec3(.55,.12,.1):hash(vec2(j+9.,seed))<.65?vec3(.16,.24,.5):vec3(.72,.6,.4);
        if(z.y>0.&&z.y<h&&abs(z.x+.02*sin(z.y*18.))<b)c=t*(.55+.6*vnoise(z*vec2(60.,9.)+j));if(length((z-vec2(0.,h+.045))*vec2(W/H,1.))<.042)c=vec3(.85,.62,.45);}
      float l=length(m-vec2(0.,.78));c+=vec3(.9,.7,.35)*exp(-l*l*26.)*.6;c*=.8+.25*vnoise(q*14.);lead=9.;}
    float w=fwidth(q.x)+fwidth(q.y),fine=clamp(1.5-w/cell*1.4,0.,1.);if(style!=6){c*=.75+.5*k;c*=1.-.93*fine*(1.-smoothstep(.012,.022+w,lead));c=mix(c,c*.72,1.-fine);float glowy=style==3?1.15:style==7?1.25:style==5?1.1:1.35;c*=glowy;}else c*=.85;`
}
const time={value:0},warm={value:new T.Color(1,.82,.55)},cache=new Map()
function look(name,mirrored=false){
  const key=name+mirrored;if(cache.has(key))return cache.get(key)
  const polished=!mirrored&&(name==='sol'||name==='glace'),pane=name==='vitrail'
  const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:polished,uniforms:{time,warm,mirrorOn:{value:0}},defines:pane?{PANE:1}:{},
    vertexShader:(vertex.includes('attribute vec3 color')?'':'attribute vec3 color;varying vec3 vC;\n')+vertex,
    fragmentShader:head+'uniform float mirrorOn;\nvoid main(){'+(mirrored?'if(vAt.y<.03)discard;':'')+
      'vec3 to=normalize(vTo),n=normalize(vN),wn=normalize(vW);if(dot(wn,to)>0.){n=-n;wn=-wn;}vec3 r=reflect(to,wn);float f=pow(1.-max(0.,-dot(to,wn)),4.),a=1.;vec3 c=vC;float light=clamp(dot(c,vec3(.35,.45,.2))*1.5,0.,1.);\n'+(LOOKS[name]??LOOKS.body)+'\n'+foot})
  cache.set(key,m);return m
}

// ——— Seats, from the same numbers as the steps they stand on
const seatNear=()=>{const q=(w,h,d,x,y,z,a=0)=>new T.BoxGeometry(w,h,d).rotateX(a).translate(x,y,z);return mergeGeometries([q(.46,.05,.4,0,.43,.02),q(.46,.46,.05,0,.72,.24,.16),q(.05,.24,.34,.25,.55,.04)])}
const seatFar=()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.23,.44,-.2,.23,.44,-.2,.23,.44,.2,-.23,.44,.2,-.23,.46,.2,.23,.46,.2,.23,.94,.28,-.23,.94,.28],3));g.setIndex([0,2,1,0,3,2,4,6,5,4,7,6]);g.computeVertexNormals();return g}
function seats(tiers,index){
  const t=tiers[index],at=[],C=new T.Color(),D=new T.Color(),step=.56,width=Math.PI*2/t.seg,every=t.seg/t.allees
  for(let k=0;k<t.n;k++){
    const rx=t.rx+t.pas*(k+.5),ry=t.ry+t.pas*(k+.5),y=t.base+t.haut*(k+1),hex=t.teintes.find(([n])=>k<n)[1]
    for(let i=0;i<t.seg;i++){
      if(i%every===0)continue
      const a=width*i,b=a+width,x0=rx*Math.cos(a),z0=ry*Math.sin(a),x1=rx*Math.cos(b),z1=ry*Math.sin(b),l=Math.hypot(x1-x0,z1-z0),n=Math.floor(l/step)
      if(Math.abs(t.rx*Math.cos(a+width/2))<t.porte+.8&&Math.sin(a+width/2)<0)continue
      // A seat looks at the middle: its back is on the far side.
      const turn=Math.atan2((z1-z0)*-1,x1-x0)
      for(let j=0;j<n;j++){const u=(j+.5)/n;at.push(x0+(x1-x0)*u,y,-(z0+(z1-z0)*u),turn,t.bloc&&Math.floor(i/every)%t.bloc[0]===0?t.bloc[1]:hex,k)}
    }
  }
  const count=at.length/6,g=index?seatFar():seatNear(),n=g.attributes.position.count;g.setAttribute('color',new T.Float32BufferAttribute(Float32Array.from({length:n*3},(_,i)=>{const y=g.attributes.position.getY(i/3|0);return .62+.5*Math.min(1,Math.max(0,(y-.4)/.5))}),3))
  const mesh=new T.InstancedMesh(g,look('siege'),count),M=new T.Matrix4(),E=new T.Euler()
  for(let i=0;i<count;i++){
    const [x,y,z,turn,hex,k]=at.slice(i*6,i*6+6);M.makeRotationFromEuler(E.set(0,turn+Math.PI,0)).setPosition(x,y,z);mesh.setMatrixAt(i,M)
    const s=Math.sin(i*91.7)*.05;mesh.setColorAt(i,C.setHex(hex).multiplyScalar((1-.35*k/t.n)*(.92+s)).lerp(D.setHex(0x202226),.06))
  }
  mesh.frustumCulled=false;return mesh
}
// ——— The screens: a made-up game, in the city's own colours
function screen([x,z,y,w,h,turn],id){
  const c=document.createElement('canvas');c.width=768;c.height=Math.round(768*h/w);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t}));m.position.set(x,y,-z);m.rotation.y=turn*Math.PI/180;let shown=-1
  const hockey=id==='centrebell',H=c.height
  m.tick=now=>{
    const s=Math.floor(now);if(s===shown)return;shown=s;const g=c.getContext('2d'),left=1200-s%1200,say=(text,px,X,Y,color,font='"Barlow Condensed"')=>{g.font='700 '+px+'px '+font;g.fillStyle=color;g.fillText(text,X,Y,740)}
    g.textAlign='center';g.textBaseline='middle';const f=g.createLinearGradient(0,0,0,H);f.addColorStop(0,hockey?'#7c1420':'#173d7c');f.addColorStop(1,'#0a1024');g.fillStyle=f;g.fillRect(0,0,768,H)
    if(s%24<16){
      const score=hockey?[4,2]:[2,1];say('MONTRÉAL',H*.17,210,H*.2,'#ffffff');say('VISITEURS',H*.17,558,H*.2,'#d8dde8');say(score[0],H*.42,210,H*.53,'#ffd23f');say(score[1],H*.42,558,H*.53,'#ffd23f')
      g.fillStyle='#0008';g.fillRect(270,H*.76,228,H*.19);say(hockey?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):(45+Math.floor(s/60)%45)+'′',H*.17,384,H*.86,'#ff5a4a');say(hockey?'3e PÉRIODE':'2e MI-TEMPS',H*.1,384,H*.38,'#ffffff')
    }else say(s%2?'FAITES DU BRUIT !':'',H*.3,384,H*.5,'#ffd23f')
    t.needsUpdate=true
  }
  return m
}
export const label=(text,w,h,color)=>{const c=document.createElement('canvas');c.width=256;c.height=Math.round(256*h/w);const g=c.getContext('2d');g.font='700 '+c.height*.9+'px "Barlow Condensed"';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(text,128,c.height*.55,250);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide}))}

// One room, ready to be shown. light: leave out what a phone can do without.
export function hall(kit,id,plan,light){
  const room=new T.Group(),polished=[],ticks=[],solid=[]
  for(const k of groups(kit,'salle')){const o=new T.Mesh(shape(kit,'salle',k),look(k));room.add(o);if(k==='sol'||k==='glace')polished.push(o);else solid.push([o,k])}
  if(groups(kit,'salle').length&&hasPanes(kit))for(const k of groups(kit,'vitraux')){const o=new T.Mesh(shape(kit,'vitraux',k),look('vitrail'));room.add(o);solid.push([o,'vitrail'])}
  plan.tribunes?.forEach((t,i)=>room.add(seats(plan.tribunes,i)))
  for(const e of plan.ecrans||[]){const s=screen(e,id);room.add(s);ticks.push(s.tick)}
  if(id==='centrebell')for(let i=0;i<24;i++){const x=(i%12-5.5)*4.4,z=i<12?19:-19,a=[1916,1924,1930,1931,1944,1946,1953,1956,1957,1958,1959,1960,1965,1966,1968,1969,1971,1973,1976,1977,1978,1979,1986,1993][i];for(const s of [-1,1]){const l=label(a,1.9,1,'#1d2f6b');l.position.set(x,23.3,z+s*.05);l.rotation.y=s<0?Math.PI:0;l.material.side=T.FrontSide;room.add(l)}}
  // The polished floor lets through the room turned upside down.
  if(polished.length&&!light){
    const under=new T.Group();under.scale.y=-1;for(const [o,k] of solid)under.add(new T.Mesh(o.geometry,look(k,true)));under.position.y=.02;room.add(under)
  }
  for(const o of polished){o.renderOrder=2;o.onBeforeRender=()=>{o.material.uniforms.mirrorOn.value=light?0:1;o.material.uniformsNeedUpdate=true}}
  room.tick=t=>{time.value=t;warm.value.setRGB(...(id==='centrebell'||id==='stade'?[.85,.92,1]:[1,.82,.55]));for(const f of ticks)f(t)}
  return room
}
const hasPanes=kit=>{try{return groups(kit,'vitraux').length>0}catch{return false}}

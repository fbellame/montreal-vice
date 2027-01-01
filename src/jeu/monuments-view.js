// The landmarks as seen: outside, one mesh each, fetched when the player gets
// near; inside, a scene of its own with the light baked in by Blender.
import * as T from 'three'
import {whole,shape,fetchKit,releaseKit} from './modeles.js'
import {surface,env,noise} from './materials.js'
import {list,landmark,slope,STAIRS,TERRACE,FAR} from './monuments-liste.js'
import {crowd} from './fleet.js'
import {delta} from './city.js'
import {halls} from './monuments.js'
import {hall,label} from './salles-view.js'

const PARTS=['body','pierre','metal','verre','glow','cuivre','trame','percee','ruban','noire','vitrail','beton','brique','dore']
const facade=()=>surface({
  options:{vertexColors:true,side:T.DoubleSide},
  head:'attribute float part;varying float vPart;varying vec3 vAt,vN;',
  vertex:'vPart=part;vAt=position;vN=normal;',
  fragHead:`varying float vPart;varying vec3 vAt,vN;
    // Windows of a tower: cell size, share of glass. x: glass, y: lit, z: seed
    vec3 panes(vec2 q,vec2 size,vec2 share){vec2 c=q/size,f=fract(c),w=fwidth(c)+1e-4;vec2 a=smoothstep(.5-share*.5-w,.5-share*.5+w,f)*(1.-smoothstep(.5+share*.5-w,.5+share*.5+w,f));float fade=clamp(1.5-max(w.x,w.y)*1.6,0.,1.);
      float s=hash(floor(c)+7.);return vec3(mix(share.x*share.y,a.x*a.y,fade),step(.58,s),s);}`,
  color:`int part=int(vPart+.5);vec3 n=normalize(vN),c=diffuseColor.rgb;float flat_=step(.6,abs(n.y));
    vec2 q=vec2(dot(vAt.xz,normalize(vec2(-n.z,n.x)+1e-5)),vAt.y);float shine=0.,near=clamp(1.3-fwidth(q.y)*6.,0.,1.);
    vec3 eye=normalize(vWorld-cameraPosition),wn=normalize(cross(dFdx(vWorld),dFdy(vWorld)));wn*=-sign(dot(wn,eye));
    vec3 sky=mirrored(reflect(eye,wn),zenith,horizon,night);
    if(part==1||part==11){
      vec2 s=part==1?vec2(1.25,.55):vec2(3.6,2.4);float row=floor(q.y/s.y);vec2 f=fract(vec2(q.x/s.x+.5*mod(row,2.),q.y/s.y)),w=vec2(.03)/s;
      float joint=(1.-step(w.x,f.x)*step(w.y,f.y))*near*(1.-flat_);
      c*=1.+(vnoise(vec2(floor(q.x/s.x+.5*mod(row,2.)),row)*3.1)-.5)*(part==1?.16:.06)*near*(1.-flat_);c*=1.-.22*joint;
      c*=.93+.14*vnoise(vAt.xz*.13+vAt.y*.09);
    }else if(part==12){float row=floor(q.y/.2);vec2 f=fract(vec2(q.x/.42+.5*mod(row,2.),q.y/.2));c*=1.+.16*(hash(vec2(floor(q.x/.42+.5*mod(row,2.)),row))-.5)*near;c=mix(c,vec3(.55,.5,.45),(1.-step(.07,f.x)*step(.14,f.y))*.5*near*(1.-flat_));
    }else if(part==5){c*=.82+.34*vnoise(vec2(vAt.x+vAt.z,vAt.y*.25)*1.1);
    }else if(part==2){shine=.16;}
    else if(part==13){shine=.32;}
    else if(part==3){shine=.42;float s=hash(floor(vAt.xz*.31)+floor(vAt.y*.3)*3.7);lamp=vec3(1.,.74,.42)*night*step(.5,s)*(.35+.4*s);}
    else if(part==10){c*=.75+.7*vnoise(q*3.);lamp=c*night*1.5;}
    else if(part==4){lamp=c*(.18+1.05*night);}
    else if(part>=6&&part<=9&&flat_<.5){
      vec2 size=part==6?vec2(1.5,3.7):part==7?vec2(2.4,3.7):part==8?vec2(40.,3.7):vec2(1.5,3.9),share=part==6?vec2(.78,.66):part==7?vec2(.52,.55):part==8?vec2(1.,.46):vec2(.9,.88);
      vec3 p=panes(q,size,share);if(part==8)p.y=step(.5,hash(vec2(floor(q.x/5.),floor(q.y/3.7))));
      vec3 g=part==9?vec3(.035,.04,.05):vec3(.1,.14,.18);c=mix(c,g,p.x);shine=p.x*.5;lamp=vec3(1.,.8,.52)*p.x*p.y*night*(.35+.5*p.z);
    }
    // Floodlights, from below.
    if(part==1||part==5||part==11||part==13)lamp+=c*vec3(1.,.82,.58)*night*(.16+.3*exp(-max(0.,vAt.y)*.03));
    c=mix(c,sky,shine*(1.-.45*night));
    diffuseColor.rgb=mix(c,vec3(.86,.9,.96),snow*.85*smoothstep(.45,.75,wn.y)*step(.5,float(part!=4)));`
})
// Far off, tinted towards the haze by hand: fog would erase what one sees from across town.
const haze={value:new T.Color()}
function distant(){const m=new T.MeshLambertMaterial({vertexColors:true,fog:false,side:T.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.haze=haze;s.fragmentShader='uniform vec3 haze;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,haze,.58);\n#include <opaque_fragment>')};return m}
// The Biosphere: each triangle knows its corners, and only its edges are there.
const lattice=()=>new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{night:env.night,width:{value:.05},horizon:env.horizon,far:{value:690}},
  vertexShader:'attribute vec3 color;varying vec3 b;varying float d;void main(){b=color;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
  fragmentShader:`uniform float night,width,far;uniform vec3 horizon;varying vec3 b;varying float d;void main(){float e=min(b.x,min(b.y,b.z)),w=fwidth(e);
    float a=1.-smoothstep(width-w*.5,width+w,e);a=mix(a,width*4.5,clamp(w*4.-.6,0.,1.));if(a<.02)discard;
    float f=1.-exp(-d*d/far/far);gl_FragColor=vec4(mix(mix(vec3(.62,.65,.67),vec3(.5,.45,.62),night),horizon,f),a);
    #include <colorspace_fragment>
  }`})
function board(text,w,h,color,font='700'){
  const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);const x=c.getContext('2d');x.font=font+' '+c.height*.86+'px "Barlow Condensed"';x.textAlign='center';x.textBaseline='middle';x.fillStyle=color;x.fillText(text,512,c.height*.54,1000)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,alphaTest:.3,side:T.DoubleSide}))
}
// What moves or lights up, once the model is there. Returns what to do each frame.
const EXTRAS={
  biosphere(g){
    const a=lattice(),b=lattice();b.uniforms.width.value=.035
    for(const [k,m] of [['cage',a],['cage2',b]])g.add(new T.Mesh(shape('monuments/biosphere',k,'treillis'),m))
  },
  roue(g,skin){
    const wheel=new T.Group(),cars=[],ring=new T.Mesh(whole('monuments/roue','grande-roue','part',k=>PARTS.indexOf(k)),skin),geo=whole('monuments/roue','cabine','part',k=>PARTS.indexOf(k))
    wheel.position.y=32;wheel.add(ring);g.add(wheel);const cabins=new T.InstancedMesh(geo,skin,42),M=new T.Matrix4();cabins.frustumCulled=false;g.add(cabins)
    return t=>{const a=t*.035;wheel.rotation.z=a;for(let i=0;i<42;i++){const e=i/42*Math.PI*2+a;cabins.setMatrixAt(i,M.makeTranslation(Math.cos(e)*28,32+Math.sin(e)*28,0))}cabins.instanceMatrix.needsUpdate=true}
  },
  pvm(g){
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{night:env.night},vertexShader:'varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float night;varying float v;void main(){gl_FragColor=vec4(1.,.97,.85,pow(v,1.6)*.3*night);}'})
    const spin=new T.Group(),cone=new T.CylinderGeometry(1,16,620,20,1,true).translate(0,-310,0).rotateZ(Math.PI/2);spin.position.y=190
    for(let i=0;i<4;i++){const b=new T.Mesh(cone,m);b.rotation.set(0,i*Math.PI/2,.03,'YXZ');b.frustumCulled=false;spin.add(b)}
    g.add(spin);return t=>{spin.rotation.y=t*.21;spin.visible=env.night.value>.05}
  },
  roses(g){
    const s=new T.Group(),a=board('FARINE',30,7,'#ff3b30'),b=board('FIVE ROSES',48,7.4,'#ff3b30');a.position.y=45.5;b.position.y=38;s.add(a,b);s.position.set(0,-7,-2);s.rotation.y=26*Math.PI/180;a.position.z=b.position.z=.4;g.add(s)
    // Fifteen seconds of its real rhythm: on, off, on, off.
    return t=>{const on=t%3<1.9?1:.22;for(const m of [a,b])m.material.color.setScalar(Math.min(1.2,(.5+.75*env.night.value)*on))}
  },
  marie(g){const s=board('MARIE · REINE · DU · MONDE',17,.92,'#3f3b33');s.position.set(.5,18.85,-59.5);s.rotation.y=Math.PI-.01;s.material.side=T.FrontSide;g.add(s)},
  centrebell(g){const s=board('CENTRE BELL',24,4,'#ffffff');
    // Over the glazed entrance: the long side that looks north.
    const m=landmark.centrebell,p=m.areas[0].p,[a,b]=p.map((a,i)=>[a,p[(i+1)%p.length]]).filter(([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])>40).sort((e,f)=>e[0][1]+e[1][1]-f[0][1]-f[1][1])[0],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,k=nz>0?-1:1
    s.position.set((a[0]+b[0])/2-m.x+nx*k*4.2,26,(a[1]+b[1])/2-m.z+nz*k*4.2);s.rotation.y=Math.atan2(nx*k,nz*k);g.add(s)},
  julep(g){for(const a of [0,Math.PI]){const s=board('ORANGE JULEP',13,2.2,'#ffffff');s.position.set(Math.sin(a)*13.5,5.6,Math.cos(a)*13.5);s.rotation.y=a;g.add(s)}},
  bouteille(g){for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){const s=board('PURE MILK',3.6,1,'#ffffff');s.position.set(Math.sin(a)*2.56,7.2,Math.cos(a)*2.56);s.rotation.y=a;g.add(s)}}
}
// The hill of the Oratory and its great stairs, in the middle and on both sides.
function mount(scene){
  const pos=[],idx=[],col=[],N=53,D=38,X=STAIRS.x,green=new T.Color(0x6f9a4c),stone=new T.Color(0xbdb6a6),C=new T.Color()
  for(let j=0;j<D;j++)for(let i=0;i<N;i++){const x=X-52+i*2,z=-474+j*4,y=slope(x,z);pos.push(x,y+(y?.02:-.3),z);C.copy(z>-351&&z<-325&&Math.abs(x-X)<34?stone:green);col.push(C.r,C.g,C.b)}
  for(let j=0;j<D-1;j++)for(let i=0;i<N-1;i++){const a=j*N+i;idx.push(a,a+N,a+1,a+1,a+N,a+N+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals()
  const ground=new T.Mesh(g,surface({options:{vertexColors:true},color:'float k=vnoise(vWorld.xz*1.7);diffuseColor.rgb*=.8+.4*k;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),snow*.9);'}));ground.receiveShadow=true;scene.add(ground)
  // Steps lie on the slope that one climbs: half above, half below.
  const count=160,box=new T.BoxGeometry(1,1,1),steps=new T.InstancedMesh(box,surface({options:{color:0xcac4b6},color:'diffuseColor.rgb*=.88+.2*vnoise(vWorld.xz*2.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),snow*.7);'}),count*3+6),M=new T.Matrix4();let n=0
  for(let i=0;i<count;i++){const z=STAIRS.z0+(i+.5)*120/count;for(const [dx,w] of [[0,6],[-5.4,3.6],[5.4,3.6]])steps.setMatrixAt(n++,M.makeScale(w,.5,120/count+.02).setPosition(X+dx,slope(X,z)-.13,z))}
  const run=Math.hypot(120,TERRACE),tilt=new T.Matrix4().makeRotationX(-Math.atan2(TERRACE,120))
  for(const dx of [-3.3,3.3,-7.5,7.5])steps.setMatrixAt(n++,new T.Matrix4().makeTranslation(X+dx,TERRACE/2+.35,-410).multiply(tilt).multiply(M.makeScale(.35,.8,run)))
  steps.count=n;steps.receiveShadow=true;steps.computeBoundingSphere();scene.add(steps)
  return p=>{ground.visible=steps.visible=Math.hypot(p.x-X,p.z+340)<1300}
}

const NEAR=1000,DROP=1500
export function monumentsView(scene){
  const skin=facade(),pale=distant(),state=new Map(),mounted=mount(scene),always=new Set(FAR)
  const build=m=>{
    const g=new T.Group(),kit='monuments/'+m.id,body=new T.Mesh(whole(kit,'pres','part',k=>PARTS.indexOf(k)),skin);body.receiveShadow=true;g.add(body)
    g.position.set(m.x,m.y,m.z);g.rotation.y=-m.a;const s={g,body,tick:EXTRAS[m.id]?.(g,skin)}
    if(always.has(m.id)){s.far=new T.Mesh(shape2(kit),pale);s.far.position.copy(g.position);scene.add(s.far)}
    scene.add(g);state.set(m.id,s)
  }
  const shape2=kit=>whole(kit,'loin','part',()=>0)
  const failed=new Map()
  function plan(p){
    mounted(p)
    for(const m of list){
      const d=Math.max(0,Math.hypot(m.x-p.x,m.z-p.z)-m.r),s=state.get(m.id)
      if(s===undefined&&(d<NEAR+150||always.has(m.id))&&!(failed.get(m.id)>performance.now())){
        state.set(m.id,null)
        fetchKit('monuments/'+m.id).then(()=>{state.delete(m.id);build(m);releaseKit('monuments/'+m.id);show(m,d)},()=>{state.delete(m.id);failed.set(m.id,performance.now()+15000)})
      }else if(s){
        if(d>DROP&&!s.far){scene.remove(s.g);s.g.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();if(o.material&&o.material!==skin){o.material.map?.dispose();o.material.dispose()}});state.delete(m.id)}
        else show(m,d)
      }
    }
    // Rooms come in while one walks up to the door.
    for(const m of list)if(m.door&&Math.hypot(m.door.x-p.x,m.door.z-p.z)<110)open(m.id)
  }
  const show=(m,d)=>{const s=state.get(m.id);s.g.visible=d<NEAR;s.body.castShadow=d<90;if(s.far)s.far.visible=d>=NEAR}

  // ——— Inside
  const room=new T.Scene(),rooms=new Map(),people=crowd(room,20);room.background=new T.Color(0x0b0a0c);room.add(new T.HemisphereLight(0xfff4e0,0x8a7a66,2.6))
  let heading=0,floor=0,eye=1.62,was=null
  const wait=label('Les portes s’ouvrent…',1.5,.2,'#f3e6c4');wait.material.depthTest=false;wait.renderOrder=9;room.add(wait)
  function open(id){
    if(rooms.has(id))return;rooms.set(id,null)
    const kit='monuments/salle-'+id;fetchKit(kit).then(()=>{const o=hall(kit,id,halls.find(h=>h.hall===id).plan,matchMedia('(pointer:coarse)').matches);releaseKit(kit);o.visible=false;rooms.set(id,o);room.add(o)},()=>rooms.delete(id))
  }
  function inside(game,dt,cam,look){
    const p=game.walker,h=game.place,speed=Math.abs(p.speed),t=game.clock;open(h.hall)
    if(was!==h){was=h;heading=p.a+look;floor=p.base;eye=1.62}
    heading+=delta(p.a+look,heading)*(1-Math.exp(-dt*16));floor+=(p.base-floor)*(1-Math.exp(-dt*12));eye+=((game.stance==='crouch'?.95:1.62)-eye)*(1-Math.exp(-dt*9))
    for(const [id,o] of rooms)if(o){o.visible=id===h.hall;if(o.visible){o.position.set(h.frame.x,0,h.frame.z);o.rotation.y=-h.frame.a;o.tick(t)}}
    cam.position.set(p.x,floor+eye+Math.sin(t*9)*.014*Math.min(1,speed),p.z);cam.rotation.set(.04,-heading,0);cam.fov=cam.aspect<.85?84:70;cam.near=.05;cam.updateProjectionMatrix();cam.updateMatrixWorld()
    wait.visible=!rooms.get(h.hall);if(wait.visible){wait.position.set(0,0,-2).applyMatrix4(cam.matrixWorld);wait.quaternion.copy(cam.quaternion)}
    else for(const n of h.visitors){const q=h.frame.world(n.u,n.v);people.person({...n,x:q.x,z:q.z,a:h.frame.a+n.a+Math.sin(t*.2+n.id)*.5},t,game.season===2)}
    people.flush();return heading
  }
  return {plan,room,inside,live(t){was=null;haze.value.copy(scene.fog.color);for(const s of state.values())if(s?.tick&&s.g.visible)s.tick(t)},
    ready:()=>[...state.values()].every(Boolean)&&[...rooms.values()].every(Boolean)}
}

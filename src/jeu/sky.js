import * as T from 'three'
import {env,noise,surface} from './materials.js'
import {cross,beyond,dist,generator,extent,paths} from './city.js'
import {hill,STAIRS} from './monuments-liste.js'
import {relief,mesh,woods,towers} from './relief.js'
import {Boxes,cube} from './buildings.js'
import {scatter,show,tile} from './tuiles.js'

// Keyframes by hour: zenith, horizon, fog, sun colour, sun power, ambient, night.
const keys=[
  [0,0x070b1c,0x1c2440,0x141a30,0x8fa8ea,.95,1.05,1],
  [5,0x141b3a,0x54466a,0x2f2f4e,0x8fa0dd,.9,1.05,1],
  [6.6,0x4a6fae,0xf6b184,0xc9a596,0xffb27a,1.6,1.15,.35],
  [9,0x3f82cf,0xc4def0,0xb8cfdf,0xfff0d4,2.7,1.55,0],
  [15,0x3a7fd0,0xc9e0ee,0xbdd2de,0xfff1d6,2.8,1.6,0],
  [18,0x4b76bd,0xf3cf9c,0xd9bfa0,0xffcf8e,2.7,1.35,.04],
  [19.8,0x44508f,0xff9a68,0xc08a80,0xff9a60,1.9,1.1,.45],
  [21,0x141a3c,0x5a4468,0x33304e,0x8c9ce0,.95,1.05,1],
  [24,0x070b1c,0x1c2440,0x141a30,0x8fa8ea,.95,1.05,1]
]
const A=new T.Color(),B=new T.Color()
export function sky(scene){
  const u={zenith:env.zenith,horizon:env.horizon,sunDir:{value:new T.Vector3()},sunColor:{value:new T.Color()},night:env.night,time:env.time}
  scene.fog=new T.FogExp2(0xffffff,.00165)
  const dome=new T.Mesh(new T.SphereGeometry(3000,40,20),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,depthTest:false,
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 zenith,horizon,sunDir,sunColor;uniform float night,time;varying vec3 dir;${noise}
    void main(){vec3 d=normalize(dir);float y=max(0.,d.y);
      vec3 c=mix(horizon,zenith,pow(smoothstep(0.,.62,y),.62));
      float s=max(0.,dot(d,sunDir));
      c+=sunColor*(pow(s,9.)*.24+pow(s,90.)*.35)*(1.-night*.7);
      c=mix(c,mix(vec3(1.,.97,.86),vec3(.86,.9,1.),night),smoothstep(.99935,.9995,s));
      vec2 p=d.xz/(y+.09)*1.5+time*.004;
      float n=vnoise(p)*.55+vnoise(p*2.3)*.28+vnoise(p*5.1)*.17;
      vec3 cloud=mix(mix(vec3(1.),sunColor,.35),horizon*.75,night);
      c=mix(c,cloud,smoothstep(.52,.78,n)*smoothstep(.03,.22,y)*(.72-night*.5));
      vec2 g=d.xz/(y+.3)*230.;c+=step(.993,hash(floor(g)))*(1.-smoothstep(0.,.32,length(fract(g)-.5)))*night*smoothstep(.08,.35,y);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`}))
  dome.renderOrder=-10;dome.frustumCulled=false;scene.add(dome)
  const hemi=new T.HemisphereLight(0xffffff,0x9c8f80,1.5),sun=new T.DirectionalLight(0xffffff,2.5)
  sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-62,right:62,top:62,bottom:-62,near:1,far:330})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.06
  scene.add(hemi,sun,sun.target)
  const {glow}=backdrop(scene)
  return (cam,game,focus)=>{
    const h=game.sky===1?11:game.sky===2?18.9:game.sky===3?23:game.hour
    let i=0;while(keys[i+1][0]<h)i++
    const a=keys[i],b=keys[i+1],k=(h-a[0])/(b[0]-a[0]),mix=(n,out)=>out.copy(A.set(a[n])).lerp(B.set(b[n]),k),num=n=>a[n]+(b[n]-a[n])*k
    mix(1,u.zenith.value);mix(2,u.horizon.value);mix(3,scene.fog.color);mix(4,sun.color);u.sunColor.value.copy(sun.color)
    sun.intensity=num(5);hemi.intensity=num(6);env.night.value=num(7)
    hemi.color.copy(u.zenith.value).lerp(A.set(0xffffff),.55-.2*env.night.value)
    // Sun from the east through the south to the mountain, on Montréal's turned compass.
    const dark=h<5.6||h>20.5,t=dark?.36:(h-5.6)/14.9,az=-.6+t*Math.PI*1.25,el=Math.max(.16,Math.sin(t*Math.PI)*1.02)
    u.sunDir.value.set(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el)).normalize()
    env.time.value=game.clock
    const winter=game.season===2
    env.snow.value+=((winter?1:0)-env.snow.value)*.09;env.fall.value+=((game.season===1?1:0)-env.fall.value)*.09;env.leaf.value+=((winter?0:1)-env.leaf.value)*.09
    if(winter)scene.fog.density=.0026;else scene.fog.density=.00145+env.night.value*.0005
    dome.position.copy(cam.position)
    const x=Math.round(focus.x/3)*3,z=Math.round(focus.z/3)*3
    sun.position.set(x,0,z).addScaledVector(u.sunDir.value,150);sun.target.position.set(x,0,z)
    glow(env.night.value,scene.fog.color,focus)
  }
}
// The mountain with its cross, downtown's towers from afar, and
// filler rooftops past the surveyed area.
const onStairs=p=>hill(p.x,p.z)>0&&Math.abs(p.x-STAIRS.x)<STAIRS.w+1
function backdrop(scene){
  // Up close, view.js draws the real trees and buildings; these take over beyond.
  const beyondSight=(d,also='')=>'#ifdef USE_INSTANCING\n if(distance((instanceMatrix*vec4(0.,0.,0.,1.)).xz,cameraPosition.xz)<'+d+'.)transformed*=0.;\n#endif\n'+also
  const {pos,idx}=mesh(),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
  const earth=surface({options:{color:0x5f7f45},color:`float n=vnoise(vWorld.xz*.11),f=vnoise(vWorld.xz*1.9);
    vec3 c=mix(vec3(.2,.29,.12),vec3(.33,.3,.18),smoothstep(.35,.75,n))*(.75+.4*f);c=mix(c,vec3(.55,.3,.1)*(.7+.5*f),fall*.6);
    diffuseColor.rgb=mix(c,vec3(.86,.9,.96)*(.9+.12*f),snow*.9);`})
  const mound=new T.Mesh(g,earth);mound.receiveShadow=true;scene.add(mound)
  // Its paths, laid on the slope.
  const p=[],n=[],k=[],lie=(x,z)=>{p.push(x,relief(x,z)+.09,z);n.push(0,1,0);return p.length/3-1}
  for(const line of paths)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],l=dist(a,b);if(l<.05||onStairs(a)||onStairs(b)||!relief(a.x,a.z)&&!relief(b.x,b.z))continue
    const m=Math.ceil(l/2.5),dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;let was=null
    // Corners overlap a little rather than gape.
    for(let s=0;s<=m;s++){const t=(l+.8)*s/m-.4,x=a.x+dx*t,z=a.z+dz*t,row=[-1.3,0,1.3].map(o=>lie(x-dz*o,z+dx*o));if(was)for(const e of [0,1])k.push(was[e],was[e+1],row[e+1],was[e],row[e+1],row[e]);was=row}
  }
  const trail=new T.BufferGeometry();trail.setAttribute('position',new T.Float32BufferAttribute(p,3));trail.setAttribute('normal',new T.Float32BufferAttribute(n,3));trail.setIndex(k)
  const way=new T.Mesh(trail,surface({options:{color:0xa3927a,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3},color:'diffuseColor.rgb*=.8+.35*vnoise(vWorld.xz*1.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),snow*.75);'}))
  way.receiveShadow=true;scene.add(way)
  const random=generator(3),forest=new Boxes()
  for(const o of woods)forest.add(o.x,o.y+o.h*.5,o.z,o.h*.55,o.h*.5,o.h*.55,o.kind?0x2f5a48:[0x4c7a3c,0x3f6d38,0x5d8a43,0x6b8f45][Math.floor(random()*4)],random()*6)
  const foliage=surface({vertex:beyondSight(430)}),ball=new T.IcosahedronGeometry(1,0)
  // Past 2300 m the fog has swallowed it.
  const canopy=scatter(forest,500,o=>{const m=o.mesh(foliage,ball,false);m.receiveShadow=false;scene.add(m);return tile(m,2300)})
  const summer=foliage.color.clone(),autumn=new T.Color(1.9,1.0,.55),bare=new T.Color(1.35,1.3,1.6)
  const peak=relief(cross.x,cross.z),crossMat=new T.MeshBasicMaterial({color:0xffffff,fog:false}),sign=new T.Group()
  // Turned towards the east, like the real one; monuments-view.js draws it up close.
  for(const [y,w,h] of [[16,2.6,31],[22.5,11,2.6]]){const m=new T.Mesh(cube,crossMat);m.scale.set(2.4,h,w);m.position.y=y;sign.add(m)}
  sign.position.set(cross.x,peak,cross.z);scene.add(sign)
  // Downtown, tinted towards the haze by hand because fog would erase it.
  const city=surface({options:{fog:false},vertex:beyondSight(880)}),B1=new Boxes(),lights=new Boxes()
  for(const o of towers){
    B1.add(o.x,o.h/2,o.z,o.w,o.h,o.d,[0x8fa0ae,0x7d8b98,0xa9a7a0,0x6d7f8e,0x93887c][Math.floor(random()*5)],o.a)
    for(let i=0;i<o.h/16;i++){const s=random()<.5?1:-1,u=(random()-.5)*o.w*.8,w=s*(o.d/2+.6),c=Math.cos(o.a),e=Math.sin(o.a);lights.add(o.x+u*c+w*e,8+random()*(o.h-12),o.z-u*e+w*c,3.2,2.2,.5,0xffd9a0,o.a)}
  }
  const skyline=B1.mesh(city,cube,false);skyline.receiveShadow=false;skyline.frustumCulled=false;scene.add(skyline)
  const lit=new T.MeshBasicMaterial({fog:false,transparent:true})
  lit.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+beyondSight(900))}
  const windows=lights.mesh(lit,cube,false);windows.castShadow=false;windows.frustumCulled=false;scene.add(windows)
  const roofs=new Boxes()
  for(let i=0;i<9000;i++){
    const x=extent[0]-500+random()*(extent[2]-extent[0]+1000),z=extent[1]-700+random()*(extent[3]-extent[1]+1400),d=beyond(x,z,null,720);if(d<215||d>720||relief(x,z))continue
    const h=6+random()*7;roofs.add(x,h/2,z,10+random()*9,h,13+random()*12,[0x8a5140,0x7a4638,0x9a8a78,0x86827b][Math.floor(random()*4)])
  }
  const far=roofs.mesh(new T.MeshLambertMaterial(),cube,false);far.castShadow=false;scene.add(far)
  const base=new T.Color(1,1,1)
  return {glow(n,fog,p){
    show(canopy,p);sign.visible=dist(p,cross)>500
    crossMat.color.setRGB(.72+.28*n,.72+.26*n,.7+.24*n)
    city.color.copy(base).lerp(fog,.62);lit.opacity=n;windows.visible=n>.05
    foliage.color.copy(summer).lerp(autumn,env.fall.value).lerp(bare,env.snow.value)
  }}
}

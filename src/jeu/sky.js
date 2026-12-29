import * as T from 'three'
import {env,noise} from './materials.js'
import {cross,beyond,generator,extent} from './city.js'
import {Boxes,cube} from './buildings.js'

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
  const u={zenith:{value:new T.Color()},horizon:{value:new T.Color()},sunDir:{value:new T.Vector3()},sunColor:{value:new T.Color()},night:env.night,time:env.time}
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
    glow(env.night.value,scene.fog.color)
  }
}
// The mountain with its cross, downtown beyond Sherbrooke, the stadium's tower
// in the east, and filler rooftops past the surveyed area.
function backdrop(scene){
  const hill=(x,z)=>{
    const d=beyond(x,z),r=Math.hypot((x+1750)/760,(z-520)/900)
    return d<150||x>-900?0:Math.max(0,1-Math.exp(-(((d-150)/330)**2)))*158*Math.exp(-Math.pow(Math.max(0,r-.18),2)*1.5)
  }
  const g=new T.PlaneGeometry(1900,2500,64,84);g.rotateX(-Math.PI/2);g.translate(-1920,0,520)
  const p=g.attributes.position,col=[],c=new T.Color()
  for(let i=0;i<p.count;i++){const y=hill(p.getX(i),p.getZ(i));p.setY(i,y>.5?y:0);c.set(0x4f7440).multiplyScalar(.8+.3*Math.abs(Math.sin(i*12.9)));col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals()
  // The ground is painted without depth, so flat parts of this sheet would cover it.
  const flat=g.index.array,keep=[];for(let i=0;i<flat.length;i+=3)if(p.getY(flat[i])+p.getY(flat[i+1])+p.getY(flat[i+2])>0)keep.push(flat[i],flat[i+1],flat[i+2])
  g.setIndex(keep)
  const mound=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));scene.add(mound)
  const random=generator(3),leaf=new T.IcosahedronGeometry(1,1),forest=new Boxes()
  for(let i=0;i<9000&&forest.m.length/16<3400;i++){
    const x=-2500+random()*1500,z=-450+random()*2000,y=hill(x,z);if(y<2)continue
    const s=4+random()*4.5;forest.add(x,y+s*.55,z,s,s*.95,s,[0x4c7a3c,0x3f6d38,0x5d8a43,0x6b8f45][Math.floor(random()*4)],random()*6)
  }
  const woods=forest.mesh(new T.MeshLambertMaterial(),leaf,false);woods.castShadow=false;woods.receiveShadow=false;scene.add(woods)
  const summer=woods.material.color.clone(),autumn=new T.Color(1.9,1.0,.55),bare=new T.Color(1.35,1.3,1.6)
  const peak=hill(cross.x,cross.z)+8,crossMat=new T.MeshBasicMaterial({color:0xffffff,fog:false}),sign=new T.Group()
  for(const [y,w,h] of [[17,3.4,34],[24,20,3.4]]){const m=new T.Mesh(cube,crossMat);m.scale.set(3,h,w);m.position.y=y;sign.add(m)}
  sign.position.set(cross.x,peak,cross.z);scene.add(sign)
  // Downtown, tinted towards the haze by hand because fog would erase it.
  const city=new T.MeshLambertMaterial({fog:false}),B1=new Boxes()
  for(let i=0;i<62;i++){const x=-1500+random()*1750,z=2560+random()*620+(x<-900?-150:0),h=45+random()*random()*165;B1.add(x,h/2,z,26+random()*26,h,26+random()*26,[0x8fa0ae,0x7d8b98,0xa9a7a0,0x6d7f8e,0x93887c][Math.floor(random()*5)],.05)}
  B1.add(-900,94,2780,46,188,20,0x9aa7b0);B1.add(-900,94,2780,20,188,46,0x9aa7b0)
  B1.add(-620,102,3050,44,205,44,0xa38f86);B1.add(-620,209,3050,30,14,30,0x4e8f7c)
  const towers=B1.mesh(city,cube,false);towers.receiveShadow=false;towers.castShadow=false;scene.add(towers)
  const mast=new T.Mesh(new T.CylinderGeometry(5,17,185,6),new T.MeshLambertMaterial({color:0xcfcac0,fog:false}));mast.position.set(4440,80,150);mast.rotation.z=.62;scene.add(mast)
  const lights=new Boxes();for(let i=0;i<620;i++){const k=Math.floor(random()*62)*16,e=B1.m,h=e[k+5];lights.add(e[k+12]+(random()-.5)*e[k]*.8,10+random()*(h-14),e[k+14]-e[k+10]/2-.6,3.2,2.2,.5,0xffd9a0)}
  const lit=new T.MeshBasicMaterial({fog:false,transparent:true}),windows=lights.mesh(lit,cube,false);windows.castShadow=false;scene.add(windows)
  const roofs=new Boxes()
  for(let i=0;i<5200;i++){
    const x=extent[0]-500+random()*(extent[2]-extent[0]+1000),z=extent[1]-700+random()*(extent[3]-extent[1]+1400),d=beyond(x,z);if(d<215||d>720||hill(x,z)>1||x<-1250&&z>-500&&z<1500)continue
    const h=6+random()*7;roofs.add(x,h/2,z,10+random()*9,h,13+random()*12,[0x8a5140,0x7a4638,0x9a8a78,0x86827b][Math.floor(random()*4)])
  }
  const far=roofs.mesh(new T.MeshLambertMaterial(),cube,false);far.castShadow=false;scene.add(far)
  const base=new T.Color(1,1,1)
  return {glow(n,fog){
    crossMat.color.setRGB(.72+.28*n,.72+.26*n,.7+.24*n)
    city.color.copy(base).lerp(fog,.62);lit.opacity=n;windows.visible=n>.05
    woods.material.color.copy(summer).lerp(autumn,env.fall.value).lerp(bare,env.snow.value);mound.material.color.copy(base).lerp(bare,env.snow.value)
  }}
}

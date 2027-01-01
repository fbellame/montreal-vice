import * as T from 'three'
// Uniforms shared by every surface: night 0–1, snow 0–1, fall 0–1, leaf 0–1,
// and the colours of the sky, which shiny things reflect.
export const env={night:{value:0},snow:{value:0},fall:{value:0},leaf:{value:1},time:{value:0},glow:{value:new T.Color(0xffc987)},zenith:{value:new T.Color(0x3f82cf)},horizon:{value:new T.Color(0xc4def0)}}
export const noise=`
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`
// What a polished surface sees in direction d: sky, an uneven line of roofs, street.
export const mirror=`
vec3 mirrored(vec3 d,vec3 zenith,vec3 horizon,float night){
  float a=atan(d.z,d.x)*5.,roofs=.1+.13*vnoise(vec2(a,3.))+.05*step(.5,fract(a*.8));
  vec3 up=mix(horizon,zenith,smoothstep(.05,.75,d.y)),low=mix(vec3(.05,.045,.045),horizon*.3,.45+.3*d.y);
  return mix(low,up,smoothstep(roofs-.03,roofs+.03,d.y));
}
`
// Lambert shading with a hook for procedural colour and night-time emission.
export function surface({head='',vertex='',tint='',fragHead='',color='',normal='',emit='',options={}}){
  const m=new T.MeshLambertMaterial(options)
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{night:env.night,snow:env.snow,fall:env.fall,leaf:env.leaf,time:env.time,zenith:env.zenith,horizon:env.horizon})
    const uniforms='uniform float night,snow,fall,leaf,time;\nuniform vec3 zenith,horizon;\nvarying vec3 vWorld;\n'
    s.vertexShader=uniforms+head+'\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n'+tint).replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex)
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        vWorld=(modelMatrix*wp).xyz;`)
    s.fragmentShader=uniforms+noise+mirror+fragHead+'\n'+s.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n vec3 lamp=vec3(0.);\n'+color)
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n'+normal)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=lamp;\n'+emit)
  }
  m.customProgramCacheKey=()=>color+vertex+tint+normal+emit
  return m
}
// Vehicles, people: one material for all. coat: takes the instance's colour,
// shine, lamp. A colour below zero is a wreck: burnt, lamps out.
export function actor(){
  const m=new T.MeshPhongMaterial({vertexColors:true,shininess:70,specular:0xffffff})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{night:env.night,snow:env.snow,zenith:env.zenith,horizon:env.horizon})
    s.vertexShader='attribute vec3 fin;varying vec3 vFin;varying vec3 vUp;\n'+s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
      vFin=fin;vUp=vec3(0.,normal.y,0.);
      #ifdef USE_INSTANCING_COLOR
        float dead=step(instanceColor.r,-.0001);
        vColor.rgb=color*mix(vec3(1.-.65*dead),abs(instanceColor.rgb),fin.x);vFin.z*=1.-dead;vFin.y*=1.-.8*dead;
      #endif`)
    s.fragmentShader='uniform float night,snow;uniform vec3 zenith,horizon;varying vec3 vFin;varying vec3 vUp;\n'+noise+mirror+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),snow*.75*smoothstep(.72,.9,vUp.y)*step(.05,vFin.y)*(1.-vFin.z));`)
      .replace('#include <specularmap_fragment>','float specularStrength=vFin.y*.55;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vColor.rgb*vFin.z*(.3+1.*night);')
      .replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition),seen=(vec4(reflect(-eye,normal),0.)*viewMatrix).xyz;
        float edge=pow(1.-clamp(dot(normal,eye),0.,1.),4.);
        outgoingLight=mix(outgoingLight,mirrored(seen,zenith,horizon,night),clamp(vFin.y*(.09+.25*step(.75,vFin.y)+.6*edge),0.,.9)*(1.-vFin.z));
        #include <opaque_fragment>`)
  }
  return m
}

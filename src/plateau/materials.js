import * as T from 'three'
// Uniforms shared by every surface: night 0–1, snow 0–1, fall 0–1, leaf 0–1.
export const env={night:{value:0},snow:{value:0},fall:{value:0},leaf:{value:1},time:{value:0},glow:{value:new T.Color(0xffc987)}}
export const noise=`
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`
// Lambert shading with a hook for procedural colour and night-time emission.
export function surface({head='',vertex='',fragHead='',color='',emit='',options={}}){
  const m=new T.MeshLambertMaterial(options)
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{night:env.night,snow:env.snow,fall:env.fall,leaf:env.leaf,time:env.time})
    const uniforms='uniform float night,snow,fall,leaf,time;\nvarying vec3 vWorld;\n'
    s.vertexShader=uniforms+head+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex)
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        vWorld=(modelMatrix*wp).xyz;`)
    s.fragmentShader=uniforms+noise+fragHead+'\n'+s.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n vec3 lamp=vec3(0.);\n'+color)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=lamp;\n'+emit)
  }
  m.customProgramCacheKey=()=>color+vertex+emit
  return m
}

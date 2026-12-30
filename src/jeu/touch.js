// Playing with two thumbs: what the fingers mean, without any screen.
import {delta} from './game.js'

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
// A thumb away from where it landed: how far (0 to 1), and where to, 0 being up.
export function stick(dx,dy,reach=52){
  const d=Math.hypot(dx,dy),n=clamp((d/reach-.12)/.88,0,1)
  return {n,a:n?Math.atan2(dx,-dy):0,x:clamp(dx/reach,-1,1),y:clamp(dy/reach,-1,1)}
}
// Fine near the centre, full lock at the edge.
export const wheel=dx=>{const x=clamp(dx/62,-1,1);return Math.abs(x)<.06?0:Math.sign(x)*Math.abs(x)**1.4}
// A finger lifted: a tap, a flick, or only a look around.
export function gesture({dx,dy,ms,far}){
  if(far<12&&ms<280)return 'tap'
  if(ms<320&&Math.abs(dy)>42&&Math.abs(dy)>Math.abs(dx)*1.6)return dy<0?'up':'down'
  return null
}
// The camera slides behind whoever walks, never when they come towards it.
export const follow=(yaw,a,dt)=>yaw+Math.sin(delta(a,yaw))*(1-Math.exp(-dt*1.3))
// What lies under the finger, among things already placed on the screen (pixels).
export function under(list,x,y,reach=46){
  let best=null,d=reach
  for(const o of list){const e=Math.max(0,Math.hypot(o.x-x,o.y-y)-(o.size||0));if(e<d){d=e;best=o}}
  return best
}
// The game speaks of keys; a phone has none.
const words=[['Arrête-toi et descends avec E','Arrête-toi et touche Descendre'],['E pour descendre, R pour la remorqueuse','touche Descendre ou Dépanner'],['Arrête-toi et appuie sur E','Arrête-toi et touche la personne'],['G : m’y guider','GPS pour y aller'],['T pour recommencer','Touche Taxi pour recommencer'],['En char, appuie sur T :','En char, touche Taxi :'],[' T pour arrêter.',' Touche encore Taxi pour arrêter.']]
export const plain=t=>words.reduce((s,[a,b])=>s.replace(a,b),t)

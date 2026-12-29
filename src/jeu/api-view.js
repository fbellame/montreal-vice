// What a pack's view.js is given: ground() and overlay() paint the ground,
// scene() builds objects and may return a function called at every frame.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Boxes,cube,plain} from './buildings.js'
import {crown,leafMaterial,plate} from './props.js'
import {surface,env,noise} from './materials.js'
import {packs,guard} from './packs.js'
import {reading} from './api.js'

export function paint(q,layer,soils,brush){
  for(const p of packs){
    if(p.quartierDe!==q||p.failed||!p.view?.[layer])continue
    // Strokes are laid once the pack has given them all.
    const strokes=[],soil=(kind,color)=>{if(!soils[kind])throw Error('sol inconnu : '+kind+' (choix : '+Object.keys(soils).join(', ')+')');return [soils[kind][0],color??soils[kind][1]]}
    guard(p,p.view[layer],{...reading(p),
      fill(kind,points,color){const s=soil(kind,color);strokes.push(()=>{brush.pen(...s);brush.fill(points)})},
      line(kind,points,width,{color,round=false}={}){const s=soil(kind,color);strokes.push(()=>{brush.pen(...s);brush.ribbon(points,width,round)})}
    })
    if(!p.failed)for(const s of strokes)s()
  }
}
export function furnishScene(q,scene){
  const live=[]
  for(const p of packs){
    if(p.quartierDe!==q||p.failed||!p.view?.scene)continue
    const group=new T.Group()
    const frame=guard(p,p.view.scene,{...reading(p),THREE:T,RoundedBoxGeometry,scene:group,Boxes,cube,plain,crown,leafMaterial,plate,surface,env,noise})
    if(p.failed)continue
    scene.add(group)
    if(typeof frame==='function')live.push((game,dt)=>{
      if(p.failed){group.visible=false;return}
      guard(p,frame,{player:game.player,walker:game.walker,interior:game.place?.id||null,clock:game.clock,hour:game.hour,dt})
    })
  }
  return (game,dt)=>{for(const f of live)f(game,dt)}
}

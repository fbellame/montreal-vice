// The route on the street itself: arrows that flow towards the goal.
import * as T from 'three'
import {level} from './levels.js'
import {ahead,sampler} from './gps.js'

const GAP=6,REACH=150,MOST=REACH/GAP+1
export function gpsView(scene){
  const s=new T.Shape([[0,2],[1.1,.1],[1.1,-1.5],[0,.4],[-1.1,-1.5],[-1.1,.1]].map(p=>new T.Vector2(...p)))
  const g=new T.ShapeGeometry(s);g.rotateX(-Math.PI/2)
  const m=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:0xffc62e,transparent:true,opacity:.9,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}),MOST)
  m.frustumCulled=false;m.renderOrder=3;scene.add(m)
  const o=new T.Object3D()
  return (game,t)=>{
    const p=game.player,line=game.guided&&!game.sheltered?ahead(game.path,p):null;let n=0
    if(line){
      const at=sampler(line),foot=!game.car
      // Counted from the goal, so that they stay put when the route is worked out again.
      for(let s=(line.length+t*4)%GAP;s<Math.min(REACH,line.length-3)&&n<MOST;s+=GAP){
        if(s<(foot?2.5:5))continue
        const q=at(s),k=Math.min(1,(REACH-s)/50)*(foot?.55:1)
        o.position.set(q.x,level(q.x,q.z,p.base)+.07,q.z);o.rotation.set(0,-q.a,0);o.scale.setScalar(k);o.updateMatrix();m.setMatrixAt(n++,o.matrix)
      }
    }
    m.count=n;m.instanceMatrix.needsUpdate=true
  }
}

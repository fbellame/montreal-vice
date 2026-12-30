import test from 'node:test'
import assert from 'node:assert/strict'
import {beyond,distanceTo,extent,generator,limits,quartierAt,quartiers,within,clamp} from '../src/jeu/city.js'

// The borders are looked up by squares; the answer must be that of a plain search.
test('borders by squares give the same answers as all the edges',()=>{
  const [a,b,c,d]=extent,R=generator(7),near=(edges,x,z)=>edges.reduce((m,[p,q])=>{const dx=q.x-p.x,dz=q.z-p.z,t=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.min(m,Math.hypot(x-p.x-dx*t,z-p.z-dz*t))},Infinity)
  const holds=(q,x,z)=>q.rings.some(r=>within(r.p,x,z)),all=quartiers.map(q=>q.rings.flatMap(({p})=>p.map((o,i)=>[p.at(i-1),o])))
  for(let i=0;i<500;i++){
    const x=a-1500+R()*(c-a+3000),z=b-1500+R()*(d-b+3000),at=quartiers.find(q=>holds(q,x,z)),out={},far=beyond(x,z,out),k=i%quartiers.length
    const want=at?0:near(limits,x,z)
    assert.ok(Math.abs(far-want)<1e-6,x+','+z)
    if(at)assert.equal(quartierAt({x,z}),at);else assert.ok(Math.abs(Math.hypot(out.x-x,out.z-z)-far)<1e-6)
    const capped=beyond(x,z,null,300);assert.ok(want<=300?Math.abs(capped-want)<1e-6:capped>300)
    assert.ok(Math.abs(distanceTo(quartiers[k],{x,z})-(holds(quartiers[k],x,z)?0:near(all[k],x,z)))<1e-6)
  }
})

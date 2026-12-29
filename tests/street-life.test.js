import test from 'node:test'
import './seed.js'
import assert from 'node:assert/strict'
import {Game,specs,parking} from '../src/jeu/game.js'
import {along,roads,beyond,corner as junction,dist,nodes} from '../src/jeu/city.js'
import {onStreet,usable,corner,across,shelter} from '../src/jeu/sidewalks.js'
import {missions} from '../src/jeu/missions.js'

const idle={up:false,down:false,left:false,right:false,brake:false,turbo:false}
const places=[['Rue Saint-Denis','Avenue du Mont-Royal Est'],['Rue Sherbrooke Est','Rue Saint-Hubert'],['Boulevard Saint-Joseph Est','Rue de Brébeuf'],['Rue Marie-Anne Est','Rue Garnier']]
for(const [a,b] of places)test('people keep to the sidewalks around '+a+' / '+b,()=>{
  const g=new Game();g.begin(junction(a,b));g.setDensity('peds',2)
  let steps=0,astray=0,over=0;const lost=new Map()
  for(let t=0;t<75;t+=1/30){
    g.update(1/30,idle)
    if(t<1)continue
    for(const n of g.peds){
      if(n.officer||n.fall)continue
      steps++
      if(!onStreet(n.x,n.z,n.base,-.35)){lost.delete(n);continue}
      if(n.over){over++;const s=(lost.get(n)||0)+1/30;lost.set(n,s);assert.ok(s<14,'planté sur la chaussée')}
      else astray++
    }
  }
  assert.ok(steps>50000);assert.ok(astray/steps<.004,'hors trottoir : '+(100*astray/steps).toFixed(2)+' %')
  assert.ok(over/steps<.12,'trop de monde sur la chaussée '+(100*over/steps).toFixed(1)+' %')
})
test('the more important the street, the fewer people cross it',()=>{
  // Same length of sidewalk walked on each class of street.
  const rate={}
  for(const cls of [1,2,3,4]){
    const g=new Game();g.population={traffic:0,peds:0};g.traffic=[];g.peds=[]
    const list=roads.filter(r=>r.cls===cls&&r.length>60&&!beyond(r.p[0].x,r.p[0].z)&&[1,-1].some(s=>usable(r,1,s)&&across(r,r.length/2,1,s)))
    assert.ok(list.length>5,'classe '+cls);let crossed=0,n=0
    for(let i=0;i<500;i++){
      const r=list[i%list.length],side=[1,-1].find(s=>usable(r,1,s)&&across(r,r.length/2,1,s)),q=along(r,r.length/2,1,side*(r.width/2+1.25))
      const p=g.addPed(q.x,q.z,{road:r,s:r.length/2,dir:1,side,speed:1.6});n++;let hit=false
      for(let t=0;t<90&&p.road===r&&!hit;t+=.1){g.clock+=.1;g.stroll(p,.1);hit=!!p.over}
      if(hit)crossed++
    }
    rate[cls]=crossed/n
  }
  assert.ok(rate[1]<rate[2]&&rate[2]<rate[3]&&rate[3]<rate[4],JSON.stringify(rate));assert.ok(rate[4]>.2);assert.ok(rate[1]<.08)
})
test('nobody steps out in front of a car, and lights are obeyed',()=>{
  const g=new Game();g.begin(junction('Rue Saint-Denis','Avenue du Mont-Royal Est'));g.setDensity('peds',3);g.setDensity('traffic',2)
  let started=0,close=0;const was=new Map()
  for(let t=0;t<90;t+=1/30){
    g.update(1/30,idle)
    for(const n of g.peds){
      if(n.over&&!was.get(n)&&!n.hurry){started++;if(g.traffic.some(c=>dist(c,n)<16&&c.speed>4&&Math.abs(Math.sin(c.a)*(n.way.x-c.x)-Math.cos(c.a)*(n.way.z-c.z))<8&&(n.x-c.x)*Math.sin(c.a)-(n.z-c.z)*Math.cos(c.a)>2&&Math.abs((n.x-c.x)*Math.cos(c.a)+(n.z-c.z)*Math.sin(c.a))<2))close++}
      was.set(n,n.over)
    }
  }
  assert.ok(started>15,'personne ne traverse : '+started);assert.ok(close<=started*.05,close+' / '+started)
})
test('someone left in the roadway or running away gets back to the sidewalk',()=>{
  const g=new Game();g.population={traffic:0,peds:0};g.peds=[];g.traffic=[]
  const streets=roads.filter(r=>r.cls<5&&r.length>=30&&!beyond(r.p[0].x,r.p[0].z));let n=0,stuck=0
  for(let i=0;i<400;i++){
    const r=streets[(i*131)%streets.length]
    const q=along(r,r.length/2,1,r.width/4),p=g.addPed(q.x,q.z,{flee:9,base:0});if(!shelter(p))continue
    for(let t=0;t<14;t+=1/30){g.clock+=1/30;g.stroll(p,1/30)}
    n++;if(onStreet(p.x,p.z,p.base,-.35)&&!p.over)stuck++;g.remove(p)
  }
  // A handful of surveyed carriageways overlap their neighbour's sidewalk.
  assert.ok(n>200);assert.ok(stuck/n<.02,stuck+' / '+n)
  for(const m of missions){const q=shelter({...m.place,base:0});assert.ok(q&&!onStreet(q.x,q.z)&&dist(q,m.place)<30,m.contact)}
})
test('the sliders empty and fill the streets',()=>{
  const g=new Game();g.begin(junction('Rue Saint-Denis','Avenue du Mont-Royal Est'))
  const count=()=>[g.traffic.length,g.parked.length,g.peds.length],usual=count()
  for(const k of ['traffic','parked','peds'])g.setDensity(k,0)
  assert.deepEqual(count(),[0,0,0]);for(let t=0;t<3;t+=1/30)g.update(1/30,idle);assert.deepEqual(count(),[0,0,0]);assert.ok(g.car)
  for(const [k,v] of [['traffic',3],['parked',2],['peds',3]])g.setDensity(k,v)
  const full=count();assert.ok(full[0]>usual[0]*1.7&&full[1]>usual[1]*1.3&&full[2]>usual[2]*2,usual+' → '+full)
  assert.ok(g.parked.every(c=>dist(c,g.car)>4))
  for(let t=0;t<30;t+=1/30)g.update(1/30,idle);assert.ok(g.traffic.filter(c=>c.speed>1).length>g.traffic.length*.25,'embouteillage total')
})
test('cars are slightly smaller, buses and bikes are not',()=>{
  assert.ok(Math.abs(specs[0].half-2.208)<.001);assert.equal(specs[4].half,5.8);assert.equal(specs[5].half,.9)
})
test('cars park at the kerb: never in the driving lane nor against the median',()=>{
  const g=new Game();let total=0,sd=0
  for(const r of roads){
    if(r.cls>4||beyond(r.p[0].x,r.p[0].z)>50)continue
    const p=parking(r),edge=side=>r.width/2-(side>0?r.r:r.l)-1.12
    for(const side of p)for(const dir of r.one?[1]:[1,-1])assert.ok(Math.abs(g.lane(r,dir)*dir-side*edge(side))>1.95,'dans la voie : '+r.name+' '+r.width)
    if(!r.one)assert.ok(g.lane(r,1)+g.lane(r,-1)>2,'face à face : '+r.name+' '+r.width)
    if(p.length){total+=r.length;if(r.name==='Rue Saint-Denis')sd+=r.length}
  }
  assert.ok(total>40000&&sd>1500,total+' '+sd)
  const main=roads.filter(r=>r.one&&r.name==='Boulevard Saint-Joseph Est'&&r.length>60&&!beyond(r.p[0].x,r.p[0].z))
  assert.ok(main.length>5);assert.ok(main.every(r=>!parking(r).includes(-1)),'stationné contre le terre-plein')
})

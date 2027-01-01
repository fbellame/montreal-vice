// The landmarks: where they stand and which surveyed buildings they replace.
// Shapes come from art/blender/monuments.py. No rendering, and nothing imported
// from the city, which reads this list while it builds its streets.
import mesures from './monuments-plans.js'
const {plans,solides}=mesures
// name of the model, name on the map, surveyed building
const LIST=[
  ['stade','Stade olympique',108505523,'tour'],['biodome','Biodôme',26699302],['oratoire','Oratoire Saint-Joseph'],
  ['notredame','Basilique Notre-Dame',4320792],['marie','Cathédrale Marie-Reine-du-Monde',21335240],['biosphere','Biosphère',26288030],
  ['habitat','Habitat 67',440195613],['bonsecours','Marché Bonsecours',87389029],['chapelle','Chapelle Notre-Dame-de-Bon-Secours',87389036],
  ['hdv','Hôtel de ville',20919180],['pvm','Place Ville Marie',108457145],['mille','1000 De La Gauchetière',114875723],
  ['rene','1250 René-Lévesque',19911116],['bourse','Tour de la Bourse',19896201],['horloge','Tour de l’Horloge',161206731],
  ['chalet','Chalet du Mont-Royal',46867134],['windsor','Gare Windsor',-2998015],['centrebell','Centre Bell',19911284],
  ['hornstein','Musée des beaux-arts',47175652],['desmarais','Musée des beaux-arts, pavillon Desmarais',20210130],['mcgill','Université McGill',21340756],
  ['pda','Place des Arts',19891257],['sjb','Église Saint-Jean-Baptiste',46867161],['silo','Silo nº 5',-19203279],
  ['roses','Farine Five Roses',745152219],['julep','La Grosse Orange',364067316],['casino','Casino de Montréal',26698931],
  ['atwater','Marché Atwater',121847897],['udem','Université de Montréal',4637289],['christ','Cathédrale Christ Church',20167895],
  ['patrick','Basilique Saint-Patrick',112854784],['banque','Banque de Montréal',126410865],['sunlife','Édifice Sun Life',19898460],
  ['jeantalon','Marché Jean-Talon',1085181928]
]
const box=p=>[0,1].flatMap(f=>[0,1].map(i=>Math[f?'max':'min'](...p.map(q=>q[i])))) // x0,z0,x1,z1
const place=k=>{const {c,p}=plans[k];return p.map(([x,y])=>[c[0]+x,c[1]-y])}
export const list=LIST.map(([id,name,osm,also])=>{
  const [x,z]=plans[id].c,outline=place(id),areas=[outline,...also?[place(also)]:[]].map(p=>({p,box:box(p)}))
  return {id,name,osm:[osm,...also?[20213158]:[]],x,z,a:0,y:0,areas,solides:solides[id]||[],r:Math.hypot(areas[0].box[2]-x,areas[0].box[3]-z)+(also?180:0)}
})
// Without a surveyed building of their own. ground: on the slope of the mountain.
const alone=(id,name,x,z,o={})=>list.push({id,name,osm:[],x,z,a:0,y:0,areas:[],solides:solides[id]||[],r:30,...o})
alone('nelson','Colonne Nelson',-279,2897)
alone('roue','La Grande Roue de Montréal',290,3188)
alone('bouteille','Bouteille de lait',-2287.7,2418.9,{y:7.3,solides:[]})
// The bridge: along its straight stretch over the river.
alone('pont','Pont Jacques-Cartier',1501.5,2871,{a:Math.atan2(1598-1405,-(3152-2584)),r:160})
export const landmark=Object.fromEntries(list.map(m=>[m.id,m]))
export const add=(id,name,p,y)=>{alone(id,name,p.x,p.z,{y});return landmark[id]=list.at(-1)}
const ids=new Map(list.flatMap(m=>m.osm.filter(Boolean).map(i=>[i,m])))
const holds=({p,box:b},x,z)=>{
  if(x<b[0]||x>b[2]||z<b[1]||z>b[3])return false
  let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c
  return c
}
// The landmark that takes the place of a surveyed building, if any.
export const replaces=(id,x,z)=>ids.get(id)||list.find(m=>m.areas.some(a=>holds(a,x,z)))||null
// Seen from across the city.
export const FAR=['stade','oratoire','udem']
export const MODELLED=200 // the look of a building that is drawn by its landmark
// Saint Joseph's Oratory is missing from the survey: added whole, on its hill.
export const TERRACE=24
export const oratory=landmark.oratoire;oratory.y=0
const X=-4458,smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
export const STAIRS={x:X,z0:-470,z1:-350,w:8}
const [BX0,BZ0,BX1,BZ1]=oratory.areas[0].box
// The slope in front. Beside the building it runs out before the neighbours.
export function slope(x,z){
  if(x<X-52||x>X+52||z<-472||z>-331)return 0
  const up=Math.max(0,Math.min(1,(z-STAIRS.z0)/(STAIRS.z1-STAIRS.z0))),d=Math.abs(x-X),side=smooth((d-18)/10)
  return TERRACE*up*smooth(1-(d-30)/20)*(1-side+side*smooth((-331-z)/20))
}
const under=(x,z)=>holds(oratory.areas[0],x,z)||oratory.areas[0].p.some(([a,b],i,p)=>{
  const [c,d]=p[(i+1)%p.length],u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));return Math.hypot(x-a-u*t,z-b-v*t)<.3
})
export const hill=(x,z)=>x>BX0-1&&x<BX1+1&&z>BZ0-1&&z<BZ1+1&&under(x,z)?TERRACE:slope(x,z)

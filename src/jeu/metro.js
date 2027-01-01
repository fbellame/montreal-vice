// The metro under the installed city: entrances, stations, tunnels, trains and
// what one can walk on. No rendering here. Tracks and entrances come from
// OpenStreetMap; the rooms in between are laid out by hand to join them.
// Same metres as the city: −z is Montréal north, +x east.
import {clamp,generator,post,indoors,nearestRoad,quartierAt,onArrival,beyond,within,LIMIT} from './city.js'
import {souterrain} from '#quartiers'
import {lay,join} from './metro-plan.js'

export const HALL=-5.6,DECK=-12,BED=-13.1,TOP=-2.2,LOW=-7.4 // floors, track bed, high and low ceilings
export const EDGE=2.92,BACK=7.2,LANE=5,RUN=11.4,SIDE=1.55 // half widths: platform edge, wall, stairs, tracks
const R=.3

// ——— Lines, seen from above: the mean of the two surveyed tracks, straight in
// stations. `way` lists points of the city from the terminus of end −1 to that
// of end 1; dy is how much deeper than the Orange line one runs. Jean-Talon,
// Outremont, Édouard-Montpetit, Acadie, Parc, De Castelnau and Berri-UQAM stand at
// a slight angle in reality. The Yellow line is made longer north of `tail`, where
// its trains turn round out of sight.
export const lines=[
  {id:'orange',name:'Ligne orange',color:'#f0852d',ink:'#15171a',ends:{1:'Montmorency','-1':'Côte-Vertu'},dy:0,cars:9,headway:62,
    way:[[-38.8,2607.2],[-14.3,2606.1],[14,2601.4],[41.1,2585.2],[56.8,2566.4],[65.9,2544.5],[68.7,2524.1],[67.7,2494.2],[71.6,2160],[72.6,2070],[72.6,1850],[62.8,1530],[62.8,1330],[64.2,1258],[76,1134],[88.1,235],[87.9,190],[87.9,-10],[85.8,-158],[85.7,-267],[86.3,-302],[88.5,-317],[95.7,-340],[102.7,-356],[106.2,-371],[108.4,-388],[109.4,-404],
      [109.4,-616],[108.7,-726],[108.2,-852],[106,-1000],[101.9,-1044.5],[94.2,-1085.6],[86.2,-1118],[75.5,-1149],[69,-1174],[64.2,-1203],[60.1,-1236],[49.9,-1286],[48.4,-1296],[48.4,-1480],[51.6,-1980],[51.6,-2170],
      [50.2,-2400],[48.8,-2640],[42,-2720],[30,-2810],[30,-3000],[18,-3060],[-65,-3400]]},
  {id:'bleue',name:'Ligne bleue',color:'#2f86d6',ink:'#ffffff',ends:{1:'Saint-Michel','-1':'Snowdon'},dy:-6.4,cars:6,headway:70,
    way:[[-3013,-1058],[-2960,-1064],[-2690,-1066],[-2500,-1066],[-2470,-1072],[-2440,-1085],[-2395,-1113],[-2301,-1172.2],[-2187.7,-1245.7],[-2104.5,-1317.1],[-1997,-1432.9],[-1932,-1511.1],
      [-1880,-1565],[-1830,-1614],[-1804,-1645],[-1786,-1672],[-1774,-1700],[-1769,-1728],[-1769,-1910],[-1770.5,-1935],[-1826,-2380],[-1849,-2482],[-1849,-2694],[-1844.1,-2738.7],
      [-1825.9,-2794.1],[-1799,-2843.5],[-1765.2,-2887.8],[-1725,-2927],[-1683.2,-2960.8],[-1637.1,-2985.3],[-1602.3,-2995.9],[-1318,-3072],[-1100,-3072],[-1000,-3090],[-977.9,-3090.3],
      [-690,-3079],[-450,-3079],[-371.7,-3077.4],[-330.5,-3076.7],[-298,-3065.8],[-268.6,-3045],[-208.2,-2985],[-184.3,-2968.1],[-162.3,-2959.1],[-140.7,-2956],[-64,-2952.5],
      [146.5,-2952.5],[237.1,-2959.4],[295.8,-2969.1],[960,-2976],[1160,-2976]]},
  {id:'verte',name:'Ligne verte',color:'#1e9a4c',ink:'#ffffff',ends:{1:'Honoré-Beaugrand','-1':'Angrignon'},dy:-6.4,cars:9,headway:62,
    way:[[-250.1,2002.8],[-192.9,2002],[-70,1992],[160,1992],[212.8,1991.1],[385,1991.1]]},
  {id:'jaune',name:'Ligne jaune',color:'#f2c52d',ink:'#15171a',ends:{1:'Berri-UQAM','-1':'Longueuil'},dy:-12.8,cars:9,headway:90,tail:1803,
    way:[[-41.6,2841.4],[-43.1,2777.9],[-45.8,2738.6],[-44.6,2705.5],[-40.9,2665.9],[-43.4,2602.3],[-45.4,2560.3],[-46.5,2449.5],[-47.2,2417.3],[-46.8,2341.7],[-46.8,1980],[-44,1803.4],[-44,1450]]}
]
// Further out, the tracks come from the survey: tools/metro.mjs.
for(const l of lines){const v=souterrain.voies[l.id];if(v)l.way=[...v.avant,...l.way,...v.apres]}
const STEP=2
for(const l of lines){
  // A point every two metres, then corners rounded over 24 m.
  const raw=[];let left=0
  for(let i=1;i<l.way.length;i++){
    const [a,b]=l.way[i-1],[c,d]=l.way[i],n=Math.hypot(c-a,d-b);let u=left
    for(;u<n;u+=STEP)raw.push([a+(c-a)*u/n,b+(d-b)*u/n]);left=u-n
  }
  l.track=[]
  for(let i=6,s=0;i<raw.length-6;i++){
    let x=0,z=0;for(let k=-6;k<=6;k++){x+=raw[i+k][0]/13;z+=raw[i+k][1]/13}
    const last=l.track.at(-1);if(last)s+=Math.hypot(x-last.x,z-last.z)
    l.track.push({x,z,s})
  }
  l.track.forEach((q,i)=>{const a=l.track[Math.max(0,i-1)],b=l.track[Math.min(l.track.length-1,i+1)];q.a=Math.atan2(b.x-a.x,a.z-b.z);const was=l.track[i-1]?.a;if(was!==undefined)q.a+=Math.round((was-q.a)/(2*Math.PI))*2*Math.PI})
}
// Point at s metres along a line, w metres to the right.
export function at(s,w=0,line=lines[0]){
  const table=line.track;let lo=0,hi=table.length-1
  while(hi-lo>1){const m=(lo+hi)>>1;if(table[m].s>s)hi=m;else lo=m}
  const p=table[lo],q=table[hi],k=clamp((s-p.s)/(q.s-p.s),0,1),a=p.a+(q.a-p.a)*k
  return {x:p.x+(q.x-p.x)*k+Math.cos(a)*w,z:p.z+(q.z-p.z)*k+Math.sin(a)*w,a}
}
// How far along a line the point of it closest to p is.
const along=(line,p)=>{const q=line.track.reduce((a,b)=>Math.hypot(b.x-p.x,b.z-p.z)<Math.hypot(a.x-p.x,a.z-p.z)?b:a);return q.s+(p.x-q.x)*Math.sin(q.a)-(p.z-q.z)*Math.cos(q.a)}

// ——— Stations. Rooms are [x0,z0,x1,z1,floor] and flights [x0,z0,x1,z1,axis,
// height at the low coordinate, height at the high one]; they meet edge to edge.
// A hall is [z0,z1,side of the stairs, without gates]. Rooms and doors are in
// city metres; `c`, `z0` and halls follow the platforms, in the station's own
// frame: −z is the way trains go, turned by the angle `a` about `o`.
const EAST=Math.PI/2
// The stations worked out from their survey.
function surveyed(){
  const all=souterrain.stations.map(s=>({s,line:lines.findIndex(l=>l.id===s.ligne)})),done=[]
  for(const {s,line} of all){
    const upper=done.find(o=>o.name===s.nom)
    if(!upper){done.push({...lay(s,lines[line].dy),line,a:s.a,o:s.o});continue}
    // Under another line, beside it: no door of its own.
    const dx=s.o[0]-upper.o[0],dz=s.o[1]-upper.o[1],c=Math.cos(upper.a),n=Math.sin(upper.a),gap=dx*c+dz*n,shift=dz*c-dx*n,same=Math.cos(s.a-upper.a)>0?1:-1
    const at=(join(upper,mm(gap))-shift)*same
    done.push({...upper,line,a:s.a,o:s.o,halls:[[at-8,at+8,at>0?-1:1,true]],rooms:[],flights:[],doors:[],trim:parseInt(lines[line].color.slice(1),16)})
  }
  return done
}
const plan=[
  {name:'Sherbrooke',c:62.8,z0:1354,halls:[[1338,1354,1]],wall:0xd9b765,trim:0xd9702c,ceiling:0x6d5285,tile:0,
    rooms:[[34,1336,41.4,1351.4,0],[41.4,1336,52.2,1343.4,0],[36,1308,40.6,1336,0],[52.2,1344,55.6,1348.5,HALL],
      [97,1280.5,106,1291,0],[98,1301.6,102,1342,HALL],[70,1342,133,1346,HALL],[127.6,1370,134.6,1380,0],[129,1346,133,1359.4,HALL]],
    flights:[[41.4,1344,52.2,1348.5,'x',0,HALL],[98,1291,102,1301.6,'z',0,HALL],[129,1359.4,133,1370,'z',HALL,0]],
    // Name, façade point and outward normal; then the room, side and place of the inner door.
    doors:[['Rue De Rigaud',40.4,1351.5,0,1,0,'s',37.7],['Rue Berri, côté ouest',52.3,1340,1,0,1,'e',1339.7],['Rue de Malines',38.3,1307.8,0,-1,2,'n',38.3],
      ['Rue Berri, côté est',96.9,1285.7,-1,0,4,'w',1285.7],['Passage Sherbrooke',132.2,1380.1,0,1,7,'s',132.2]]},
  {name:'Mont-Royal',c:87.9,z0:12,halls:[[68,84,1]],wall:0xb98a63,trim:0x2f7f86,ceiling:0xa9a59c,tile:1,
    rooms:[[55,69.4,64,94.1,0],[64,85,74.7,94.1,0],[74.6,74,80.7,79.5,HALL]],
    flights:[[64,74,74.6,79.5,'x',0,HALL]],
    doors:[['Avenue du Mont-Royal',60.8,69.2,0,-1,0,'n',60.8],['Place Gérald-Godin',71.1,94.3,0,1,1,'s',70],['Rue Berri',74.9,89,1,0,1,'e',88.8]]},
  {name:'Laurier',c:109.4,z0:-586,halls:[[-602,-586,1],[-434,-418,-1]],wall:0xa7aba6,trim:0x9a3a30,ceiling:0x8b8d8c,tile:2,
    rooms:[[54.6,-602,66,-589,0],[76.6,-597,102.2,-592.5,HALL],[84,-380,99.4,-358,0],[92.4,-391,99.4,-380,0],[93.6,-427.5,98,-401.6,HALL],[98,-427.5,102.2,-423,HALL]],
    flights:[[66,-597,76.6,-592.5,'x',0,HALL],[93.6,-401.6,98,-391,'z',HALL,0]],
    doors:[['Avenue Laurier',61.3,-588.9,.04,1,0,'s',61.3],['Rue Rivard',54.5,-591.8,-1,.03,0,'w',-592],
      ['Rue Gilford / Berri',94.7,-365.7,.82,.57,2,'e',-364.5],['Rue Berri / Pontiac',99.5,-377.8,1,.02,2,'e',-377],
      // The STM counts four doors here, the survey two: these are placed on the wall facing the boulevard.
      ['Boulevard Saint-Joseph, ouest',89.2,-386.8,-.845,-.534,3,'w',-383],['Boulevard Saint-Joseph, est',95,-396,-.845,-.534,3,'w',-388.6]]},
  {name:'Rosemont',c:48.4,z0:-1461,halls:[[-1372,-1356,1]],wall:0xb5a08a,trim:0x31597f,ceiling:0xa39f98,tile:1,
    rooms:[[-6.5,-1377,14,-1353,0],[14,-1358,44,-1353,0],[24.8,-1368,41.2,-1363.5,HALL]],
    flights:[[14,-1368,24.8,-1363.5,'x',0,HALL]],
    // The second door leads to the buses, under a building that is solid here: it opens where people walk out of it.
    doors:[['Boulevard Rosemont',1.2,-1378.1,.1,-.995,0,'n',1.2],['Terminus d’autobus',44.63,-1355.5,1,-.013,1,'e',-1355.5]]},
  {name:'Beaubien',c:51.6,z0:-2151,halls:[[-2083,-2067,1]],wall:0xc98f4e,trim:0x5c3d2a,ceiling:0x9a9288,tile:0,
    rooms:[[86,-2081,117.5,-2070.5,0],[58.8,-2078.5,75.2,-2074,HALL]],
    flights:[[75.2,-2078.5,86,-2074,'x',HALL,0]],
    doors:[['Avenue De Chateaubriand',117.9,-2077.1,1,0,0,'e',-2077.1],['Ruelle, côté nord',114.7,-2084.3,0,-1,0,'n',114.7]]},
  {name:'Jean-Talon',c:30,z0:-2981,halls:[[-2897,-2881,-1]],wall:0x9fb0b4,trim:0xc8552f,ceiling:0x8d8a86,tile:1,
    rooms:[[8.2,-2879.8,16,-2866,0],[26.8,-2874,37,-2869.5,HALL],[33,-2881,37,-2874,HALL],
      [73,-2886,84,-2876,0],[37.2,-2886,62.2,-2882,HALL],
      [187,-2928,198.5,-2919.5,0],[58,-2925,176.2,-2921,HALL],[58,-2921,62.2,-2886,HALL],
      [-8,-2925,9.5,-2910.5,0],[2.5,-2899.7,7,-2890,HALL],[2.5,-2890,22.8,-2886,HALL],
      // From each platform, level, to the halls of the Blue line, which passes underneath.
      [37.2,-2943.5,115,-2939.5,DECK],[110,-2945.3,115,-2943.5,DECK],[-61,-2943.5,22.8,-2939.5,DECK],[-61,-2945.3,-56,-2943.5,DECK]],
    flights:[[16,-2874,26.8,-2869.5,'x',0,HALL],[62.2,-2886,73,-2882,'x',HALL,0],[176.2,-2925,187,-2921,'x',HALL,0],[2.5,-2910.5,7,-2899.7,'z',0,HALL]],
    doors:[['Rue Jean-Talon, côté sud',11.9,-2880.8,-.14,-.99,0,'n',12],['Rue De Saint-Vallier',80.8,-2886.4,0,-1,3,'n',80.8],['Rue Saint-Hubert',193.2,-2929.6,-.25,-.97,5,'n',193.2],
      ['Rue Jean-Talon, côté nord',-.6,-2909.1,.077,.997,8,'s',-.6],['Rue Berri',10,-2920.9,.984,-.177,8,'e',-2920.9]]},
  {name:'Jean-Talon',line:1,a:EAST,o:[28,-2952.5],c:0,z0:-76,halls:[[-92,-76,1,true],[76,92,-1,true]],wall:0x8fa3bd,trim:0x2f5f86,ceiling:0x86888c,tile:2,rooms:[],flights:[],doors:[]},
  {name:'Fabre',line:1,a:EAST,o:[1060,-2976],c:0,z0:-76,halls:[[-92,-76,1],[76,92,-1]],wall:0xb9b3a4,trim:0x2f7f86,ceiling:0x9b9890,tile:0,
    rooms:[[971,-2977.8,986,-2967,0],[956,-2972,960.2,-2963.8,HALL],[972.6,-2968.8,978,-2963.8,DECK],
      [1131,-3022,1147,-3009.5,0],[1142,-2998.7,1146,-2996.9,HALL],[1142,-2985,1146,-2983.2,DECK]],
    flights:[[960.2,-2972,971,-2968,'x',HALL,0],[960.2,-2967.8,972.6,-2963.8,'x',HALL,DECK],[1142,-3009.5,1146,-2998.7,'z',0,HALL],[1142,-2996.9,1146,-2985,'z',HALL,DECK]],
    doors:[['Rue Fabre',981.8,-2978.2,0,-1,0,'n',981.8],['Avenue Papineau',1143.1,-3009.1,.74,.673,3,'s',1138]]},
  {name:'Outremont',line:1,c:-1769,z0:-1896,halls:[[-1835,-1819,-1]],wall:0xb9a58c,trim:0x4d6b4f,ceiling:0x9a968e,tile:0,
    rooms:[[-1776.5,-1833.2,-1762.6,-1818,0],[-1772,-1807,-1762.8,-1802.5,HALL]],
    flights:[[-1772,-1818,-1768,-1807,'z',0,HALL],[-1766.8,-1819,-1762.8,-1807,'z',DECK,HALL]],
    doors:[['Avenue Van Horne',-1769.4,-1833.6,0,-1,0,'n',-1769.4]]},
  {name:'Édouard-Montpetit',line:1,a:EAST,o:[-2595,-1066],c:0,z0:-76,halls:[[-9.6,6.4,1],[55,71,-1]],wall:0xa9694a,trim:0x2d4f73,ceiling:0x8f8a84,tile:1,
    rooms:[[-2604,-1064,-2584,-1055,0],[-2573,-1063.5,-2568.5,-1055,HALL],
      [-2667.6,-1059,-2643,-1047,0],[-2682.9,-1063.5,-2678.4,-1055,HALL]],
    flights:[[-2584,-1059,-2573,-1055,'x',0,HALL],[-2585.4,-1063.5,-2573,-1059.5,'x',DECK,HALL],
      [-2678.4,-1059,-2667.6,-1055,'x',HALL,0],[-2678.4,-1063.5,-2666,-1059.5,'x',HALL,DECK]],
    doors:[['Avenue Vincent-D’Indy',-2587.2,-1062.1,.508,-.861,0,'n',-2587.2],['Boulevard Édouard-Montpetit',-2603.7,-1062.7,-.752,-.658,0,'w',-1061.5],
      ['CEPSUM',-2649.9,-1048.7,0,1,2,'s',-2650]]},
  {name:'Acadie',line:1,c:-1849,z0:-2665,halls:[[-2561,-2545,1]],wall:0xc3b8a2,trim:0xb5432f,ceiling:0x97938b,tile:1,
    rooms:[[-1832.5,-2605,-1826.8,-2587,0],[-1832.5,-2576.2,-1828,-2571.7,HALL],[-1841.8,-2559.5,-1828,-2555,DECK],
      [-1782,-2588,-1766.8,-2580,0],[-1797.3,-2586,-1792.8,-2571.7,HALL],[-1828,-2576.2,-1797.3,-2571.7,HALL]],
    flights:[[-1832.5,-2587,-1828,-2576.2,'z',0,HALL],[-1832.5,-2571.7,-1828,-2559.5,'z',HALL,DECK],[-1792.8,-2586,-1782,-2581.5,'x',HALL,0]],
    doors:[['Boulevard de l’Acadie',-1826.2,-2601.5,.995,-.097,0,'e',-2601.5],['Avenue Beaumont',-1769.3,-2578.9,.11,.99,3,'s',-1769.3]]},
  {name:'Parc',line:1,a:EAST,o:[-1204,-3072],c:0,z0:-76,halls:[[-9.6,6.4,1]],wall:0x8f6d52,trim:0x2c5f8a,ceiling:0x8e8a86,tile:2,
    rooms:[[-1202.4,-3036,-1188,-3012,0],[-1202.4,-3050,-1197.9,-3046.8,HALL],[-1202.4,-3064.8,-1197.9,-3062.2,DECK]],
    flights:[[-1202.4,-3046.8,-1197.9,-3036,'z',HALL,0],[-1202.4,-3062.2,-1197.9,-3050,'z',DECK,HALL]],
    doors:[['Rue Hutchison',-1205.2,-3024,-.984,.178,0,'w',-3024]]},
  {name:'De Castelnau',line:1,a:EAST,o:[-560,-3079],c:0,z0:-76,halls:[[-28.6,-12.6,1]],wall:0xa8654a,trim:0x3f6b52,ceiling:0x938e86,tile:0,
    rooms:[[-583,-3068,-568,-3060,0],[-557.2,-3066,-552.7,-3061.5,HALL],[-540.5,-3071.8,-536,-3061.5,DECK],
      [-530,-3098,-518,-3086,0],[-545.3,-3102.7,-540.8,-3093.5,HALL],[-528.6,-3102.7,-524.1,-3088.5,DECK],[-540.5,-3093,-528.6,-3088.5,DECK],[-540.5,-3088.5,-536,-3086.2,DECK]],
    flights:[[-568,-3066,-557.2,-3061.5,'x',0,HALL],[-552.7,-3066,-540.5,-3061.5,'x',HALL,DECK],
      [-540.8,-3098,-530,-3093.5,'x',HALL,0],[-540.8,-3102.7,-528.6,-3098.2,'x',HALL,DECK]],
    doors:[['Rue De Castelnau',-571.5,-3070.2,.32,-.95,0,'n',-571.5],['Boulevard Saint-Laurent',-529.5,-3083.2,-.31,.95,3,'s',-528.3]]},
  // Three lines, each under the last: Orange, then Green across it, then Yellow.
  {name:'Berri-UQAM',c:72.6,z0:1884,halls:[[1926,1942,1],[2036,2052,-1]],wall:0x8a5a44,trim:0xd9702c,ceiling:0x8c8780,tile:0,
    rooms:[[42,1935,54.5,1951,0],[89.8,1914,99.6,1928,0],
      [42,2016,54.6,2047.5,0],[86,2088,98.4,2105.6,0],[-30,2084,-12,2106,0],[-74,2006,-60.7,2022,0],[226,1997.6,241,2012,0],
      // The concourse: one can walk from any of the seven doors to any other.
      [88,2050,92.5,2077,HALL],[79.8,2046,97,2050,HALL],[97,2008.5,101.5,2050,HALL],[97,2004,215.2,2008.5,HALL],
      [65.6,2052,69.6,2098.5,HALL],[-1.2,2094,65.6,2098.5,HALL],[.5,2020.5,5,2094,HALL],[-49.9,2016,5,2020.5,HALL],
      // Down to the Green line, whose halls are level with these platforms.
      [79.8,2001,131,2005,DECK],[126,1999.2,131,2001,DECK],[-43,2001,65.4,2005,DECK],[-43,1999.2,-38,2001,DECK],
      [42,1928,51.4,1935,0],[62.2,1929,65.4,1934,HALL],[93.8,1928,99.6,1936,0],[79.8,1929,83,1934,HALL]],
    flights:[[51.4,1929,62.2,1934,'x',0,HALL],[83,1929,93.8,1934,'x',HALL,0],[54.6,2043,65.4,2047.5,'x',0,HALL],[88,2077,92.5,2088,'z',HALL,0],
      [-12,2094,-1.2,2098.5,'x',0,HALL],[-60.7,2016,-49.9,2020.5,'x',0,HALL],[215.2,2004,226,2008.5,'x',HALL,0]],
    doors:[['Rue Berri, côté ouest',54.7,1946.9,.997,.079,0,'e',1946.9],['Gare d’autocars',89.4,1920.8,-1,-.015,1,'w',1920.8],['Pavillon de l’UQAM',54.9,2021.5,1,.012,2,'e',2021.5],
      ['Place Émilie-Gamelin',92.3,2106.1,0,1,3,'s',92.3],['Rue Sainte-Catherine',-28.4,2110.5,-.655,.755,4,'s',-26],['Rue Saint-Denis',-60.4,2013.6,1,0,5,'e',2013.6],['Place Dupuis',233.3,1997.1,0,-1,6,'n',233.3]]},
  {name:'Berri-UQAM',line:2,a:EAST,o:[44,1992],c:0,z0:-76,halls:[[-92,-76,1,true],[76,92,-1,true]],wall:0x8a5a44,trim:0x1e9a4c,ceiling:0x86888c,tile:0,
    // From its southern platform to the hall of the Yellow line, deeper still.
    rooms:[[-16,1999.2,-12,2014,DECK-6.4],[-39.6,2010,-16,2014,DECK-6.4]],flights:[],doors:[]},
  {name:'Berri-UQAM',line:3,c:-46.8,z0:2004,halls:[[2008,2024,1,true]],wall:0x8a5a44,trim:0xf2c52d,ceiling:0x86888c,tile:0,rooms:[],flights:[],doors:[]},
  ...surveyed()
].filter((o,i,all)=>all.some(q=>q.name===o.name&&q.doors.some(d=>beyond(d[1],d[2])<=LIMIT))) // only what the installed districts let one reach
export const LENGTH=152
// The same box in another station's frame, heights included.
const CITY={local:(x,z)=>({x,z}),world:(x,z)=>({x,z}),a:0,dy:0}
function mm(v){return Math.round(v*1000)/1000}
export function turned(q,from,to){
  const go=(x,z)=>{const w=from.world(x,z);return to.local(w.x,w.z)},a=go(q.x0,q.z0),b=go(q.x1,q.z1),up=from.dy-to.dy
  const axis=q.axis&&(Math.abs(Math.sin(from.a-to.a))<.5?q.axis:q.axis==='x'?'z':'x'),flip=axis&&a[axis]>b[axis]
  return {...q,x0:mm(Math.min(a.x,b.x)),z0:mm(Math.min(a.z,b.z)),x1:mm(Math.max(a.x,b.x)),z1:mm(Math.max(a.z,b.z)),axis,y0:mm((flip?q.y1:q.y0)+up),y1:mm((flip?q.y0:q.y1)+up)}
}
export const stations=plan.map((o,id)=>{
  const z1=o.z0+LENGTH,mid=(o.z0+z1)/2,line=lines[o.line||0],{dy}=line,a=o.a||0,[px,pz]=o.o||[0,0],even=v=>Math.abs(v-Math.round(v))<1e-9?Math.round(v):v,cs=even(Math.cos(a)),sn=even(Math.sin(a))
  const st={...o,id,z1,line,a,dy,px,pz,zones:[],solids:[],
    local:(x,z)=>({x:(x-px)*cs+(z-pz)*sn,z:(z-pz)*cs-(x-px)*sn}),world:(x,z)=>({x:px+x*cs-z*sn,z:pz+x*sn+z*cs}),
    halls:o.halls.map(([a,b,dir,plain])=>({z0:a,z1:b,dir,plain,foot:dir>0?b+RUN:a-RUN,gates:dir>0?b-4:a+4}))}
  const s=st;s.mid=s.world(o.c,mid);s.s=along(line,s.mid)
  // Distance along the line of a point of the platforms, and back.
  s.sAt=z=>s.s+mid-z;s.zAt=d=>mid-(d-s.s)
  const zone=(kind,x0,z0,x1,z1,y0,y1=y0,axis='')=>{s.zones.push({kind,x0,z0,x1,z1,y0,y1,axis,h:kind==='hall'?TOP-HALL:2.9});return s.zones.at(-1)}
  const own=q=>o.own?{y1:q.y0,axis:'',...q}:turned({y1:q.y0,axis:'',...q},CITY,s)
  for(const [x0,z0,x1,z1,y0] of o.rooms){const q=own({x0,z0,x1,z1,y0});zone('room',q.x0,q.z0,q.x1,q.z1,q.y0)}
  for(const [x0,z0,x1,z1,axis,y0,y1] of o.flights){const q=own({x0,z0,x1,z1,axis,y0,y1});zone('flight',q.x0,q.z0,q.x1,q.z1,q.y0,q.y1,q.axis)}
  for(const h of s.halls){
    zone('hall',o.c-BACK,h.z0,o.c+BACK,h.z1,HALL)
    for(const k of [-1,1]){
      const [a,b]=[o.c+k*LANE,o.c+k*BACK].sort((m,n)=>m-n)
      h.dir>0?zone('steps',a,h.z1,b,h.foot,HALL,DECK,'z'):zone('steps',a,h.foot,b,h.z0,DECK,HALL,'z')
    }
    if(h.plain)continue
    for(let i=-6;i<=6;i++)s.solids.push([o.c+i*1.2-.12,h.gates-.6,o.c+i*1.2+.12,h.gates+.6,HALL])
    const b=h.dir>0?h.z0:h.z1-2;h.booth=[o.c-2,b,o.c+2,b+2,HALL];s.solids.push(h.booth)
  }
  // Platforms: a clear strip by the edge, and what the stairs leave behind it.
  s.benches=[]
  for(const k of [-1,1]){
    const span=(a,b)=>[o.c+k*a,o.c+k*b].sort((m,n)=>m-n),[a,b]=span(EDGE,LANE),[c,d]=span(LANE,BACK)
    zone('platform',a,o.z0,b,z1,DECK)
    let from=o.z0
    for(const h of s.halls.slice().sort((m,n)=>m.z0-n.z0)){
      const u=h.dir>0?h.z1:h.foot,v=h.dir>0?h.foot:h.z0
      if(u>from)zone('platform',c,from,d,u,DECK);from=v
    }
    if(from<z1)zone('platform',c,from,d,z1,DECK)
    for(let z=o.z0+22;z<z1-12;z+=27){
      if(s.halls.some(h=>z>Math.min(h.z0,h.foot)-4&&z<Math.max(h.z1,h.foot)+4))continue
      const [m,n]=span(BACK-.62,BACK-.05);s.benches.push([m,z-1.3,n,z+1.3,k]);s.solids.push([m,z-1.3,n,z+1.3,DECK])
    }
  }
  return s
})
// What one walks between without going up: Jean-Talon has two levels of platforms.
for(const s of stations)s.parts=[s,...stations.filter(o=>o!==s&&o.name===s.name)]
export const entrances=stations.flatMap(st=>st.doors.map(([name,x,z,nx,nz,room,side,t])=>{
  const [x0,z0,x1,z1]=st.rooms[room],q={x0,z0,x1,z1},l=Math.hypot(nx,nz);nx/=l;nz/=l
  let [dx,dz,ix,iz]={n:[t,q.z0,0,1],s:[t,q.z1,0,-1],w:[q.x0,t,1,0],e:[q.x1,t,-1,0]}[side]
  if(st.own){const p=st.world(dx,dz),i=st.world(dx+ix,dz+iz);dx=p.x;dz=p.z;ix=i.x-p.x;iz=i.z-p.z}
  return {st,name,x,z,nx,nz,out:{x:x+nx*1.05,z:z+nz*1.05,a:Math.atan2(nx,-nz)},door:{x:dx,z:dz,ix,iz},in:{x:dx+ix*.9,z:dz+iz*.9,a:Math.atan2(ix,-iz)},enter:'Entrer au métro '+st.name,leave:'Sortir · '+name}
}))
// No outside staircase may come down in front of a door, from its own house or the next.
onArrival(q=>{for(const e of entrances)if(quartierAt(e)===q)for(const k of [-2.6,0,2.6]){
  const x=e.x-e.nx*.6-e.nz*k,z=e.z-e.nz*.6+e.nx*k;for(const b of q.buildings)if(Math.abs(b.x-x)<150&&Math.abs(b.z-z)<150&&within(b.p,x,z))b.bare=true
}})
// A sign post by every door, on whichever side leaves the way clear.
onArrival(q=>{for(const e of entrances)if(!e.sign&&quartierAt(e)===q)for(const [k,o] of [[2.5,.8],[-2.5,.8],[3.4,.7],[-3.4,.7],[2.2,1.6],[-2.2,1.6]]){
  const x=e.x+e.nx*o-e.nz*k,z=e.z+e.nz*o+e.nx*k,r=nearestRoad({x,z},()=>true)
  if(indoors(x,z)||r&&r.d<r.road.width/2+.4)continue
  e.sign=post(x,z,.14,'metro');break
}})

// ——— Service. Every train shuttles between two points out of sight in the
// tunnel; beyond the borough it simply turns round there.
export const CAR=16.6,DOORS=[-5.2,0,5.2],DOOR=.8
const ACC=1.8,VMAX=28,STAY=15,TURN=5
export const BEYOND=330
for(const [n,line] of lines.entries()){
  line.stations=stations.filter(s=>s.line===line).sort((a,b)=>a.s-b.s);line.legs=[];line.period=line.trains=0;line.first=n?lines[n-1].first+lines[n-1].trains:0
  if(!line.stations.length)continue
  const path=[{s:line.stations[0].s-BEYOND,id:-1},...line.stations,{s:line.stations.at(-1).s+BEYOND,id:-1}]
  for(const dir of [1,-1]){
    const p=dir>0?path:path.slice().reverse()
    for(let i=1;i<p.length;i++){
      const d=Math.abs(p[i].s-p[i-1].s),top=Math.min(VMAX,Math.sqrt(d*ACC)),stop=p[i].id
      line.legs.push({dir,from:p[i-1].s,d,top,T:d/top+top/ACC,stop,stay:false},{dir,from:p[i].s,stop,T:stop<0?TURN:STAY,stay:true})
    }
  }
  line.period=line.legs.reduce((t,l)=>(l.at=t)+l.T,0);line.trains=Math.floor(line.period/line.headway)
}
export const PERIOD=Math.max(...lines.map(l=>l.period))
// Trains are numbered across all lines.
export function train(id,clock){
  const line=lines.find(l=>id<l.first+l.trains),{legs,period}=line
  let t=((clock+(id-line.first)*period/line.trains)%period+period)%period,i=0
  while(i<legs.length-1&&t>=legs[i].T)t-=legs[i++].T
  const l=legs[i],base={id,line,dir:l.dir,stop:l.stop,stay:l.stay,leg:i,open:0,v:0,left:l.T-t}
  if(l.stay)return {...base,s:l.from,open:l.stop<0?0:clamp(Math.min(t-1,STAY-1.6-t)/1.1,0,1)}
  const k=l.top/ACC,v=t<k?t*ACC:t>l.T-k?(l.T-t)*ACC:l.top
  const d=t<k?t*t*ACC/2:t>l.T-k?l.d-(l.T-t)**2*ACC/2:l.top*(t-k/2)
  return {...base,s:l.from+l.dir*d,v}
}
const COUNT=lines.reduce((n,l)=>n+l.trains,0)
export const trains=clock=>Array.from({length:COUNT},(_,i)=>train(i,clock))
// How long after leaving a train on schedule is d metres into a leg.
function into(l,d){
  const near=l.top*l.top/ACC/2;d=clamp(d,0,l.d)
  return d<near?Math.sqrt(2*d/ACC):d>l.d-near?l.T-Math.sqrt(2*(l.d-d)/ACC):d/l.top+l.top/ACC/2
}
// At the controls: a bit livelier than the service.
const GAS=2.2,BRAKE=3.2,NEAR=8,SHUT=STAY-2.7
// Distance from a point along the train to the middle of the nearest door.
const doorOff=(u,{cars})=>{const c=((u+cars*CAR/2)%CAR+CAR)%CAR-CAR/2;return Math.abs(u)>cars*CAR/2?u-Math.sign(u)*(cars*CAR/2-CAR/2+DOORS[2]):DOORS.map(d=>c-d).reduce((a,b)=>Math.abs(a)<Math.abs(b)?a:b)}
const toDoor=(u,line)=>Math.abs(doorOff(u,line))
const OPEN=.7,WALL=1.18

const heightOf=(q,x,z)=>q.axis?q.y0+(q.y1-q.y0)*(q.axis==='x'?(x-q.x0)/(q.x1-q.x0):(z-q.z0)/(q.z1-q.z0)):q.y0
// Floor of a station under a point of the city, closest to where one stands, or null.
export function floorAt(st,x,z,y){
  const o=st.local(x,z);let best=null,d=.75
  for(const q of st.zones){
    if(o.x<q.x0||o.x>q.x1||o.z<q.z0||o.z>q.z1)continue
    const h=heightOf(q,o.x,o.z)+st.dy,e=Math.abs(h-y);if(e<d){d=e;best=h}
  }
  return best
}
const ring=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*R,Math.sin(i*Math.PI/4)*R])
const coats=[0xc8452f,0x2f6f8f,0xe7c25c,0x3f7d5a,0x6d4c8a,0x2d2f3a,0xe6e1d6,0x9c3a55]
let serial=9000
const someone=(r,extra)=>{const pick=a=>a[Math.floor(r()*a.length)];return {id:serial++,x:0,z:0,a:0,speed:1.3,color:pick(coats),pants:pick([0x2a2d3a,0x4a5568,0x6b5a45]),skin:pick([0xf0c8a0,0xd9a27a,0xa86f4a,0x70452e]),hair:pick([0x2a1c14,0x6b4226,0xc9a063,0x3a3a40]),tall:.92+r()*.16,phase:r()*6,fall:0,flee:0,still:true,...extra}}

// One visit underground, from the door taken in to the door taken out.
export class Metro{
  constructor(way,game){
    this.game=game;this.station=way.st;this.aboard=null;this.u=this.w=0
    // The train one drives. Its line keeps time with it: `late` is how far each
    // line, and `own` that train, run ahead of the timetable, in seconds.
    this.cab=null;this.own=null;this.late=new Map(lines.map(l=>[l,0]))
    this.trains=trains(game.clock);this.crowd=[];this.riders=[]
    // Those who wait keep to their station's frame (u, v, turn).
    for(const st of stations){
      const r=generator(st.id*37+5)
      for(const k of [-1,1])for(let i=0;i<7;i++){
        const v=st.z0+8+r()*(LENGTH-16),u=st.c+k*(EDGE+.95+r()*1.1),turn=k*-Math.PI/2+(r()-.5)*1.6
        this.crowd.push(someone(r,{st,k,u,v,turn,base:DECK+st.dy,home:{u,v,turn},state:'wait',leaves:r()<.6}))
      }
    }
    for(const {id,line:{cars}} of this.trains){
      const r=generator(id*91+17)
      for(let i=0;i<16;i++){
        // Standing against the doors, clear of the middle of the car.
        const car=Math.floor(r()*cars),side=r()<.5?-1:1
        // Nor behind the partition of a cab.
        let u=(car-(cars-1)/2)*CAR+DOORS[Math.floor(r()*3)]+(r()<.5?-.95:.95);if(Math.abs(u)>cars*CAR/2-2.6)u-=Math.sign(u)*1.9
        this.riders.push(someone(r,{train:id,u,w:side*.82,turn:-side*Math.PI/2+(r()-.5)*.7}))
      }
    }
  }
  get ride(){return this.aboard===null?null:this.trains[this.aboard]}
  // Whoever is close enough to be seen.
  get people(){
    const p=this.game.walker,near=[],see=(n,q,a,base)=>{if(Math.hypot(q.x-p.x,q.z-p.z)<190)near.push(Object.assign(n,{x:q.x,z:q.z,a,base}))}
    for(const n of this.crowd)if(n.state!=='gone')see(n,n.st.world(n.u,n.v),n.turn+n.st.a,n.base)
    const close=this.trains.map(t=>{const q=at(t.s,0,t.line);return Math.hypot(q.x-p.x,q.z-p.z)<290})
    for(const n of this.riders){if(!close[n.train])continue;const t=this.trains[n.train],q=at(t.s+n.u,t.dir*SIDE+n.w,t.line);see(n,q,q.a+n.turn,DECK+t.line.dy)}
    return near.sort((a,b)=>Math.abs(a.base-p.base)-Math.abs(b.base-p.base)) // one's own level first
  }
  // The part of the station whose platforms one stands on, if any.
  platform(p){return this.station.parts.find(s=>{const q=s.local(p.x,p.z);return Math.abs(p.base-DECK-s.dy)<.1&&Math.abs(q.x-s.c)<=BACK&&q.z>=s.z0&&q.z<=s.z1})||null}
  get name(){
    const t=this.ride,p=this.game.walker
    if(t)return t.stay&&t.stop>=0?'Station '+stations[t.stop].name:'Direction '+t.line.ends[t.dir]
    const st=this.platform(p);return st?'Quai '+st.line.ends[st.local(p.x,p.z).x>st.c?1:-1]:'Métro '+this.station.name
  }
  get way(){return this.aboard===null?entrances.find(e=>this.station.parts.includes(e.st)&&Math.abs(this.game.walker.base)<.5&&Math.hypot(e.in.x-this.game.walker.x,e.in.z-this.game.walker.z)<1.3):null}
  // The open train door in front of a point of the platform, in the station's frame.
  gate(x,z){
    const st=this.station,k=x>st.c?1:-1
    return this.trains.find(t=>t.dir===k&&t.stop===st.id&&t.stay&&t.open>.6&&toDoor(st.sAt(z)-t.s,t.line)<OPEN)||null
  }
  floor(x,z,y){
    let best=null
    for(const s of this.station.parts){const h=floorAt(s,x,z,y);if(h!==null&&(best===null||Math.abs(h-y)<Math.abs(best-y)))best=h}
    if(best!==null)return best
    const st=this.station,q=st.local(x,z),off=Math.abs(q.x-st.c)
    return Math.abs(y-DECK-st.dy)<.1&&off<EDGE+.01&&off>.3&&this.gate(q.x,q.z)?DECK+st.dy:null
  }
  stands(x,z,y){
    const h=this.floor(x,z,y);if(h===null)return null
    for(const [dx,dz] of ring)if(this.floor(x+dx,z+dz,y)===null)return null
    for(const s of this.station.parts){const q=s.local(x,z);for(const [x0,z0,x1,z1,f] of s.solids)if(Math.abs(f+s.dy-y)<1&&Math.hypot(q.x-clamp(q.x,x0,x1),q.z-clamp(q.z,z0,z1))<R)return null}
    return h
  }
  fits(u,w){
    const t=this.ride,room=toDoor(u,t.line);if(Math.abs(u)>t.line.cars*CAR/2-2.6)return false
    // Seats line the walls between the doors.
    if(t.dir*w>0&&t.open>.6&&room<OPEN-R)return Math.abs(w)<1.6
    return Math.abs(w)<=(room<DOOR+.2?WALL-R:.42)
  }
  // ——— At the controls
  take(){
    const t=this.ride;if(!t||this.cab)return
    this.own={id:t.id,line:t.line,late:this.ahead(t)}
    this.cab={id:t.id,line:t.line,leg:t.stay?t.leg-1:t.leg,s:t.s,v:t.v,phase:!t.stay?'run':t.stop<0?'turn':'doors',t:t.stay?t.line.legs[t.leg].T-t.left:0}
    this.game.stance='stand';this.game.message('À toi les commandes !','gate')
  }
  release(){
    const c=this.cab;if(!c||c.phase==='dock')return
    // Already past the middle of a station: on to the next one.
    if(c.phase==='run'&&this.rest<0)this.onward()
    this.keep();this.trains=this.running();this.cab=null
    this.u=this.ride.dir*(c.line.cars*CAR/2-3.1);this.w=0;this.game.walker.speed=0
    this.game.message('Le conducteur reprend les commandes')
  }
  ahead(t){return this.own?.id===t.id?this.own.late:this.late.get(t.line)}
  get goal(){const c=this.cab;return c.line.legs[c.leg+1]}
  // Metres left to where the train should stop.
  get rest(){const c=this.cab;return (this.goal.from-c.s)*this.goal.dir}
  // What the driver reads: the next stop, how far, and when to brake.
  get board(){
    const c=this.cab;if(!c)return null
    const st=stations[this.goal.stop],left=Math.max(0,this.rest),run=c.phase==='run'
    return {line:c.line,to:c.line.ends[this.goal.dir],next:st?.name||'Demi-tour',left,v:c.v,
      tip:c.phase==='doors'?c.t<5?'Les passagers montent':c.t<SHUT?'Accélère pour partir':'Les portes se ferment':!run?'Un instant…':st&&c.v>1&&left<c.v*c.v/BRAKE/2*1.2+10?'Freine !':Math.round(left)+' m'+(c.v<.1?' · accélère':'')}
  }
  onward(){const c=this.cab;c.leg=(c.leg+2)%c.line.legs.length;c.phase='run';c.t=0}
  drive(dt,k,p){
    const g=this.game,c=this.cab,gas=k.up||k.turbo,to=this.goal,st=stations[to.stop]
    c.push=k.down||k.brake?-1:gas?1:0
    if(c.phase==='run'){
      c.v=clamp(c.v+(k.down||k.brake?-BRAKE:gas?GAS*(1-c.v/VMAX*.5):-.1)*dt,0,VMAX)
      // Nobody runs into the end of the tunnel.
      if(!st)c.v=Math.min(c.v,Math.sqrt(2*BRAKE*Math.max(0,this.rest)))
      c.s+=to.dir*c.v*dt
      const off=this.rest
      if(!st){if(off<.3)Object.assign(c,{s:to.from,v:0,phase:'turn',t:0})}
      else if(off<-NEAR){g.message('Oups, tu as passé '+st.name+' !','warn');this.onward()}
      else if(!c.v&&off<=NEAR){
        const miss=Math.abs(off),[word,pay]=miss<1?['Arrêt parfait',25]:miss<3?['Bel arrêt',15]:['Arrêt',5]
        g.cash+=pay;g.message(word+' à '+st.name+'   +'+pay+' $','win');c.phase='dock'
      }
    }else if(c.phase==='dock'){
      // Eased into place, so that the doors face their marks.
      c.s+=(to.from-c.s)*(1-Math.exp(-dt*4));if(Math.abs(to.from-c.s)<.02)Object.assign(c,{s:to.from,phase:'doors',t:0})
    }else{
      c.t+=dt
      if(c.phase==='doors'&&gas&&c.t>5&&c.t<SHUT)c.t=SHUT
      if(c.t>=to.T||c.phase==='doors'&&gas&&c.t>=STAY-1.5){
        this.onward();const n=stations[this.goal.stop]
        g.message(n?'Prochaine station : '+n.name:'Fin de la ligne : demi-tour au bout du tunnel','gate')
      }
    }
    this.keep();this.trains=this.running()
    const t=this.ride,q=at(t.s+(this.u=t.dir*(t.line.cars*CAR/2-1.25)),t.dir*SIDE,t.line);this.w=0
    Object.assign(p,{x:q.x,z:q.z,a:q.a+(t.dir<0?Math.PI:0),base:DECK+t.line.dy,speed:0})
    this.after(dt,p)
  }
  // Where the timetable would have the driven train, so that the rest of the line follows.
  keep(){
    const c=this.cab,{line}=c,l=line.legs[c.leg],stay=line.legs[c.leg+1]
    const due=c.phase==='run'?l.at+into(l,(c.s-l.from)*l.dir):stay.at+c.t
    const raw=due-this.game.clock-(c.id-line.first)*line.period/line.trains
    this.own.late=raw+Math.round((this.own.late-raw)/line.period)*line.period
  }
  running(){
    const list=trains(this.game.clock);if(!this.own&&![...this.late.values()].some(v=>v))return list
    return list.map(o=>{
      if(this.cab?.id!==o.id)return train(o.id,this.game.clock+this.ahead(o))
      const c=this.cab,stay=c.phase==='doors'||c.phase==='turn',{dir,stop,T}=this.goal
      return {...o,dir,stop,stay,leg:c.leg+(stay?1:0),s:c.s,v:c.v,left:stay?T-c.t:T,open:c.phase==='doors'?clamp(Math.min(c.t-1,STAY-1.6-c.t)/1.1,0,1):0}
    })
  }
  step(dt,p){
    const g=this.game,before=this.ride;this.trains=this.running()
    const dx=Math.sin(p.a)*p.speed*dt,dz=-Math.cos(p.a)*p.speed*dt
    if(before){
      const t=this.ride,h=at(before.s+this.u,0,t.line).a,du=dx*Math.sin(h)-dz*Math.cos(h),dw=dx*Math.cos(h)+dz*Math.sin(h)
      for(const [a,b] of [[du,dw],[du,0],[0,dw]])if(this.fits(this.u+a,this.w+b)){this.u+=a;this.w+=b;break}
      if(t.open<=.6&&Math.abs(this.w)>WALL-R)this.w=Math.sign(this.w)*(WALL-R)
      const q=at(t.s+this.u,t.dir*SIDE+this.w,t.line)
      p.x=q.x;p.z=q.z;p.a+=q.a-h;p.base=DECK+t.line.dy
      this.announce(before,t)
      if(t.dir*this.w>EDGE-SIDE-.02&&t.open>.6){this.aboard=null;this.station=stations[t.stop]}
    }else{
      for(const [a,b] of [[dx,dz],[dx,0],[0,dz]]){const h=this.stands(p.x+a,p.z+b,p.base);if(h!==null){p.x+=a;p.z+=b;p.base=h;break}}
      const st=this.station=this.platform(p)||this.station,q=st.local(p.x,p.z),k=q.x>st.c?1:-1,off=Math.abs(q.x-st.c)
      if(Math.abs(p.base-DECK-st.dy)<.1&&off<EDGE+R+.1){
        const t=this.gate(q.x,q.z),put=(x,z)=>Object.assign(p,st.world(x,z))
        if(t&&off<EDGE-.12){this.aboard=t.id;this.u=st.sAt(q.z)-t.s;this.w=q.x-st.c-k*SIDE;g.message(t.line.name+' · direction '+t.line.ends[t.dir],'gate')}
        else if((dx*Math.cos(st.a)+dz*Math.sin(st.a))*k<-1e-4){
          // Walking into the side of an open train: slide along to its nearest door.
          const o=this.trains.find(t=>t.dir===k&&t.stop===st.id&&t.open>.6),d=o?doorOff(st.sAt(q.z)-o.s,o.line):0,z=q.z+Math.sign(d)*Math.min(Math.abs(d),2*dt),w=st.world(q.x,z)
          if(Math.abs(d)>OPEN-R-.05&&this.stands(w.x,w.z,p.base)!==null)put(q.x,q.z=z)
        }
        if(!t)put(st.c+k*Math.max(off,EDGE+R+.01),q.z) // the doors close: step back
      }
    }
    this.after(dt,p)
  }
  after(dt,p){
    const g=this.game,o=this.own
    // The other trains wait for the driven one, or hurry, but never turn back.
    if(o){const d=o.late-this.late.get(o.line);this.late.set(o.line,this.late.get(o.line)+clamp(d*.5,-1,2)*dt);if(!this.cab&&Math.abs(d)<.01){this.late.set(o.line,o.late);this.own=null}}
    for(const t of this.trains)if(t.stop>=0&&t.stay&&t.left<2.6&&t.left+dt>=2.6){const s=stations[t.stop];if(Math.hypot(s.mid.x-p.x,s.mid.z-p.z)<130&&Math.abs(DECK+s.dy-p.base)<4)g.event('','metro')}
    this.live(dt)
  }
  announce(a,b){
    if(a.leg===b.leg)return
    const g=this.game,st=stations[b.stop],other=st?.parts[1]?' · correspondance':''
    if(!b.stay)g.message(st?'Prochaine station : '+st.name+other:'Terminus pour l’instant : le métro va faire demi-tour','gate')
    else if(st)g.message('Station '+st.name+other,'gate')
    else g.message('Demi-tour · direction '+b.line.ends[-b.dir],'gate')
  }
  // Passengers board, vanish, and others come down the stairs to wait.
  live(dt){
    const p=this.game.walker
    for(const n of this.crowd){
      const st=n.st;if(Math.hypot(st.mid.x-p.x,st.mid.z-p.z)>260)continue
      const t=this.trains.find(t=>t.stop===st.id&&t.dir===n.k&&t.stay)
      if(n.state==='wait'){
        n.still=true;n.turn=n.home.turn
        if(!n.leaves||!t||t.open<.9||t.left<9)continue
        const u=st.sAt(n.v)-t.s,v=st.zAt(t.s+u-doorOff(u,t.line));if(Math.abs(v-n.v)>8)continue // too far from a short train
        n.state='board';n.goals=[{u:n.u,v},{u:st.c+n.k*SIDE,v}]
      }else if(n.state==='gone'){
        if((n.rest-=dt)>0)continue
        const h=st.halls[n.id%st.halls.length],u=st.c+n.k*(LANE-.6)
        Object.assign(n,{state:'come',u,v:h.foot+h.dir*.6,goals:[{u:n.home.u,v:h.foot+h.dir*1.6},n.home]})
      }else{
        const o=n.goals[0],d=Math.hypot(o.u-n.u,o.v-n.v),v=(n.state==='board'?2.2:1.5)*dt
        n.still=false;n.phase+=dt*6;n.turn=d>.05?Math.atan2(o.u-n.u,n.v-o.v):n.turn
        // Never step out in front of a train that is no longer there.
        if(n.state==='board'&&n.goals.length===1&&(!t||t.open<.6)&&Math.abs(n.u-st.c)>EDGE-.1){n.state='come';n.goals=[n.home];continue}
        if(d>v){n.u+=(o.u-n.u)/d*v;n.v+=(o.v-n.v)/d*v;continue}
        n.goals.shift();if(n.goals.length)continue
        n.state=n.state==='board'?'gone':'wait';n.rest=12+n.id%23
      }
    }
  }
}

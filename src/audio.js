// All sounds are synthesized locally after the first gesture, except the songs of
// the third station and of the landmarks one visits.
import theme from '../music/montreal-vice-theme.mp3?url'
// Two buses, so that music and noises each have their own volume.
let ctx,main,effects,music,motor,growl,siren
const KEY='montreal-vice:son'
export const audio={muted:false,music:.7,effects:.8}
try{const o=JSON.parse(localStorage.getItem(KEY));if(o)for(const k in audio)if(typeof o[k]===typeof audio[k]&&(k==='muted'||o[k]>=0&&o[k]<=1))audio[k]=o[k]}catch{}
// A phone's speaker plays nothing below 200 Hz or so: it needs higher notes.
const small=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches
function voice(shape,hz,vol,bus=effects){
  const wave=ctx.createOscillator(),gain=ctx.createGain()
  wave.type=shape;wave.frequency.value=hz;gain.gain.value=vol
  wave.connect(gain);gain.connect(bus);wave.start()
  return {wave,gain:gain.gain,hz:wave.frequency}
}
// iPhones silence web pages with the ring switch, unless the page says it is a player.
let hush=null
function session(){
  if(navigator.audioSession){try{navigator.audioSession.type=audio.muted?'ambient':'playback'}catch{}return}
  if(!/iP(hone|ad|od)/.test(navigator.userAgent))return
  if(!hush){
    const n=800,b=new Uint8Array(44+n).fill(128),v=new DataView(b.buffer),w=(o,t)=>[...t].forEach((c,i)=>b[o+i]=c.charCodeAt(0))
    w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true)
    hush=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));hush.loop=true
  }
  if(audio.muted||document.hidden)hush.pause();else hush.play().catch(()=>{})
}
// Safari only lets a song start during a gesture: the one that wakes the sound.
let wanted=null
const cue=()=>{if(ctx&&wanted&&!audio.muted&&!document.hidden)song(wanted)}
export function wake(){rouse();cue()}
function rouse(){
  if(ctx){if(ctx.state!=='running'){session();ctx.resume().catch(()=>{})}return}
  const Context=window.AudioContext||window.webkitAudioContext
  if(!Context)return
  session();ctx=new Context()
  const limit=ctx.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=6;limit.connect(ctx.destination)
  main=ctx.createGain();main.gain.value=0;main.connect(limit)
  effects=ctx.createGain();effects.connect(main);music=ctx.createGain();music.gain.value=0;music.connect(main)
  motor=voice('triangle',45,0);siren=voice('sine',520,0)
  const soft=ctx.createBiquadFilter();soft.type='lowpass';soft.frequency.value=900;soft.connect(effects)
  growl=voice('sawtooth',135,0,soft)
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
}
// Phones only let a sound start as a finger lifts, and stop everything after a
// call or a look at another app: every gesture is a chance to start again.
if(typeof addEventListener==='function'&&typeof document!=='undefined'){
  for(const e of ['pointerup','touchend','click','keydown'])addEventListener(e,wake,{capture:true,passive:true})
  document.addEventListener('visibilitychange',()=>{if(ctx){session();if(document.hidden)halt();else ctx.resume().catch(()=>{})}})
}
// off, blocked or on: what the settings page tells.
export const state=()=>audio.muted?'off':ctx?.state==='running'?'on':'blocked'
export function tune(change){
  Object.assign(audio,change);try{localStorage.setItem(KEY,JSON.stringify(audio))}catch{}
  if(ctx)session()
}
export function toggle(){tune({muted:!audio.muted});wake();return audio.muted}
// paused: the street is silent, but the music goes on if one asks (the menu).
export function sound(game,paused,tuning=false){
  // Inside a landmark, its own music takes over from the station.
  const place=songs[game.venue]?game.venue:null
  wanted=game.ops.radio&&audio.music>0?place||(game.ops.radio===3?'theme':null):null
  if(!ctx)return
  let now=ctx.currentTime,v=Math.abs(game.player.speed)
  main.gain.setTargetAtTime(audio.muted||document.hidden||paused&&!tuning?0:small?1.9:.6,now,.04)
  effects.gain.setTargetAtTime(paused&&now>trial?0:audio.effects**1.5*1.4,now,.04)
  music.gain.setTargetAtTime(audio.music**1.5*(game.car||tuning?1.5:.9),now,.15)
  if(!paused||tuning)radio(game,now);else{next=0;halt()}
  const flying=game.ops.flying
  const rail=game.rail||0 // speed of the metro one rides
  const hz=rail?38+rail*2.6:flying?56+v*.35:43+v*1.55+v%11*3.7,on=rail||flying||game.car&&v>.1
  motor.hz.setTargetAtTime(hz,now,.085);growl.hz.setTargetAtTime(hz*(small?4:2),now,.085)
  motor.gain.setTargetAtTime(rail?.05+rail*.0022:flying?.098+.033*Math.sin(game.clock*67):game.car&&v>.1?.082+v*.0022:0,now,.09)
  growl.gain.setTargetAtTime(on?(small?.075:.012)+v*.0006:0,now,.09)
  siren.gain.setTargetAtTime(game.heat&&!game.inside?.039:0,now,.12)
  siren.hz.setTargetAtTime(620+Math.sin(game.clock*6)*172,now,.06)
}
// A few notes on demand, even with the game paused.
let trial=0
export function tryOut(){wake();if(!ctx)return;trial=ctx.currentTime+1.2;effects.gain.setTargetAtTime(audio.effects**1.5*1.4,ctx.currentTime,.01);main.gain.setTargetAtTime(audio.muted?0:small?1.9:.6,ctx.currentTime,.01);setTimeout(()=>fx('win'),60)}
export function fx(kind){
  if(!ctx||audio.muted)return
  if(kind==='horn'||kind==='bump'){
    const horn=kind==='horn',t=ctx.currentTime
    for(const pitch of horn?[349,440]:[118]){
      const tone=voice('triangle',pitch,0)
      tone.gain.setValueAtTime(.001,t)
      tone.gain.linearRampToValueAtTime(horn?.09:.28,t+.009)
      if(!horn)tone.hz.exponentialRampToValueAtTime(43,t+.09)
      tone.gain.exponentialRampToValueAtTime(.001,t+(horn?.35:.15))
      tone.wave.stop(t+.36)
    }
    return
  }
  if(kind.startsWith('jazz')){
    const pitch=Number(kind.slice(4)),t=ctx.currentTime
    const note=voice(pitch<50?'sine':'triangle',440*2**((pitch-69)/12),0)
    note.gain.setValueAtTime(.001,t)
    note.gain.exponentialRampToValueAtTime(pitch<50?.16:.105,t+.023)
    note.gain.exponentialRampToValueAtTime(.001,t+.245)
    note.wave.stop(t+.27)
    return
  }
  const notes={note1:[261.63],note2:[329.63],note3:[392],note4:[523.25],gate:[493,740],win:[392,493,587,784],alert:[294,220],metro:[349.2,466.2,698.5],ok:[659,880],smash:[128,75],splash:[96,52],crash:[78,39],chip:[826],spin:[293,367,441,514]}[kind]
  if(!notes)return
  const impact=kind==='smash'||kind==='splash'||kind==='crash'
  notes.forEach((f,i)=>{
    let t=ctx.currentTime+i*.085
    const v=voice(impact?'sawtooth':'sine',f,0)
    v.gain.setValueAtTime(impact?.115:.18,t)
    if(impact)v.hz.exponentialRampToValueAtTime(21,t+.15)
    v.gain.exponentialRampToValueAtTime(.001,t+.29)
    v.wave.stop(t+.31)
  })
}

// The recorded songs: loaded the first time they are heard. The station's waits
// where one left it; a landmark's starts over at each visit.
const songs={theme},tapes=new Map()
for(const [f,url] of Object.entries(import.meta.glob('../music/monuments/*.mp3',{query:'?url',import:'default',eager:true})))songs[f.split('/').pop().slice(0,-4)]=url
function tape(id){
  if(!tapes.has(id)){
    // The offline copy carries everything in the page itself.
    const inside=document.getElementById('music-'+id)
    const el=new Audio(inside?URL.createObjectURL(new Blob([Uint8Array.from(atob(inside.textContent),c=>c.charCodeAt(0))],{type:'audio/mpeg'})):songs[id])
    el.loop=true
    const level=ctx.createGain();level.gain.value=0
    ctx.createMediaElementSource(el).connect(level);level.connect(music)
    tapes.set(id,{el,level:level.gain,asked:false,quiet:0,done:false})
  }
  return tapes.get(id)
}
function song(id){
  const t=tape(id)
  // A finished mix is much louder than the synthesized stations. Landmarks are
  // visited on foot, where music plays lower: theirs gets a little more.
  t.quiet=0;t.done=false;t.level.setTargetAtTime(id==='theme'?.4:.55,ctx.currentTime,id==='theme'?.15:.5)
  if(t.el.paused&&!t.asked){t.asked=true;t.el.play().catch(()=>{}).finally(()=>t.asked=false)}
}
// Every other song fades out, then stops.
function fade(id){
  const now=ctx.currentTime
  for(const [k,t] of tapes)if(k!==id){
    if(!t.quiet){t.quiet=now+1.2;t.level.setTargetAtTime(0,now,.25)}
    else if(now>t.quiet&&!t.done){t.done=true;t.el.pause();if(k!=='theme')t.el.currentTime=0}
  }
}
const halt=()=>{for(const t of tapes.values())t.el.pause()}

// Two local arrangements. Schedule by audio time to keep the beat between frames.
let step=0,next=0,station=0
function radio(game,now){
  const channel=game.ops.radio
  if(!channel||!audio.music||audio.muted||document.hidden||ctx.state!=='running'){next=0;halt();return}
  fade(wanted)
  if(wanted){next=0;song(wanted);return}
  if(channel!==station||next<now-.15){station=channel;step=0;next=now}
  const latin=channel===2,interval=60/(latin?104:121)/4
  while(next<now+.16){
    const beat=step%16,bar=Math.floor(step/16)%4
    const base=(latin?[38,41,36,43]:[33,29,36,31])[bar]
    const chord=[0,bar===0||latin&&bar===3?3:4,7,12,14,19]
    const play=(type,midi,volume,length,kick=false)=>{
      const f=440*2**((midi-69)/12),note=voice(type,f,0,music)
      note.gain.setValueAtTime(.0001,next)
      note.gain.linearRampToValueAtTime(volume,next+.009)
      note.gain.exponentialRampToValueAtTime(.0001,next+length)
      if(kick)note.hz.exponentialRampToValueAtTime(36,next+.097)
      note.wave.stop(next+length+.01)
    }
    if(beat%4===0||latin&&beat===11)play('sine',51,.25,.22,true)
    if(beat%4===2)play('triangle',105,.026,.048)
    if(beat%8===4)play('triangle',63,.073,.115,true)
    if((latin?[0,3,7,10,12]:[0,2,6,8,10,14]).includes(beat)){
      play('triangle',base+(beat===10?12:0),.139,.37)
      if(small)play('triangle',base+24+(beat===10?12:0),.09,.3)
    }
    if((latin?[2,6,9,14]:[0,6,12]).includes(beat)){
      for(const n of chord.slice(0,3))play('sine',base+24+n,.045,latin?.32:.75)
    }
    if(beat%2===0&&(step%64<48||beat<10)){
      const line=latin?[2,3,1,2,4,3,2,1]:[0,2,1,3,5,4,3,2]
      play('triangle',base+24+chord[line[beat/2]],.047,.31)
    }
    step++;next+=interval
  }
}

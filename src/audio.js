// All sounds are synthesized locally after the first gesture.
let ctx,main,motor,siren,muted=false
function voice(shape,hz,vol){
  const wave=ctx.createOscillator(),gain=ctx.createGain()
  wave.type=shape;wave.frequency.value=hz;gain.gain.value=vol
  wave.connect(gain);gain.connect(main);wave.start()
  return {wave,gain:gain.gain,hz:wave.frequency}
}
export function wake(){
  if(ctx){if(ctx.state==='suspended')ctx.resume();return}
  if(!window.AudioContext)return
  ctx=new AudioContext()
  main=ctx.createGain();main.gain.value=.38;main.connect(ctx.destination)
  motor=voice('triangle',45,0);siren=voice('sine',520,0)
}
export function toggle(){muted=!muted;return muted}
export function sound(game,paused){
  if(!ctx)return
  let now=ctx.currentTime,v=Math.abs(game.player.speed)
  main.gain.setTargetAtTime(muted||paused||document.hidden?0:.4,now,.04)
  if(!paused)radio(game,now)
  const flying=game.ops.flying
  const rail=game.rail||0 // speed of the metro one rides
  motor.hz.setTargetAtTime(rail?38+rail*2.6:flying?56+v*.35:43+v*1.55+v%11*3.7,now,.085)
  motor.gain.setTargetAtTime(rail?.05+rail*.0022:flying?.098+.033*Math.sin(game.clock*67):game.car&&v>.1?.082+v*.0022:0,now,.09)
  siren.gain.setTargetAtTime(game.heat&&!game.inside?.039:0,now,.12)
  siren.hz.setTargetAtTime(620+Math.sin(game.clock*6)*172,now,.06)
}
export function fx(kind){
  if(!ctx||muted)return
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
  const notes={note1:[261.63],note2:[329.63],note3:[392],note4:[523.25],gate:[493,740],win:[392,493,587,784],alert:[294,220],metro:[349.2,466.2,698.5],ok:[659,880],smash:[128,75],crash:[78,39],chip:[826],spin:[293,367,441,514]}[kind]
  if(!notes)return
  const impact=kind==='smash'||kind==='crash'
  notes.forEach((f,i)=>{
    let t=ctx.currentTime+i*.085
    const v=voice(impact?'sawtooth':'sine',f,0)
    v.gain.setValueAtTime(impact?.115:.18,t)
    if(impact)v.hz.exponentialRampToValueAtTime(21,t+.15)
    v.gain.exponentialRampToValueAtTime(.001,t+.29)
    v.wave.stop(t+.31)
  })
}

// Two local arrangements. Schedule by audio time to keep the beat between frames.
let step=0,next=0,station=0
function radio(game,now){
  const channel=game.ops.radio
  if(!channel||(!game.car&&!game.ops.flying)||muted||document.hidden){next=0;return}
  if(channel!==station||next<now-.15){station=channel;step=0;next=now}
  const latin=channel===2,interval=60/(latin?104:121)/4
  while(next<now+.09){
    const beat=step%16,bar=Math.floor(step/16)%4
    const base=(latin?[38,41,36,43]:[33,29,36,31])[bar]
    const chord=[0,bar===0||latin&&bar===3?3:4,7,12,14,19]
    const play=(type,midi,volume,length,kick=false)=>{
      const f=440*2**((midi-69)/12),note=voice(type,f,0)
      note.gain.setValueAtTime(.0001,next)
      note.gain.linearRampToValueAtTime(volume,next+.009)
      note.gain.exponentialRampToValueAtTime(.0001,next+length)
      if(kick)note.hz.exponentialRampToValueAtTime(36,next+.097)
      note.wave.stop(next+length+.01)
    }
    if(beat%4===0||latin&&beat===11)play('sine',51,.25,.22,true)
    if(beat%4===2)play('triangle',105,.026,.048)
    if(beat%8===4)play('triangle',63,.073,.115,true)
    if((latin?[0,3,7,10,12]:[0,2,6,8,10,14]).includes(beat))play('triangle',base+(beat===10?12:0),.139,.37)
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

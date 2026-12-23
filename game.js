import * as T from './vendor/three.module.min.js'
import {Flight,clamp,mix} from './flight.js'
import {sky,landscape} from './world.js'
import {craft,gates,trails,particles,wind} from './effects.js'

const $=id=>document.getElementById(id)
const args=new URLSearchParams(location.search),auto=args.get('demo')==='1'
const fixed=args.has('seed')?Number(args.get('seed'))>>>0:null
const canvas=$('screen'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1,.12,335)
const horizon=sky(scene,camera),{ship,shadow}=craft(scene)
const rings=gates(scene),trail=trails(scene,ship),fx=particles(scene),embers=wind(scene)
const v=new T.Vector3()
let f,ground,running,age,shake,roll,notice,time=0,best=0,ratio
try{best=Number(localStorage.duskBest)||0}catch{}
function resize(){
  ratio=Math.min(devicePixelRatio,1.75,Math.sqrt(2250000/(innerWidth*innerHeight)))
  renderer.setPixelRatio(ratio)
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',resize)

let audio,bus,engine,hum,noise,muted=false
function enable(){
  if(!window.AudioContext)return
  if(audio){audio.resume();return}
  audio=new AudioContext()
  bus=audio.createGain()
  bus.gain.value=muted?0:.42
  bus.connect(audio.destination)
  hum=audio.createGain()
  hum.gain.value=0
  hum.connect(bus)
  engine=audio.createOscillator()
  engine.type='triangle'
  engine.connect(hum)
  engine.start()
  noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  const wind=audio.createBufferSource(),filter=audio.createBiquadFilter()
  wind.buffer=noise
  wind.loop=true
  filter.frequency.value=1200
  wind.connect(filter).connect(hum)
  wind.start()
}
function sound(crash){
  if(!audio || muted)return
  const t=audio.currentTime
  for(const n of [0,1,2]){
    const gain=audio.createGain(),start=t+(crash?0:n*.066)
    const src=crash && n===0?audio.createBufferSource():audio.createOscillator()
    if(src.frequency){
      src.frequency.value=crash?190*n:[660,990,1320][n]
      if(crash)src.frequency.exponentialRampToValueAtTime(29,start+.45)
    }else src.buffer=noise
    gain.gain.setValueAtTime(.001,start)
    gain.gain.exponentialRampToValueAtTime(crash?.68:.19,start+.012)
    gain.gain.exponentialRampToValueAtTime(.001,start+(crash?.85:.52))
    src.connect(gain).connect(bus)
    src.start(start)
    src.stop(start+1)
  }
}
$('sound').onclick=()=>{
  muted=!muted
  enable()
  if(audio)bus.gain.setTargetAtTime(muted?0:.42,audio.currentTime,.018)
  $('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M16 8Q20 12 16 16M19 5Q26 12 19 19')
  $('sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound')
  $('sound').blur()
}

const digits=n=>String(Math.floor(n)).padStart(6,'0')
const bars=Array.from({length:10},()=>$('meter').appendChild(document.createElement('i')))
function hud(){
  $('score').textContent=digits(f.score)
  $('speed').textContent=running?String(Math.round(f.speed*3.6)).padStart(3,'0'):'000'
  $('best').textContent=digits(auto?best:Math.max(best,f.score))
  const mult=f.mult.toFixed(1)+'\u00d7'
  if($('mult').textContent!==mult){
    $('mult').textContent=mult
    bars.forEach((bar,i)=>bar.className=i<Math.round((f.mult-1)*10)?'on':'')
  }
}
function event(type,feature) {
  if(type==='crash'){
    fx.burst(ship.position,type)
    sound(true)
    shake=.46
    age=0
    $('action').textContent='Restart'
    $('result').textContent=digits(f.score)+' pts  \u00b7  '+f.gates+' gates  \u00b7  '+Math.floor(f.d)+' m'
    if(!auto && f.score>best){
      best=Math.floor(f.score)
      try{localStorage.duskBest=best}catch{}
    }
    return
  }
  if(type==='gate'){
    shake=.082
    sound(false)
    fx.burst(v.set(f.map.center(feature.d)+feature.x,feature.y,-feature.d),type)
  }
  notice=.78
  $('notice').textContent=type==='gate'?'+'+Math.round(100*f.mult)+'  GATE':type==='graze'?'GRAZE  5\u00d7':'BOOST RESET'
}

const keys=new Set()
let target=null,anchor=null
function reset(start){
  const seed=fixed??crypto.getRandomValues(new Uint32Array(1))[0]
  f=new Flight(seed,event)
  ground?.()
  ground=landscape(scene,f.map)
  fx.clear()
  running=start
  target=anchor=null
  age=roll=shake=notice=0
  $('number').textContent='Seed '+seed
  document.body.classList.toggle('live',start)
  document.body.classList.remove('over')
  hud()
}
function launch(){
  enable()
  if(!running){
    running=true
    document.body.classList.add('live')
  }else reset(true)
}
$('launch').onclick=launch
const bindings=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD']
addEventListener('keydown',e=>{
  if(e.code==='Space'){
    e.preventDefault()
    if(!e.repeat)launch()
  }else if(bindings.includes(e.code)){
    e.preventDefault()
    if(!running)launch()
    target=anchor=null
    keys.add(e.code)
  }
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();anchor=target=null})
function origin(e) {
  anchor={x:e.clientX,y:e.clientY,px:f.x,py:f.y}
}
canvas.onpointerdown=e=>{
  if(auto){enable();return}
  if(!running || f.dead && age>.48)launch()
  canvas.setPointerCapture(e.pointerId)
  origin(e)
}
canvas.onpointermove=e=>{
  if(!running || f.dead || auto || (e.pointerType!=='mouse' && !e.buttons))return
  if(keys.size)return
  if(!anchor)origin(e)
  const w=Math.min(innerWidth,innerHeight*1.5)
  const x=anchor.px+(e.clientX-anchor.x)*33/w
  const y=anchor.py-(e.clientY-anchor.y)*14/innerHeight
  target=[clamp(x,-16,16),clamp(y,0,8)]
  if(x!==target[0] || y!==target[1])origin(e)
}
canvas.onpointerup=e=>{if(e.pointerType!=='mouse')anchor=null}
document.body.classList.toggle('touch',matchMedia('(pointer: coarse)').matches)
document.body.classList.toggle('auto',auto)
reset(auto)

function draw(dt) {
  const x=f.map.center(f.d)+f.x,z=-f.d
  const y=f.y+(running?0:.085*Math.sin(time*2))
  ground(f)
  rings(f,time)
  embers(f,time)
  ship.visible=shadow.visible=!f.dead
  ship.position.set(x,y,z)
  ship.rotation.set(f.vy*.019+.035,-f.vx*.010,-f.vx*.019)
  shadow.position.set(x,.038,z)
  shadow.material.opacity=.89-y*.051
  trail(running?5.3+f.speed*.015:3.6,age<.05 || !running)
  if(f.grazing && !f.dead) fx.burst(v.set(x+Math.sign(f.x),y,z),'graze')
  fx.update(dt)
  shake*=Math.exp(-6*dt)
  const wobble=()=>((Math.random()-.5)*2)*(shake+(running && !f.dead?.008*f.mult:0))
  roll=mix(roll,-f.vx*.003,1-Math.exp(-dt*5))
  const back=7.55+Math.max(0,1-camera.aspect)*5
  camera.position.set(x-f.vx*.044+wobble(),y+back*.326-f.vy*.034+wobble(),z+back)
  camera.rotation.set(-.123+wobble()*.009,-f.vx*.003,roll,'YXZ')
  camera.fov=mix(camera.fov,61+(running?(f.speed-36)*.115:0),1-Math.exp(-3*dt))
  camera.updateProjectionMatrix()
  horizon(roll)
  renderer.render(scene,camera)
  notice-=dt
  $('notice').style.opacity=f.dead?0:clamp(notice*4,0,1)
  if(audio){
    engine.frequency.setTargetAtTime(39+f.speed*.81,audio.currentTime,.07)
    hum.gain.setTargetAtTime(running&&!f.dead?.21:0,audio.currentTime,.055)
  }
}

let previous=performance.now(),carry=0,frames=0,elapsed=0
function frame(now) {
  const dt=Math.min(.08,(now-previous)*.001)
  previous=now
  time+=dt
  age+=dt
  if(running){
    if(f.dead){
      if(age>.42){
        document.body.classList.remove('live')
        document.body.classList.add('over')
      }
      if(auto && age>1.8)reset(true)
    }else{
      const key=(a,b)=>+(keys.has(a)||keys.has(b))
      const sx=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')
      const sy=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')
      carry+=dt
      while(carry>=1/120){
        const steering=clamp(f.speed/130,.56,1)
        f.step(1/120,auto?f.pilot():target,sx*steering,sy*.52)
        carry-=1/120
      }
      hud()
    }
  }
  draw(dt)
  elapsed+=dt
  if(++frames===75){
    if(elapsed>1.62 && ratio>.78){
      ratio=Math.max(.76,ratio*.84)
      renderer.setPixelRatio(ratio)
    }
    elapsed=frames=0
  }
  requestAnimationFrame(frame)
}
document.onvisibilitychange=()=>{
  previous=performance.now()
  if(audio)document.hidden?audio.suspend():audio.resume()
}
requestAnimationFrame(frame)

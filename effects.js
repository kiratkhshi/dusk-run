import * as T from './vendor/three.module.min.js'
import {Batch} from './world.js'

// A small soft light shared by engine bloom, dust and sparks.
const canvas=document.createElement('canvas')
canvas.width=canvas.height=64
const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
for(const [p,a] of [[0,1],[.14,.7],[.43,.23],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')')
ctx.fillStyle=g
ctx.fillRect(0,0,64,64)
const glow=new T.CanvasTexture(canvas)
const luminous={map:glow,depthWrite:false,blending:T.AdditiveBlending,transparent:true}
function flare(obj,x,y,z,w,h,color) {
  const s=new T.Sprite(new T.SpriteMaterial({...luminous,color}))
  s.position.set(x,y,z)
  s.scale.set(w,h,1)
  obj.add(s)
  return s
}
export function craft(scene) {
  const ship=new T.Group(),b=new Batch()
  const light=0xffefd6, white=0xfff9ed, pink=0xca8a92, red=0xff4422, shade=0x76324c,
    dark=0x17152e, cabin=0x303253, blue=0x38faff
  for(const s of [-1,1]){
    const p=(x,y,z)=>[s*x,y,z]
    const nose=p(0,0,-2.05),a=p(.42,.03,.04),tail=p(.34,.12,.92),
      top=p(0,.51,.34),c=p(0,.23,-.9),rear=p(0,.23,1.03),base=p(0,-.26,1.02)
    b.tri(nose,a,c,light)
    b.tri(c,a,top,s<0?0x514369:0x232445)
    b.tri(top,a,tail,dark)
    b.tri(top,tail,rear,light)
    b.quad(nose,a,tail,base,shade,dark)
    b.quad(tail,rear,base,p(.34,-.15,.9),cabin,dark)
    b.tri(p(.22,-.12,.96),p(0,-.18,1.05),p(0,.1,1.064),blue)
    // Swept wings and raised stabilizers.
    const root=p(.21,0,-1.11), tip=p(1.86,.18,1.04), back=p(1.72,.15,1.24)
    b.tri(root,tip,p(.28,.19,.42),white)
    b.quad(tip,back,p(.29,.04,.81),p(.28,.19,.42),pink,light)
    b.tri(back,p(.31,-.12,.68),p(.29,.04,.81),shade)
    b.tri(p(.89,.115,-.26),tip,p(.96,.2,.55),red)
    b.tri(p(1.4,.205,.51),tip,back,dark)
    b.quad(p(1.57,.2,.84),tip,p(1.85,.24,1.1),p(1.61,.24,1.04),blue)
    b.quad(p(.48,.15,.36),p(.9,.75,.83),p(.96,.79,1.12),p(.66,.11,.94),red,shade)
    b.tri(p(.9,.75,.83),p(.96,.79,1.12),p(.85,.65,.92),white)
    const A=p(.36,.21,.88),B=p(.82,.21,.88),C=p(.82,-.12,.88),D=p(.36,-.12,.88)
    b.tri(A,B,p(.43,.1,-.72),red)
    b.quad(A,B,C,D,dark)
    b.quad(p(.4,.139,.9),p(.77,.139,.9),p(.77,-.056,.9),p(.4,-.056,.9),blue)
    b.quad(p(.44,.107,.91),p(.73,.107,.91),p(.73,-.015,.91),p(.44,-.015,.91),white)
    flare(ship,s*.59,.03,1,1.7,.9,0x00eaff)
    flare(ship,s*.59,.03,1,2.2,.16,0x92ffff)
    flare(ship,s*1.8,.23,1.13,.58,.35,0x28faff)
  }
  ship.add(b.mesh())
  scene.add(ship)
  const shadow=new T.Mesh(new T.PlaneGeometry(6,4),new T.MeshBasicMaterial({map:glow,transparent:true,color:0x120d28,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  scene.add(shadow)
  return {ship,shadow}
}

function ring() {
  const b=new Batch(),aura=new Batch()
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6+Math.PI/12
    const pt=(r,u,z=0)=>[r*Math.cos(a+u),r*Math.sin(a+u),z]
    const stripe=(m,r,R,w,color,z=0)=>m.quad(pt(r,-w,z),pt(r,w,z),pt(R,w,z),pt(R,-w,z),color)
    stripe(b,3.02,3.28,.253,0x00ccc8)
    stripe(b,2.97,3.11,.255,0xcfffff,.02)
    stripe(b,3.37,3.41,.216,0x6cffff)
    for(let j=0;j<9;j++)stripe(aura,2.95-j*.077,3.25+j*.077,.261,0x00ecff)
  }
  for (let s of [-1,1]){
    for(let j=0;j<2;j++){
      let x=s*(3.67+.38*j)
      b.tri([x,-.43,0],[x,.43,0],[x-.3*s,0,0],0x7affff)
    }
  }
  const group=new T.Group()
  group.add(b.mesh(),aura.mesh(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,blending:T.AdditiveBlending,transparent:true,opacity:.053,depthWrite:false})))
  const sparks=new T.BufferGeometry(),pts=[]
  for(let i=0;i<84;i++){
    const a=i*2.4,r=2.6+Math.random()*.95
    pts.push(Math.cos(a)*r,Math.sin(a)*r,Math.random()*1.7-.5)
  }
  sparks.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  group.add(new T.Points(sparks,new T.PointsMaterial({...luminous,size:.22,color:0x84ffff})))
  for(const s of [-1,1]) {
    flare(group,3.1*s,0,.2,3.4,2.4,0x00dada)
    flare(group,0,3.1*s,.2,1.8,1.6,0x00eedd)
  }
  return group
}
export function gates(scene) {
  const first=ring(), objects=Array.from({length:8},()=>first.clone())
  scene.add(...objects)
  return (flight,time)=>{
    let i=0
    for (const f of flight.features) {
      if(!f.gate || f.d<flight.d-5 || f.d>flight.d+165)continue
      const o=objects[i++]
      o.visible=true
      o.children[2].rotation.z=time*.48
      o.position.set(flight.map.center(f.d)+f.x,f.y,-f.d)
    }
    for(;i<objects.length;i++)objects[i].visible=false
  }
}

export function trails(scene,ship) {
  const strands=[]
  for(const side of [-1,1]) {
    const history=Array.from({length:9},()=>new T.Vector3())
    for(const width of [.055,.18,.31]){
      const geo=new T.PlaneGeometry(1,1,1,31)
      const colors=[]
      for(let i=0;i<32;i++) {
        const k=(1-i/31)**1.45
        for(let j=0;j<2;j++)colors.push(width<.1?k*.8:0,k,k)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      const m=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,blending:T.AdditiveBlending,transparent:true,opacity:width<.1?.95:width<.2?.43:.19,depthWrite:false}))
      m.frustumCulled=false
      scene.add(m)
      strands.push({m,history,width,side})
    }
  }
  const head=new T.Vector3(),v=new T.Vector3()
  return (length,reset)=>{
    for(const {m,history,width,side} of strands){
      m.visible=ship.visible
      const pos=m.geometry.attributes.position
      if(width<.1){
        head.set(side*.59,.03,.9).applyQuaternion(ship.quaternion).add(ship.position)
        for(let i=history.length-1;i>=0;i--){
          const v=history[i]
          if(reset || !i)v.copy(head)
          else v.copy(history[i-1])
        }
      }
      m.position.z=history[0].z
      for(let i=0;i<32;i++){
        const w=width*(1-i*.023),z=history[0].z+i*length/31
        let n=0
        while(n<7 && history[n+1].z<z)n++
        const a=history[n],b=history[n+1]
        v.lerpVectors(a,b,Math.min(1,(z-a.z)/Math.max(.001,b.z-a.z)))
        for(let j=0;j<2;j++)pos.setXYZ(i*2+j,v.x+(j?1:-1)*w,v.y,z-m.position.z)
      }
      pos.needsUpdate=true
    }
  }
}

// Small airborne embers stretch along the flight direction as speed builds.
export function wind(scene) {
  const count=160,geo=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(new Float32Array(count*6),3)
  const rgb=[]
  const dust=Array.from({length:count},()=>{
    rgb.push(.97,.41,.095,.057,.015,.07)
    return [(Math.random()-.5)*28,Math.random()*11,Math.random()*47,Math.random()]
  })
  geo.setAttribute('position',pos)
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const lines=new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,opacity:.77,depthWrite:false}))
  lines.frustumCulled=false
  scene.add(lines)
  return (flight,time)=>{
    const speed=flight.dead?0:flight.speed
    dust.forEach(([x,y,z,k],i)=>{
      const d=flight.d+40-(z+flight.d+time*2)%47
      x+=flight.map.center(d)
      y+=.35*Math.sin(time+z)
      pos.setXYZ(i*2,x,y,-d)
      pos.setXYZ(i*2+1,x+.025,y+.018,-d-.07-k*k*speed*.015)
    })
    pos.needsUpdate=true
  }
}

export function particles(scene) {
  const cap=560,geo=new T.BufferGeometry(),list=[]
  const pos=new T.Float32BufferAttribute(new Float32Array(cap*3),3)
  const col=new T.Float32BufferAttribute(new Float32Array(cap*3),3)
  geo.setAttribute('position',pos)
  geo.setAttribute('color',col)
  const points=new T.Points(geo,new T.PointsMaterial({...luminous,size:.27,vertexColors:true}))
  points.frustumCulled=false
  scene.add(points)
  const r=Math.random
  function burst(v,type) {
    const crash=type==='crash',gate=type==='gate'
    for(let i=0;i<(crash?230:gate?88:1);i++){
      const a=r()*6.28,w=gate?2.9:0,k=(r()-.35)*(crash?38:13)
      list.push({x:v.x+w*Math.cos(a),y:v.y+w*Math.sin(a),z:v.z,
        vx:k*Math.cos(a),vy:k*Math.sin(a),vz:r()*9-3,life:crash?.35+r()*1.3:.32+r()*.5,
        cyan:gate,crash})
    }
  }
  function update(dt) {
    if(list.length>cap)list.splice(0,list.length-cap)
    for(let i=list.length-1;i>=0;i--){
      const p=list[i]
      if((p.life-=dt)<=0){list[i]=list[list.length-1];list.pop();continue}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
      if(p.crash)p.vy-=dt*15
    }
    list.forEach((p,i)=>{
      pos.setXYZ(i,p.x,p.y,p.z)
      const k=Math.min(1,p.life*3)
      col.setXYZ(i,p.cyan?.16*k:k,p.cyan?k:k*.6,p.cyan?k:k*.22)
    })
    col.needsUpdate=pos.needsUpdate=true
    geo.setDrawRange(0,list.length)
  }
  return {burst,update,clear:()=>list.length=0}
}

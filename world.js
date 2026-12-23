import * as T from './vendor/three.module.min.js'
import {random,mix,clamp} from './flight.js'

export function sky(scene, camera) {
  const mat = new T.ShaderMaterial({
    uniforms:{view:{value:new T.Vector2()},tilt:{value:0}},
    depthWrite:false, depthTest:false,
    vertexShader:`varying vec2 uvSky;
      void main(){uvSky=position.xy;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`varying vec2 uvSky;
    uniform vec2 view;
    uniform float tilt;
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005838))));}
    void main(){
      vec2 p=uvSky*view;
      p = mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p;
      p.y-=.125;
      float y=p.y;
      vec3 c=mix(vec3(1.,.70,.38),vec3(1.,.355,.32),smoothstep(.01,.235,y));
      c=mix(c,vec3(.48,.20,.49),smoothstep(.175,.40,y));
      c=mix(c,vec3(.095,.09,.28),smoothstep(.30,.505,y));
      vec2 star=p*110.;
      float s=hash(floor(star));
      c+=step(.972,s)*smoothstep(.18,.4,y)*(1.-smoothstep(.0,.12,length(fract(star)-.5)))*.7;
      vec2 sun=p-vec2(.0,.113);
      float d=length(sun);
      c+=vec3(.54,.34,.105)*exp(-d*5.7)+vec3(.27,.34,.12)*exp(-abs(d-.129)*29.);
      float cut=step(fract(y*51.),.61+3.5*y);
      vec3 disc=mix(vec3(1.,.71,.29),vec3(1.,1.,.83),smoothstep(-.01,.175,y));
      disc=mix(vec3(1.,.48,.23),disc,cut);
      c=mix(c,disc,1.-smoothstep(.127,.129,d));
      for(int i=0;i<3;i++){
        float j=float(i);
        vec2 q=p*vec2(1.6+j*.55,36.+10.*j)+j*8.6;
        q.x+=hash(vec2(floor(q.y),j));
        vec2 v=fract(q)-.5;
        float h=hash(floor(q));
        float line=abs(v.y+v.x*.066)-(.5-abs(v.x))*(.07+.4*h);
        c+=vec3(.34,.235,.12)*step(.64,h)*(1.-smoothstep(-.008,.012,line))*smoothstep(.06,.25,y);
      }
      gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*.013,1.);
    }`
  })
  const plane = new T.Mesh(new T.PlaneGeometry(2,2),mat)
  plane.frustumCulled=false
  plane.renderOrder=-100
  scene.add(plane)
  return roll=>{
    const k = Math.tan(camera.fov*Math.PI/360)
    mat.uniforms.view.value.set(k*camera.aspect,k)
    mat.uniforms.tilt.value=roll
  }
}

// Paint in display space. Haze shifts shadowed rock through violet into sunlit dust.
const paint = new T.ShaderMaterial({
  uniforms:{rock:{value:0}},
  side:T.DoubleSide, vertexColors:true,
  vertexShader:`varying vec3 col;
  uniform float rock;
  varying float depth;
  void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    float d=max(0.,-v.z);
    vec3 tint=mix(vec3(.64,.29,.52),vec3(1.,.49,.34),smoothstep(24.,176.,d));
    float fog=1.-exp(-d*.011);
    vec3 base=color;
    if(rock>0.){
      base*=mix(vec3(.47,.59,.92),vec3(1.),smoothstep(6.,32.,d));
      float reflection=max(0.,1.-abs(v.x)*.13)*smoothstep(12.,44.,d);
      base+=vec3(.45,.16,.035)*reflection*(1.-step(.05,position.y));
    }
    col=mix(base,tint,fog);
    col=mix(col,vec3(1.,.66,.38),smoothstep(140.,310.,d));
    depth=-v.z;
    gl_Position=projectionMatrix*v;
  }`,
  // Keep arch ceilings and pillars out of the space behind the tail.
  fragmentShader:`varying vec3 col;
    varying float depth;
    uniform float rock;
    void main(){
      if(rock>1.5 && depth<5.4)discard;
      gl_FragColor=vec4(col,1.);
    }`
})
const rockPaint=paint.clone()
rockPaint.uniforms.rock.value=1
const pillarPaint=paint.clone()
pillarPaint.uniforms.rock.value=2
const colors = new Map()
function rgb(hex) {
  if (Array.isArray(hex)) return hex
  if(!colors.has(hex)) colors.set(hex,[hex>>16,(hex>>8)&255,hex&255].map(n=>n/255))
  return colors.get(hex)
}
const shade = (c,t)=>rgb(c).map(channel=>channel*t)
const blend = (c,b,t)=>rgb(c).map((n,i)=>mix(n,rgb(b)[i],t))
export class Batch {
  pos=[]; col=[]
  tri(a,b,c,color) {
    this.pos.push(...a,...b,...c)
    const v=rgb(color)
    this.col.push(...v,...v,...v)
  }
  quad(a,b,c,d,color,alt=color) {
    this.tri(a,b,c,color)
    this.tri(c,d,a,alt)
  }
  mesh(mat=paint, origin=0) {
    // Keep vertices local, even hours into a run. Three builds model-view in doubles.
    if(origin)for(let i=2;i<this.pos.length;i+=3)this.pos[i]-=origin
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    const m=new T.Mesh(geo,mat)
    m.position.z=origin
    return m
  }
}

// Ring stacks with irregular vertical facets for scree, sandstone stacks and pillars.
function stack(batch,r,x,y,z,w,h,detail=false) {
  const n=detail?9:6, rot=r()*6, shift=(r()-.5)*w*.4
  let prev
  const shape=Array.from({length:n},(_,i)=>{
    const a=i*6.283/n+rot, t=.93+r()*.14
    return [Math.cos(a)*t,Math.sin(a)*t,r()*.08]
  })
  for(const [l,k] of detail?[[0,1.13],[.17,1],[.64,.94],[.66,.91],[.93,.82],[1,.68]]:[[0,1.2],[.81,.85],[1,.61]]){
    const row=shape.map(([u,v,t])=>[x+u*w*k+shift*l,y+h*(l-t),z+v*w*k])
    for(let i=0;i<n;i++) {
      const j=(i+1)%n,a=row[i],b=row[j]
      if(prev){
        const light=clamp((b[0]-a[0])/Math.hypot(b[0]-a[0],b[2]-a[2])+.17,0,1)
        const col=blend(l<.3?0x291935:0x442043,0xeb6241,light*.81)
        const base=l===1?blend(0xb8393c,0xff9b50,light):l===.66?shade(col,1.45):col
        batch.quad(prev[i],prev[j],b,a,shade(base,.7+r()*.39),shade(base,.86+r()*.4))
      }
      if(l===1)batch.tri(a,b,[x+shift,y+h,z],0xee6941)
    }
    prev=row
  }
}

function section(map,d,side) {
  const r=random(map.seed+Math.imul(d,4127)+side*891)
  const x=map.edge(d,side)
  const h=9+4*Math.sin(d*.065+side*2+map.phase)+r()*6
  const step=.3+r()*1.4
  const pt=(u,y)=>[x+u*side,y,-d]
  return [pt(0,0),pt(0,2+r()*2),pt(.3,4.2),pt(step,h*.72),
    pt(step+.4,h*.74),pt(step+.8,h),pt(step+2.1,h+.42),pt(10,h+1)]
}
function terrain(map,start) {
  const b=new Batch(),r=random(map.seed+Math.imul(start,773))
  for(let d=start;d<start+50;d+=5) {
    for(const side of [-1,1]){
      const a=section(map,d,side),c=section(map,d+5,side)
      const light=clamp((c[0][0]-a[0][0])*side*.45+.14,0,1)
      const hues=[0x261832,0x46213e,0x351d3b,0x713048,0x542341,0xe95939,0x9b3640]
      for(let i=0;i<hues.length;i++) {
        const col=blend(hues[i],i>=5?0xffbc62:0xe95437,light*(i===0?.32:.83))
        b.quad(a[i],a[i+1],c[i+1],c[i],shade(col,.74+r()*.53),shade(col,.7+r()*.47))
      }
      if(r()<.63) stack(b,r,a[0][0]+side*(9+r()*9),0,-d,3+r()*4,12+r()*23,true)
      if(r()<.35) stack(b,r,a[0][0]+side*21,0,-d,6+r()*7,23+r()*26)
      for(let j=0;j<5;j++){
        const u=r(),size=.09+r()**3*.85
        stack(b,r,mix(a[0][0],c[0][0],u)-side*(r()**2*3),0,-d-5*u,size,size*(.42+r()*.58))
      }
    }
    // Faceted valley floor, with a broken streak of reflected sky in the middle.
    const row=z=>Array.from({length:13},(_,i)=>{
      const u=random(map.seed+z*57+i*439)()
      return [map.center(z)+(i-6)*3.3+(u-.5)*2.4,0,-z]
    })
    const a=row(d),c=row(d+5)
    for(let j=0;j<12;j++){
      const col=blend(0x2c1937,0xad4948,Math.max(0,1-Math.abs(j-5.5)*.196))
      b.quad(a[j],a[j+1],c[j+1],c[j],shade(col,.81+r()*.4),shade(col,.83+r()*.35))
    }
    for(let j=0;j<34;j++){
      const x=(r()-.5)*26,z=-d-r()*5, u=map.center(d)+x,w=.025+r()**3*.42
      b.tri([u-w,.023,z],[u+w,.023,z],[u+.11,.023,z-r()*(w*5+1)],r()<.19?0xe77150:0x55253b)
    }
  }
  return b.mesh(rockPaint,-start)
}

function obstacle(map,f) {
  const b=new Batch(),r=random(map.seed+Math.floor(f.d*123))
  const x=map.center(f.d),z=-f.d
  for(const [dx,w] of f.rocks) stack(b,r,x+dx,0,z,w,11+r()*10,true)
  if(f.arch) {
    const mid=x+f.x,h=f.arch
    const profile=[[-23,0],[-5.47,0],[-5.47,h-1.95],[-3.2,h],[3.2,h],[5.47,h-1.95],[5.47,0],[23,0]]
    let prev
    for(const [dx,y] of profile) {
      const top=h+3+r()*3
      const row=[[mid+dx,y,z-3],[mid+dx,y,z+3],[mid+dx,y+.45,z+3.2],
        [mid+dx,top,z+2.8],[mid+dx,top+.42,z+2.4],[mid+dx,top+.42,z-3]]
      const palette=[0x271831,0x803545,0x49213c,0xcf4f39,0xf78b4e]
      if(prev) palette.forEach((col,i)=>b.quad(prev[i],row[i],row[i+1],prev[i+1],shade(col,.7+r()*.46),shade(col,.91+r()*.46)))
      prev=row
    }
  }
  return b.mesh(pillarPaint,z)
}

export function landscape(scene,map) {
  const chunks=new Map(),props=new Map()
  function drop(dict,id){
    const mesh=dict.get(id)
    scene.remove(mesh)
    mesh.geometry.dispose()
    dict.delete(id)
  }
  return (flight)=>{
    for (const k of chunks.keys()) if(!flight || k+50<flight.d-20)drop(chunks,k)
    for (const f of props.keys()) if(!flight || f.d<flight.d-20)drop(props,f)
    if(!flight)return
    for(let d=Math.floor((flight.d-20)/50)*50;d<flight.d+300;d+=50){
      if(chunks.has(d))continue
      const mesh=terrain(map,d)
      chunks.set(d,mesh)
      scene.add(mesh)
    }
    for(const f of flight.features){
      if(props.has(f) || f.d<flight.d-20 || !(f.rocks.length || f.arch)) continue
      const mesh=obstacle(map,f)
      props.set(f,mesh)
      scene.add(mesh)
    }
  }
}

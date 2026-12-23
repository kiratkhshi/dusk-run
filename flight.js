export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export const mix = (a,b,t) => a+(b-a)*t
export const smooth = t => t*t*(3-2*t)
export function random(seed) {
  return () => {
    let x = seed = (seed+0x6d2b79f5)|0
    x = Math.imul(x^x>>>15, x|1)
    x ^= x+Math.imul(x^x>>>7, x|61)
    return ((x^x>>>14)>>>0)/4294967296
  }
}

// Cross sections every five metres. Interpolate exactly like the wall mesh.
export class Canyon {
  constructor(seed) {
    this.seed = seed
    this.phase = random(seed)()*100
    this.rand = random(seed^9827)
    this.next = 18
    this.count = 0
  }
  center(d) {
    const p = this.phase
    return smooth(clamp(d/140,0,1))*(9*Math.sin(d*.016+p)+5*Math.cos(d*.029-p)+1.8*Math.sin(d*.053+p))
  }
  edge(d, side) {
    const p = this.phase*side
    return this.center(d)+side*(12.5+1.6*Math.sin(d*.049+p)+1.1*Math.cos(d*.082-p)+1.2*random(this.seed+side*77+d*13)())
  }
  width(d, side) {
    const a = Math.floor(d/5)*5
    return side*(mix(this.edge(a,side),this.edge(a+5,side),(d-a)/5)-this.center(d))
  }
  feature() {
    const r = this.rand, i = this.count++, d = this.next
    this.next += i===0 ? 45 : 48+r()*15
    const sign = r()<.5 ? -1 : 1
    let x = sign*(2+r()*3.6), y = 2.6+r()*3, arch = 0, rocks = [], gate = true
    if (i===0) { x = 0; y = 3.2 }
    else if (i%4===2 || i>3 && r()<.16) {
      arch = 5.15+r()*1.6
      x *= .8
      y = arch*.47
      gate = false
    } else if (i===1 || r()<.8) {
      if (i===1) { x = 4.2; y = 3.65 }
      const side = Math.sign(x)
      rocks.push([x-side*(5.9+r()*1.3), 2.25+r()*.85])
      if (i>2 && r()<.45) rocks.push([x+side*6.3, 2.4])
      if (i>1 && r()<.25) gate = false
    }
    return {d,x,y,arch,rocks,gate,passed:false}
  }
}

export class Flight {
  constructor(seed, event) {
    this.map = new Canyon(seed)
    this.event = event
    this.x = this.vx = this.vy = this.d = this.time = this.score = this.gates = 0
    this.y = 3.2
    this.speed = 36
    this.mult = 1
    this.last = {d:0,x:0,y:3.2}
    this.features = []
    this.extend()
  }
  extend() {
    while (this.map.next<this.d+310) this.features.push(this.map.feature())
    while (this.features[0].d<this.d-24) this.features.shift()
  }
  // Aim ahead on a smooth curve. Hold the line through the depth of each obstacle.
  pilot() {
    const d = this.d+this.speed*.135
    let a = this.last
    for (const b of this.features) {
      if (b.d <= a.d) continue
      if (d < b.d) {
        const k = smooth(clamp((d-a.d-5)/(b.d-a.d-10),0,1))
        return [mix(a.x,b.x,k), mix(a.y,b.y,k)]
      }
      a = b
    }
  }
  step(dt, target, sx=0, sy=0) {
    if (this.dead) return
    this.time += dt
    this.speed = (36+28*(1-Math.exp(-this.time/52)))*this.mult
    this.d += this.speed*dt
    this.extend()
    const response = 1-Math.exp(-dt*16)
    if (target) {
      sx = clamp((target[0]-this.x)*11/34,-1,1)
      sy = clamp((target[1]-this.y)*11/19,-1,1)
    }
    this.vx = mix(this.vx,sx*34,response)
    this.vy = mix(this.vy,sy*19,response)
    this.x += this.vx*dt
    this.y = Math.min(8,this.y+this.vy*dt)
    if (this.y===8) this.vy = Math.min(0,this.vy)
    const side = this.x<0 ? -1 : 1
    const gap = this.map.width(this.d,side)-Math.abs(this.x)-.82
    let hit = this.y<.4 || gap<0
    for (const f of this.features) {
      const z = f.d-this.d
      if (z>5) break
      if (z < -5) continue
      const localX = this.x+this.map.center(this.d)-this.map.center(f.d)
      const dx = Math.abs(localX-f.x)
      if (Math.abs(z)<3.3 && f.arch) {
        if (dx>4.65 || this.y+.4>f.arch-Math.max(0,dx+.65-3.2)*.86) hit = true
      }
      for (const [x,r] of f.rocks) {
        if ((localX-x)**2+z*z<(r+.76)**2) hit = true
      }
      if (hit) break
      if (!f.passed && z<=0) {
        this.last = f
        f.passed = true
        if (f.gate) {
          if (dx*dx+(this.y-f.y)**2<2.95**2) {
            this.gates++
            this.mult = Math.min(20,Math.round(this.mult*10)+1)/10
            this.score += 100*this.mult
            this.event('gate',f)
          } else {
            this.mult = 1
            this.event('miss',f)
          }
        }
      }
    }
    if (hit) {
      this.dead = true
      this.event('crash')
      return
    }
    const grazing = gap<1.55
    if (grazing && !this.grazing) this.event('graze')
    this.grazing = grazing
    this.score += dt*this.speed*this.mult*(grazing?5:1)
  }
}

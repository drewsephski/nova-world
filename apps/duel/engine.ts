import {
  W,
  H,
  MAG,
  TICK,
  R,
  WIN,
  SECONDS,
  fresh,
  dist,
  idle,
  blocked,
  touches,
  vaults,
  pads,
  pad,
  concealed,
  walls,
  type Input,
  type State,
  type Shot,
} from "./arena"

export class Match {
  s = fresh()
  inputs = [idle(), idle()]
  pendingFire = [false, false]
  serial = 0
  botRoute = 0
  begin(rematch = false) {
    this.botRoute = 0
    this.pendingFire = [false, false]
    const old = this.s
    this.s = fresh()
    if (!rematch) {
      this.s.score = old.score
      this.s.round = old.round + Number(old.phase === "result")
    }
    this.s.phase = "plan"
    this.inputs = [idle(), idle()]
  }
  lock(i: number, slot: number, mine = 1, shield = slot) {
    const s = this.s
    if (
      s.phase !== "plan" ||
      s.ready[i] ||
      !Number.isInteger(slot) ||
      slot < 0 ||
      slot > 2 ||
      !Number.isInteger(mine) ||
      mine < 0 ||
      mine >= pads.length ||
      !Number.isInteger(shield) ||
      shield < 0 ||
      shield > 2
    )
      return
    s.choices[i] = slot
    s.defenses[i] = { mine, spent: false, shield, armor: 2 }
    s.ready[i] = true
    if (s.ready.every(Boolean)) {
      s.phase = "count"
      s.time = 3 * TICK
    }
  }
  again(i: number) {
    if (!["over", "result"].includes(this.s.phase)) return
    this.s.ready[i] = true
    if (this.s.ready.every(Boolean)) this.begin(this.s.phase === "over")
  }
  // Never serialize a live opponent's selection. Even shot objects carry no secret.
  view(i: number): State {
    const s = this.s
    return {
      ...s,
      defenses: s.defenses.map((d, k) => {
        if (k === i || s.phase === "result" || s.phase === "over")
          return { ...d }
        const visible = concealed()
        if (d.spent) {
          visible.mine = d.mine
          visible.spent = true
        }
        if (d.armor === 1) {
          visible.shield = d.shield
          visible.armor = 1
        }
        return visible
      }),
      choices: s.choices.map((v, k) =>
        k === i || s.phase === "result" || s.phase === "over" ? v : -1
      ),
    }
  }
  input(i: number, data: Input) {
    if (
      this.s.phase !== "live" ||
      ![data.x, data.y, data.aim].every(Number.isFinite)
    )
      return
    const len = Math.max(1, Math.hypot(data.x, data.y))
    // A tap and release can arrive in the same simulation tick.
    if (data.fire === true) this.pendingFire[i] = true
    this.inputs[i] = {
      x: data.x / len,
      y: data.y / len,
      aim: data.aim % (2 * Math.PI),
      fire: data.fire === true,
      dash: this.inputs[i].dash || data.dash === true,
      reload: this.inputs[i].reload || data.reload === true,
    }
  }
  private move(i: number) {
    const s = this.s,
      p = s.players[i],
      ctl = this.inputs[i]
    for (const k of ["cool", "dash", "flash"] as const) if (p[k] > 0) p[k]--
    if (p.reload > 0 && --p.reload === 0) p.ammo = MAG
    if (ctl.reload && !p.reload && p.ammo < MAG) p.reload = 72
    p.aim = ctl.aim
    if (ctl.x || ctl.y) p.body = Math.atan2(ctl.y, ctl.x)
    const boost = ctl.dash && !p.dash && (ctl.x || ctl.y)
    if (boost) p.dash = 180
    ctl.dash = ctl.reload = false
    // Substeps prevent a dash from tunnelling through thin cover.
    for (let n = 0; n < (boost ? 32 : 1); n++) {
      const x = p.x + ctl.x * 3.75,
        y = p.y + ctl.y * 3.75,
        rival = s.players[1 - i]
      if (!blocked({ x, y: p.y }, s, rival)) p.x = x
      if (!blocked({ x: p.x, y }, s, rival)) p.y = y
      const trap = s.defenses[1 - i]
      if (
        !trap.spent &&
        trap.mine >= 0 &&
        dist(p, pad(1 - i, trap.mine)) <= 42
      ) {
        trap.spent = true
        p.hp = Math.max(0, p.hp - 35)
        p.flash = 15
        s.note = (i ? "Blue" : "Orange") + " hit a mine   −35 HP"
        s.ttl = 94
        if (!p.hp) return
      }
    }
    const fire = ctl.fire || this.pendingFire[i]
    this.pendingFire[i] = false
    if (fire && !p.cool && !p.reload && p.ammo) {
      const vx = Math.cos(p.aim) * 12,
        vy = Math.sin(p.aim) * 12
      s.shots.push({
        x: p.x,
        y: p.y,
        id: this.serial++,
        owner: i,
        vx,
        vy,
        armed: i === 0 ? p.x > W / 2 : p.x < W / 2,
      })
      p.cool = 15
      if (!--p.ammo) p.reload = 80
    }
  }
  private trace(b: Shot) {
    const s = this.s,
      foe = 1 - b.owner,
      target = s.players[foe]
    b.x += b.vx
    b.y += b.vy
    if (
      b.x < 8 ||
      b.x > W - 8 ||
      b.y < 8 ||
      b.y > H - 8 ||
      walls.some((w) => touches(b, w, 4))
    )
      return false
    if (dist(b, target) < R + 4) {
      target.hp = Math.max(0, target.hp - 20)
      target.flash = 9
      return false
    }
    for (let j = foe * 3; j < foe * 3 + 3; j++) {
      if (!s.seals[j] || dist(b, vaults[j]) > 34) continue
      const guard = s.defenses[foe]
      if (!b.armed) {
        s.note = "Cross midfield to damage vaults"
        s.ttl = 65
      } else if (guard.shield === j % 3 && guard.armor > 0) {
        guard.armor--
        s.note =
          (foe ? "Blue" : "Orange") +
          " " +
          "ABC"[j % 3] +
          (guard.armor ? " shield absorbed a shot" : " shield broken")
        s.ttl = 64
      } else if (--s.seals[j] === 0 && s.choices[foe] !== j % 3) {
        const shooter = s.players[b.owner]
        shooter.hp = Math.max(0, shooter.hp - 30)
        shooter.flash = 14
        s.note = (b.owner ? "Blue" : "Orange") + " hit a decoy   −30 HP"
        s.ttl = 94
      }
      return false
    }
    return true
  }
  private finish(winner: number, reason: string) {
    const s = this.s
    if (winner >= 0) s.score[winner]++
    s.winner = winner
    s.reason = reason
    s.ready = [false, false]
    s.shots = []
    s.phase = s.score.some((n) => n >= WIN) ? "over" : "result"
    this.inputs = [idle(), idle()]
  }
  tick() {
    const s = this.s
    if (s.phase === "count" && --s.time <= 0) {
      s.phase = "live"
      s.time = SECONDS * TICK
      return
    }
    if (s.phase !== "live") return
    s.time--
    if (s.ttl) s.ttl--
    const first = s.time % 2
    this.move(first)
    this.move(1 - first)
    s.shots = s.shots.filter((b) => this.trace(b))
    const core = s.choices.map((slot, i) => s.seals[3 * i + slot] === 0)
    const lost = core.map((broken, i) => broken || s.players[i].hp <= 0)
    if (lost[0] && lost[1]) this.finish(-1, "Double knockout")
    else if (lost.some(Boolean))
      this.finish(
        lost[0] ? 1 : 0,
        core.some(Boolean) ? "Core breached" : "Rover disabled"
      )
    else if (!s.time) {
      const delta = s.players[0].hp - s.players[1].hp
      this.finish(
        delta > 0 ? 0 : delta < 0 ? 1 : -1,
        delta ? "More hull at timeout" : "Equal hull at timeout"
      )
    }
  }
  // Practice opponent patrols lanes and aims only when the line of fire is open.
  bot() {
    const s = this.s
    if (s.phase === "plan" && !s.ready[1]) {
      this.lock(
        1,
        Math.floor(Math.random() * 3),
        Math.floor(Math.random() * pads.length),
        Math.floor(Math.random() * 3)
      )
      return
    }
    if (s.phase !== "live") return
    const [a, b] = s.players
    const sight = Array.from({ length: 45 }, (_, k) => ({
      x: b.x + ((a.x - b.x) * k) / 45,
      y: b.y + ((a.y - b.y) * k) / 45,
    }))
    const clear = !sight.some((p) => walls.some((w) => touches(p, w, 5)))
    const waypoints = [
      [1005, 272],
      [849, 272],
      [563, 229],
      [350, 274],
      [172, 320],
      [350, 402],
      [620, 449],
      [864, 407],
      [1025, 407],
    ]
    let [x, y] = waypoints[this.botRoute % waypoints.length]
    if (dist(b, { x, y }) < 16 || s.time % 175 === 0) this.botRoute++
    if (clear && dist(a, b) < 365) {
      x = b.x + Math.sin(s.time / 47) * 29
      y = b.y + Math.cos(s.time / 47) * 29
    }
    this.input(1, {
      x: x - b.x,
      y: y - b.y,
      aim: Math.atan2(a.y - b.y, a.x - b.x) + Math.sin(s.time / 16) * 0.115,
      fire: clear && s.time % 29 === 0,
      dash: false,
      reload: false,
    })
  }
}

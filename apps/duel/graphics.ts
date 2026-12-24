import {
  H,
  W,
  walls,
  vaults,
  pads,
  pad,
  MAG,
  type Player,
  type State,
} from "./arena"

// One canvas per match. Cache the industrial floor, paint only moving units each frame.
const team = ["#ff7737", "#47d1fe"]
export function renderer(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d")!
  canvas.width = 1800
  canvas.height = 1020
  c.scale(1.5, 1.5)
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    r = 0,
    line = ""
  ) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = fill
    c.fill()
    if (line) {
      c.strokeStyle = line
      c.lineWidth = 1.5
      c.stroke()
    }
  }
  function circle(
    x: number,
    y: number,
    r: number,
    fill: string,
    line = "",
    width = 2
  ) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
    if (line) {
      c.strokeStyle = line
      c.lineWidth = width
      c.stroke()
    }
  }
  function line(
    x: number,
    y: number,
    x2: number,
    y2: number,
    color: string,
    width = 1
  ) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x2, y2)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function text(t: string, x: number, y: number, s: number, color: string) {
    c.font = "bold " + s + "px ui-monospace,monospace"
    c.textBaseline = "middle"
    c.textAlign = "center"
    c.fillStyle = color
    c.fillText(t, x, y)
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 1, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + "00")
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  rect(0, 0, W, H, "#1d242b")
  for (let x = 0; x < W; x += 40)
    for (let y = 0; y < H; y += 40) {
      rect(x, y, 39, 39, (x + y) % 160 ? "#272e36" : "#282f37")
      if (x % 120 === 0 && y % 120 === 0) {
        line(x - 4, y, x + 4, y, "#576067")
        line(x, y - 4, x, y + 4, "#576067")
      }
    }
  for (let i = 0; i < 2; i++) {
    const base = i ? W - 150 : 0
    rect(base, 0, 150, H, team[i] + "0c")
    rect(base + 20, 20, 110, H - 40, "#0000000a", 12, team[i] + "40")
    for (let j = 0; j < 22; j++)
      rect(i ? 1182 : 10, 25 + j * 29, 7, 19, team[i] + "92", 1)
    for (const x of [base + 32, base + 116])
      for (let y = 0; y < H; y += 32) rect(x, y, 2, 13, "#ffffff1a")
  }
  c.setLineDash([9, 10])
  line(600, 0, 600, H, "#a3b0bf88", 2)
  c.setLineDash([])
  circle(600, 340, 92, "#34404a80", "#647281", 2)
  circle(600, 340, 80, "#242d35", "#53606d", 1)
  for (let i = 0; i < 32; i++) {
    const t = (i * Math.PI) / 16
    line(
      600 + 84 * Math.cos(t),
      340 + 84 * Math.sin(t),
      600 + 90 * Math.cos(t),
      340 + 90 * Math.sin(t),
      "#85919a"
    )
  }
  c.save()
  c.translate(600, 340)
  c.transform(1, 0, -0.27, 1, 0, 0)
  for (let i = -1; i <= 1; i++) rect(i * 21 - 7, -22, 14, 44, "#455361", 2)
  c.restore()
  for (const { x, y, w, h } of walls) {
    const l = x - w / 2,
      t = y - h / 2
    c.save()
    c.shadowColor = "#05090c"
    c.shadowBlur = 19
    c.shadowOffsetY = 8
    rect(l, t + 4, w, h, "#11151a", 6)
    c.restore()
    rect(l, t, w, h, "#495462", 6, "#131c22")
    rect(l + 2, t + 1, w - 4, h - 9, "#74818e", 5, "#a3adb3")
    rect(l + 7, t + 6, w - 14, h - 19, "#576370", 3, "#424d59")
    for (let i = 0; i < 4; i++) rect(l + 12 + i * 9, t + 11, 5, 9, "#222d36", 1)
    for (const a of [l + 5, l + w - 5])
      for (const b of [t + 5, t + h - 13]) circle(a, b, 1.6, "#303940")
    for (let k = 0; k < 3; k++)
      line(
        l + w - 15 - k * 8,
        t + h - 24,
        l + w - 20 - k * 8,
        t + h - 16,
        "#acb4b6",
        3
      )
    rect(x - 14, t + h - 6, 28, 3, "#c3d4da", 1)
  }
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 205
    rect(x, 4, 121, 4, "#616f7c")
    rect(x, H - 8, 121, 4, "#616f7c")
  }
  rect(3, 3, W - 6, H - 6, "#00000000", 11, "#98a9b642")
  const floor = document.createElement("canvas")
  floor.width = canvas.width
  floor.height = canvas.height
  floor.getContext("2d")!.drawImage(canvas, 0, 0)
  function rover(p: Player, id: number, me: boolean, aim: number) {
    const color = team[id]
    c.save()
    c.translate(p.x, p.y)
    glow(0, 0, 54, color + "48")
    circle(0, 0, 29, "#00000000", color + "7a", 1.4)
    c.save()
    c.rotate(p.body)
    for (const x of [-19, 4])
      for (const y of [-21, 11]) {
        rect(x, y, 16, 11, "#0b0f14", 2, "#495059")
        for (let k = 0; k < 4; k++)
          rect(x + 2 + k * 4, y + 1, 1.6, 9, "#394049")
      }
    rect(-21, -15, 43, 30, "#121821", 5, "#0e1216")
    rect(-19, -14, 38, 28, p.flash ? "#fff" : color, 4)
    rect(-14, -11, 28, 22, "#15253255", 3)
    for (const y of [-12, 8]) rect(17, y, 4, 5, "#fff8dc", 1)
    for (let k = 0; k < 4; k++) rect(-16 + k * 2.6, -7, 1.3, 14, "#11182099")
    c.restore()
    c.rotate(aim)
    rect(0, -5, 31, 10, "#161d21", 2, "#0a0d13")
    rect(6, -3, 24, 6, "#a2acb9", 1)
    rect(23, -5, 8, 10, color, 1)
    circle(0, 0, 12, "#0f161d", "#070b0e")
    circle(0, 0, 8, "#354450", "#a7b0b6", 1.4)
    circle(0, 0, 4, color)
    if (p.cool > 10) glow(34, 0, 25, "#ffefaaeb")
    c.restore()
    for (let i = 0; i < 5; i++)
      rect(
        p.x - 24 + i * 10,
        p.y - 39,
        9,
        4,
        p.hp > i * 20 ? color : "#121921",
        1
      )
    if (me) text("YOU", p.x, p.y + 41, 12, "#fff")
  }

  return (
    s: State,
    me: number,
    slot: number,
    aim: number | null,
    preview = false
  ) => {
    c.drawImage(floor, 0, 0, W, H)
    const now = performance.now() / 1000
    vaults.forEach((v, i) => {
      const id = Math.floor(i / 3),
        color = team[id],
        local = i % 3
      const pick =
        s.choices[id] === local ||
        (s.phase === "plan" && id === me && local === slot)
      const hidden =
        s.choices[id] < 0 && !(s.phase === "plan" && id === me && slot >= 0)
      c.save()
      c.translate(v.x, v.y)
      if (s.phase === "plan" && id === me && !s.ready[me]) {
        circle(
          0,
          0,
          38 + 2 * Math.sin(now * 5),
          "#00000000",
          pick ? "#fff" : color,
          2
        )
      }
      if (s.seals[i]) {
        glow(0, 0, 56, color + (pick ? "88" : "3d"))
        rect(-29, -27, 58, 60, "#111920", 8, "#151b20")
        rect(-29, -30, 58, 56, "#3d464f", 7, color)
        rect(-23, -24, 46, 44, pick ? color : "#182029", 4)
        text("ABC"[local], 0, -1, 27, pick ? "#0f1820" : color)
        for (let k = 0; k < 3; k++)
          rect(-19 + 13 * k, 23, 11, 4, s.seals[i] > k ? color : "#161c22", 1)
      } else {
        circle(0, 0, 26, "#14191d", "#59626b")
        text("×", 0, -1, 29, "#89949e")
      }
      const guard = s.defenses[id]
      if (guard.shield === local && guard.armor) {
        for (let k = 0; k < guard.armor; k++)
          rect(-22 + k * 24, -41, 20, 5, "#7df0c3", 2)
      }
      if (!hidden && !preview)
        text(pick ? "CORE" : "DECOY", 0, 46, 12, pick ? "#ffffff" : color)
      c.restore()
    })
    if (!preview)
      s.defenses.forEach((d, owner) => {
        const planning = owner === me && s.phase === "plan"
        pads.forEach((_, i) => {
          const chosen = d.mine === i
          if (!chosen && !planning) return
          const { x, y } = pad(owner, i)
          const ink = d.spent ? "#788493" : chosen ? "#ffcc72" : "#b1c1d2"
          if (chosen && !d.spent) {
            c.setLineDash([4, 5])
            circle(x, y, 42, "#ffbd4217", "#ffc15e91", 1.6)
            c.setLineDash([])
          }
          circle(
            x,
            y,
            18,
            chosen ? "#382b1d" : "#17202a",
            ink,
            chosen ? 2.6 : 1.3
          )
          text(planning ? String(i + 1) : d.spent ? "×" : "M", x, y, 17, ink)
        })
      })
    for (const b of s.shots) {
      const color = team[b.owner]
      line(b.x - b.vx * 2.1, b.y - b.vy * 2.1, b.x, b.y, color, 4)
      glow(b.x, b.y, 19, color + "bb")
      circle(b.x, b.y, 4, "#fff")
    }
    s.players.forEach((p, i) => {
      let angle = i === me && aim !== null ? aim : p.aim
      if (preview) angle = (i ? Math.PI : 0) + Math.sin(now * 1.3 + i) * 0.42
      rover(p, i, !preview && i === me, angle)
    })
    const p = s.players[me]
    if (p && s.phase === "live") {
      for (let i = 0; i < MAG; i++)
        rect(
          p.x - 17 + i * 6,
          p.y + 51,
          4,
          4,
          i < p.ammo ? "#fff" : "#5f6d78",
          0.8
        )
      if (p.reload) text("RELOADING", p.x, p.y + 67, 11, "#ffdb99")
    }
  }
}

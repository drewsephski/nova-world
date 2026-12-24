import * as T from "three"
import { W, H, walls, vaults, pad, type State } from "./arena"

const ink = "#111922",
  slate = "#384553",
  steel = "#8496a7",
  trim = "#cedae6"
const colors = ["#ff7630", "#40cafa"]
const pi = Math.PI

// Keep world positions in the server's units. Arena Y maps to world Z.
// Static details of each assembly share one draw call.
function assembly(parent: T.Object3D) {
  const entries: { matrix: T.Matrix4; tint: T.Color }[] = []
  const shape = new T.Object3D()
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    yaw = 0,
    roll = 0
  ) {
    shape.position.set(x, y, z)
    shape.rotation.set(0, yaw, roll)
    shape.scale.set(w, h, d)
    shape.updateMatrix()
    entries.push({ matrix: shape.matrix.clone(), tint: new T.Color(color) })
  }
  function bake() {
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ roughness: 0.68, metalness: 0.12 }),
      entries.length
    )
    entries.forEach(({ matrix, tint }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, tint)
    })
    parent.add(mesh)
    return mesh
  }
  return { box, bake }
}
function surface(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void
) {
  const cv = document.createElement("canvas")
  cv.width = w
  cv.height = h
  paint(cv.getContext("2d")!)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
function print(
  parent: T.Object3D,
  word: string,
  color: string,
  x: number,
  y: number,
  z: number,
  width: number,
  yaw = 0
) {
  const map = surface(512, 128, (c) => {
    c.font = "900 102px Arial, sans-serif"
    c.fillStyle = color
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText(word, 256, 70, 490)
  })
  const label = new T.Mesh(
    new T.PlaneGeometry(width, width / 4),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  )
  label.position.set(x, y, z)
  label.rotation.y = yaw
  parent.add(label)
  return label
}
function bay(scene: T.Scene) {
  const { box, bake } = assembly(scene)
  const map = surface(W * 2, H * 2, (c) => {
    c.scale(2, 2)
    c.fillStyle = "#171f29"
    c.fillRect(0, 0, W, H)
    for (let i = 0; i < W; i += 40)
      for (let j = 0; j < H; j += 40) {
        c.fillStyle = (i + j) % 120 ? "#384553" : "#3a4755"
        c.fillRect(i, j, 39.2, 39.2)
        c.fillStyle = "#788798"
        c.fillRect(i - 2, j - 0.4, 4, 0.8)
        c.fillRect(i - 0.4, j - 2, 0.8, 4)
      }
    colors.forEach((t, i) => {
      c.fillStyle = t + "24"
      c.fillRect(i ? W - 150 : 0, 0, 150, H)
      c.fillStyle = t
      for (let y = 0; y < H; y += 32) c.fillRect(i ? W - 150 : 146, y, 4, 18)
      for (const v of vaults.slice(i * 3, i * 3 + 3)) {
        const g = c.createRadialGradient(v.x, v.y, 20, v.x, v.y, 104)
        g.addColorStop(0, t + "99")
        g.addColorStop(1, t + "00")
        c.fillStyle = g
        c.fillRect(v.x - 104, v.y - 104, 208, 208)
      }
    })
    c.strokeStyle = "#a8baca"
    c.lineWidth = 2
    for (let y = 0; y < H; y += 24) {
      c.fillStyle = "#93a8b9"
      c.fillRect(W / 2 - 1.5, y, 3, 14)
    }
    c.beginPath()
    c.arc(W / 2, H / 2, 90, 0, pi * 2)
    c.fillStyle = "#2b3641"
    c.fill()
    c.stroke()
    c.save()
    c.translate(W / 2, H / 2)
    c.transform(1, 0, -0.25, 1, 0, 0)
    c.fillStyle = "#889aa8"
    for (let i = -1; i <= 1; i++) c.fillRect(i * 20 - 7, -24, 14, 48)
    c.restore()
    c.shadowBlur = 45
    c.shadowColor = "#000"
    c.fillStyle = "#0b1217"
    for (const b of walls)
      c.fillRect(b.x - b.w / 2 - 1, b.y - b.h / 2 - 2, b.w + 2, b.h + 4)
    c.shadowBlur = 0
    for (const b of walls) {
      const g = c.createRadialGradient(b.x, b.y, 22, b.x, b.y, 104)
      g.addColorStop(0, "#020a14af")
      g.addColorStop(1, "#020a1400")
      c.fillStyle = g
      c.fillRect(b.x - 104, b.y - 104, 208, 208)
    }
    for (let x = 0; x < W; x += 100)
      for (let y = 0; y < H; y += 165) {
        const g = c.createRadialGradient(x, y, 0, x, y, 94)
        g.addColorStop(0, "#dbefff0b")
        g.addColorStop(1, "#dbefff00")
        c.fillStyle = g
        c.fillRect(x - 94, y - 94, 188, 188)
      }
  })
  const floor = new T.Mesh(
    new T.PlaneGeometry(W, H),
    new T.MeshStandardMaterial({ map, roughness: 0.94 })
  )
  floor.rotation.x = -pi / 2
  floor.position.set(W / 2, 0, H / 2)
  scene.add(floor)
  box(W / 2, 155, H / 2, W, 6, H, ink)
  for (let x = 0; x <= W; x += 100) {
    box(x, 145, H / 2, 6, 10, H, slate)
    for (let j = 0; j < 4; j++) {
      box(x + 50, 151, 85 + j * 170, 92, 3, 162, "#2c3844")
      box(x + 50, 145, 85 + j * 170, 6, 4, 123, "#121c26")
      box(x + 50, 142, 85 + j * 170, 3, 2, 120, "#ffffff")
    }
  }
  for (let i = 0; i < 4; i++) {
    const wall = new T.Group(),
      span = i % 2 ? H : W,
      accent = i === 1 ? colors[1] : i === 3 ? colors[0] : trim
    wall.position.set([W / 2, W, W / 2, 0][i], 0, [0, H / 2, H, H / 2][i])
    wall.rotation.y = (-i * pi) / 2
    scene.add(wall)
    const a = assembly(wall),
      b = a.box
    b(0, 76, -3, span, 152, 6, ink)
    const n = Math.round(span / 80)
    for (let j = 0; j < n; j++) {
      const x = span * ((j + 0.5) / n - 0.5),
        w = span / n
      b(x, 74, 1, w - 1, 127, 2, j % 3 ? "#566575" : "#506071")
      b(x, 35, 2, w - 1, 54, 2, "#34404e")
      b(x, 83, 2, w - 1, 1, 2, ink)
      b(x, 125, 4, w - 8, 2, 2, "#e9faff")
      for (let k = 0; k < 5; k++) b(x - 12 + k * 6, 104, 2.5, 4, 11, 2, slate)
      if (j % 2 === 0) {
        b(x - w / 2, 72, 4, 8, 144, 7, ink)
        b(x - w / 2, 42, 8, 3, 59, 2, accent)
      }
    }
    b(0, 8, 4, span, 16, 6, ink)
    b(0, 14, 7, span, 2, 1, accent)
    b(0, 137, 5, span, 8, 10, slate)
    b(0, 47, 5, 160, 94, 8, ink)
    for (let j = 0; j < 12; j++) b(0, 4 + j * 7, 9, 134, 6, 2, slate)
    for (const side of [-1, 1]) b(side * 70, 43, 10, 2, 84, 2, accent)
    b(0, 106, 6, 160, 28, 8, ink)
    print(wall, "NOVA   /   01", accent, 0, 106, 10.4, 115)
    a.bake()
  }
  for (const { x, y: z, w, h: d } of walls) {
    box(x, 28, z, w - 2, 54, d - 2, "#546372")
    box(x, 4, z, w, 8, d, ink)
    box(x, 53, z, w, 6, d, slate)
    box(x, 57, z, w - 2, 2, d - 2, steel)
    for (const side of [-1, 1]) {
      for (const sign of [-1, 1]) {
        box(x + sign * (w / 2 - 4), 29, z + side * (d / 2 - 4), 7, 54, 7, ink)
        box(x + sign * (w / 2 - 4), 45, z + side * (d / 2 - 4), 8, 6, 8, steel)
      }
      for (const lateral of [false, true]) {
        const width = lateral ? d : w
        const detail = (
          u: number,
          v: number,
          len: number,
          height: number,
          col: string,
          roll = 0
        ) => {
          const off =
            len === width - 18 ? -0.85 : len === width - 20 ? -0.62 : -0.32
          box(
            lateral ? x + side * (w / 2 + off) : x + u,
            v,
            lateral ? z + u : z + side * (d / 2 + off),
            len,
            height,
            1.3,
            col,
            lateral ? pi / 2 : 0,
            roll
          )
        }
        detail(0, 28, width - 18, 35, slate)
        detail(0, 28, width - 20, 33, "#5e6d7d")
        detail(0, 51, 24, 2, "#e7f9ff")
        for (const k of [-1, 1])
          detail(
            k * (width / 2 - 9),
            16,
            2,
            13,
            x === 600 ? trim : colors[x < 600 ? 0 : 1]
          )
        for (let i = 0; i < 5; i++)
          detail(i * 4 - width / 2 + 15, 38, 2.2, 7, "#25313d")
        for (let i = 0; i < 3; i++)
          detail(width / 2 - 15 - i * 5, 17, 2.8, 6, "#b1c0cf", -0.42)
      }
    }
  }
  bake()
}
function vault(i: number, scene: T.Scene) {
  const { x, y } = vaults[i],
    color = colors[Math.floor(i / 3)]
  const root = new T.Group()
  root.position.set(x, 0, y)
  scene.add(root)
  const { box, bake } = assembly(root)
  box(0, 29, 0, 47, 54, 47, ink)
  box(0, 56, 0, 49, 4, 49, steel)
  box(0, 58, 0, 42, 2, 42, color)
  box(0, 3, 0, 48, 6, 48, slate)
  const bars: T.Group[] = Array.from({ length: 3 }, () => new T.Group())
  root.add(...bars)
  for (let j = 0; j < 4; j++) {
    const angle = (j * pi) / 2,
      s = Math.sin(angle),
      c = Math.cos(angle)
    print(root, "ABC"[i % 3], color, 24.2 * s, 30, 24.2 * c, 144, angle)
    for (const k of [-1, 1]) {
      box(24 * s + k * 21 * c, 30, 24 * c - k * 21 * s, 2, 42, 1, color, angle)
      box(24 * s, 30 + 21 * k, 24 * c, 43, 2, 1, color, angle)
    }
    bars.forEach((group, k) => {
      const u = (k - 1) * 11
      const m = new T.Mesh(
        new T.BoxGeometry(9, 2, 1),
        new T.MeshBasicMaterial({ color })
      )
      m.position.set(24 * s + u * c, 6, 24 * c - u * s)
      m.rotation.y = angle
      group.add(m)
    })
  }
  bake()
  return (s: State) => {
    root.visible = !!s.seals[i]
    bars.forEach((group, k) => (group.visible = k < s.seals[i]))
  }
}
function tank(scene: T.Scene, tint: string) {
  const hull = new T.Group(),
    turret = new T.Group()
  scene.add(hull, turret)
  const shadowMap = surface(128, 128, (c) => {
    const gradient = c.createRadialGradient(64, 64, 15, 64, 64, 64)
    gradient.addColorStop(0, "#000c")
    gradient.addColorStop(1, "#0000")
    c.fillStyle = gradient
    c.fillRect(0, 0, 128, 128)
  })
  const shadow = new T.Mesh(
    new T.PlaneGeometry(78, 78),
    new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
    })
  )
  shadow.rotation.x = -pi / 2
  shadow.position.y = 0.25
  hull.add(shadow)
  const a = assembly(hull),
    b = a.box
  b(0, 9, 0, 32, 9, 36, ink)
  b(0, 15, 0, 34, 6, 38, tint)
  b(0, 19, 0, 29, 3, 32, slate)
  for (const side of [-1, 1]) {
    b(17 * side, 8, 0, 9, 15, 36, ink)
    b(17 * side, 16, 0, 9, 2, 38, tint)
    for (let k = -1; k <= 1; k += 2) {
      for (let j = 0; j < 5; j++)
        b(17 * side, 2 + 3 * j, 18 * k, 8, 1.5, 2, slate)
      b(8 * side, 14.5, 19 * k, 6, 4, 2, ink)
      b(8 * side, 14.5, 20 * k, 4, 2, 1, "#fff")
    }
    for (let j = 0; j < 9; j++) b(21 * side, 8, j * 4 - 16, 2, 10, 1.5, slate)
  }
  a.bake()
  const top = assembly(turret),
    t = top.box
  t(0, 21, 0, 25, 4, 22, ink)
  t(0, 26, 0, 23, 7, 21, tint)
  t(0, 30, 0, 20, 2, 17, slate)
  t(0, 32, 0, 12, 4, 10, ink)
  t(0, 33, -5, 9, 2, 1, tint)
  t(0, 26, -19, 6, 6, 20, ink)
  t(0, 26, -21, 4, 4, 17, steel)
  t(0, 26, -29, 7, 7, 6, tint)
  t(0, 26, -32, 5, 5, 1, ink)
  top.bake()
  const hit = new T.Mesh(
    new T.SphereGeometry(25, 14, 10),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.45,
      color: "#ffcc88",
    })
  )
  scene.add(hit)
  return (s: State, me: number, visible: boolean) => {
    hull.visible = turret.visible = visible
    if (!visible) {
      hit.visible = false
      return
    }
    const p = s.players[1 - me]
    hull.position.set(p.x, 0, p.y)
    turret.position.copy(hull.position)
    hull.rotation.y = -pi / 2 - p.body
    turret.rotation.y = -pi / 2 - p.aim
    hit.position.set(p.x, 19, p.y)
    hit.visible = p.flash > 0
  }
}
// A separate pass keeps the local cannon out of the wall depth buffer at point-blank range.
function gun(tint: string) {
  const g = new T.Group(),
    { box, bake } = assembly(g)
  box(0, -9, -17, 4.1, 3.5, 20, ink)
  box(0, -7.3, -17, 3.4, 0.8, 16, steel)
  box(0, -7, -17, 1.35, 0.6, 16, slate)
  box(0, -8.4, -26, 4.9, 4.3, 4, ink)
  box(0, -8.4, -25, 5, 4.5, 1, tint)
  for (let j = 0; j < 4; j++) box(0, -7.35, -16 - j * 1.65, 4, 0.55, 0.8, ink)
  box(0, -9, -12, 8, 5, 5, ink)
  box(0, -6.65, -12, 6, 0.8, 4, tint)
  box(0, -6.2, -12, 3, 0.2, 2, slate)
  for (const side of [-1, 1]) {
    box(9 * side, -10, -12, 8, 3, 7, ink, side * 0.16)
    box(9 * side, -8.3, -12, 7.3, 0.6, 6, tint, side * 0.16)
    box(9 * side, -7.9, -12, 4, 0.4, 5, slate, side * 0.16)
    for (let j = 0; j < 6; j++)
      box(9 * side, -7.65, -14 + j * 0.72, 3, 0.2, 0.36, ink, side * 0.16)
  }
  bake()
  const flare = new T.Mesh(
    new T.SphereGeometry(3.5, 8, 6),
    new T.MeshBasicMaterial({ color: "#fff2b4" })
  )
  flare.position.set(0, -7, -29)
  g.add(flare)
  return { g, flare }
}

export function cockpit(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  })
  let scale = 1.2,
    slow = 0,
    fast = 0,
    last = 0
  let aspect = W / H
  function resize() {
    renderer.setSize(
      Math.round(H * aspect * scale),
      Math.round(H * scale),
      false
    )
  }
  resize()
  // Leave menus and the reticle at native resolution on slower GPUs.
  function adapt() {
    const now = performance.now(),
      time = now - last
    if (last && !document.hidden) {
      slow = time > 38 ? slow + 1 : 0
      fast = time < 21 ? fast + 1 : 0
      if ((slow >= 6 && scale > 0.6) || (fast >= 160 && scale < 1.2)) {
        scale = slow ? Math.max(0.6, scale - 0.3) : Math.min(1.2, scale + 0.3)
        resize()
        slow = fast = 0
      }
    }
    last = now
  }
  renderer.autoClear = false
  const scene = new T.Scene(),
    arms = new T.Scene()
  const camera = new T.PerspectiveCamera(64, W / H, 0.3, 1650)
  const near = new T.PerspectiveCamera(64, W / H, 0.1, 80)
  scene.background = new T.Color("#273448")
  scene.fog = new T.FogExp2("#2f4056", 0.00076)
  for (const layer of [scene, arms]) {
    const light = new T.DirectionalLight("#fff7e7", 2.1)
    light.position.set(-0.4, 1, 0.55)
    layer.add(new T.HemisphereLight("#f6fcff", "#95a9c8", 1.75), light)
  }
  bay(scene)
  const vaultViews = vaults.map((_, i) => vault(i, scene))
  const tanks = colors.map((t) => tank(scene, t))
  const guns = colors.map(gun)
  for (const { g } of guns) arms.add(g)
  const disks = colors.map(() => {
    const disk = new T.Mesh(
      new T.CylinderGeometry(13, 16, 4, 16),
      new T.MeshStandardMaterial({ color: "#ffc15e" })
    )
    scene.add(disk)
    return disk
  })
  const bullets: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>[] = []
  return (s: State, me: number, yaw: number) => {
    const p = s.players[me]
    const ratio = canvas.clientWidth / Math.max(canvas.clientHeight, 1)
    if (ratio > 0 && Math.abs(aspect - ratio) > 0.001) {
      aspect = ratio
      for (const lens of [camera, near]) {
        lens.aspect = aspect
        lens.updateProjectionMatrix()
      }
      resize()
    }
    adapt()
    camera.position.set(p.x, 27, p.y)
    camera.rotation.y = -pi / 2 - yaw
    tanks.forEach((update, i) => {
      update(s, me, i !== me)
      guns[i].g.visible = i === me
      const d = s.defenses[i]
      disks[i].visible = d.mine >= 0 && !d.spent
      if (disks[i].visible) {
        const pos = pad(i, d.mine)
        disks[i].position.set(pos.x, 2, pos.y)
      }
    })
    vaultViews.forEach((update) => update(s))
    while (bullets.length < s.shots.length) {
      const m = new T.Mesh(
        new T.SphereGeometry(3, 8, 6),
        new T.MeshBasicMaterial()
      )
      scene.add(m)
      bullets.push(m)
    }
    bullets.forEach((m, i) => {
      const shot = s.shots[i]
      m.visible = !!shot
      if (!shot) return
      m.position.set(shot.x, 27, shot.y)
      m.material.color.set(colors[shot.owner])
      m.scale.z = 2.7
      m.rotation.y = Math.atan2(shot.vx, shot.vy)
    })
    guns[me].g.position.z = Math.max(0, p.cool - 9) * 0.33
    guns[me].flare.visible = p.cool >= 13
    renderer.clear()
    renderer.render(scene, camera)
    renderer.clearDepth()
    renderer.render(arms, near)
  }
}

import {
  fresh,
  W,
  H,
  TICK,
  WIN,
  MAG,
  vaults,
  pads,
  pad,
  dist,
  clamp,
  type State,
  type Input,
} from "./arena"
import { cockpit } from "./cockpit"
import { renderer } from "./graphics"

const el = (id: string) => document.getElementById(id)!
const nameBox = el("name") as HTMLInputElement,
  codeBox = el("code") as HTMLInputElement
const canvas = document.querySelector("canvas")!,
  draw = renderer(canvas)
const guide = document.querySelector("dialog")!
const show = (id: string, yes: boolean) => {
  if (el(id).hidden === yes) el(id).hidden = !yes
}
function label(id: string, s: string) {
  if (el(id).textContent !== s) el(id).textContent = s
}
const disable = (id: string, value: boolean) => {
  ;(el(id) as HTMLButtonElement).disabled = value
}
let state = fresh(),
  me = -1,
  pick = -1,
  paused = false,
  bot = false,
  room = "",
  token = "",
  lag = 0
let ws: WebSocket | null = null,
  names = ["", ""],
  retry = 0,
  connected = false,
  frameTime = 0,
  previous: State | null = null
let retryTimer = 0
const keys = new Set<string>()
let trigger = false,
  burst = false,
  reload = false
let pointer = { x: W / 2, y: H / 2 }
const scope = el("cockpit") as HTMLCanvasElement
const mineBox = el("mine") as HTMLSelectElement
let mine = 1,
  first = localStorage.getItem("nova-view") !== "top",
  yaw = 0
let paint3D: ReturnType<typeof cockpit> | undefined
const active3D = () =>
  first && connected && !paused && ["count", "live"].includes(state.phase)
const prefs = el("settings") as HTMLDialogElement
const leaveDialog = el("confirmLeave") as HTMLDialogElement
const sensitivity = el("sensitivity") as HTMLInputElement
const minimap = el("mini") as HTMLInputElement
const shells = document.querySelectorAll("#shells i")
const menus = [guide, prefs, leaveDialog]
const modal = () => menus.some((d) => d.open)
const captured = () => document.pointerLockElement === scope
function syncCamera() {
  const active = active3D()
  if (!active && captured()) document.exitPointerLock()
  el("field").classList.toggle("first", active)
  document.body.classList.toggle("immersive", active)
  show("cockpit", active)
  show("visor", active)
  el("top").setAttribute("aria-pressed", String(!first))
  el("fps").setAttribute("aria-pressed", String(first))
  show("capture", active && !captured() && state.phase === "live")
  label("capture", "CLICK TO AIM   /   ← → TURN")
  label(
    "keys",
    first
      ? "WASD MOVE   /   F FIRE   /   SPACE DASH   /   V VIEW"
      : "WASD MOVE   /   CLICK FIRE   /   SPACE DASH   /   R RELOAD"
  )
  if (active) {
    const p = state.players[me]
    el("visor").classList.toggle("hit", !!p.flash)
    el("visor").classList.toggle("confirm", !!p.confirm)
    label(
      "nav",
      "CORE " +
        letter(state.choices[me]) +
        "  /  " +
        (state.defenses[me].spent ? "MINE SPENT" : "MINE ARMED")
    )
  }
}
function unavailable() {
  first = false
  disable("fps", true)
  show("cameraError", true)
  localStorage.removeItem("nova-view")
  syncCamera()
}
function prepare() {
  if (paint3D || !first) return
  try {
    paint3D = cockpit(scope)
  } catch (error) {
    console.warn(error)
    unavailable()
  }
}
function changeView(next: boolean) {
  if (next && first && !paint3D) prepare()
  if (next === first || (next && (el("fps") as HTMLButtonElement).disabled))
    return
  if (next) yaw = state.phase === "count" ? state.players[me].aim : aim()
  else if (state.players[me]) {
    const p = state.players[me]
    pointer = { x: p.x + 200 * Math.cos(yaw), y: p.y + 200 * Math.sin(yaw) }
  }
  clean()
  first = next
  localStorage.setItem("nova-view", first ? "first" : "top")
  if (first) prepare()
  syncCamera()
}
el("fps").onclick = () => changeView(true)
el("top").onclick = () => changeView(false)
scope.addEventListener("webglcontextlost", unavailable)
let enteringLock = false
scope.onpointerdown = (e) => {
  if (e.button !== 0 || !inPlay()) return
  if (!captured() && scope.requestPointerLock) {
    enteringLock = true
    try {
      scope
        .requestPointerLock()
        ?.catch(() => label("capture", "← → TURN   /   F FIRE"))
    } catch {
      label("capture", "← → TURN   /   F FIRE")
    }
    return
  }
  trigger = true
  transmit()
}
document.addEventListener("pointerlockchange", () => {
  if (captured() && (!inPlay() || !active3D())) document.exitPointerLock()
  clean()
  syncCamera()
})
document.addEventListener("mousemove", (e) => {
  if (!active3D() || !inPlay() || !captured()) return
  // Chromium may report the cursor warp into lock as the first mouse movement.
  if (enteringLock) {
    enteringLock = false
    return
  }
  yaw += (e.movementX * 0.0027 * sensitivity.valueAsNumber) / 100
})
const buttons = document.querySelectorAll<HTMLButtonElement>("[data-slot]")
const inPlay = () =>
  state.phase === "live" && !paused && connected && !modal() && !document.hidden
const color = (id: number) => (id ? "Blue" : "Orange")
const letter = (v: number) => "ABC"[v] || "?"
function send(data: unknown) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(data))
}
function clean() {
  keys.clear()
  trigger = burst = reload = false
}
function home(error = "") {
  clearTimeout(retryTimer)
  const old = ws
  ws = null
  old?.close()
  room = token = ""
  me = pick = -1
  retry = lag = 0
  connected = paused = bot = false
  state = fresh()
  previous = null
  clean()
  syncCamera()
  sessionStorage.removeItem("nova-seat")
  label("error", error)
  const retryJoin = !el("join").hidden && !!error
  label("net", "")
  show("net", false)
  document.body.classList.remove("game")
  show("home", true)
  for (const d of menus) d.close()
  showJoin(retryJoin)
  label("section", "Multiplayer")
  disable("joinNow", false)
  disable("openJoin", false)
  for (const id of [
    "hud",
    "plan",
    "bar",
    "overlay",
    "notice",
    "count",
    "leave",
  ])
    show(id, false)
  canvas.style.cursor = "default"
  disable("create", false)
  disable("practice", false)
}
function connect(kind: string) {
  if (ws && kind !== "resume") return
  const socket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/socket"
  )
  ws = socket
  const openTimeout = setTimeout(() => {
    if (socket.readyState === 0) socket.close()
  }, 9000)
  disable("joinNow", true)
  disable("openJoin", true)
  disable("create", true)
  disable("practice", true)
  label("error", "Connecting…")
  socket.onopen = () => {
    clearTimeout(openTimeout)
    send({
      kind,
      code: kind === "resume" ? room : codeBox.value.trim().toUpperCase(),
      name: nameBox.value,
      token,
    })
  }
  socket.onmessage = (event) => {
    if (ws !== socket) return
    const m = JSON.parse(event.data)
    if (m.error || m.end) {
      home(m.error || m.end)
      return
    }
    if (m.welcome) {
      room = m.welcome
      token = m.token
      me = m.seat
      connected = true
      retry = 0
      sessionStorage.setItem("nova-seat", JSON.stringify({ room, token }))
      localStorage.setItem("nova-name", nameBox.value)
      history.replaceState(null, "", location.pathname)
      document.body.classList.add("game")
      document.body.style.setProperty("--team", me ? "#55d2ff" : "#ff793c")
      show("home", false)
      showJoin(false)
      label("section", "Vaultbreak")
      nameBox.blur()
      codeBox.blur()
      for (const id of ["net", "hud", "leave"]) show(id, true)
      send({ kind: "ping", at: Date.now() })
    }
    if (m.pong) lag = Math.max(1, Date.now() - m.pong)
    if (m.state) {
      const next: State = m.state
      previous = state.phase === "live" && next.phase === "live" ? state : null
      if (next.phase !== state.phase || next.round !== state.round) {
        if (next.phase === "plan") {
          mine = 1
        }
        if (
          next.phase === "count" ||
          (next.phase === "live" && state.phase !== "count")
        )
          yaw = next.players[me].aim
        pick = -1
        clean()
      }
      if (m.away) clean()
      paused = !!m.away
      bot = m.bots
      names = m.names
      state = next
      frameTime = performance.now()
      if (state.phase === "plan" && state.ready[me]) {
        pick = state.choices[me]
        mine = state.defenses[me].mine
      }
      if (first && state.phase !== "waiting") prepare()
      update()
    }
  }
  socket.onclose = () => {
    clearTimeout(openTimeout)
    if (ws !== socket) return
    ws = null
    clean()
    connected = false
    if (!token || ++retry > 15) {
      home("Connection lost. Check the host address and try again.")
      return
    }
    update()
    retryTimer = window.setTimeout(
      () => connect("resume"),
      Math.min(2400, retry * 500)
    )
  }
}

function panel(tag: string, title: string, info: string, action = "") {
  show("overlay", true)
  label("eyebrow", tag)
  label("title", title)
  label("intro", info)
  el("title").classList.toggle("code", title === room)
  show("action", !!action)
  if (action && !el("action").dataset.copy) label("action", action)
}
function update() {
  const s = state,
    p = s.players[me],
    phase = s.phase
  if (!p) return
  syncCamera()

  el("timer").classList.toggle(
    "urgent",
    phase === "live" && s.time <= 10 * TICK
  )
  label("net", bot ? "PRACTICE" : room + " · " + (lag ? lag + " ms" : "LIVE"))
  for (const i of [0, 1]) {
    label("p" + i, (names[i] || "Waiting…") + (i === me ? " · YOU" : ""))
    el("hp" + i).style.width = s.players[i].hp + "%"
    label("score" + i, "◆".repeat(s.score[i]) + "◇".repeat(WIN - s.score[i]))
  }
  label("round", "Round " + s.round)
  const seconds = Math.ceil(s.time / TICK)
  label(
    "timer",
    phase === "live"
      ? Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
      : phase === "plan"
        ? "PLAN"
        : "VS"
  )
  const playing = phase === "live" && connected && !paused,
    planning = phase === "plan" && connected && !paused
  canvas.style.cursor = playing ? "crosshair" : planning ? "pointer" : "default"
  show("bar", playing)
  show("plan", planning)
  show("count", phase === "count" && !paused && connected)
  show("notice", playing && s.ttl > 0)
  if (s.ttl) label("notice", s.note)
  if (!connected)
    return panel(
      "Connection interrupted",
      "Reconnecting…",
      "Your seat is held for up to 45 seconds."
    )
  if (paused)
    return panel(
      "Match paused",
      "Waiting for rival",
      "They have 45 seconds to reconnect."
    )
  if (phase === "waiting")
    return panel(
      "Room code",
      room,
      "Send your friend this address and code. The round starts when both players lock in.",
      "Copy invite link"
    )
  if (phase === "over" || phase === "result") {
    const result =
      s.winner === -1 ? "Draw" : s.winner === me ? "You win" : "You lose"
    const detail =
      "Cores   ·   Orange " +
      letter(s.choices[0]) +
      "   /   Blue " +
      letter(s.choices[1])
    return panel(
      (phase === "over" ? "Match" : "Round") + "  /  " + s.reason,
      result,
      detail +
        (s.ready[me]
          ? "  ·  Waiting for rival…"
          : s.ready[1 - me]
            ? "  ·  Rival ready"
            : ""),
      s.ready[me] ? "" : phase === "over" ? "Rematch" : "Next round"
    )
  }
  show("overlay", false)
  if (planning) {
    label(
      "planTitle",
      color(me) +
        "  /  " +
        (s.ready[me] ? "Core locked in " + letter(pick) : "Hide your core")
    )
    label(
      "planHelp",
      s.ready[me]
        ? "Waiting for your opponent…"
        : "Choose a vault and a numbered mine pad."
    )
    buttons.forEach((b, i) => {
      b.classList.toggle("active", i === pick)
      b.disabled = s.ready[me]
      b.setAttribute("aria-pressed", String(i === pick))
    })
    mineBox.value = String(mine + 1)
    mineBox.disabled = s.ready[me]

    label("lock", s.ready[me] ? "Locked" : "Lock in")
    disable("lock", s.ready[me] || pick < 0)
  }
  if (phase === "count") label("count", String(seconds))
  if (playing) {
    shells.forEach((shell, i) => shell.classList.toggle("full", i < p.ammo))
    el("charge").style.width = 100 - (p.dash / 180) * 100 + "%"
    label(
      "ammo",
      p.hp + " HP   /   " + (p.reload ? "RELOAD" : p.ammo + " / " + MAG)
    )
    label(
      "dash",
      p.dash ? "Dash " + (p.dash / TICK).toFixed(1) + "s" : "Dash ready"
    )
    label(
      "mission",
      (me ? p.x < W / 2 : p.x > W / 2)
        ? "Vaults exposed"
        : "Cross midfield to breach"
    )
  }
}

function select(slot: number) {
  if (state.phase !== "plan" || state.ready[me] || paused) return
  pick = slot
  update()
}
buttons.forEach((b, i) => (b.onclick = () => select(i)))
mineBox.onchange = () => {
  mine = Number(mineBox.value) - 1
  mineBox.blur()
  update()
}
el("lock").onclick = () => send({ kind: "lock", slot: pick, mine })
function openDialog(d: HTMLDialogElement) {
  clean()
  transmit()
  if (captured()) document.exitPointerLock()
  d.showModal()
}
function showJoin(open: boolean) {
  if (!open && location.hash)
    history.replaceState(null, "", location.pathname + location.search)
  show("modes", !open)
  show("join", open)
  if (open) {
    codeBox.focus()
    codeBox.select()
  }
}
const modes = Array.from(
  document.querySelectorAll<HTMLButtonElement>("#modes button")
)
let selected = 0
function highlight(n: number) {
  selected = n
  modes.forEach((button, i) => button.classList.toggle("chosen", n === i))
}
modes.forEach((button, i) => {
  button.onpointerenter = () => highlight(i)
  button.onfocus = () => highlight(i)
})
el("openJoin").onclick = () => {
  label("error", "")
  showJoin(true)
}
el("back").onclick = () => {
  label("error", "")
  showJoin(false)
  el("openJoin").focus()
}
el("rules").onclick = () => openDialog(guide)
el("tune").onclick = () => openDialog(prefs)
el("done").onclick = () => prefs.close()
sensitivity.value = localStorage.getItem("nova-sensitivity") || "100"
minimap.checked = localStorage.getItem("nova-mini") !== "off"
function applyPrefs() {
  label("sensitivityValue", sensitivity.value + "%")
  canvas.classList.toggle("off", !minimap.checked)
}
applyPrefs()
sensitivity.oninput = () => {
  localStorage.setItem("nova-sensitivity", sensitivity.value)
  applyPrefs()
}
minimap.onchange = () => {
  localStorage.setItem("nova-mini", minimap.checked ? "on" : "off")
  applyPrefs()
}
show("expand", !!document.fullscreenEnabled)
el("expand").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    el("expand").title = "Fullscreen unavailable"
  }
}
document.addEventListener("visibilitychange", clean)
codeBox.addEventListener("paste", (e) => {
  const text = e.clipboardData?.getData("text")?.trim().toUpperCase()
  if (!text) return
  const m = text.match(/(?:^|#)([A-Z0-9]{6})$/)
  if (m) {
    e.preventDefault()
    codeBox.value = m[1]
  }
})
el("close").onclick = () => guide.close()
el("create").onclick = () => connect("host")
el("practice").onclick = () => connect("bot")
el("join").onsubmit = (e) => {
  e.preventDefault()
  if (codeBox.value.trim().length !== 6)
    return label("error", "Enter the six-character room code.")
  connect("join")
}
el("leave").onclick = () => {
  if (bot || state.phase === "waiting") {
    leave()
    return
  }
  openDialog(leaveDialog)
}
el("stay").onclick = () => leaveDialog.close()
el("quit").onclick = leave
function leave() {
  send({ kind: "leave" })
  home()
}
el("action").onclick = async () => {
  if (state.phase !== "waiting") {
    send({ kind: "again" })
    return
  }
  const url = location.origin + "/#" + room
  try {
    await navigator.clipboard.writeText(url)
    el("action").dataset.copy = "1"
    label("action", "Invite copied")
    setTimeout(() => {
      delete el("action").dataset.copy
      update()
    }, 1500)
  } catch {
    window.prompt("Copy this invite", url)
  }
}
function locate(e: PointerEvent) {
  const r = canvas.getBoundingClientRect()
  pointer = {
    x: ((e.clientX - r.left) * W) / r.width,
    y: ((e.clientY - r.top) * H) / r.height,
  }
}
canvas.onpointermove = locate
canvas.onpointerdown = (e) => {
  if (e.button !== 0) return
  locate(e)
  if (state.phase === "plan") {
    const slot = vaults.findIndex(
      (v, i) => Math.floor(i / 3) === me && dist(v, pointer) < 45
    )
    if (slot >= 0) select(slot % 3)
    else if (!state.ready[me] && !paused) {
      const index = pads.findIndex((_, i) => dist(pad(me, i), pointer) < 30)
      if (index >= 0) {
        mine = index
        update()
      }
    }
  } else if (inPlay()) {
    canvas.setPointerCapture(e.pointerId)
    trigger = true
    transmit()
  }
}
window.addEventListener("pointerup", () => {
  trigger = false
})
window.addEventListener("pointercancel", clean)
window.addEventListener("blur", clean)
window.addEventListener("keydown", (e) => {
  if (modal() || e.altKey || e.metaKey || e.ctrlKey) return
  if (me < 0) {
    if (e.key === "Escape") {
      showJoin(false)
      nameBox.blur()
      return
    }
    if (e.target === nameBox && e.key === "Enter") {
      nameBox.blur()
      return
    }
    if (e.target instanceof HTMLInputElement || !el("join").hidden) return
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault()
      highlight(
        (selected + (e.key === "ArrowDown" ? 1 : -1) + modes.length) %
          modes.length
      )
      modes[selected].focus()
    }
    if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement))
      modes[selected].click()
    return
  }
  if (e.target === mineBox) return
  if (state.phase === "plan" && !state.ready[me]) {
    if (/^[1-6]$/.test(e.key)) {
      mine = Number(e.key) - 1
      update()
    }
    if (
      e.key === "Enter" &&
      pick >= 0 &&
      !e.repeat &&
      !(e.target instanceof HTMLButtonElement)
    ) {
      e.preventDefault()
      el("lock").click()
      return
    }
  }
  if (e.code === "KeyV" && !e.repeat) {
    changeView(!first)
    return
  }
  if (state.phase === "plan" && ["KeyA", "KeyB", "KeyC"].includes(e.code))
    select(["KeyA", "KeyB", "KeyC"].indexOf(e.code))
  if (!inPlay()) return
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      e.code
    )
  )
    e.preventDefault()
  if (e.repeat) return
  turn()
  keys.add(e.code)
  if (e.code === "Space") burst = true
  if (e.code === "KeyR") reload = true
  if (e.code === "KeyF" || burst) transmit()
})
window.addEventListener("keyup", (e) => {
  turn()
  keys.delete(e.code)
})
function aim() {
  if (active3D()) return yaw
  const p = state.players[me]
  return p ? Math.atan2(pointer.y - p.y, pointer.x - p.x) : 0
}
function held(a: string, b: string) {
  return Number(keys.has(a) || keys.has(b))
}
let lastTurn = 0
function turn() {
  const now = performance.now()
  const dt = Math.min(120, now - lastTurn)
  lastTurn = now
  if (active3D() && inPlay())
    yaw +=
      (Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"))) *
      dt *
      0.0026
}
function transmit() {
  turn()
  if (!inPlay() || !ws || ws.bufferedAmount > 4096) return
  const input: Input = {
    x: held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft"),
    y: held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp"),
    aim: aim(),
    dash: burst,
    fire: trigger || keys.has("KeyF"),
    reload,
  }
  if (active3D()) {
    const side = Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
      forward = -input.y
    input.x = Math.cos(yaw) * forward - Math.sin(yaw) * side
    input.y = Math.sin(yaw) * forward + Math.cos(yaw) * side
  }
  send({ kind: "input", ...input })
  burst = reload = false
}
setInterval(transmit, 1000 / 30)
setInterval(() => {
  if (connected) send({ kind: "ping", at: Date.now() })
}, 3000)
let painted = -1000,
  lastMap = -1000
function render(now: number) {
  requestAnimationFrame(render)
  if (me < 0) return
  if (now - painted < (state.phase === "live" ? 10 : 38)) return

  turn()
  painted = now
  let view = state
  if (previous && state.phase === "live") {
    const u = clamp((now - frameTime) / 33, 0, 1)
    view = {
      ...state,
      players: state.players.map((p, i) => {
        const a = previous!.players[i]
        return { ...p, x: a.x + (p.x - a.x) * u, y: a.y + (p.y - a.y) * u }
      }),
      shots: state.shots.map((b) => ({
        ...b,
        x: b.x + (u - 1) * 2 * b.vx,
        y: b.y + (u - 1) * 2 * b.vy,
      })),
    }
  }
  if (view.phase === "plan" && me >= 0 && !state.ready[me]) {
    const defenses = view.defenses.slice()
    defenses[me] = {
      mine,
      spent: false,
    }
    view = { ...view, defenses }
  }
  if (active3D() && paint3D) {
    paint3D(view, me, yaw)
    if (!minimap.checked || now - lastMap < 65) return
    lastMap = now
  }
  draw(view, me, pick, inPlay() ? aim() : null, me < 0)
}
syncCamera()
nameBox.value = localStorage.getItem("nova-name") || ""
const invite = location.hash.slice(1).toUpperCase()
const stored = JSON.parse(sessionStorage.getItem("nova-seat") || "null")
show("net", false)
if (invite) {
  codeBox.value = invite.slice(0, 6)
  showJoin(true)
} else if (stored?.room && stored?.token) {
  room = stored.room
  token = stored.token
  connect("resume")
}
requestAnimationFrame(render)

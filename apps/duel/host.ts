// One process owns the rooms. Only listed public assets and /socket are exposed.
import type { ServerWebSocket } from "bun"
import { Match } from "./engine"
import { TICK, idle } from "./arena"

type Peer = ServerWebSocket<{
  code: string
  seat: number
  at: number
  quota: number
}>
type Room = {
  game: Match
  names: string[]
  keys: string[]
  peers: (Peer | null)[]
  bots: boolean
  expires: number
  last: number[]
}
const rooms = new Map<string, Room>()
const away = (room: Room) =>
  room.keys.some((key, i) => key && !room.peers[i] && !(room.bots && i === 1))
function send(ws: Peer, data: unknown) {
  ws.send(JSON.stringify(data))
}
function dismiss(code: string, why: string) {
  const r = rooms.get(code)
  if (!r) return
  rooms.delete(code)
  r.peers.forEach((ws) => {
    if (ws) {
      send(ws, { end: why })
      ws.close(1000)
    }
  })
}
function push(r: Room) {
  r.peers.forEach((ws, i) => {
    if (!ws || ws.getBufferedAmount() > 16384) return
    send(ws, {
      state: r.game.view(i),
      names: r.names,
      away: away(r),
      bots: r.bots,
    })
  })
}
function enter(
  ws: Peer,
  kind: string,
  code: string,
  name: string,
  token: string
) {
  let seat = 0
  if (kind === "host" || kind === "bot") {
    if (rooms.size >= 16)
      return send(ws, { error: "Room limit reached. Try again later." })
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    do {
      code = Array.from(
        crypto.getRandomValues(new Uint8Array(6)),
        (v) => chars[v % 32]
      ).join("")
    } while (rooms.has(code))
    const bots = kind === "bot"
    rooms.set(code, {
      game: new Match(),
      names: ["", bots ? "Vector" : ""],
      peers: [null, null],
      keys: ["", bots ? "CPU" : ""],
      bots,
      expires: 0,
      last: [0, 0],
    })
  } else if (kind === "join" || kind === "resume") {
    const room = rooms.get(code)
    if (!room)
      return send(ws, {
        error: "Room not found. Check the code or create a new one.",
      })
    if (kind === "resume") {
      seat = token ? room.keys.indexOf(token) : -1
      if (seat < 0 || room.peers[seat] || (room.bots && seat === 1))
        return send(ws, { error: "Seat unavailable. Try joining again." })
    } else {
      if (room.keys[1] || room.bots)
        return send(ws, { error: "That room already has two players." })
      seat = 1
    }
  } else return
  const room = rooms.get(code)!
  ws.data.code = code
  ws.data.seat = seat
  room.peers[seat] = ws
  if (kind !== "resume")
    room.names[seat] =
      name
        .trim()
        .replace(/[^a-zA-Z0-9 _-]/g, "")
        .slice(0, 14)
        .trim() || (seat ? "Blue" : "Orange")
  room.keys[seat] = crypto.randomUUID()
  if (!away(room)) room.expires = 0
  if (room.keys.every(Boolean) && room.game.s.phase === "waiting")
    room.game.begin()
  send(ws, { welcome: code, seat, token: room.keys[seat] })
  push(room)
}

const source = import.meta.dir
const build = await Bun.build({
  entrypoints: [source + "/client.ts"],
  target: "browser",
  minify: true,
})
if (!build.success) throw new Error(build.logs.join("\n"))
const assets = new Map([
  ["/", [await Bun.file(source + "/index.html").text(), "text/html"]],
  ["/ui.css", [await Bun.file(source + "/ui.css").text(), "text/css"]],
  ["/client.js", [await build.outputs[0].text(), "application/javascript"]],
])
const server = Bun.serve<Peer["data"]>({
  hostname: "127.0.0.1",
  port: Number(Bun.env.NOVA_PORT || 4317),
  fetch(req, server) {
    const url = new URL(req.url)
    if (req.method !== "GET") return new Response(null, { status: 405 })
    if (url.pathname === "/socket") {
      const origin = req.headers.get("origin")
      if (
        !origin ||
        !URL.canParse(origin) ||
        new URL(origin).host !== req.headers.get("host")
      )
        return new Response(null, { status: 403 })
      if (server.pendingWebSockets >= 64)
        return new Response(null, { status: 503 })
      if (
        server.upgrade(req, {
          data: { code: "", seat: -1, at: Date.now(), quota: 0 },
        })
      )
        return
      return new Response(null, { status: 400 })
    }
    if (url.pathname === "/hangar.webp" || url.pathname === "/anton.woff2") {
      return new Response(Bun.file(source + "/assets" + url.pathname), {
        headers: {
          "Cache-Control": "public, max-age=86400",
          "X-Content-Type-Options": "nosniff",
        },
      })
    }
    const file = assets.get(url.pathname)
    if (!file) return new Response(null, { status: 404 })
    return new Response(file[0], {
      headers: {
        "Content-Type": file[1] + "; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'",
      },
    })
  },
  websocket: {
    idleTimeout: 40,
    maxPayloadLength: 1024,
    perMessageDeflate: false,
    open(ws) {
      setTimeout(() => {
        if (!ws.data.code && ws.readyState === 1) ws.close(1008)
      }, 12000)
    },
    message(ws, raw) {
      if (typeof raw !== "string") return
      const d = ws.data,
        now = Date.now()
      if (now - d.at >= 1000) {
        d.at = now
        d.quota = 0
      }
      if (++d.quota > 145) {
        ws.close(1008)
        return
      }
      let m
      try {
        m = JSON.parse(raw)
      } catch {
        return
      }
      if (!m || typeof m !== "object") return
      if (!d.code)
        return enter(
          ws,
          m.kind,
          String(m.code || "").toUpperCase(),
          String(m.name || ""),
          String(m.token || "")
        )
      const room = rooms.get(d.code)
      if (!room || room.peers[d.seat] !== ws) return
      if (m.kind === "leave") return dismiss(d.code, "Room closed by a player.")
      if (m.kind === "ping") return send(ws, { pong: m.at })
      if (away(room)) return
      if (m.kind === "input") {
        room.last[d.seat] = now
        room.game.input(d.seat, m)
      } else if (m.kind === "lock") {
        room.game.lock(d.seat, m.slot, m.mine)
        push(room)
      } else if (m.kind === "again") {
        room.game.again(d.seat)
        if (room.bots) room.game.again(1)
        push(room)
      }
    },
    close(ws) {
      const { code, seat } = ws.data
      const r = rooms.get(code)
      if (!r || r.peers[seat] !== ws) return
      r.peers[seat] = null
      r.expires = Date.now() + 45000
      r.game.inputs = [idle(), idle()]
      r.game.pendingFire = [false, false]
      push(r)
    },
  },
})

// Fixed simulation cadence, bounded catch-up and 30 Hz snapshots.
let last = performance.now(),
  debt = 0,
  frame = 0
setInterval(() => {
  const now = performance.now()
  debt += Math.min(100, now - last)
  last = now
  while (debt >= 1000 / TICK) {
    debt -= 1000 / TICK
    frame++
    for (const [code, r] of rooms) {
      if (r.expires && Date.now() >= r.expires) {
        dismiss(code, "Reconnect window expired.")
        continue
      }
      if (away(r)) continue
      const before = r.game.s.phase
      if (r.bots) r.game.bot()
      if (before === "live" || before === "count") {
        for (let i = 0; i < (r.bots ? 1 : 2); i++)
          if (Date.now() - r.last[i] > 450) {
            r.game.inputs[i] = idle()
            r.game.pendingFire[i] = false
          }
        r.game.tick()
      }
      if (
        before !== r.game.s.phase ||
        frame % (before === "live" || before === "count" ? 2 : 60) === 0
      )
        push(r)
    }
  }
}, 8)
const origin = "http://127.0.0.1:" + server.port
console.log("NOVA  /  VAULTBREAK    " + origin)
if (Bun.argv.includes("--share")) {
  const binary = Bun.which("cloudflared")
  if (!binary) {
    console.log(
      "Local only. To share, run in another terminal: brew install cloudflared && cloudflared tunnel --url " +
        origin
    )
  } else {
    console.log(
      "Open the temporary https://…trycloudflare.com address below on both laptops. Ctrl+C stops hosting."
    )
    const tunnel = Bun.spawn([binary, "tunnel", "--url", origin], {
      stdout: "inherit",
      stderr: "inherit",
    })
    const stop = () => {
      tunnel.kill()
      server.stop(true)
      process.exit(0)
    }
    process.once("SIGINT", stop)
    process.once("SIGTERM", stop)
    tunnel.exited.then(() =>
      console.log("Tunnel stopped. The game is now local only.")
    )
  }
}

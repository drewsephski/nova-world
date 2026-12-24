// Shared court geometry, in arena units. Collision and drawing use the same map.
export const W = 1200,
  H = 680,
  R = 22,
  MAG = 6,
  TICK = 60,
  WIN = 3,
  SECONDS = 75
export type Point = { x: number; y: number }
export type Box = Point & { w: number; h: number }
export const walls: Box[] = [
  { x: 280, y: 173, w: 70, h: 144 },
  { x: 280, y: 507, w: 70, h: 144 },
  { x: 441, y: 340, w: 100, h: 66 },
  { x: 600, y: 145, w: 152, h: 54 },
  { x: 600, y: 535, w: 152, h: 54 },
  { x: 759, y: 340, w: 100, h: 66 },
  { x: 920, y: 173, w: 70, h: 144 },
  { x: 920, y: 507, w: 70, h: 144 },
]
export const vaults = [74, W - 74].flatMap((x) =>
  [108, 340, 572].map((y) => ({ x, y }))
)
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n))
export function touches(p: Point, b: Box, r: number) {
  return (
    Math.hypot(
      Math.max(0, Math.abs(p.x - b.x) - b.w / 2),
      Math.max(0, Math.abs(p.y - b.y) - b.h / 2)
    ) < r
  )
}
export type Input = {
  x: number
  y: number
  aim: number
  fire: boolean
  dash: boolean
  reload: boolean
}
export function idle(): Input {
  return { x: 0, y: 0, aim: 0, fire: false, dash: false, reload: false }
}
export function spawn(id: number) {
  return {
    x: id ? W - 166 : 166,
    y: H / 2,
    aim: id ? Math.PI : 0,
    body: id ? Math.PI : 0,
    hp: 100,
    ammo: MAG,
    cool: 0,
    reload: 0,
    dash: 0,
    flash: 0,
  }
}
export type Player = ReturnType<typeof spawn>
export type Shot = Point & {
  id: number
  owner: number
  vx: number
  vy: number
  armed: boolean
}
export type Phase = "waiting" | "plan" | "count" | "live" | "result" | "over"
// Positions are mirrored across midfield. Keep the trigger area clear of cover.
export const pads = [
  { x: 190, y: 112 },
  { x: 286, y: 340 },
  { x: 190, y: 568 },
  { x: 448, y: 162 },
  { x: 503, y: 258 },
  { x: 448, y: 518 },
]
export function pad(owner: number, index: number) {
  const { x, y } = pads[index]
  return { x: owner ? W - x : x, y }
}
export type Defense = {
  mine: number
  spent: boolean
  shield: number
  armor: number
}
export const concealed = (): Defense => ({
  mine: -1,
  spent: false,
  shield: -1,
  armor: 0,
})
export type State = {
  defenses: Defense[]
  phase: Phase
  time: number
  round: number
  score: number[]
  ready: boolean[]
  players: Player[]
  shots: Shot[]
  seals: number[]
  choices: number[]
  winner: number
  reason: string
  note: string
  ttl: number
}
export function fresh(): State {
  return {
    phase: "waiting",
    time: 0,
    round: 1,
    score: [0, 0],
    ready: [false, false],
    players: [spawn(0), spawn(1)],
    shots: [],
    seals: [3, 3, 3, 3, 3, 3],
    choices: [-1, -1],
    defenses: [concealed(), concealed()],
    winner: -1,
    reason: "",
    note: "",
    ttl: 0,
  }
}
export function blocked(p: Point, s: State, other: Point) {
  return (
    p.x < R + 9 ||
    p.x > W - R - 9 ||
    p.y < R + 9 ||
    p.y > H - R - 9 ||
    dist(p, other) < R * 2 ||
    walls.some((b) => touches(p, b, R)) ||
    vaults.some((v, i) => s.seals[i] > 0 && dist(p, v) < R + 30)
  )
}

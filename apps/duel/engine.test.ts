import { expect, test } from "bun:test"
import { Match } from "./engine"
import { TICK, idle, MAG } from "./arena"

function advance(g: Match, n: number) {
  for (let i = 0; i < n; i++) g.tick()
}
function start(g = new Match()) {
  if (g.s.phase === "waiting") g.begin()
  g.lock(0, 2)
  g.lock(1, 0, 1, 1)
  advance(g, 3 * TICK)
  expect(g.s.phase).toBe("live")
  return g
}
function attack(g: Match, x: number, y: number, frames = 42) {
  Object.assign(g.s.players[0], { x, y })
  g.input(0, { ...idle(), fire: true })
  advance(g, frames)
}

test("only your own core is visible, and a lock cannot change", () => {
  const g = new Match()
  g.begin()
  g.lock(1, 3)
  g.lock(1, 0.5)
  expect(g.s.ready[1]).toBe(false)
  g.lock(1, 0, 1, 1)
  g.lock(1, 1)
  expect(g.view(0).choices).toEqual([-1, -1])
  g.lock(0, 2)
  expect(g.view(1).choices).toEqual([-1, 0])
  advance(g, 3 * TICK)
  expect(g.view(0).choices).toEqual([2, -1])
  expect(g.view(1).choices).toEqual([-1, 0])
})
test("cover stops fire and dash, even with oversized movement commands", () => {
  const g = start()
  g.input(0, { ...idle(), x: 99999 })
  g.tick()
  expect(g.s.players[0].x).toBeCloseTo(169.75)
  g.s.players[0].x = 350
  g.input(0, { ...idle(), x: 1, dash: true, fire: true })
  advance(g, 92)
  expect(g.s.players[0].x).toBeLessThanOrEqual(369)
  expect(g.s.players[1].hp).toBe(100)
  expect(g.s.players[0].reload).toBeGreaterThan(0)
  g.input(0, idle())
  advance(g, 80)
  expect(g.s.players[0].ammo).toBe(MAG)
})
test("a quick tap between ticks fires once", () => {
  const g = start()
  g.input(0, { ...idle(), fire: true })
  g.input(0, idle())
  advance(g, 26)
  expect(g.s.players[0].ammo).toBe(MAG - 1)
})
test("a shot fired before crossing midfield cannot damage a vault", () => {
  const g = start()
  const p = g.s.players[0]
  Object.assign(p, { x: 580, y: 60 })
  g.input(0, { ...idle(), fire: true, x: 1, aim: Math.atan2(48, 546) })
  g.tick()
  g.input(0, { ...idle(), x: 1 })
  advance(g, 48)
  expect(p.x).toBeGreaterThan(600)
  expect(g.s.seals[3]).toBe(3)
  expect(g.s.note).toContain("midfield")
})
test("breaking a decoy costs the attacker 30 HP", () => {
  const g = start()
  attack(g, 1000, 572)
  expect(g.s.seals[5]).toBe(0)
  expect(g.s.players[0].hp).toBe(70)
  expect(g.s.phase).toBe("live")
})
test("three consecutive breaches win the match, then both must agree to reset", () => {
  const g = new Match()
  for (let n = 1; n <= 3; n++) {
    start(g)
    attack(g, 1000, 108)
    expect(g.s.reason).toBe("Core breached")
    expect(g.s.score).toEqual([n, 0])
    expect(g.view(0).choices).toEqual([2, 0])
    g.again(0)
    expect(g.s.phase).toBe(n < 3 ? "result" : "over")
    g.again(1)
    expect(g.s.phase).toBe("plan")
  }
  expect(g.s.round).toBe(1)
  expect(g.s.score).toEqual([0, 0])
  expect(g.s.choices).toEqual([-1, -1])
})
test("five hits disable a rover", () => {
  const g = start()
  attack(g, 850, 340, 80)
  expect(g.s.reason).toBe("Rover disabled")
  expect(g.s.winner).toBe(0)
})
test("timeout awards higher hull, or no point on equal hull", () => {
  for (const hp of [80, 100]) {
    const g = start()
    g.s.time = 1
    g.s.players[0].hp = hp
    g.tick()
    expect(g.s.score).toEqual([0, hp === 80 ? 1 : 0])
  }
})
test("practice opponent reaches and disables a stationary player", () => {
  const g = start()
  for (let i = 0; i < TICK * 60 && g.s.phase === "live"; i++) {
    g.bot()
    g.tick()
  }
  expect(g.s.winner).toBe(1)
})

test("invalid deployments do not lock, and unused gear stays secret", () => {
  const g = new Match()
  g.begin()
  for (const [m, shield] of [
    [-1, 0],
    [6, 0],
    [1.1, 2],
    [2, 3],
    [2, -1],
    [NaN, 2],
  ])
    g.lock(0, 1, m, shield)
  expect(g.s.ready[0]).toBe(false)
  g.lock(0, 1, 5, 0)
  g.lock(0, 1, 1, 1)
  expect(g.view(0).defenses[0].mine).toBe(5)
  expect(g.view(1).defenses[0]).toEqual({
    mine: -1,
    shield: -1,
    spent: false,
    armor: 0,
  })
  g.lock(1, 2, 2, 0)
  advance(g, 3 * TICK)
  expect(g.view(0).defenses[1].shield).toBe(-1)
  expect(g.view(1).defenses[0].mine).toBe(-1)
})
test("shields absorb two armed shots before vault damage, revealing only shield placement", () => {
  const g = new Match()
  g.begin()
  g.lock(0, 2, 1, 1)
  g.lock(1, 0, 3, 0)
  advance(g, 3 * TICK)
  attack(g, 1000, 108, 12)
  expect(g.view(0).defenses[1]).toEqual({
    mine: -1,
    shield: 0,
    armor: 1,
    spent: false,
  })
  expect(g.view(0).choices[1]).toBe(-1)
  advance(g, 15)
  expect(g.s.defenses[1].armor).toBe(0)
  expect(g.s.seals[3]).toBe(3)
  advance(g, 47)
  expect(g.s.reason).toBe("Core breached")
  expect(g.view(0).defenses[1].mine).toBe(3)
  g.again(0)
  g.again(1)
  expect(g.s.defenses[1].mine).toBe(-1)
})
test("a dash across a mine triggers once even if the dash ends outside its radius", () => {
  const g = start(),
    p = g.s.players[0]
  Object.assign(p, { x: 850, y: 340 })
  g.input(0, { ...idle(), x: 1, dash: true })
  g.tick()
  expect(p.x).toBeGreaterThan(956)
  expect(p.hp).toBe(65)
  expect(g.view(0).defenses[1]).toEqual({
    mine: 1,
    spent: true,
    armor: 0,
    shield: -1,
  })
  g.input(0, { ...idle(), x: -1 })
  advance(g, 25)
  expect(p.hp).toBe(65)
})
test("a lethal mine ends the round and awards the defender", () => {
  const g = start()
  Object.assign(g.s.players[0], { x: 915, y: 340, hp: 35 })
  g.tick()
  expect(g.s.winner).toBe(1)
  expect(g.s.phase).toBe("result")
})

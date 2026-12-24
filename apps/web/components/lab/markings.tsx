import { useEffect, useMemo } from "react"
import { CanvasTexture, SRGBColorSpace, type Vector3Tuple } from "three"

// Only mounted inside Canvas. Text and painted lines are local, with no font or image requests.
function surface(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas 2D unavailable")
  draw(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export function Label({
  text,
  position,
  rotation = [0, 0, 0],
  width,
  ink = "#ffffff",
}: {
  text: string
  position: Vector3Tuple
  rotation?: Vector3Tuple
  width: number
  ink?: string
}) {
  const map = useMemo(
    () =>
      surface(512, 128, (ctx) => {
        ctx.font = "900 125px Arial, sans-serif"
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillStyle = ink
        ctx.fillText(text, 256, 70, 500)
      }),
    [text, ink]
  )
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, width / 4]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} />
    </mesh>
  )
}

function deck(ctx: CanvasRenderingContext2D) {
  // Paint in metres. The grid and the world share a centre and a 1 m pitch.
  ctx.translate(1024, 1024)
  ctx.scale(102.4, 102.4)
  ctx.fillStyle = "#aab2ba"
  ctx.fillRect(-10, -10, 20, 20)
  for (let i = -10; i <= 10; i++) {
    ctx.fillStyle = i % 4 === 0 ? "#949ba0" : "#aab1b6"
    ctx.fillRect(i - 0.005, -10, 0.01, 20)
    ctx.fillRect(-10, i - 0.005, 20, 0.01)
    for (let j = -9; j <= 9; j++) {
      ctx.fillStyle = "#8e979e"
      ctx.fillRect(i - 0.06, j - 0.007, 0.12, 0.014)
      ctx.fillRect(i - 0.007, j - 0.06, 0.014, 0.12)
    }
  }

  // Test cell, clearance corners and perimeter route.
  ctx.strokeStyle = "#eaedf0"
  ctx.lineWidth = 0.042
  ctx.strokeRect(-3, -3, 6, 6)
  ctx.strokeStyle = "#ff761b"
  ctx.lineWidth = 0.08
  ctx.strokeRect(-5.5, -5.5, 11, 11)
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    const edge = ctx.createLinearGradient(0, -8, 0, -6.4)
    edge.addColorStop(0, "rgba(20,29,38,0.65)")
    edge.addColorStop(0.32, "rgba(20,29,38,0.13)")
    edge.addColorStop(1, "rgba(20,29,38,0)")
    ctx.fillStyle = edge
    ctx.fillRect(-8, -8, 16, 1.6)
    ctx.fillStyle = "#f5f6f8"
    ctx.fillRect(-1.53, -1.53, 0.58, 0.068)
    ctx.fillRect(-1.53, -1.53, 0.068, 0.58)
    for (let tick = -10; tick <= 10; tick++) {
      ctx.fillStyle = "#777f85"
      ctx.fillRect(
        tick * 0.25 - 0.01,
        -2.94,
        0.02,
        tick % 4 === 0 ? 0.15 : 0.065
      )
    }
    ctx.fillStyle = "#ffffff"
    if (i % 2 === 1)
      for (let j = 0; j < 3; j++) {
        ctx.save()
        ctx.translate(-2.97 + j * 0.18, -3.64)
        ctx.transform(1, 0, -0.4, 1, 0, 0)
        ctx.fillRect(0, 0, 0.11, 0.39)
        ctx.restore()
      }
    ctx.fillStyle = "#6b747b"
    ctx.font = "bold 0.44px Arial"
    if (i % 2 === 1) ctx.fillText("NOVA", -2.36, -3.26)
    ctx.fillStyle = "#ffffff"
    ctx.font = "bold 0.56px Arial"
    if (i % 2 === 0) ctx.fillText("01", 2.27, -3.26)
    ctx.fillStyle = "#737c84"
    ctx.fillRect(-7.8, -7.8, 15.6, 0.5)
    for (let j = -24; j <= 24; j++) ctx.fillRect(j * 0.3, -5.97, 0.16, 0.036)
  }
}

export function Floor() {
  const map = useMemo(() => surface(2048, 2048, deck), [])
  useEffect(() => () => map.dispose(), [map])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial map={map} roughness={0.82} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.018}>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color="#aab2ba" />
      </mesh>
    </group>
  )
}

import { Assembly, type Parts } from "../lab/parts"

const axle: [number, number, number] = [0, 0, Math.PI / 2]

function tire(parts: Parts) {
  parts.disc([0, 0, 0], 0.267, 0.18, "#15181d", axle, 64)
  parts.disc([0, 0, 0], 0.249, 0.196, "#25272b", axle, 64)
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18
    parts.box(
      [0, 0.268 * Math.cos(a), 0.268 * Math.sin(a)],
      [0.183, 0.024, 0.033],
      "#24262a",
      0,
      [a, 0, 0]
    )
  }
}

function hub(parts: Parts) {
  parts.disc([0.099, 0, 0], 0.194, 0.014, "#0d1015", axle)
  parts.disc([0.109, 0, 0], 0.173, 0.018, "#a2a7af", axle)
  parts.disc([0.118, 0, 0], 0.157, 0.014, "#404650", axle)
  parts.disc([0.126, 0, 0], 0.105, 0.02, "#161b21", axle)
  parts.disc([0.139, 0, 0], 0.068, 0.022, "#ff6716", axle)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    parts.disc(
      [0.128, 0.13 * Math.cos(a), 0.13 * Math.sin(a)],
      0.013,
      0.017,
      "#c4c7c9",
      axle,
      6
    )
  }
}

export function Wheel({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation-y={position[0] < 0 ? Math.PI : 0}>
      <Assembly build={tire} roughness={0.91} metalness={0} />
      <Assembly build={hub} roughness={0.32} metalness={0.68} />
    </group>
  )
}

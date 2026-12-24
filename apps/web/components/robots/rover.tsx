import { Shadow } from "@react-three/drei"
import { Assembly, type Parts } from "../lab/parts"
import { Label } from "../lab/markings"
import { Wheel } from "./wheel"

const orange = "#ff650d",
  dark = "#171b22",
  graphite = "#363b42",
  alloy = "#aeb3ba"

function body(p: Parts) {
  p.box([0, 0.265, 0], [1.24, 0.25, 1.76], dark, 0.075)
  p.box([0, 0.415, 0], [1.31, 0.18, 1.84], graphite, 0.068)
  p.box([0, 0.512, 0], [1.29, 0.105, 1.81], dark, 0.028)
  p.box([0, 0.65, 0], [1.38, 0.195, 1.86], orange, 0.068)
  p.box([0, 0.771, 0], [1.17, 0.063, 1.48], dark, 0.025)
  p.box([0, 0.803, 0], [1.09, 0.065, 1.4], orange, 0.03)

  // Front bumper, recessed optical bar and rear service panel.
  p.box([0, 0.37, 0.9], [1.25, 0.14, 0.1], dark, 0.045)
  p.box([0, 0.635, 0.927], [1.134, 0.122, 0.055], dark, 0.022)
  p.box([0, 0.628, -0.925], [1.13, 0.12, 0.05], graphite, 0.018)
  for (let i = -4; i <= 4; i++)
    p.box([i * 0.046, 0.379, 0.95], [0.018, 0.077, 0.009], "#08090b")
  for (const side of [-1, 1]) {
    p.box([side * 0.46, 0.335, 0.95], [0.148, 0.048, 0.023], alloy, 0.009)
    p.box([side * 0.648, 0.407, 0], [0.078, 0.32, 0.46], dark, 0.025)
    for (let i = -2; i <= 2; i++)
      p.box([side * 0.69, 0.415, i * 0.062], [0.012, 0.18, 0.028], graphite)
    p.box([side * 0.44, 0.85, 0], [0.058, 0.04, 1.13], graphite, 0.016)
    for (const z of [-0.48, 0.48])
      p.disc([side * 0.44, 0.875, z], 0.016, 0.015, alloy, undefined, 6)
    for (const z of [-0.56, 0.56]) {
      p.box([side * 0.733, 0.595, z], [0.226, 0.053, 0.606], dark, 0.023)
      p.box([side * 0.733, 0.624, z], [0.212, 0.035, 0.57], orange, 0.014)
    }
    p.disc([side * 0.102, 0.635, 0.96], 0.046, 0.022, alloy, [
      Math.PI / 2,
      0,
      0,
    ])
    p.disc([side * 0.102, 0.635, 0.974], 0.035, 0.018, "#102338", [
      Math.PI / 2,
      0,
      0,
    ])
  }
  // Sensor stack, cooling slots and emergency stop.
  p.disc([0, 0.85, -0.32], 0.234, 0.055, graphite)
  p.disc([0, 0.902, -0.32], 0.176, 0.06, alloy)
  p.disc([0, 0.968, -0.32], 0.165, 0.085, "#07131d")
  p.disc([0, 1.025, -0.32], 0.176, 0.043, graphite)
  p.disc([0, 1.052, -0.32], 0.135, 0.02, dark)
  p.disc([0.31, 0.858, -0.52], 0.068, 0.042, "#ffcf0a")
  p.disc([0.31, 0.9, -0.52], 0.047, 0.055, "#ce2714")
  for (let i = 0; i < 5; i++)
    p.box([0, 0.838, 0.468 + i * 0.038], [0.5, 0.011, 0.017], dark)
}

export function Rover() {
  return (
    <group name="NOVA-01">
      <Shadow
        position-y={0.008}
        scale={[2.85, 3.25, 1]}
        colorStop={0.34}
        opacity={0.64}
        raycast={() => null}
      />
      <Assembly build={body} roughness={0.36} />
      <Label
        text="NOVA"
        position={[0, 0.839, 0.21]}
        rotation={[-Math.PI / 2, 0, 0]}
        width={0.6}
        ink="#171a20"
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Label
            text="R-01"
            position={[side * 0.692, 0.651, 0]}
            rotation={[0, (side * Math.PI) / 2, 0]}
            width={0.32}
            ink="#171a20"
          />
          {[-0.56, 0.56].map((z) => (
            <group key={z}>
              <Wheel position={[side * 0.75, 0.28, z]} />
              <Shadow
                position={[side * 0.75, 0.009, z]}
                scale={[0.51, 0.65, 1]}
                opacity={0.88}
                colorStop={0.17}
                raycast={() => null}
              />
            </group>
          ))}
          <mesh position={[side * 0.392, 0.635, 0.958]}>
            <boxGeometry args={[0.225, 0.049, 0.012]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#b5eeff"
              emissiveIntensity={2}
            />
          </mesh>
          <mesh position={[side * 0.406, 0.635, -0.954]}>
            <boxGeometry args={[0.212, 0.043, 0.012]} />
            <meshBasicMaterial color="#ff3521" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

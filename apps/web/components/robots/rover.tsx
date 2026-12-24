import { Wheel } from "./wheel"

export function Rover() {
  return (
    <group>
      {/* Chassis */}
      <mesh position={[0, 0.46, 0]}>
        <boxGeometry args={[1.3, 0.4, 1.8]} />

        <meshStandardMaterial
          color="#f97316"
          roughness={0.4}
          metalness={0.1}
        />
      </mesh>

      {/* Wheels */}
      <Wheel position={[-0.74, 0.28, 0.56]} />
      <Wheel position={[0.74, 0.28, 0.56]} />
      <Wheel position={[-0.74, 0.28, -0.56]} />
      <Wheel position={[0.74, 0.28, -0.56]} />
    </group>
  )
}
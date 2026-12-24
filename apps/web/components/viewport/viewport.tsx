"use client"

import { Canvas } from "@react-three/fiber"

export function Viewport() {
  return (
    <Canvas
      camera={{
        position: [5, 5, 5],
        fov: 45,
        near: 0.1,
        far: 1000,
      }}
    >
      <color attach="background" args={["#18181b"]} />

      <ambientLight intensity={0.5} />

      <directionalLight position={[5, 10, 5]} intensity={2} />

      <mesh>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#f97316" />
      </mesh>
    </Canvas>
  )
}
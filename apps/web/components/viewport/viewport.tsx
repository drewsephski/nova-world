"use client"

import { Canvas } from "@react-three/fiber"
import { Rover } from "@/components/robots/rover"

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

      <axesHelper args={[5]} />
      <gridHelper args={[20, 20]} />

      <ambientLight intensity={0.5} />

      <directionalLight
        position={[5, 10, 5]}
        intensity={2}
      />

      <Rover />
    </Canvas>
  )
}
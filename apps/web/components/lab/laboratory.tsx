import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import {
  BakeShadows,
  Shadow,
  Environment,
  Lightformer,
} from "@react-three/drei"
import type { Group, Vector3Tuple } from "three"
import { Floor, Label } from "./markings"
import { Assembly, type Parts } from "./parts"

const slate = "#414852",
  ink = "#21262c",
  silver = "#c2c7cc",
  amber = "#ff7617"

function walls(p: Parts) {
  p.box([0, 2, -0.12], [16, 4, 0.24], slate)
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 1.6
    p.box(
      [x, 1.92, 0.04],
      [1.58, 3.7, 0.09],
      i % 3 === 0 ? "#c9ccd0" : "#d4d8dc"
    )
    p.box([x, 0.45, 0.1], [1.58, 0.58, 0.06], "#929aa2")
    p.box([x, 2.7, 0.1], [1.58, 0.012, 0.02], silver)
  }
  p.box([0, 0.11, 0.11], [16, 0.22, 0.22], slate)
  p.box([0, 3.44, 0.16], [16, 0.26, 0.24], slate)
  p.box([0, 3.94, 0.09], [16, 0.24, 0.29], ink)
  for (const side of [-1, 1]) {
    p.box([side * 5.7, 1.89, 0.18], [0.45, 3.78, 0.28], slate)
    p.box([side * 5.7, 0.53, 0.35], [0.52, 1.05, 0.23], ink)
    p.box([side * 5.7, 0.92, 0.47], [0.49, 0.11, 0.025], amber)
  }
  // Ribbed access hatch.
  p.box([0, 1.5, 0.19], [3.9, 3, 0.29], ink)
  for (let j = 0; j < 13; j++)
    p.box([0, 0.115 + j * 0.21, 0.34], [3.42, 0.201, 0.052], slate)
  p.box([0, 0.075, 0.38], [3.42, 0.15, 0.049], ink)
  for (const side of [-1, 1]) {
    p.box([side * 1.825, 1.37, 0.36], [0.036, 2.74, 0.02], amber)
    p.disc([side * 2.04, 0.42, 0.71], 0.088, 0.84, amber)
    p.disc([side * 2.04, 0.08, 0.71], 0.136, 0.16, ink)
    for (const y of [0.56, 0.72, 0.83])
      p.disc([side * 2.04, y, 0.71], 0.09, 0.06, ink)
  }
}

// Hide only walls between the camera and the workcell when orbiting outside.
function Wall({ index }: { index: number }) {
  const group = useRef<Group>(null)
  const angle = (index * Math.PI) / 2
  useFrame(({ camera }) => {
    if (group.current)
      group.current.visible =
        camera.position.x * Math.sin(angle) +
          camera.position.z * Math.cos(angle) >
        -7.5
  })
  return (
    <group ref={group} rotation-y={angle}>
      <group position-z={-8}>
        <Assembly build={walls} />
        <Label
          text="NOVA"
          position={[-3.73, 1.93, 0.1]}
          width={2.4}
          ink="#343a43"
        />
        <Label
          text={"BAY 0" + (index + 1)}
          position={[3.7, 1.96, 0.1]}
          width={2.22}
          ink="#5f6871"
        />
        {[-4, 0, 4].map((x) => (
          <mesh key={x} position={[x, 3.45, 0.3]}>
            <boxGeometry args={[3.35, 0.103, 0.05]} />
            <meshBasicMaterial color="#f7ffff" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function container(p: Parts) {
  p.box([0, 0.385, 0], [1.12, 0.69, 0.9], "#86909b", 0.055)
  p.box([0, 0.67, 0], [1.14, 0.044, 0.92], ink)
  p.box([0, 0.764, 0], [1.16, 0.138, 0.94], silver, 0.038)
  for (const s of [-1, 1]) {
    p.box([s * 0.4, 0.42, 0], [0.08, 0.86, 0.96], slate, 0.015)
    p.box([s * 0.4, 0.633, 0.483], [0.096, 0.15, 0.037], amber)
    p.box([0, 0.49, s * 0.457], [0.37, 0.09, 0.035], ink, 0.017)
    p.box([s * 0.565, 0.413, 0], [0.03, 0.45, 0.47], slate)
    p.box([s * 0.58, 0.415, 0], [0.012, 0.32, 0.32], silver)
  }
}

function Case({ at, angle = 0 }: { at: Vector3Tuple; angle?: number }) {
  return (
    <group position={at} rotation-y={angle}>
      <Assembly build={container} />
      {at[1] === 0 && (
        <Shadow
          position-y={0.006}
          scale={[2.22, 1.78, 1]}
          colorStop={0.43}
          opacity={0.59}
        />
      )}
      <Label text="N-24" position={[0, 0.29, 0.454]} width={0.38} />
    </group>
  )
}

export function Laboratory() {
  return (
    <>
      <color attach="background" args={["#e5eaf0"]} />
      <fog attach="fog" args={["#e7ebef", 9, 31]} />
      <hemisphereLight args={["#ebf5ff", "#e1e4eb", 0.78]} />
      <directionalLight
        position={[-5, 8, 3]}
        intensity={2.22}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={5}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-normalBias={0.009}
        shadow-bias={-0.00013}
      />
      <directionalLight
        position={[4, 2, -6]}
        intensity={0.53}
        color="#e7f3ff"
      />
      <Environment resolution={64} frames={1}>
        <Lightformer
          position={[0, 5, 0]}
          rotation-x={Math.PI / 2}
          scale={[9, 5, 1]}
          intensity={1.55}
        />
        <Lightformer
          position={[4, 2, 0]}
          rotation-y={-Math.PI / 2}
          scale={[9, 2, 1]}
          intensity={2}
        />
        <Lightformer position={[0, 2, -4]} scale={[8, 2, 1]} intensity={2.5} />
      </Environment>
      <Floor />
      {[0, 1, 2, 3].map((index) => (
        <Wall key={index} index={index} />
      ))}
      <Case at={[-4.7, 0, -2.62]} angle={0.12} />
      <Case at={[-4.68, 0.86, -2.63]} angle={0.07} />
      <Case at={[-4.45, 0, -1.24]} angle={-0.11} />
      <Case at={[2.45, 0, -4.56]} angle={-0.13} />
      <Case at={[3.75, 0, -4.58]} angle={-0.13} />
      <Case at={[3.75, 0.86, -4.58]} angle={-0.13} />
      <Case at={[-4.47, 0, 4.16]} angle={0.37} />
      {/* The light and props are static. Revisit when the rover can move. */}
      <BakeShadows />
    </>
  )
}

"use client"

import { useCallback, useEffect, useRef } from "react"
import { Canvas } from "@react-three/fiber"
import { CameraControls, CameraControlsImpl } from "@react-three/drei"
import { Crosshair, RotateCcw } from "lucide-react"
import { Box3, Vector3 } from "three"
import { Rover } from "@/components/robots/rover"
import { Button } from "@workspace/ui/components/button"

const home: [number, number, number] = [5, 5, 5]

export function Viewport() {
  const controls = useRef<CameraControls | null>(null)

  const attach = useCallback((camera: CameraControls | null) => {
    controls.current = camera
    if (!camera) return

    // Keep the orbit target inside the 20 m grid. Pan along the floor.
    camera.setBoundary(new Box3(new Vector3(-10, 0, -10), new Vector3(10, 1, 10)))
    camera.mouseButtons.right = CameraControlsImpl.ACTION.SCREEN_PAN
  }, [])

  const focus = useCallback(() => {
    const camera = controls.current
    if (!camera) return
    const aspect = "aspect" in camera.camera ? camera.camera.aspect : 1
    const distance = Math.max(4, 3 / aspect)
    void camera.moveTo(0, 0.33, 0, true)
    void camera.dollyTo(distance, true)
  }, [])

  const reset = useCallback(() => {
    void controls.current?.setLookAt(...home, 0, 0, 0, true)
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select, [contenteditable]")
      )
        return
      if (event.key.toLowerCase() === "f") focus()
      if (event.key.toLowerCase() === "r") reset()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [focus, reset])

  return (
    <div className="relative h-full w-full">
      <Canvas
        camera={{ position: home, fov: 45, near: 0.1, far: 1000 }}
        dpr={[1, 1.5]}
        frameloop="demand"
      >
        <color attach="background" args={["#18181b"]} />
        <gridHelper args={[20, 20, "#55555f", "#35353d"]} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 10, 5]} intensity={2} />

        <group onDoubleClick={focus}>
          <Rover />
        </group>

        <CameraControls
          ref={attach}
          makeDefault
          smoothTime={0.25}
          draggingSmoothTime={0.08}
          minDistance={2}
          maxDistance={30}
          minPolarAngle={0.05}
          maxPolarAngle={Math.PI / 2 - 0.08}
        />
      </Canvas>

      <div className="absolute top-4 right-4 flex gap-1 rounded-xl border border-white/10 bg-zinc-900/95 p-1 text-zinc-100 shadow-lg">
        <Button
          type="button"
          aria-label="Focus rover"
          title="Focus rover (F)"
          onClick={focus}
          className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-white/70"
        >
          <Crosshair size={18} />
        </Button>
        <Button
          type="button"
          aria-label="Reset view"
          title="Reset view (R)"
          onClick={reset}
          className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-white/70"
        >
          <RotateCcw size={18} />
        </Button>
      </div>
    </div>
  )
}

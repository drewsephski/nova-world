import { useEffect, useMemo } from "react"
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  type BufferGeometry,
  type Vector3Tuple,
} from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

// Batch fixed details into one draw call. Keep moving assemblies (e.g. wheels) separate.
export class Parts {
  private shapes: BufferGeometry[] = []

  private add(
    shape: BufferGeometry,
    color: string,
    at: Vector3Tuple,
    angles?: Vector3Tuple
  ) {
    const geometry = shape.index ? shape.toNonIndexed() : shape
    if (angles)
      geometry.rotateX(angles[0]).rotateY(angles[1]).rotateZ(angles[2])
    geometry.translate(...at)
    const tint = new Color(color)
    const colors = new Float32Array(geometry.getAttribute("position").count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    geometry.setAttribute("color", new BufferAttribute(colors, 3))
    this.shapes.push(geometry)
  }

  box(
    at: Vector3Tuple,
    size: Vector3Tuple,
    color: string,
    radius = 0,
    angles?: Vector3Tuple
  ) {
    this.add(
      radius
        ? new RoundedBoxGeometry(...size, radius >= 0.034 ? 2 : 1, radius)
        : new BoxGeometry(...size),
      color,
      at,
      angles
    )
  }

  disc(
    at: Vector3Tuple,
    radius: number,
    height: number,
    color: string,
    angles?: Vector3Tuple,
    segments = 40
  ) {
    this.add(
      new CylinderGeometry(radius, radius, height, segments),
      color,
      at,
      angles
    )
  }

  finish() {
    return mergeGeometries(this.shapes)
  }
}

export function Assembly({
  build,
  metalness = 0.18,
  roughness = 0.51,
}: {
  build: (parts: Parts) => void
  metalness?: number
  roughness?: number
}) {
  const geometry = useMemo(() => {
    const parts = new Parts()
    build(parts)
    return parts.finish()
  }, [build])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh castShadow receiveShadow>
      <primitive attach="geometry" object={geometry} />
      <meshStandardMaterial
        vertexColors
        metalness={metalness}
        roughness={roughness}
      />
    </mesh>
  )
}

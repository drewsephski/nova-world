interface WheelProps {
    position: [number, number, number]
  }
  
  export function Wheel({ position }: WheelProps) {
    return (
      <mesh
        position={position}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.28, 0.28, 0.18, 32]} />
  
        <meshStandardMaterial
          color="#27272a"
          roughness={0.9}
          metalness={0}
        />
      </mesh>
    )
  }
import { useFrame } from "@react-three/fiber"
import { useRef } from "react"
import * as THREE from "three"
import { ROWS, aisleBounds } from "../model/layout.ts"
import type { ScanMode } from "../model/types.ts"
import { useTwin } from "../store/twin.ts"

function beamPose(mode: ScanMode, progress: number) {
  const aisle = aisleBounds()
  if (mode === "aisle-ab") {
    const x = THREE.MathUtils.lerp(-2.7, 2.7, progress)
    return {
      position: [x, 1.2, aisle.z] as [number, number, number],
      size: [0.08, 2.35, aisle.width + 0.25] as [number, number, number],
      edge: [0.06, 0, 0] as [number, number, number],
      edgeSize: [0.012, 2.35, aisle.width + 0.25] as [number, number, number],
    }
  }
  if (mode === "row-c") {
    const x = THREE.MathUtils.lerp(-1.7, 1.7, progress)
    return {
      position: [x, 1.2, ROWS.C.z] as [number, number, number],
      size: [0.08, 2.3, 1.35] as [number, number, number],
      edge: [0.06, 0, 0] as [number, number, number],
      edgeSize: [0.012, 2.3, 1.35] as [number, number, number],
    }
  }
  if (mode === "portal") {
    const y = THREE.MathUtils.lerp(0.2, 2.05, (Math.sin(progress * Math.PI * 2) + 1) / 2)
    return {
      position: [0, y, -5.68] as [number, number, number],
      size: [2.1, 0.07, 0.5] as [number, number, number],
      edge: [0, 0.05, 0] as [number, number, number],
      edgeSize: [2.1, 0.012, 0.5] as [number, number, number],
    }
  }
  const z = THREE.MathUtils.lerp(-5.3, 5.1, progress)
  return {
    position: [0, 1.35, z] as [number, number, number],
    size: [11.4, 0.05, 0.32] as [number, number, number],
    edge: [0, 0, 0.18] as [number, number, number],
    edgeSize: [11.4, 0.012, 0.03] as [number, number, number],
  }
}

export function ScanBeam() {
  const phase = useTwin((state) => state.scan.phase)
  const mode = useTwin((state) => state.scan.mode)
  const progress = useTwin((state) => state.scan.progress)
  const material = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (!material.current) return
    material.current.opacity = 0.12 + Math.sin(clock.elapsedTime * 8) * 0.05
  })
  if (phase !== "running" || !mode) return null
  const pose = beamPose(mode, progress)
  return (
    <group position={pose.position}>
      <mesh raycast={() => {}}>
        <boxGeometry args={pose.size} />
        <meshBasicMaterial
          ref={material}
          color="#b8fff4"
          transparent
          opacity={0.16}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={pose.edge} raycast={() => {}}>
        <boxGeometry args={pose.edgeSize} />
        <meshBasicMaterial color="#f3fffd" transparent opacity={0.9} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

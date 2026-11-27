import { Html } from "@react-three/drei"
import { useFrame, useThree } from "@react-three/fiber"
import { useMemo, useRef, type ReactNode } from "react"
import * as THREE from "three"
import { useTwin } from "../store/twin.ts"

export function Pick({
  id,
  size,
  center = [0, 0, 0],
  children,
}: {
  id: string
  size: [number, number, number]
  center?: [number, number, number]
  children: ReactNode
}) {
  const selected = useTwin((state) => state.selectedId === id)
  const select = useTwin((state) => state.select)
  const gl = useThree((state) => state.gl)
  return (
    <group
      onClick={(event) => {
        event.stopPropagation()
        select(id)
      }}
      onPointerOver={(event) => {
        event.stopPropagation()
        gl.domElement.style.cursor = "pointer"
      }}
      onPointerOut={(event) => {
        event.stopPropagation()
        gl.domElement.style.cursor = "grab"
      }}
    >
      {children}
      {selected && (
        <group position={center}>
          <Bracket size={size} color="#8dffe9" />
        </group>
      )}
    </group>
  )
}

export function Bracket({ size, color }: { size: [number, number, number]; color: string }) {
  const geometry = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(size[0] * 1.035, size[1] * 1.035, size[2] * 1.035)),
    [size[0], size[1], size[2]],
  )
  const material = useRef<THREE.LineBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (!material.current) return
    material.current.opacity = 0.55 + Math.sin(clock.elapsedTime * 3.2) * 0.35
  })
  return (
    <lineSegments geometry={geometry} raycast={() => {}}>
      <lineBasicMaterial ref={material} color={color} transparent opacity={0.9} toneMapped={false} />
    </lineSegments>
  )
}

export function Led({
  position,
  color,
  blink = false,
  radius = 0.008,
}: {
  position: [number, number, number]
  color: string
  blink?: boolean
  radius?: number
}) {
  const material = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (!material.current) return
    material.current.emissiveIntensity = blink ? 1.3 + Math.sin(clock.elapsedTime * 5.2) * 1.15 : 1.8
  })
  return (
    <mesh position={position} raycast={() => {}}>
      <sphereGeometry args={[radius, 10, 10]} />
      <meshStandardMaterial ref={material} color={color} emissive={color} emissiveIntensity={1.8} toneMapped={false} />
    </mesh>
  )
}

export function RfidPip({
  position,
  color,
  hot = false,
}: {
  position: [number, number, number]
  color: string
  hot?: boolean
}) {
  const material = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (!material.current) return
    const scanning = useTwin.getState().scan.phase === "running"
    const pulse = hot || scanning ? 1.3 : 0.35
    material.current.emissiveIntensity = 1.5 + Math.sin(clock.elapsedTime * (scanning ? 8 : 2.4)) * pulse
  })
  return (
    <mesh position={position} raycast={() => {}}>
      <boxGeometry args={[0.05, 0.008, 0.028]} />
      <meshStandardMaterial ref={material} color={color} emissive={color} emissiveIntensity={2} toneMapped={false} />
    </mesh>
  )
}

export function FloatLabel({
  position,
  title,
  detail,
}: {
  position: [number, number, number]
  title: string
  detail: string
}) {
  return (
    <Html position={position} center zIndexRange={[12, 0]} style={{ pointerEvents: "none" }}>
      <div className="float-name">
        <b>{title}</b>
        <span>{detail}</span>
      </div>
    </Html>
  )
}

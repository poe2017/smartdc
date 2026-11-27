import { useLayoutEffect, useMemo, useRef } from "react"
import type { ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"
import { RACK, ROOM, ROWS, TRAY_Y, aisleBounds } from "../model/layout.ts"
import { useTwin } from "../store/twin.ts"
import { mat } from "./materials.ts"
import { floorDecal, tileTexture, wallTexture } from "./textures.ts"

function clearPick(event: ThreeEvent<MouseEvent>) {
  event.stopPropagation()
  useTwin.getState().select(null)
}

function TileLayer({ tiles, cold }: { tiles: { x: number; z: number }[]; cold: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geometry = useMemo(() => new THREE.BoxGeometry(0.56, 0.05, 0.56), [])
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: cold ? "#9eeadf" : "#8d97a1",
        map: tileTexture(cold),
        roughness: cold ? 0.48 : 0.9,
        metalness: cold ? 0.18 : 0.08,
        emissive: cold ? "#0a3e44" : "#000000",
        emissiveIntensity: cold ? 0.7 : 0,
      }),
    [cold],
  )
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    tiles.forEach((tile, index) => {
      dummy.position.set(tile.x, 0.025, tile.z)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [tiles])
  if (tiles.length === 0) return null
  return <instancedMesh ref={ref} args={[geometry, material, tiles.length]} receiveShadow onClick={clearPick} />
}

function Floor() {
  const { normal, cold } = useMemo(() => {
    const bounds = aisleBounds()
    const pitch = 0.6
    const normalTiles: { x: number; z: number }[] = []
    const coldTiles: { x: number; z: number }[] = []
    const nx = Math.floor((ROOM.w - 0.9) / pitch)
    const nz = Math.floor((ROOM.d - 0.9) / pitch)
    const ox = -((nx - 1) * pitch) / 2
    const oz = -((nz - 1) * pitch) / 2
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const x = ox + ix * pitch
        const z = oz + iz * pitch
        if (Math.hypot(x + 4.55, z + 1.22) < 0.42) continue
        const isCold = z > bounds.zMin + 0.08 && z < bounds.zMax - 0.08 && Math.abs(x) < 2.55
        ;(isCold ? coldTiles : normalTiles).push({ x, z })
      }
    }
    return { normal: normalTiles, cold: coldTiles }
  }, [])
  const bounds = aisleBounds()
  return (
    <group>
      <mesh position={[0, -0.08, 0]} receiveShadow onClick={clearPick}>
        <boxGeometry args={[ROOM.w - 0.08, 0.16, ROOM.d - 0.08]} />
        <meshStandardMaterial color="#10151b" metalness={0.28} roughness={0.84} />
      </mesh>
      <TileLayer tiles={normal} cold={false} />
      <TileLayer tiles={cold} cold />
      <mesh position={[-4.55, -0.04, -1.22]} onClick={clearPick}>
        <boxGeometry args={[0.52, 0.1, 0.52]} />
        <meshStandardMaterial color="#05070a" roughness={1} />
      </mesh>
      <Decal text="COLD" position={[0, 0.055, bounds.z]} size={[1.35, 0.32]} />
      <Decal text="HOT" position={[0, 0.055, bounds.hotZ]} size={[1.05, 0.28]} />
      <Decal text="B1-A" position={[0, 0.055, -4.55]} size={[1.15, 0.3]} />
    </group>
  )
}

function Decal({ text, position, size }: { text: string; position: [number, number, number]; size: [number, number] }) {
  const map = useMemo(() => floorDecal(text), [text])
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} raycast={() => {}}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  )
}

function Walls() {
  const map = useMemo(() => wallTexture(), [])
  const t = 0.16
  const h = ROOM.h
  const hw = ROOM.w / 2
  const hd = ROOM.d / 2
  const gap = 1.25
  const side = hw - gap
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ map, color: "#4e5964", roughness: 0.9, metalness: 0.16, envMapIntensity: 0.12 }),
    [map],
  )
  return (
    <group>
      <mesh position={[0, h / 2, hd - t / 2]} castShadow onClick={clearPick} material={material}>
        <boxGeometry args={[ROOM.w, h, t]} />
      </mesh>
      <mesh position={[-hw + t / 2, h / 2, 0]} castShadow onClick={clearPick} material={material}>
        <boxGeometry args={[t, h, ROOM.d]} />
      </mesh>
      <mesh position={[hw - t / 2, h / 2, 0]} castShadow onClick={clearPick} material={material}>
        <boxGeometry args={[t, h, ROOM.d]} />
      </mesh>
      <mesh position={[-(gap + side / 2), h / 2, -hd + t / 2]} castShadow onClick={clearPick} material={material}>
        <boxGeometry args={[side, h, t]} />
      </mesh>
      <mesh position={[gap + side / 2, h / 2, -hd + t / 2]} castShadow onClick={clearPick} material={material}>
        <boxGeometry args={[side, h, t]} />
      </mesh>
    </group>
  )
}

function CableTray({ z, x0, x1 }: { z: number; x0: number; x1: number }) {
  const length = x1 - x0
  const count = Math.max(2, Math.floor(length / 0.28))
  return (
    <group position={[(x0 + x1) / 2, TRAY_Y, z]}>
      <mesh position={[0, 0, -0.16]} material={mat.steel} castShadow>
        <boxGeometry args={[length, 0.028, 0.028]} />
      </mesh>
      <mesh position={[0, 0, 0.16]} material={mat.steel} castShadow>
        <boxGeometry args={[length, 0.028, 0.028]} />
      </mesh>
      {Array.from({ length: count }, (_, index) => (
        <mesh key={index} position={[-length / 2 + ((index + 0.5) * length) / count, -0.02, 0]} material={mat.steelDark}>
          <boxGeometry args={[0.018, 0.016, 0.32]} />
        </mesh>
      ))}
    </group>
  )
}

function AisleFrame({ x }: { x: number }) {
  const bounds = aisleBounds()
  const h = 2.16
  return (
    <group position={[x, 0, bounds.z]}>
      <mesh position={[0, h / 2, -bounds.width / 2]} material={mat.steel}>
        <boxGeometry args={[0.05, h, 0.05]} />
      </mesh>
      <mesh position={[0, h / 2, bounds.width / 2]} material={mat.steel}>
        <boxGeometry args={[0.05, h, 0.05]} />
      </mesh>
      <mesh position={[0, h, 0]} material={mat.steel}>
        <boxGeometry args={[0.06, 0.045, bounds.width + 0.05]} />
      </mesh>
    </group>
  )
}

function LinearLight({ position, length }: { position: [number, number, number]; length: number }) {
  return (
    <mesh position={position} raycast={() => {}}>
      <boxGeometry args={[length, 0.03, 0.07]} />
      <meshStandardMaterial color="#16343a" emissive="#7ee0ea" emissiveIntensity={0.85} />
    </mesh>
  )
}

export function Architecture() {
  const quality = useTwin((state) => state.quality)
  const bounds = aisleBounds()
  const span = RACK.pitch * 5 + 0.4
  return (
    <group>
      <color attach="background" args={["#07090d"]} />
      <fog attach="fog" args={["#07090d", 10, 24]} />
      <hemisphereLight args={["#9eb4c6", "#1a140f", 0.28]} />
      <ambientLight intensity={0.12} color="#7f93a6" />
      <directionalLight
        position={[6.5, 10.5, -5.5]}
        intensity={1.55}
        color="#d5e2f0"
        castShadow={quality === "high"}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.00035}
        shadow-normalBias={0.04}
      />
      <directionalLight position={[-5, 4.5, 4]} intensity={0.28} color="#79b7ef" />
      <pointLight position={[0, 2.45, bounds.z]} intensity={10} distance={7.5} decay={2} color="#9aecff" />
      <pointLight position={[0, 2.4, ROWS.C.z]} intensity={6} distance={6} decay={2} color="#8ecbff" />
      <pointLight position={[-3.4, 1.8, bounds.z]} intensity={4} distance={4.5} decay={2} color="#d9fff4" />
      <Floor />
      <Walls />
      <CableTray z={ROWS.A.z} x0={-span / 2} x1={span / 2} />
      <CableTray z={ROWS.B.z} x0={-span / 2} x1={span / 2} />
      <CableTray z={ROWS.C.z} x0={-1.7} x1={1.7} />
      <AisleFrame x={-2.62} />
      <AisleFrame x={2.62} />
      <mesh position={[0, 2.18, bounds.z]} raycast={() => {}}>
        <boxGeometry args={[5.05, 0.015, bounds.width - 0.05]} />
        <meshStandardMaterial color="#9eeadf" transparent opacity={0.07} roughness={0.05} metalness={0.1} depthWrite={false} />
      </mesh>
      <LinearLight position={[0, 3.12, bounds.z]} length={4.4} />
      <LinearLight position={[0, 3.12, ROWS.A.z]} length={4.2} />
      <LinearLight position={[0, 3.12, ROWS.C.z]} length={3.2} />
      <LinearLight position={[0, 3.12, -4.7]} length={2.2} />
    </group>
  )
}

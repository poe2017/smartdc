import { Html } from "@react-three/drei"
import * as THREE from "three"
import { PDU_LOCAL, PDU_SIZE, RACK, SERVER_D, SERVER_W, SERVER_Z, TRAY_Y, uSpan } from "../model/layout.ts"
import { STATUS_META, faceKind, isChassis, primaryStatus } from "../model/status.ts"
import type { Asset } from "../model/types.ts"
import { EMPTY_ASSETS, useTwin } from "../store/twin.ts"
import { mat } from "./materials.ts"
import { blankingTexture, chassisMaterials, pduTexture, rackPlate, railTexture } from "./textures.ts"
import { FloatLabel, Led, Pick, RfidPip } from "./widgets.tsx"

const stripMaterials = new Map<string, THREE.MeshStandardMaterial>()
function stripMaterial(color: string) {
  const existing = stripMaterials.get(color)
  if (existing) return existing
  const created = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.4, toneMapped: false })
  stripMaterials.set(color, created)
  return created
}

const pduMaterial = new THREE.MeshStandardMaterial({
  map: pduTexture(),
  color: "#e4ebef",
  roughness: 0.5,
  metalness: 0.48,
})

const PART_ORDER = ["psu", "disk", "memory", "nic", "gpu"]

function HoloMast({ parts, selectedId }: { parts: Asset[]; selectedId: string | null }) {
  const select = useTwin((state) => state.select)
  return (
    <group position={[0.48, 0, 0.78]}>
      <mesh position={[0, 1.15, 0]} raycast={() => {}}>
        <boxGeometry args={[0.006, 1.55, 0.006]} />
        <meshBasicMaterial color="#7dffe8" transparent opacity={0.7} toneMapped={false} />
      </mesh>
      {parts.map((part, index) => {
        const status = primaryStatus(part)
        const on = part.id === selectedId
        return (
          <Html key={part.id} position={[0.02, 0.42 + (parts.length - 1 - index) * 0.16, 0]} center zIndexRange={[24, 0]} style={{ pointerEvents: "none" }}>
            <button
              type="button"
              className={on ? "holo is-on" : "holo"}
              style={{ pointerEvents: "auto" }}
              onClick={(event) => {
                event.stopPropagation()
                select(part.id)
              }}
            >
              <i style={{ background: STATUS_META[status].color }} />
              <span>
                <strong>{part.location.slot}</strong>
                <small>{part.name}</small>
              </span>
            </button>
          </Html>
        )
      })}
    </group>
  )
}

function PartBay({ part, height }: { part: Asset; height: number }) {
  const selected = useTwin((state) => state.selectedId === part.id)
  const status = primaryStatus(part)
  const front = part.type !== "psu"
  const bay = part.bay ?? 0
  const depth = SERVER_D
  let position: [number, number, number]
  let box: [number, number, number]
  if (!front) {
    position = [bay === 0 ? 0.09 : 0.18, 0, -depth / 2 - 0.012]
    box = [0.07, Math.min(0.07, height * 0.62), 0.02]
  } else if (part.location.uHeight === 4 && (part.bay ?? 0) > 1) {
    position = [-0.14 + (bay % 2) * 0.09, bay < 2 ? height * 0.16 : -height * 0.16, depth / 2 + 0.008]
    box = [0.06, Math.min(0.045, height * 0.22), 0.012]
  } else if ((part.location.uHeight ?? 1) >= 4 && part.type === "disk") {
    position = [-0.16 + (bay % 2) * 0.1, (bay < 2 ? 1 : -1) * height * 0.16, depth / 2 + 0.008]
    box = [0.07, Math.min(0.05, height * 0.2), 0.012]
  } else {
    position = [-0.12 + bay * 0.09, 0, depth / 2 + 0.008]
    box = [0.062, Math.min(0.05, height * 0.55), 0.012]
  }
  const color = STATUS_META[status].color
  return (
    <group position={position}>
      <Pick id={part.id} size={box}>
        <mesh>
          <boxGeometry args={box} />
          <meshStandardMaterial
            color={selected ? "#10211f" : "#0c1014"}
            emissive={status === "in_place" ? "#06211e" : color}
            emissiveIntensity={selected ? 1.4 : status === "in_place" ? 0.25 : 0.9}
            roughness={0.45}
            metalness={0.4}
          />
        </mesh>
      </Pick>
    </group>
  )
}

function ServerView({ asset, parts, activeId }: { asset: Asset; parts: Asset[]; activeId: string | null }) {
  const u = asset.location.u ?? 1
  const uh = asset.location.uHeight ?? 1
  const span = uSpan(u, uh)
  const size: [number, number, number] = [SERVER_W, span.height, SERVER_D]
  const kind = faceKind(asset.type)
  const status = primaryStatus(asset)
  const selected = activeId === asset.id
  const bays = parts.filter((part) => part.type === "disk" || part.type === "psu")
  return (
    <group position={[0, span.y, SERVER_Z]}>
      <Pick id={asset.id} size={size}>
        <mesh material={chassisMaterials(kind, asset.model)}>
          <boxGeometry args={size} />
        </mesh>
        <Led
          position={[size[0] * 0.4, size[1] * 0.22, size[2] / 2 + 0.006]}
          color={STATUS_META[status].color}
          blink={status !== "in_place"}
        />
        <mesh position={[-size[0] / 2 + 0.01, 0, size[2] / 2 + 0.004]} material={stripMaterial(STATUS_META[status].color)} raycast={() => {}}>
          <boxGeometry args={[0.008, size[1] * 0.72, 0.01]} />
        </mesh>
        <RfidPip position={[size[0] * 0.4, -size[1] * 0.28, size[2] / 2 + 0.006]} color={STATUS_META[status].color} hot={status !== "in_place"} />
        {selected && (
          <FloatLabel
            position={[0, size[1] / 2 + 0.05, size[2] / 2]}
            title={asset.name}
            detail={STATUS_META[status].label}
          />
        )}
      </Pick>
      {bays.map((part) => (
        <PartBay key={part.id} part={part} height={span.height} />
      ))}
    </group>
  )
}

function RackView({ rackId }: { rackId: string }) {
  const rack = useTwin((state) => state.byId.get(rackId))
  const gear = useTwin((state) => state.byRack.get(rackId) ?? EMPTY_ASSETS)
  const selectedHere = useTwin((state) => {
    const id = state.selectedId
    if (!id) return null
    const asset = state.byId.get(id)
    if (!asset) return null
    if (asset.id === rackId || asset.location.rackId === rack?.location.rackId) return id
    return null
  })
  if (!rack?.anchor) return null
  const role = rack.rackRole ?? "compute"
  const [x, , z] = rack.anchor.position
  const chassis = gear.filter((asset) => isChassis(asset.type))
  const pdu = gear.find((asset) => asset.type === "pdu")
  const selectedAsset = gear.find((asset) => asset.id === selectedHere) ?? null
  const chassisId =
    selectedAsset && isChassis(selectedAsset.type)
      ? selectedAsset.id
      : selectedAsset?.location.parentId && gear.some((asset) => asset.id === selectedAsset.location.parentId && isChassis(asset.type))
        ? selectedAsset.location.parentId
        : null
  const parts = (chassisId ? gear.filter((asset) => asset.location.parentId === chassisId) : []).slice().sort((a, b) => {
    const order = PART_ORDER.indexOf(a.type) - PART_ORDER.indexOf(b.type)
    if (order) return order
    return (a.location.slot ?? "").localeCompare(b.location.slot ?? "")
  })
  const ring = selectedAsset ? STATUS_META[primaryStatus(selectedAsset)].color : "#6ef0dc"
  const plate = rack.location.rackId ?? ""
  return (
    <group position={[x, 0, z]} rotation={[0, rack.anchor.rotationY, 0]}>
      {selectedHere && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} raycast={() => {}}>
          <ringGeometry args={[0.42, 0.48, 48]} />
          <meshBasicMaterial color={ring} transparent opacity={0.85} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      )}
      <Pick id={rack.id} size={[RACK.w, RACK.h, RACK.d]} center={[0, RACK.h / 2, 0]}>
        <group position={[0, RACK.h / 2, 0]}>
          {([-1, 1] as const).flatMap((px) =>
            ([-1, 1] as const).map((pz) => (
              <mesh key={`${px}${pz}`} position={[px * (RACK.w / 2 - 0.018), 0, pz * (RACK.d / 2 - 0.018)]} material={mat.steel} castShadow>
                <boxGeometry args={[0.034, RACK.h, 0.034]} />
              </mesh>
            )),
          )}
          <mesh position={[0, RACK.h / 2 - 0.028, 0]} material={mat.steel} castShadow>
            <boxGeometry args={[RACK.w, 0.05, RACK.d]} />
          </mesh>
          <mesh position={[0, -RACK.h / 2 + 0.045, 0]} material={mat.steelDark}>
            <boxGeometry args={[RACK.w + 0.03, 0.09, RACK.d + 0.03]} />
          </mesh>
          <mesh position={[0, 0, -RACK.d / 2 + 0.02]} material={mat.steelDark}>
            <boxGeometry args={[RACK.w - 0.08, RACK.h - 0.18, 0.018]} />
          </mesh>
          {([-1, 1] as const).map((side) => (
            <mesh key={side} position={[side * (RACK.w / 2 - 0.01), 0, -0.08]} material={mat.steel}>
              <boxGeometry args={[0.016, RACK.h - 0.16, RACK.d * 0.58]} />
            </mesh>
          ))}
          <mesh position={[0, (uSpan(1, 42).y - RACK.h / 2), 0.4]} raycast={() => {}}>
            <planeGeometry args={[0.5, 42 * (uSpan(1, 1).height + 0.005)]} />
            <meshStandardMaterial map={blankingTexture(role)} roughness={0.84} metalness={0.16} />
          </mesh>
          <mesh position={[-0.268, (uSpan(1, 42).y - RACK.h / 2), 0.505]} raycast={() => {}}>
            <planeGeometry args={[0.04, 1.85]} />
            <meshBasicMaterial map={railTexture()} transparent toneMapped={false} />
          </mesh>
          <mesh position={[0, RACK.h / 2 - 0.09, RACK.d / 2 + 0.006]} raycast={() => {}}>
            <planeGeometry args={[0.2, 0.048]} />
            <meshBasicMaterial map={rackPlate(plate)} toneMapped={false} />
          </mesh>
          <group position={[-RACK.w / 2 + 0.03, 0, RACK.d / 2]} rotation={[0, -1.02, 0]}>
            <mesh position={[(RACK.w - 0.08) / 2, RACK.h / 2 - 0.12, 0]} material={mat.steel} raycast={() => {}}>
              <boxGeometry args={[RACK.w - 0.08, 0.02, 0.02]} />
            </mesh>
            <mesh position={[(RACK.w - 0.08) / 2, -RACK.h / 2 + 0.12, 0]} material={mat.steel} raycast={() => {}}>
              <boxGeometry args={[RACK.w - 0.08, 0.02, 0.02]} />
            </mesh>
            <mesh position={[0.02, 0, 0]} material={mat.steel} raycast={() => {}}>
              <boxGeometry args={[0.02, RACK.h - 0.22, 0.02]} />
            </mesh>
            <mesh position={[RACK.w - 0.1, 0, 0]} material={mat.steel} raycast={() => {}}>
              <boxGeometry args={[0.02, RACK.h - 0.22, 0.02]} />
            </mesh>
            <mesh position={[(RACK.w - 0.08) / 2, 0, 0]} material={mat.glass} raycast={() => {}}>
              <boxGeometry args={[RACK.w - 0.14, RACK.h - 0.28, 0.008]} />
            </mesh>
          </group>
        </group>
        <RfidPip position={[RACK.w / 2 - 0.08, RACK.h + 0.02, RACK.d / 2 - 0.08]} color="#6ef0dc" />
        {selectedHere === rack.id && <FloatLabel position={[0, RACK.h + 0.16, 0]} title={rack.name} detail="机柜" />}
      </Pick>
      <mesh position={[0.12, (RACK.h + TRAY_Y) / 2, 0.02]} material={mat.cable} raycast={() => {}}>
        <cylinderGeometry args={[0.018, 0.026, TRAY_Y - RACK.h, 8]} />
      </mesh>
      {chassis.map((asset) => (
        <ServerView key={asset.id} asset={asset} parts={gear.filter((item) => item.location.parentId === asset.id)} activeId={selectedHere} />
      ))}
      {pdu && (
        <group position={PDU_LOCAL}>
          <Pick id={pdu.id} size={PDU_SIZE}>
            <mesh material={pduMaterial}>
              <boxGeometry args={PDU_SIZE} />
            </mesh>
            <Led
              position={[0, PDU_SIZE[1] / 2 - 0.06, PDU_SIZE[2] / 2 + 0.004]}
              color={STATUS_META[primaryStatus(pdu)].color}
              blink={primaryStatus(pdu) !== "in_place"}
              radius={0.007}
            />
          </Pick>
        </group>
      )}
      {parts.length > 0 && <HoloMast parts={parts} selectedId={selectedHere} />}
    </group>
  )
}

export function Racks() {
  const rackIds = useTwin((state) => state.rackIds)
  return (
    <group>
      {rackIds.map((id) => (
        <RackView key={id} rackId={id} />
      ))}
    </group>
  )
}

import type { RowId, ZoneId } from "./types.ts"

export const ROOM_ID = "ROOM-CW-B1A"
export const ROOM_NAME = "澄湾示范机房 B1-A"

export const ROOM = { w: 12.8, d: 12.4, h: 3.32 }
export const RACK = { w: 0.64, d: 1.12, h: 2.04, pitch: 0.76 }
export const U_COUNT = 42
export const U_BOTTOM = 0.11
export const U_TOP = 1.96
export const UH = (U_TOP - U_BOTTOM) / U_COUNT
export const SERVER_W = 0.482
export const SERVER_D = 0.7
export const SERVER_Z = 0.12
export const TRAY_Y = 2.58

export const ROWS: Record<RowId, { z: number; rot: number; count: number; x0: number }> = {
  A: { z: -2.45, rot: 0, count: 6, x0: -1.85 },
  B: { z: 0.05, rot: Math.PI, count: 6, x0: -1.85 },
  C: { z: 2.95, rot: Math.PI, count: 4, x0: -1.11 },
}

export const PDU_LOCAL: [number, number, number] = [0.3, 1.02, -0.1]
export const PDU_SIZE: [number, number, number] = [0.046, 1.62, 0.072]

export interface Pose {
  position: [number, number, number]
  rotationY: number
  size: [number, number, number]
}

export const POSES: Record<string, Pose> = {
  "crac-01": { position: [-5.52, 1.0, -1.22], rotationY: Math.PI / 2, size: [1.72, 2.0, 0.9] },
  "crac-02": { position: [-5.52, 1.0, 2.28], rotationY: Math.PI / 2, size: [1.72, 2.0, 0.9] },
  "ups-01": { position: [5.68, 0.96, -2.15], rotationY: -Math.PI / 2, size: [1.48, 1.92, 0.88] },
  "bat-01": { position: [5.72, 0.84, -0.2], rotationY: -Math.PI / 2, size: [1.16, 1.68, 0.76] },
  "bat-02": { position: [5.72, 0.84, 1.45], rotationY: -Math.PI / 2, size: [1.16, 1.68, 0.76] },
  "fire-01": { position: [-4.45, 0.72, 4.85], rotationY: 0.15, size: [1.85, 1.5, 0.85] },
  "portal-in": { position: [-0.78, 1.05, -5.68], rotationY: 0, size: [0.14, 2.1, 0.2] },
  "portal-out": { position: [0.78, 1.05, -5.68], rotationY: 0, size: [0.14, 2.1, 0.2] },
  "reader-ab": { position: [0.15, 2.9, -1.2], rotationY: 0, size: [0.34, 0.14, 0.05] },
  "reader-c": { position: [0.1, 2.9, 2.95], rotationY: Math.PI, size: [0.34, 0.14, 0.05] },
  "reader-pwr": { position: [4.15, 2.72, -0.35], rotationY: -Math.PI / 2, size: [0.3, 0.14, 0.05] },
  "reader-cool": { position: [-4.15, 2.72, -1.2], rotationY: Math.PI / 2, size: [0.3, 0.14, 0.05] },
  "reader-fire": { position: [-3.15, 2.55, 4.55], rotationY: 0.4, size: [0.28, 0.12, 0.05] },
  "reader-hh": { position: [-1.9, 1.22, -5.28], rotationY: 0, size: [0.18, 0.34, 0.07] },
}

export interface ReaderDef {
  id: string
  assetId?: string
  name: string
  zone: ZoneId
}

export const READERS: Record<string, ReaderDef> = {
  "RDR-AB-01": { id: "RDR-AB-01", assetId: "reader-ab", name: "冷通道天线", zone: "row-a" },
  "RDR-C-01": { id: "RDR-C-01", assetId: "reader-c", name: "C 列天线", zone: "row-c" },
  "RDR-PWR-01": { id: "RDR-PWR-01", assetId: "reader-pwr", name: "电力区天线", zone: "power" },
  "RDR-COOL-01": { id: "RDR-COOL-01", assetId: "reader-cool", name: "空调区天线", zone: "cooling" },
  "RDR-FIRE-01": { id: "RDR-FIRE-01", assetId: "reader-fire", name: "灭火区天线", zone: "fire" },
  "RDR-PORTAL-01": { id: "RDR-PORTAL-01", assetId: "portal-in", name: "南门进向通道", zone: "portal" },
  "RDR-PORTAL-02": { id: "RDR-PORTAL-02", assetId: "portal-out", name: "南门出向读头", zone: "portal" },
  "RDR-HH-07": { id: "RDR-HH-07", assetId: "reader-hh", name: "手持机 HH-07", zone: "portal" },
  "RDR-ROOM": { id: "RDR-ROOM", name: "机房轮询网关", zone: "row-a" },
}

export const ZONE_READER: Record<ZoneId, string> = {
  "row-a": "RDR-AB-01",
  "row-b": "RDR-AB-01",
  "row-c": "RDR-C-01",
  power: "RDR-PWR-01",
  cooling: "RDR-COOL-01",
  portal: "RDR-PORTAL-01",
  fire: "RDR-FIRE-01",
}

export function rackPlacement(row: RowId, index: number) {
  const spec = ROWS[row]
  return { x: spec.x0 + index * RACK.pitch, z: spec.z, rot: spec.rot }
}

export function uSpan(u: number, uHeight: number) {
  return { y: U_BOTTOM + (u - 1 + uHeight / 2) * UH, height: Math.max(0.02, uHeight * UH - 0.005) }
}

export function localToWorld(
  origin: { x: number; z: number; rot: number },
  local: [number, number, number],
): [number, number, number] {
  const [lx, ly, lz] = local
  const c = Math.cos(origin.rot)
  const s = Math.sin(origin.rot)
  return [origin.x + lx * c + lz * s, ly, origin.z - lx * s + lz * c]
}

export function yawVectors(rot: number) {
  const nx = Math.sin(rot)
  const nz = Math.cos(rot)
  return {
    normal: [nx, 0, nz] as [number, number, number],
    right: [-nz, 0, nx] as [number, number, number],
  }
}

export function aisleBounds() {
  const aFront = ROWS.A.z + Math.cos(ROWS.A.rot) * (RACK.d / 2)
  const bFront = ROWS.B.z + Math.cos(ROWS.B.rot) * (RACK.d / 2)
  const zMin = Math.min(aFront, bFront)
  const zMax = Math.max(aFront, bFront)
  const bBack = ROWS.B.z - Math.cos(ROWS.B.rot) * (RACK.d / 2)
  const cFront = ROWS.C.z + Math.cos(ROWS.C.rot) * (RACK.d / 2)
  return {
    zMin,
    zMax,
    z: (zMin + zMax) / 2,
    width: zMax - zMin,
    hotZ: (bBack + cFront) / 2,
  }
}

import { aisleBounds, yawVectors } from "./layout.ts"
import type { Asset } from "./types.ts"

export interface CameraPose {
  pos: [number, number, number]
  target: [number, number, number]
}

const aisle = aisleBounds()

export const PRESETS: Record<"overview" | "aisle" | "power" | "portal", CameraPose> = {
  overview: { pos: [4.85, 3.05, -3.2], target: [-0.15, 1.05, -0.35] },
  aisle: { pos: [3.15, 1.48, aisle.z], target: [-2.7, 1.22, aisle.z] },
  power: { pos: [2.8, 1.9, -0.2], target: [5.65, 1.05, -0.4] },
  portal: { pos: [0.2, 1.55, -3.35], target: [0, 1.15, -5.7] },
}

export function poseFor(asset: Asset, byId: Map<string, Asset>): CameraPose {
  const host = asset.anchor ? asset : asset.location.parentId ? byId.get(asset.location.parentId) : undefined
  if (!host?.anchor) return PRESETS.portal
  const { normal, right } = yawVectors(host.anchor.rotationY)
  const flip = asset.type === "psu" ? -1 : 1
  const n: [number, number, number] = [normal[0] * flip, 0, normal[2] * flip]
  const center = host.anchor.position
  const half = host.anchor.size[2] / 2
  const lookY = asset.type === "rack" ? 1.2 : center[1]
  const target: [number, number, number] = [
    center[0] + n[0] * (half + 0.04),
    lookY,
    center[2] + n[2] * (half + 0.04),
  ]
  const inAisle = asset.type === "rack" || asset.type === "pdu" || Boolean(asset.location.rackId)
  const dist = inAisle ? (asset.type === "rack" ? 1.45 : 1.12) : 3.3
  const lift = inAisle ? (asset.type === "rack" ? 0.42 : 0.22) : 0.62
  const side = inAisle ? (asset.type === "rack" ? -0.12 : -0.38) : -0.28
  return {
    target,
    pos: [
      target[0] + n[0] * dist + right[0] * side,
      Math.max(1.15, lookY + lift),
      target[2] + n[2] * dist + right[2] * side,
    ],
  }
}

import { primaryStatus } from "./status.ts"
import type { Asset, AssetType, DisplayStatus, ZoneId } from "./types.ts"

export type RowFilter = "all" | "A" | "B" | "C" | "infra"

export interface Filters {
  query: string
  type: AssetType | "all"
  status: DisplayStatus | "all"
  row: RowFilter
  highValueOnly: boolean
}

const ZONE_ORDER: Record<ZoneId, number> = {
  "row-a": 1,
  "row-b": 2,
  "row-c": 3,
  cooling: 4,
  power: 5,
  fire: 6,
  portal: 7,
}

function uKey(asset: Asset) {
  if (asset.type === "rack") return -1
  if (asset.type === "pdu") return 90
  return asset.location.u ?? 50
}

function compareAsset(a: Asset, b: Asset) {
  const zone = ZONE_ORDER[a.location.zone] - ZONE_ORDER[b.location.zone]
  if (zone) return zone
  const rack = (a.location.rackId ?? "").localeCompare(b.location.rackId ?? "")
  if (rack) return rack
  const u = uKey(a) - uKey(b)
  if (u) return u
  if (a.location.depth !== b.location.depth) return a.location.depth - b.location.depth
  return a.name.localeCompare(b.name, "zh")
}

export function filterAssets(assets: Asset[], filters: Filters) {
  const raw = filters.query.trim().toLowerCase()
  const compact = raw.replace(/\s+/g, "")
  const rows: Asset[] = []
  for (const asset of assets) {
    if (filters.type !== "all" && asset.type !== filters.type) continue
    if (filters.status !== "all" && primaryStatus(asset) !== filters.status) continue
    if (filters.row === "infra" && asset.location.row) continue
    if (filters.row !== "all" && filters.row !== "infra" && asset.location.row !== filters.row) continue
    if (filters.highValueOnly && asset.criticality !== "critical" && asset.criticality !== "high") continue
    if (compact) {
      const blob = `${asset.name} ${asset.epc} ${asset.model} ${asset.manufacturer} ${asset.location.rackId ?? ""} ${asset.location.slot ?? ""} ${asset.owner} ${asset.serial}`.toLowerCase()
      if (!blob.includes(raw) && !blob.replace(/\s+/g, "").includes(compact)) continue
    }
    rows.push(asset)
  }
  rows.sort(compareAsset)
  return rows
}

export function bindLine(asset: Asset) {
  const bits = ["澄湾示范机房 B1-A"]
  if (asset.location.row) bits.push(`${asset.location.row} 排`)
  if (asset.location.rackId) bits.push(`机柜 ${asset.location.rackId}`)
  if (asset.location.u) {
    const end = asset.location.u + (asset.location.uHeight ?? 1) - 1
    bits.push(end === asset.location.u ? `U${asset.location.u}` : `U${asset.location.u}–U${end}`)
  }
  if (asset.location.slot) bits.push(asset.location.slot)
  if (!asset.location.row && !asset.location.rackId) {
    return `澄湾示范机房 B1-A / ${asset.location.zone === "cooling" ? "空调区" : asset.location.zone === "power" ? "电力区" : asset.location.zone === "fire" ? "灭火区" : "门户区"}`
  }
  return bits.join(" / ")
}

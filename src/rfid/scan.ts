import { READERS } from "../model/layout.ts"
import { unboundAsset } from "../model/catalog.ts"
import type { Asset, ForeignTag, RfidEvent, ScanMode, ZoneId } from "../model/types.ts"

export interface ScanModeDef {
  label: string
  detail: string
  readerId: string
  zones: ZoneId[]
  catchMoved: boolean
  foreign: boolean
}

export const SCAN_MODES: Record<ScanMode, ScanModeDef> = {
  "aisle-ab": {
    label: "冷通道手持盘点",
    detail: "手持机 HH-07 沿 A/B 排扫过",
    readerId: "RDR-HH-07",
    zones: ["row-a", "row-b"],
    catchMoved: false,
    foreign: false,
  },
  "row-c": {
    label: "C 列区域盘点",
    detail: "固定天线覆盖网络与存储",
    readerId: "RDR-C-01",
    zones: ["row-c"],
    catchMoved: false,
    foreign: false,
  },
  portal: {
    label: "门户通道复核",
    detail: "南门通道读头，查离场与外来标签",
    readerId: "RDR-PORTAL-01",
    zones: ["portal"],
    catchMoved: true,
    foreign: true,
  },
  full: {
    label: "全室天线轮询",
    detail: "固定天线与门户一起轮询",
    readerId: "RDR-ROOM",
    zones: ["row-a", "row-b", "row-c", "power", "cooling", "portal", "fire"],
    catchMoved: true,
    foreign: true,
  },
}

export const FOREIGN_TAG: ForeignTag = {
  epc: "E2801160F19C0A77D4E21009",
  rssi: -49,
  note: "未在册。南门通道读到的外来标签，可能是未绑定备件，或被带入机房的设备。",
}

export interface ScanReport {
  mode: ScanMode
  readerId: string
  startedAt: number
  finishedAt: number
  expected: number
  seen: number
  missingIds: string[]
  movedIds: string[]
  refreshedIds: string[]
  foreign: ForeignTag[]
  events: RfidEvent[]
}

function readerName(id: string) {
  return READERS[id]?.name ?? id
}

/** 真实中间件可以逐条喂入同样的三类事件。健康状态不会被射频事件改写。 */
export function reduceAsset(asset: Asset, event: RfidEvent): Asset {
  if (event.type === "tag_not_seen") return asset
  const reads = (asset.lastSeen?.reads ?? 0) + 1
  const lastSeen = {
    readerId: event.readerId,
    at: event.at,
    rssi: event.rssi ?? asset.lastSeen?.rssi ?? -55,
    reads,
  }
  if (event.type === "tag_moved") {
    return { ...asset, rfid: "unauthorized_move", observedZone: event.toZone ?? event.zone, lastSeen }
  }
  const zone = event.zone
  let rfid = asset.rfid
  if (rfid === "stale" || rfid === "in_place") rfid = zone === asset.homeZone ? "in_place" : "unauthorized_move"
  if (rfid === "unauthorized_move" && zone === asset.homeZone) rfid = "in_place"
  return { ...asset, rfid, observedZone: zone, lastSeen }
}

export function applyEvents(assets: Asset[], events: RfidEvent[]) {
  const byEpc = new Map(assets.map((asset) => [asset.epc, asset]))
  let changed = false
  for (const event of events) {
    const current = byEpc.get(event.epc)
    if (!current) continue
    const next = reduceAsset(current, event)
    if (next !== current) {
      byEpc.set(event.epc, next)
      changed = true
    }
  }
  if (!changed) return assets
  return assets.map((asset) => byEpc.get(asset.epc) ?? asset)
}

function inZones(asset: Asset, zones: ZoneId[]) {
  return zones.includes(asset.homeZone)
}

export function simulateScan(assets: Asset[], mode: ScanMode, now: number) {
  const def = SCAN_MODES[mode]
  const expectedAssets = assets.filter((asset) => inZones(asset, def.zones))
  const events: RfidEvent[] = []
  const missingIds: string[] = []
  const movedIds: string[] = []
  const refreshedIds: string[] = []

  for (const asset of expectedAssets) {
    const away = asset.rfid === "unauthorized_move" && asset.observedZone !== asset.homeZone
    const readable = asset.rfid !== "tag_missing" && !away
    if (!readable) {
      events.push({ type: "tag_not_seen", epc: asset.epc, readerId: def.readerId, at: now, zone: asset.homeZone })
      if (asset.rfid === "tag_missing") missingIds.push(asset.id)
      if (away) movedIds.push(asset.id)
      continue
    }
    const rssi = -46 - (asset.epc.charCodeAt(10) % 17)
    events.push({ type: "tag_seen", epc: asset.epc, readerId: def.readerId, at: now, zone: asset.homeZone, rssi })
    if (asset.rfid === "stale") refreshedIds.push(asset.id)
  }

  if (def.catchMoved) {
    for (const asset of assets) {
      if (asset.rfid !== "unauthorized_move" || asset.observedZone !== "portal") continue
      events.push({
        type: "tag_moved",
        epc: asset.epc,
        readerId: "RDR-PORTAL-01",
        at: now,
        zone: "portal",
        toZone: "portal",
        fromZone: asset.homeZone,
        rssi: -48,
      })
      if (!movedIds.includes(asset.id)) movedIds.push(asset.id)
    }
  }

  const foreign: ForeignTag[] = []
  if (def.foreign && !assets.some((asset) => asset.epc === FOREIGN_TAG.epc)) foreign.push(FOREIGN_TAG)

  const report: ScanReport = {
    mode,
    readerId: def.readerId,
    startedAt: now,
    finishedAt: now,
    expected: expectedAssets.length,
    seen: events.filter((event) => event.type === "tag_seen").length,
    missingIds,
    movedIds,
    refreshedIds,
    foreign,
    events,
  }
  return { assets: applyEvents(assets, events), report, readerName: readerName(def.readerId) }
}

export function claimForeign(tag: ForeignTag, now: number) {
  return unboundAsset(tag.epc, tag.rssi, tag.note, now)
}

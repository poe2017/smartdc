export type AssetType =
  | "rack"
  | "server"
  | "gpu_server"
  | "storage_array"
  | "switch"
  | "firewall"
  | "pdu"
  | "crac"
  | "ups"
  | "battery"
  | "fire"
  | "portal"
  | "reader"
  | "psu"
  | "disk"
  | "memory"
  | "nic"
  | "gpu"
  | "unknown"

export type RfidState = "in_place" | "tag_missing" | "unauthorized_move" | "stale"

export type Health = "ok" | "warning" | "offline" | "maintenance"

export type DisplayStatus = RfidState | Exclude<Health, "ok">

export type Criticality = "critical" | "high" | "medium" | "low"

export type ZoneId = "row-a" | "row-b" | "row-c" | "power" | "cooling" | "portal" | "fire"

export type RowId = "A" | "B" | "C"

export type RackRole = "compute" | "gpu" | "storage" | "network"

export interface Telemetry {
  label: string
  value: string
}

export interface LastSeen {
  readerId: string
  at: number
  rssi: number
  reads: number
}

export interface Anchor {
  position: [number, number, number]
  rotationY: number
  size: [number, number, number]
}

export interface AssetLocation {
  room: string
  zone: ZoneId
  row?: RowId
  rackId?: string
  u?: number
  uHeight?: number
  parentId?: string
  slot?: string
  depth: 0 | 1 | 2
}

export interface Asset {
  id: string
  epc: string
  name: string
  type: AssetType
  manufacturer: string
  model: string
  serial: string
  owner: string
  criticality: Criticality
  rfid: RfidState
  health: Health
  note?: string
  telemetry?: Telemetry[]
  location: AssetLocation
  homeZone: ZoneId
  observedZone: ZoneId
  lastSeen: LastSeen | null
  anchor?: Anchor
  bay?: number
  rackRole?: RackRole
}

export type ScanMode = "aisle-ab" | "row-c" | "portal" | "full"

export interface RfidEvent {
  type: "tag_seen" | "tag_not_seen" | "tag_moved"
  epc: string
  readerId: string
  at: number
  zone: ZoneId
  rssi?: number
  fromZone?: ZoneId
  toZone?: ZoneId
}

export interface ForeignTag {
  epc: string
  rssi: number
  note: string
}

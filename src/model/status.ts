import type { Asset, AssetType, Criticality, DisplayStatus, Health, RfidState, ZoneId } from "./types.ts"

export const STATUS_META: Record<DisplayStatus, { label: string; color: string }> = {
  in_place: { label: "在位", color: "#6ef0dc" },
  warning: { label: "健康告警", color: "#f0b429" },
  offline: { label: "离线", color: "#9aa6b2" },
  tag_missing: { label: "标签缺失", color: "#ff5d73" },
  unauthorized_move: { label: "异常移位", color: "#ff8a3d" },
  stale: { label: "久未读取", color: "#c084fc" },
  maintenance: { label: "维护中", color: "#7eb6ff" },
}

const RANK: Record<DisplayStatus, number> = {
  tag_missing: 0,
  unauthorized_move: 1,
  offline: 2,
  warning: 3,
  stale: 4,
  maintenance: 5,
  in_place: 6,
}

export function statusRank(status: DisplayStatus) {
  return RANK[status]
}

export function primaryStatus(asset: Asset): DisplayStatus {
  const found: DisplayStatus[] = []
  if (asset.rfid !== "in_place") found.push(asset.rfid)
  if (asset.health !== "ok") found.push(asset.health)
  if (found.length === 0) return "in_place"
  found.sort((a, b) => RANK[a] - RANK[b])
  return found[0] ?? "in_place"
}

export const TYPE_LABEL: Record<AssetType, string> = {
  rack: "机柜",
  server: "服务器",
  gpu_server: "GPU 服务器",
  storage_array: "存储阵列",
  switch: "交换机",
  firewall: "安全设备",
  pdu: "智能 PDU",
  crac: "精密空调",
  ups: "UPS",
  battery: "电池柜",
  fire: "气体灭火",
  portal: "门户读写器",
  reader: "读写器",
  psu: "电源模块",
  disk: "磁盘",
  memory: "内存",
  nic: "网卡",
  gpu: "加速卡",
  unknown: "未绑定标签",
}

export const HEALTH_LABEL: Record<Health, string> = {
  ok: "正常",
  warning: "告警",
  offline: "离线",
  maintenance: "维护中",
}

export const RFID_LABEL: Record<RfidState, string> = {
  in_place: "在位",
  tag_missing: "标签缺失",
  unauthorized_move: "异常移位",
  stale: "久未读取",
}

export const CRIT_LABEL: Record<Criticality, string> = {
  critical: "关键",
  high: "高",
  medium: "中",
  low: "低",
}

export const ZONE_LABEL: Record<ZoneId, string> = {
  "row-a": "A 排",
  "row-b": "B 排",
  "row-c": "C 排",
  power: "电力区",
  cooling: "空调区",
  portal: "门户",
  fire: "灭火区",
}

const CHASSIS = new Set<AssetType>(["server", "gpu_server", "storage_array", "switch", "firewall"])

export function isChassis(type: AssetType) {
  return CHASSIS.has(type)
}

export function isHighValue(asset: Asset) {
  return asset.criticality === "critical" || asset.criticality === "high"
}

export function faceKind(type: AssetType) {
  switch (type) {
    case "gpu_server":
      return "gpu"
    case "storage_array":
      return "storage"
    case "switch":
      return "switch"
    case "firewall":
      return "firewall"
    default:
      return "compute"
  }
}

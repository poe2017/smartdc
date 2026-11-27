import { ZONE_LABEL } from "../model/status.ts"
import type { Asset } from "../model/types.ts"

export function formatEpc(epc: string) {
  return epc.replace(/(.{4})/g, "$1 ").trim()
}

export function shortEpc(epc: string) {
  return epc.slice(-8)
}

export function formatTime(ts: number) {
  const date = new Date(ts)
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function formatRelative(ts: number, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - ts) / 1000))
  if (seconds < 60) return `${seconds} 秒前`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} 小时前`
  return `${Math.round(hours / 24)} 天前`
}

export function formatClock(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function shortPlace(asset: Asset) {
  if (asset.location.rackId && asset.location.u) {
    const slot = asset.location.slot ? ` · ${asset.location.slot}` : ""
    return `${asset.location.rackId} · U${asset.location.u}${slot}`
  }
  if (asset.type === "rack") return `${asset.location.rackId ?? ""} 整柜`
  if (asset.location.rackId) return `机柜 ${asset.location.rackId}`
  return ZONE_LABEL[asset.location.zone]
}

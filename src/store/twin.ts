import { create } from "zustand"
import { buildCatalog } from "../model/catalog.ts"
import { PRESETS, poseFor, type CameraPose } from "../model/pose.ts"
import { primaryStatus, statusRank } from "../model/status.ts"
import type { Asset, AssetType, DisplayStatus, ScanMode } from "../model/types.ts"
import type { RowFilter } from "../model/query.ts"
import { claimForeign, simulateScan, type ScanReport } from "../rfid/scan.ts"
import type { ForeignTag } from "../model/types.ts"

export const EMPTY_ASSETS: Asset[] = []

export interface AssetIndex {
  byId: Map<string, Asset>
  byRack: Map<string, Asset[]>
  children: Map<string, Asset[]>
  alerts: Asset[]
  rackIds: string[]
  summary: { tags: number; alerts: number; critical: number; racks: number }
}

export function indexAssets(assets: Asset[]): AssetIndex {
  const byId = new Map<string, Asset>()
  const byRack = new Map<string, Asset[]>()
  const children = new Map<string, Asset[]>()
  const alerts: Asset[] = []
  let critical = 0
  let racks = 0
  for (const asset of assets) {
    byId.set(asset.id, asset)
    if (asset.location.rackId) {
      const rackKey = `rack-${asset.location.rackId}`
      const list = byRack.get(rackKey)
      if (list) list.push(asset)
      else byRack.set(rackKey, [asset])
    }
    if (asset.location.parentId) {
      const list = children.get(asset.location.parentId)
      if (list) list.push(asset)
      else children.set(asset.location.parentId, [asset])
    }
    if (primaryStatus(asset) !== "in_place") alerts.push(asset)
    if (asset.criticality === "critical") critical += 1
    if (asset.type === "rack") racks += 1
  }
  alerts.sort((a, b) => statusRank(primaryStatus(a)) - statusRank(primaryStatus(b)) || a.name.localeCompare(b.name, "zh"))
  const rackIds = assets.filter((asset) => asset.type === "rack").map((asset) => asset.id).sort()
  return { byId, byRack, children, alerts, rackIds, summary: { tags: assets.length, alerts: alerts.length, critical, racks } }
}

export type Quality = "high" | "lite"
export type SideTab = "ledger" | "alerts"

export interface ScanSlice {
  phase: "idle" | "running" | "done"
  mode: ScanMode | null
  progress: number
  holdAt: number | null
  startedAt: number | null
  report: ScanReport | null
}

export interface CameraIntent extends CameraPose {
  nonce: number
  cancelled: boolean
}

const IDLE_SCAN: ScanSlice = { phase: "idle", mode: null, progress: 0, holdAt: null, startedAt: null, report: null }

function hashParams() {
  if (typeof window === "undefined") return new URLSearchParams()
  return new URLSearchParams(window.location.hash.replace(/^#/, ""))
}

function writeAssetHash(id: string | null) {
  if (typeof window === "undefined") return
  const params = hashParams()
  if (id) params.set("asset", id)
  else params.delete("asset")
  const next = params.toString()
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${next ? `#${next}` : ""}`)
}

function isScanMode(value: string | null): value is ScanMode {
  return value === "aisle-ab" || value === "row-c" || value === "portal" || value === "full"
}

function bootState() {
  const params = hashParams()
  const now = Date.now()
  let assets = buildCatalog(now)
  const requested = params.get("mode")
  const mode = isScanMode(requested) ? requested : null
  let scan: ScanSlice = IDLE_SCAN
  const flag = params.get("scan")
  if (flag === "report" || flag === "hold") {
    const chosen = mode ?? (flag === "report" ? "portal" : "aisle-ab")
    if (flag === "report") {
      const result = simulateScan(assets, chosen, now)
      assets = result.assets
      scan = { phase: "done", mode: chosen, progress: 1, holdAt: null, startedAt: now, report: result.report }
    } else {
      scan = { phase: "running", mode: chosen, progress: 0.46, holdAt: 0.46, startedAt: now, report: null }
    }
  }
  const index = indexAssets(assets)
  const requestedAsset = params.get("asset")
  const selectedId = requestedAsset && index.byId.has(requestedAsset) ? requestedAsset : null
  const selected = selectedId ? index.byId.get(selectedId) : undefined
  const camera: CameraIntent | null = selected ? { ...poseFor(selected, index.byId), nonce: 1, cancelled: false } : null
  const tab: SideTab = params.get("tab") === "alerts" ? "alerts" : "ledger"
  return { assets, index, selectedId, camera, scan, tab, camNonce: camera ? 1 : 0 }
}

const booted = bootState()

interface TwinState extends AssetIndex {
  assets: Asset[]
  selectedId: string | null
  camera: CameraIntent | null
  camNonce: number
  query: string
  typeFilter: AssetType | "all"
  statusFilter: DisplayStatus | "all"
  rowFilter: RowFilter
  highValueOnly: boolean
  tab: SideTab
  quality: Quality
  scan: ScanSlice
  select: (id: string | null) => void
  setQuery: (query: string) => void
  setTypeFilter: (type: AssetType | "all") => void
  setStatusFilter: (status: DisplayStatus | "all") => void
  setRowFilter: (row: RowFilter) => void
  setHighValueOnly: (value: boolean) => void
  setTab: (tab: SideTab) => void
  setQuality: (quality: Quality) => void
  cancelCamera: () => void
  focusPreset: (preset: keyof typeof PRESETS) => void
  startScan: (mode: ScanMode) => void
  setScanProgress: (progress: number) => void
  completeScan: () => void
  dismissScan: () => void
  claim: (tag: ForeignTag) => void
  resetDemo: () => void
}

export const useTwin = create<TwinState>((set, get) => ({
  assets: booted.assets,
  ...booted.index,
  selectedId: booted.selectedId,
  camera: booted.camera,
  camNonce: booted.camNonce,
  query: "",
  typeFilter: "all",
  statusFilter: "all",
  rowFilter: "all",
  highValueOnly: false,
  tab: booted.tab,
  quality: "high",
  scan: booted.scan,
  select: (id) => {
    const state = get()
    const next = id && state.byId.has(id) ? id : null
    writeAssetHash(next)
    if (!next) {
      set({ selectedId: null })
      return
    }
    const asset = state.byId.get(next)
    if (!asset) return
    const nonce = state.camNonce + 1
    set({ selectedId: next, camNonce: nonce, camera: { ...poseFor(asset, state.byId), nonce, cancelled: false } })
  },
  setQuery: (query) => set({ query }),
  setTypeFilter: (typeFilter) => set({ typeFilter }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setRowFilter: (rowFilter) => set({ rowFilter }),
  setHighValueOnly: (highValueOnly) => set({ highValueOnly }),
  setTab: (tab) => set({ tab }),
  setQuality: (quality) => set({ quality }),
  cancelCamera: () => {
    const camera = get().camera
    if (!camera || camera.cancelled) return
    set({ camera: { ...camera, cancelled: true } })
  },
  focusPreset: (preset) => {
    const nonce = get().camNonce + 1
    set({ camNonce: nonce, camera: { ...PRESETS[preset], nonce, cancelled: false } })
  },
  startScan: (mode) => {
    if (get().scan.phase === "running") return
    set({ scan: { phase: "running", mode, progress: 0, holdAt: null, startedAt: Date.now(), report: null } })
  },
  setScanProgress: (progress) => set((state) => ({ scan: { ...state.scan, progress } })),
  completeScan: () => {
    const state = get()
    if (state.scan.phase !== "running" || !state.scan.mode || state.scan.holdAt != null) return
    const result = simulateScan(state.assets, state.scan.mode, Date.now())
    set({
      assets: result.assets,
      ...indexAssets(result.assets),
      scan: { ...state.scan, phase: "done", progress: 1, report: result.report },
    })
  },
  dismissScan: () => set({ scan: IDLE_SCAN }),
  claim: (tag) => {
    const state = get()
    const existing = state.assets.find((asset) => asset.epc === tag.epc)
    if (existing) {
      get().select(existing.id)
      return
    }
    const asset = claimForeign(tag, Date.now())
    const assets = [...state.assets, asset]
    set({ assets, ...indexAssets(assets) })
    get().select(asset.id)
  },
  resetDemo: () => {
    const assets = buildCatalog(Date.now())
    const nonce = get().camNonce + 1
    writeAssetHash(null)
    set({
      assets,
      ...indexAssets(assets),
      selectedId: null,
      camNonce: nonce,
      camera: { ...PRESETS.overview, nonce, cancelled: false },
      scan: IDLE_SCAN,
      query: "",
      typeFilter: "all",
      statusFilter: "all",
      rowFilter: "all",
      highValueOnly: false,
      tab: "ledger",
    })
  },
}))

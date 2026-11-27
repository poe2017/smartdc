import { useEffect, useState } from "react"
import { POSES, READERS, ROOM, aisleBounds } from "../model/layout.ts"
import { STATUS_META, primaryStatus } from "../model/status.ts"
import { SCAN_MODES } from "../rfid/scan.ts"
import { useTwin } from "../store/twin.ts"
import type { ScanMode } from "../model/types.ts"
import { shortPlace } from "./format.ts"

function ScanRunner() {
  const phase = useTwin((state) => state.scan.phase)
  const startedAt = useTwin((state) => state.scan.startedAt)
  const holdAt = useTwin((state) => state.scan.holdAt)
  const setProgress = useTwin((state) => state.setScanProgress)
  const complete = useTwin((state) => state.completeScan)
  useEffect(() => {
    if (phase !== "running" || !startedAt) return
    if (holdAt != null) {
      setProgress(holdAt)
      return
    }
    const duration = 4600
    let frame = 0
    const tick = () => {
      const progress = Math.min(1, (Date.now() - startedAt) / duration)
      setProgress(progress)
      if (progress < 1) frame = requestAnimationFrame(tick)
      else complete()
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, startedAt, holdAt, setProgress, complete])
  return null
}

export function TopBar() {
  const summary = useTwin((state) => state.summary)
  const phase = useTwin((state) => state.scan.phase)
  const startScan = useTwin((state) => state.startScan)
  const resetDemo = useTwin((state) => state.resetDemo)
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const pad = (value: number) => String(value).padStart(2, "0")
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  return (
    <header className="topbar">
      <ScanRunner />
      <div className="brand">
        <span className="mark" />
        <div>
          <strong>澄湾示范机房</strong>
          <small>B1-A · RFID 数字孪生 · 虚构演示</small>
        </div>
      </div>
      <div className="stats">
        <span>标签 <b>{summary.tags}</b></span>
        <span>机柜 <b>{summary.racks}</b></span>
        <span>关键 <b>{summary.critical}</b></span>
        <span className={summary.alerts ? "is-alert" : ""}>异常 <b>{summary.alerts}</b></span>
      </div>
      <div className="top-actions">
        <time>{clock}</time>
        <button type="button" className="ghost" onClick={resetDemo}>重置演示</button>
        <button type="button" className="primary" disabled={phase === "running"} onClick={() => setOpen((value) => !value)}>
          {phase === "running" ? "盘点中" : "开始盘点"}
        </button>
        {open && (
          <>
            <button type="button" className="scrim" aria-label="关闭盘点菜单" onClick={() => setOpen(false)} />
            <div className="menu">
              <p>选择读写器</p>
              {(Object.keys(SCAN_MODES) as ScanMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    startScan(mode)
                  }}
                >
                  <strong>{SCAN_MODES[mode].label}</strong>
                  <small>{SCAN_MODES[mode].detail}</small>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </header>
  )
}

const DOCK = [
  ["overview", "总览"],
  ["aisle", "冷通道"],
  ["power", "电力区"],
  ["portal", "门户"],
] as const

export function ViewportChrome() {
  const focusPreset = useTwin((state) => state.focusPreset)
  const quality = useTwin((state) => state.quality)
  const setQuality = useTwin((state) => state.setQuality)
  return (
    <>
      <div className="corners" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <div className="stage-label">
        <b>冷通道运行</b>
        <span>拖拽旋转 · 滚轮缩放 · 右键平移 · 点击设备</span>
      </div>
      <div className="dock">
        {DOCK.map(([key, label]) => (
          <button key={key} type="button" onClick={() => focusPreset(key)}>{label}</button>
        ))}
        <button type="button" onClick={() => setQuality(quality === "high" ? "lite" : "high")}>
          {quality === "high" ? "电影" : "流畅"}
        </button>
      </div>
      <Minimap />
      <ScanConsole />
    </>
  )
}

function Minimap() {
  const rackIds = useTwin((state) => state.rackIds)
  const byId = useTwin((state) => state.byId)
  const alerts = useTwin((state) => state.alerts)
  const selectedId = useTwin((state) => state.selectedId)
  const select = useTwin((state) => state.select)
  const selected = selectedId ? byId.get(selectedId) : undefined
  const selectedRack = selected?.type === "rack" ? selected.id : selected?.location.rackId ? `rack-${selected.location.rackId}` : null
  const alertRacks = new Set(alerts.map((asset) => (asset.location.rackId ? `rack-${asset.location.rackId}` : "")))
  const aisle = aisleBounds()
  const xOf = (x: number) => ((x + ROOM.w / 2) / ROOM.w) * 128
  const yOf = (z: number) => ((ROOM.d / 2 - z) / ROOM.d) * 124
  return (
    <div className="minimap">
      <span>平面</span>
      <svg viewBox="0 0 128 124" role="img" aria-label="机房平面">
        <rect x="1" y="1" width="126" height="122" fill="#10161c" stroke="rgba(110,240,220,0.35)" />
        <rect
          x={xOf(-2.5)}
          y={yOf(aisle.zMax)}
          width={xOf(2.5) - xOf(-2.5)}
          height={yOf(aisle.zMin) - yOf(aisle.zMax)}
          fill="rgba(110,240,220,0.16)"
        />
        {Object.entries(POSES).map(([id, pose]) => {
          const asset = byId.get(id)
          if (!asset || asset.type === "reader") return null
          const w = Math.max(3.2, (pose.size[0] / ROOM.w) * 128)
          const h = Math.max(3.2, (pose.size[2] / ROOM.d) * 124)
          const on = selectedId === id
          return (
            <rect
              key={id}
              x={xOf(pose.position[0]) - w / 2}
              y={yOf(pose.position[2]) - h / 2}
              width={w}
              height={h}
              fill={on ? "#6ef0dc" : "#31404a"}
              onClick={() => select(id)}
            />
          )
        })}
        {rackIds.map((id) => {
          const rack = byId.get(id)
          if (!rack?.anchor) return null
          const w = (RACK_W / ROOM.w) * 128
          const h = (RACK_D / ROOM.d) * 124
          const on = selectedRack === id
          const alert = alertRacks.has(id)
          return (
            <rect
              key={id}
              x={xOf(rack.anchor.position[0]) - w / 2}
              y={yOf(rack.anchor.position[2]) - h / 2}
              width={w}
              height={h}
              fill={on ? "#6ef0dc" : "#243038"}
              stroke={alert ? "#ff8a3d" : "rgba(255,255,255,0.2)"}
              strokeWidth={alert ? 1.2 : 0.4}
              onClick={() => select(id)}
            />
          )
        })}
      </svg>
    </div>
  )
}

const RACK_W = 0.64
const RACK_D = 1.12

function ScanConsole() {
  const scan = useTwin((state) => state.scan)
  const byId = useTwin((state) => state.byId)
  const select = useTwin((state) => state.select)
  const dismiss = useTwin((state) => state.dismissScan)
  const claim = useTwin((state) => state.claim)
  const setTab = useTwin((state) => state.setTab)
  if (scan.phase === "idle" || !scan.mode) return null
  const mode = SCAN_MODES[scan.mode]
  const reader = READERS[mode.readerId]
  if (scan.phase === "running") {
    return (
      <section className="console">
        <header>
          <div>
            <p>盘点进行中</p>
            <h3>{mode.label}</h3>
          </div>
          <b>{Math.round(scan.progress * 100)}%</b>
        </header>
        <div className="bar"><i style={{ width: `${scan.progress * 100}%` }} /></div>
        <p className="console-note">{reader?.name ?? mode.readerId} 正在写入最近读取。扫描光幕只覆盖本次选择的区域。</p>
      </section>
    )
  }
  const report = scan.report
  if (!report) return null
  const rows = [
    ...report.missingIds.map((id) => ({ id, kind: "缺失" as const })),
    ...report.movedIds.map((id) => ({ id, kind: "移位" as const })),
    ...report.refreshedIds.map((id) => ({ id, kind: "已恢复" as const })),
  ]
  return (
    <section className="console">
      <header>
        <div>
          <p>盘点完成 · {reader?.name ?? report.readerId}</p>
          <h3>{mode.label}</h3>
        </div>
        <button type="button" className="ghost" onClick={dismiss}>关闭</button>
      </header>
      <div className="metrics">
        <span>应读 <b>{report.expected}</b></span>
        <span>读到 <b>{report.seen}</b></span>
        <span>缺失 <b>{report.missingIds.length}</b></span>
        <span>移位 <b>{report.movedIds.length}</b></span>
        <span>恢复 <b>{report.refreshedIds.length}</b></span>
        <span>外来 <b>{report.foreign.length}</b></span>
      </div>
      <div className="exceptions">
        {rows.map((row) => {
          const asset = byId.get(row.id)
          if (!asset) return null
          const status = primaryStatus(asset)
          return (
            <button key={`${row.kind}-${row.id}`} type="button" onClick={() => { select(row.id); setTab("ledger") }}>
              <i style={{ background: STATUS_META[status].color }} />
              <span>{row.kind}</span>
              <strong>{asset.name}</strong>
              <em>{shortPlace(asset)}</em>
            </button>
          )
        })}
        {report.foreign.map((tag) => (
          <button key={tag.epc} type="button" onClick={() => claim(tag)}>
            <i style={{ background: "#ff8a3d" }} />
            <span>外来</span>
            <strong>未在册标签</strong>
            <em>记入待认领</em>
          </button>
        ))}
        {rows.length === 0 && report.foreign.length === 0 && <p className="console-note">本次扫描没有新的差异。</p>}
      </div>
      <p className="console-note">已生成 {report.events.length} 条读写器事件（tag_seen / tag_not_seen / tag_moved）。健康告警不会因为读到标签而消失。</p>
    </section>
  )
}

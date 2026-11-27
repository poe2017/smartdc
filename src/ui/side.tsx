import { useMemo, useState } from "react"
import { READERS } from "../model/layout.ts"
import { bindLine, filterAssets } from "../model/query.ts"
import {
  CRIT_LABEL,
  HEALTH_LABEL,
  RFID_LABEL,
  STATUS_META,
  TYPE_LABEL,
  ZONE_LABEL,
  isHighValue,
  primaryStatus,
} from "../model/status.ts"
import type { Asset, AssetType, DisplayStatus } from "../model/types.ts"
import { EMPTY_ASSETS, useTwin } from "../store/twin.ts"
import { formatEpc, formatRelative, formatTime, shortEpc, shortPlace } from "./format.ts"

const TYPE_OPTIONS: { value: AssetType | "all"; label: string }[] = [
  { value: "all", label: "全部类型" },
  { value: "rack", label: "机柜" },
  { value: "server", label: "服务器" },
  { value: "gpu_server", label: "GPU 服务器" },
  { value: "storage_array", label: "存储阵列" },
  { value: "switch", label: "交换机" },
  { value: "firewall", label: "安全设备" },
  { value: "pdu", label: "智能 PDU" },
  { value: "crac", label: "精密空调" },
  { value: "ups", label: "UPS" },
  { value: "battery", label: "电池柜" },
  { value: "fire", label: "气体灭火" },
  { value: "portal", label: "门户读写器" },
  { value: "reader", label: "读写器" },
  { value: "psu", label: "电源模块" },
  { value: "disk", label: "磁盘" },
  { value: "memory", label: "内存" },
  { value: "nic", label: "网卡" },
  { value: "gpu", label: "加速卡" },
  { value: "unknown", label: "未绑定" },
]

const STATUS_OPTIONS: { value: DisplayStatus | "all"; label: string }[] = [
  { value: "all", label: "全部状态" },
  { value: "in_place", label: "在位" },
  { value: "warning", label: "健康告警" },
  { value: "offline", label: "离线" },
  { value: "tag_missing", label: "标签缺失" },
  { value: "unauthorized_move", label: "异常移位" },
  { value: "stale", label: "久未读取" },
  { value: "maintenance", label: "维护中" },
]

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <em className="badge" style={{ color, borderColor: `${color}88`, background: `${color}22` }}>
      {label}
    </em>
  )
}

function Welcome() {
  const summary = useTwin((state) => state.summary)
  return (
    <section className="welcome">
      <p className="kicker">机房概览</p>
      <h2>澄湾科技园 · 示范机房 B1-A</h2>
      <p>
        这是一套虚构的中型企业机房，用来演示 RFID 资产在位管理，不是任何真实设施的测绘。A/B 两排面对面形成冷通道，C 排是网络与存储。
      </p>
      <p>
        精密空调、UPS、电池柜、智能 PDU、气体灭火和门户读写器都有标签。服务器里的电源、磁盘、内存、网卡和加速卡也各自挂牌。盲板和理线位不进入台账。
      </p>
      <div className="welcome-metrics">
        <span>标签 {summary.tags}</span>
        <span>机柜 {summary.racks}</span>
        <span>未关闭异常 {summary.alerts}</span>
      </div>
    </section>
  )
}

function Passport() {
  const asset = useTwin((state) => (state.selectedId ? state.byId.get(state.selectedId) ?? null : null))
  const kids = useTwin((state) => {
    const id = state.selectedId
    if (!id) return EMPTY_ASSETS
    return state.children.get(id) ?? EMPTY_ASSETS
  })
  const byId = useTwin((state) => state.byId)
  const select = useTwin((state) => state.select)
  const [copied, setCopied] = useState(false)
  if (!asset) return <Welcome />
  const primary = primaryStatus(asset)
  const parent = asset.location.parentId ? byId.get(asset.location.parentId) : undefined
  const rackAssetId = asset.location.rackId ? `rack-${asset.location.rackId}` : null
  const reader = asset.lastSeen ? READERS[asset.lastSeen.readerId] : undefined
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asset.epc)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      setCopied(false)
    }
  }
  return (
    <article className="passport">
      <header>
        <div>
          <p className="kicker">{TYPE_LABEL[asset.type]}</p>
          <h2>{asset.name}</h2>
          <p className="model">{asset.manufacturer} {asset.model}</p>
        </div>
        <div className="badge-row">
          <Badge label={STATUS_META[primary].label} color={STATUS_META[primary].color} />
          {isHighValue(asset) && <Badge label="高价值" color="#6ef0dc" />}
        </div>
      </header>
      <div className="passport-actions">
        <button type="button" onClick={() => select(asset.id)}>在场景中定位</button>
        {parent && <button type="button" onClick={() => select(parent.id)}>上级 · {parent.name}</button>}
        {rackAssetId && rackAssetId !== asset.id && <button type="button" onClick={() => select(rackAssetId)}>所在机柜</button>}
        <button type="button" className="ghost" onClick={() => select(null)}>关闭</button>
      </div>
      <dl>
        <div>
          <dt>标签 EPC</dt>
          <dd className="epc">
            {formatEpc(asset.epc)}
            <button type="button" onClick={() => void copy()}>{copied ? "已复制" : "复制"}</button>
          </dd>
        </div>
        <div>
          <dt>序列号</dt>
          <dd>{asset.serial}</dd>
        </div>
        <div>
          <dt>绑定位置</dt>
          <dd>{bindLine(asset)}</dd>
        </div>
        <div>
          <dt>标签状态</dt>
          <dd><Badge label={RFID_LABEL[asset.rfid]} color={STATUS_META[asset.rfid].color} /></dd>
        </div>
        <div>
          <dt>健康状态</dt>
          <dd>
            <Badge
              label={HEALTH_LABEL[asset.health]}
              color={asset.health === "ok" ? "#6ef0dc" : STATUS_META[asset.health].color}
            />
          </dd>
        </div>
        <div>
          <dt>责任人 / 等级</dt>
          <dd>{asset.owner} · {CRIT_LABEL[asset.criticality]}</dd>
        </div>
        <div>
          <dt>最近读取</dt>
          <dd>
            {asset.lastSeen ? (
              <>
                {reader?.assetId ? (
                  <button type="button" className="text-link" onClick={() => select(reader.assetId ?? null)}>
                    {reader.name}
                  </button>
                ) : (
                  <span>{reader?.name ?? asset.lastSeen.readerId}</span>
                )}
                <span className="sub">{formatTime(asset.lastSeen.at)} · {formatRelative(asset.lastSeen.at)}</span>
                <span className="sub">RSSI {asset.lastSeen.rssi} dBm · 累计 {asset.lastSeen.reads.toLocaleString("zh-CN")} 次</span>
              </>
            ) : (
              "尚无读取"
            )}
          </dd>
        </div>
        {asset.observedZone !== asset.homeZone && (
          <div>
            <dt>观测区域</dt>
            <dd>应在{ZONE_LABEL[asset.homeZone]}，最近出现在{ZONE_LABEL[asset.observedZone]}</dd>
          </div>
        )}
      </dl>
      {asset.telemetry && asset.telemetry.length > 0 && (
        <ul className="telemetry">
          {asset.telemetry.map((item) => (
            <li key={item.label}><span>{item.label}</span><b>{item.value}</b></li>
          ))}
        </ul>
      )}
      {asset.note && <p className="note">{asset.note}</p>}
      {kids.length > 0 && (
        <div className="kids">
          <p>{asset.type === "rack" ? "柜内设备" : "部件标签"}</p>
          {kids.map((child) => {
            const status = primaryStatus(child)
            return (
              <button key={child.id} type="button" onClick={() => select(child.id)}>
                <i style={{ background: STATUS_META[status].color }} />
                <span>{child.location.slot ?? TYPE_LABEL[child.type]}</span>
                <strong>{child.name}</strong>
                <em>{STATUS_META[status].label}</em>
              </button>
            )
          })}
        </div>
      )}
    </article>
  )
}

function AssetRow({ asset }: { asset: Asset }) {
  const selected = useTwin((state) => state.selectedId === asset.id)
  const select = useTwin((state) => state.select)
  const status = primaryStatus(asset)
  return (
    <button type="button" className={selected ? "row is-on" : "row"} style={{ paddingLeft: 10 + asset.location.depth * 14 }} onClick={() => select(asset.id)}>
      <i style={{ background: STATUS_META[status].color }} />
      <span>
        <strong>{asset.name}</strong>
        <small>{TYPE_LABEL[asset.type]} · {shortPlace(asset)} · {shortEpc(asset.epc)}</small>
      </span>
      <em>{STATUS_META[status].label}</em>
    </button>
  )
}

function Ledger() {
  const assets = useTwin((state) => state.assets)
  const query = useTwin((state) => state.query)
  const typeFilter = useTwin((state) => state.typeFilter)
  const statusFilter = useTwin((state) => state.statusFilter)
  const rowFilter = useTwin((state) => state.rowFilter)
  const highValueOnly = useTwin((state) => state.highValueOnly)
  const setQuery = useTwin((state) => state.setQuery)
  const setTypeFilter = useTwin((state) => state.setTypeFilter)
  const setStatusFilter = useTwin((state) => state.setStatusFilter)
  const setRowFilter = useTwin((state) => state.setRowFilter)
  const setHighValueOnly = useTwin((state) => state.setHighValueOnly)
  const rows = useMemo(
    () => filterAssets(assets, { query, type: typeFilter, status: statusFilter, row: rowFilter, highValueOnly }),
    [assets, query, typeFilter, statusFilter, rowFilter, highValueOnly],
  )
  return (
    <div className="ledger">
      <div className="filters">
        <input value={query} placeholder="搜索名称、EPC、型号、机柜" onChange={(event) => setQuery(event.target.value)} />
        <div className="filter-row">
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as AssetType | "all")}>
            {TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as DisplayStatus | "all")}>
            {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <select value={rowFilter} onChange={(event) => setRowFilter(event.target.value as "all" | "A" | "B" | "C" | "infra")}>
            <option value="all">全部位置</option>
            <option value="A">A 排</option>
            <option value="B">B 排</option>
            <option value="C">C 排</option>
            <option value="infra">基础设施</option>
          </select>
          <button type="button" className={highValueOnly ? "chip is-on" : "chip"} onClick={() => setHighValueOnly(!highValueOnly)}>高价值</button>
        </div>
        <p className="count">{rows.length} 条</p>
      </div>
      <div className="list">
        {rows.length === 0 && <p className="empty">没有符合条件的标签。</p>}
        {rows.map((asset) => <AssetRow key={asset.id} asset={asset} />)}
      </div>
    </div>
  )
}

function Alerts() {
  const alerts = useTwin((state) => state.alerts)
  return (
    <div className="alerts">
      <p className="console-note">标签缺失、异常移位、久未读取，以及设备健康告警。射频状态和健康状态分开记录。</p>
      <div className="list">
        {alerts.length === 0 && <p className="empty">当前没有未关闭的异常。</p>}
        {alerts.map((asset) => {
          const status = primaryStatus(asset)
          return (
            <article key={asset.id}>
              <AssetRow asset={asset} />
              {asset.note && <p>{asset.note}</p>}
              <small>{STATUS_META[status].label} · {shortPlace(asset)}</small>
            </article>
          )
        })}
      </div>
    </div>
  )
}

export function SidePanel() {
  const tab = useTwin((state) => state.tab)
  const setTab = useTwin((state) => state.setTab)
  const alertCount = useTwin((state) => state.summary.alerts)
  return (
    <aside className="side">
      <div className="passport-wrap">
        <Passport />
      </div>
      <div className="tabs">
        <button type="button" className={tab === "ledger" ? "is-on" : ""} onClick={() => setTab("ledger")}>资产台账</button>
        <button type="button" className={tab === "alerts" ? "is-on" : ""} onClick={() => setTab("alerts")}>
          异常 <em>{alertCount}</em>
        </button>
      </div>
      {tab === "ledger" ? <Ledger /> : <Alerts />}
    </aside>
  )
}

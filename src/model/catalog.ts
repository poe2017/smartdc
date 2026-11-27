import {
  PDU_LOCAL,
  PDU_SIZE,
  POSES,
  RACK,
  ROOM_ID,
  SERVER_D,
  SERVER_W,
  SERVER_Z,
  ZONE_READER,
  localToWorld,
  rackPlacement,
  uSpan,
} from "./layout.ts"
import type {
  Anchor,
  Asset,
  AssetType,
  Criticality,
  Health,
  LastSeen,
  RackRole,
  RfidState,
  RowId,
  Telemetry,
  ZoneId,
} from "./types.ts"

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const OWNERS = {
  facility: "设施运维 · 周宁",
  cloud: "云平台 · 林可",
  data: "数据平台 · 赵衡",
  net: "网络与安全 · 陈屿",
  gpu: "GPU 平台 · 苏晚",
}

export const STORY = {
  missingGpu: "A03-gpu1-GPU-2",
  movedDisk: "B02-srv2-SSD-1",
  staleDimm: "A05-srv1-DIMM-A1",
  hotCrac: "crac-02",
  weakBattery: "bat-01",
  offlinePdu: "pdu-A04",
  offlineArray: "B06-stg2",
  maintenance: "B03-srv2",
  switchWarn: "C03-sw1",
  missingPsu: "C03-sw1-PSU-B",
}

function hash(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function epc(id: string) {
  const a = hash(id).toString(16).padStart(8, "0")
  const b = hash(`${id}#`).toString(16).padStart(8, "0")
  return (`E2801160${a}${b}`).toUpperCase()
}

function serial(id: string) {
  return `SN${hash(`${id}*`).toString(16).toUpperCase().padStart(8, "0").slice(0, 8)}`
}

function seen(id: string, zone: ZoneId, now: number, age?: number, readerId?: string): LastSeen {
  return {
    readerId: readerId ?? ZONE_READER[zone],
    at: now - (age ?? ((hash(id) % 16) + 2) * MIN),
    rssi: -47 - (hash(`${id}:r`) % 18),
    reads: 180 + (hash(`${id}:c`) % 4600),
  }
}

function zoneOf(row: RowId): ZoneId {
  if (row === "A") return "row-a"
  if (row === "B") return "row-b"
  return "row-c"
}

interface Draft {
  id: string
  name: string
  type: AssetType
  manufacturer: string
  model: string
  owner: string
  criticality: Criticality
  zone: ZoneId
  row?: RowId
  rackId?: string
  u?: number
  uHeight?: number
  parentId?: string
  slot?: string
  depth: 0 | 1 | 2
  anchor?: Anchor
  bay?: number
  rackRole?: RackRole
  health?: Health
  rfid?: RfidState
  note?: string
  telemetry?: Telemetry[]
  age?: number
  readerId?: string
  observedZone?: ZoneId
}

function materialize(draft: Draft, now: number): Asset {
  const zone = draft.zone
  return {
    id: draft.id,
    epc: epc(draft.id),
    name: draft.name,
    type: draft.type,
    manufacturer: draft.manufacturer,
    model: draft.model,
    serial: serial(draft.id),
    owner: draft.owner,
    criticality: draft.criticality,
    rfid: draft.rfid ?? "in_place",
    health: draft.health ?? "ok",
    note: draft.note,
    telemetry: draft.telemetry,
    location: {
      room: ROOM_ID,
      zone,
      row: draft.row,
      rackId: draft.rackId,
      u: draft.u,
      uHeight: draft.uHeight,
      parentId: draft.parentId,
      slot: draft.slot,
      depth: draft.depth,
    },
    homeZone: zone,
    observedZone: draft.observedZone ?? zone,
    lastSeen: draft.rfid === "tag_missing" && draft.age === undefined ? seen(draft.id, zone, now, 11 * DAY) : seen(draft.id, zone, now, draft.age, draft.readerId),
    anchor: draft.anchor,
    bay: draft.bay,
    rackRole: draft.rackRole,
  }
}

function patch(list: Asset[], id: string, partial: Partial<Asset>) {
  const index = list.findIndex((item) => item.id === id)
  if (index < 0) throw new Error(`演示数据缺少资产 ${id}`)
  const prev = list[index]
  if (!prev) return
  list[index] = {
    ...prev,
    ...partial,
    location: partial.location ? { ...prev.location, ...partial.location } : prev.location,
  }
}

interface RackPlan {
  id: string
  row: RowId
  index: number
  role: RackRole
}

const PLANS: RackPlan[] = [
  { id: "A01", row: "A", index: 0, role: "compute" },
  { id: "A02", row: "A", index: 1, role: "compute" },
  { id: "A03", row: "A", index: 2, role: "gpu" },
  { id: "A04", row: "A", index: 3, role: "compute" },
  { id: "A05", row: "A", index: 4, role: "compute" },
  { id: "A06", row: "A", index: 5, role: "network" },
  { id: "B01", row: "B", index: 0, role: "gpu" },
  { id: "B02", row: "B", index: 1, role: "compute" },
  { id: "B03", row: "B", index: 2, role: "compute" },
  { id: "B04", row: "B", index: 3, role: "gpu" },
  { id: "B05", row: "B", index: 4, role: "storage" },
  { id: "B06", row: "B", index: 5, role: "storage" },
  { id: "C01", row: "C", index: 0, role: "storage" },
  { id: "C02", row: "C", index: 1, role: "storage" },
  { id: "C03", row: "C", index: 2, role: "network" },
  { id: "C04", row: "C", index: 3, role: "network" },
]

interface ChassisSpec {
  key: string
  u: number
  h: number
  type: AssetType
  name: string
  owner: string
  criticality: Criticality
  manufacturer: string
  model: string
}

function alt(id: string, a: { manufacturer: string; model: string }, b: { manufacturer: string; model: string }) {
  return hash(id) % 2 === 0 ? a : b
}

function recipe(plan: RackPlan): ChassisSpec[] {
  const compute = (key: string, u: number, name: string, owner: string) => {
    const model = alt(plan.id + key, { manufacturer: "浪潮", model: "NF5280M7" }, { manufacturer: "戴尔", model: "PowerEdge R760" })
    return { key, u, h: 2, type: "server" as const, name, owner, criticality: "high" as const, ...model }
  }
  if (plan.role === "compute") {
    return [
      compute("srv1", 4, `${plan.id} 计算节点 1`, OWNERS.cloud),
      compute("srv2", 18, `${plan.id} 计算节点 2`, OWNERS.cloud),
      compute("srv3", 32, `${plan.id} 计算节点 3`, OWNERS.data),
    ]
  }
  if (plan.role === "gpu") {
    const gpu = alt(plan.id, { manufacturer: "戴尔", model: "PowerEdge XE9680" }, { manufacturer: "浪潮", model: "NF5688M6" })
    return [
      compute("srv1", 6, `${plan.id} 调度节点`, OWNERS.gpu),
      { key: "gpu1", u: 16, h: 4, type: "gpu_server", name: `${plan.id} GPU 节点 1`, owner: OWNERS.gpu, criticality: "critical", ...gpu },
    ]
  }
  if (plan.role === "storage") {
    const array = alt(plan.id, { manufacturer: "华为", model: "OceanStor 5310" }, { manufacturer: "戴尔", model: "PowerStore 5200T" })
    return [
      { key: "stg1", u: 8, h: 4, type: "storage_array", name: `${plan.id} 存储阵列 1`, owner: OWNERS.data, criticality: "critical", ...array },
      { key: "stg2", u: 24, h: 4, type: "storage_array", name: `${plan.id} 存储阵列 2`, owner: OWNERS.data, criticality: "critical", ...array },
    ]
  }
  const core = plan.row === "C"
  const sw = alt(plan.id, { manufacturer: "华为", model: "CloudEngine 6881" }, { manufacturer: "新华三", model: "S6850-56HF" })
  return [
    { key: "sw1", u: 16, h: 1, type: "switch", name: core ? `${plan.id} 核心交换机 1` : `${plan.id} TOR 交换机 1`, owner: OWNERS.net, criticality: core ? "critical" : "high", ...sw },
    { key: "sw2", u: 18, h: 1, type: "switch", name: core ? `${plan.id} 核心交换机 2` : `${plan.id} TOR 交换机 2`, owner: OWNERS.net, criticality: core ? "critical" : "high", ...sw },
    { key: "fw1", u: 28, h: 2, type: "firewall", name: `${plan.id} 边界防火墙`, owner: OWNERS.net, criticality: "critical", manufacturer: "深信服", model: "NGAF 2000" },
  ]
}

function chassisTelemetry(spec: ChassisSpec, id: string): Telemetry[] {
  const n = hash(id)
  if (spec.type === "gpu_server") {
    return [
      { label: "功耗", value: `${(4.4 + (n % 20) / 10).toFixed(1)} kW` },
      { label: "进风", value: `${21 + (n % 4)} °C` },
      { label: "加速卡", value: "2× A800 80GB" },
    ]
  }
  if (spec.type === "storage_array") {
    return [
      { label: "池使用率", value: `${46 + (n % 28)}%` },
      { label: "控制器", value: "双控在线" },
      { label: "进风", value: `${22 + (n % 3)} °C` },
    ]
  }
  if (spec.type === "switch") {
    return [
      { label: "上行", value: "100GbE ×2" },
      { label: "温度", value: `${39 + (n % 8)} °C` },
    ]
  }
  if (spec.type === "firewall") {
    return [
      { label: "会话", value: `${(8 + (n % 12)) / 10} 万` },
      { label: "吞吐", value: `${1 + (n % 4)} Gbps` },
    ]
  }
  return [
    { label: "功耗", value: `${260 + (n % 280)} W` },
    { label: "进风", value: `${21 + (n % 5)} °C` },
    { label: "带外", value: "BMC 在线" },
  ]
}

interface PartSpec {
  slot: string
  type: AssetType
  name: string
  manufacturer: string
  model: string
  bay?: number
  criticality?: Criticality
}

function partsFor(spec: ChassisSpec, id: string): PartSpec[] {
  const psuModel = spec.type === "gpu_server" ? "DPS-2000AB" : spec.type === "storage_array" ? "DPS-1600CB" : "DPS-800AB"
  const parts: PartSpec[] = [
    { slot: "PSU-A", type: "psu", name: "电源模块 A", manufacturer: "台达", model: psuModel, bay: 0, criticality: "high" },
    { slot: "PSU-B", type: "psu", name: "电源模块 B", manufacturer: "台达", model: psuModel, bay: 1, criticality: "high" },
  ]
  if (spec.type === "switch") {
    parts.push({ slot: "MOD-1", type: "nic", name: "上行模块", manufacturer: spec.manufacturer, model: "100GE QSFP28", criticality: "high" })
    return parts
  }
  const diskA = hash(id) % 2 === 0 ? { manufacturer: "三星", model: "PM9A3 1.92TB" } : { manufacturer: "铠侠", model: "CM7-R 3.84TB" }
  parts.push(
    { slot: "SSD-0", type: "disk", name: "系统盘", ...diskA, bay: 0 },
    { slot: "SSD-1", type: "disk", name: "数据盘", manufacturer: "三星", model: "PM9A3 3.84TB", bay: 1 },
  )
  if (spec.type === "storage_array") {
    parts.push(
      { slot: "SSD-2", type: "disk", name: "数据盘 2", manufacturer: "铠侠", model: "CM7-R 7.68TB", bay: 2 },
      { slot: "SSD-3", type: "disk", name: "数据盘 3", manufacturer: "铠侠", model: "CM7-R 7.68TB", bay: 3 },
    )
  } else {
    parts.push(
      { slot: "DIMM-A1", type: "memory", name: "内存 A1", manufacturer: "三星", model: "64GB DDR5-5600" },
      { slot: "DIMM-B1", type: "memory", name: "内存 B1", manufacturer: "三星", model: "64GB DDR5-5600" },
    )
  }
  parts.push({ slot: "NIC-1", type: "nic", name: spec.type === "firewall" ? "业务网卡" : "网卡", manufacturer: "英伟达", model: "ConnectX-6 Lx 25GbE", criticality: "high" })
  if (spec.type === "gpu_server") {
    parts.push(
      { slot: "GPU-1", type: "gpu", name: "加速卡 1", manufacturer: "英伟达", model: "A800 80GB", bay: 0, criticality: "critical" },
      { slot: "GPU-2", type: "gpu", name: "加速卡 2", manufacturer: "英伟达", model: "A800 80GB", bay: 1, criticality: "critical" },
    )
  }
  return parts
}

function pduTelemetry(id: string): Telemetry[] {
  const n = hash(id)
  const amp = (7 + (n % 70) / 10).toFixed(1)
  return [
    { label: "A 路电流", value: `${amp} A` },
    { label: "功率", value: `${(1.4 + (n % 30) / 10).toFixed(1)} kW` },
    { label: "计量", value: "在线" },
  ]
}

const INFRA: Draft[] = [
  { id: "crac-01", name: "精密空调 1", type: "crac", manufacturer: "维谛", model: "Liebert PEX4 35kW", owner: OWNERS.facility, criticality: "critical", zone: "cooling", depth: 0, telemetry: [{ label: "送风", value: "18.6 °C" }, { label: "回风", value: "24.2 °C" }, { label: "湿度", value: "46%" }, { label: "运行", value: "压缩机制冷" }] },
  { id: "crac-02", name: "精密空调 2", type: "crac", manufacturer: "维谛", model: "Liebert PEX4 35kW", owner: OWNERS.facility, criticality: "critical", zone: "cooling", depth: 0 },
  { id: "ups-01", name: "UPS 主机", type: "ups", manufacturer: "施耐德", model: "Galaxy VS 80kVA", owner: OWNERS.facility, criticality: "critical", zone: "power", depth: 0, telemetry: [{ label: "负载", value: "42%" }, { label: "输出", value: "380 V" }, { label: "后备", value: "28 min" }, { label: "模式", value: "在线双变换" }] },
  { id: "bat-01", name: "电池柜 1", type: "battery", manufacturer: "维谛", model: "12V×32 电池柜", owner: OWNERS.facility, criticality: "high", zone: "power", depth: 0 },
  { id: "bat-02", name: "电池柜 2", type: "battery", manufacturer: "维谛", model: "12V×32 电池柜", owner: OWNERS.facility, criticality: "high", zone: "power", depth: 0, telemetry: [{ label: "组电压", value: "432 V" }, { label: "单体离散", value: "正常" }, { label: "温度", value: "24 °C" }] },
  { id: "fire-01", name: "七氟丙烷钢瓶组", type: "fire", manufacturer: "海湾", model: "预制灭火装置 4×90L", owner: OWNERS.facility, criticality: "critical", zone: "fire", depth: 0, telemetry: [{ label: "瓶组压力", value: "4.2 MPa" }, { label: "分区", value: "机房 A 区" }, { label: "手自动", value: "自动" }], note: "钢瓶为瓶组部件，标签挂在控制盘与瓶组框架上，按一套资产管理。" },
  { id: "portal-in", name: "南门进向通道", type: "portal", manufacturer: "英频杰", model: "R700 通道读头", owner: OWNERS.facility, criticality: "critical", zone: "portal", depth: 0, note: "覆盖南门通道内侧。异常离场标签会先在这里被读到。" },
  { id: "portal-out", name: "南门出向读头", type: "portal", manufacturer: "英频杰", model: "R700 通道读头", owner: OWNERS.facility, criticality: "high", zone: "portal", depth: 0, note: "覆盖南门通道外侧，用于方向判断。" },
  { id: "reader-ab", name: "冷通道天线", type: "reader", manufacturer: "英频杰", model: "R700 固定天线", owner: OWNERS.facility, criticality: "high", zone: "row-a", depth: 0, note: "吊装在冷通道上方，覆盖 A/B 两排机柜正面。" },
  { id: "reader-c", name: "C 列天线", type: "reader", manufacturer: "英频杰", model: "R700 固定天线", owner: OWNERS.facility, criticality: "high", zone: "row-c", depth: 0, note: "覆盖 C 排网络与存储机柜。" },
  { id: "reader-pwr", name: "电力区天线", type: "reader", manufacturer: "英频杰", model: "R700 固定天线", owner: OWNERS.facility, criticality: "high", zone: "power", depth: 0 },
  { id: "reader-cool", name: "空调区天线", type: "reader", manufacturer: "英频杰", model: "R700 固定天线", owner: OWNERS.facility, criticality: "medium", zone: "cooling", depth: 0 },
  { id: "reader-fire", name: "灭火区天线", type: "reader", manufacturer: "英频杰", model: "R700 固定天线", owner: OWNERS.facility, criticality: "medium", zone: "fire", depth: 0 },
  { id: "reader-hh", name: "手持盘点机 HH-07", type: "reader", manufacturer: "英频杰", model: "手持读写器", owner: OWNERS.facility, criticality: "high", zone: "portal", depth: 0, note: "平时扣在入口坞站。冷通道盘点由这台手持机模拟。" },
]

function applyStory(list: Asset[], now: number) {
  patch(list, STORY.missingGpu, {
    rfid: "tag_missing",
    note: "加速卡仍插在槽位，标签无射频响应。现场判断为标签脱落或损坏，卡本身未被取走。",
    lastSeen: seen(STORY.missingGpu, "row-a", now, 11 * DAY),
  })
  patch(list, STORY.movedDisk, {
    rfid: "unauthorized_move",
    criticality: "high",
    observedZone: "portal",
    note: "数据盘标签最近由南门通道读到，不在 B02 机柜天线覆盖内。需要立即核对盘体是否还在槽位。",
    lastSeen: seen(STORY.movedDisk, "portal", now, 26 * MIN, "RDR-PORTAL-01"),
  })
  patch(list, STORY.staleDimm, {
    rfid: "stale",
    note: "内存标签超过 48 小时没有读到。可能被金属遮挡，也可能标签已经失效。",
    lastSeen: seen(STORY.staleDimm, "row-a", now, 54 * HOUR),
  })
  patch(list, STORY.hotCrac, {
    health: "warning",
    note: "回风温度持续高于 28°C。建议检查冷通道封闭、过滤网和该区负载。",
    telemetry: [
      { label: "送风", value: "19.4 °C" },
      { label: "回风", value: "29.1 °C" },
      { label: "湿度", value: "58%" },
      { label: "告警", value: "回风温度高" },
    ],
  })
  patch(list, STORY.weakBattery, {
    health: "warning",
    note: "电池组单体电压离散度超阈，建议安排核对性放电。",
    telemetry: [
      { label: "组电压", value: "428 V" },
      { label: "最高单体", value: "13.9 V" },
      { label: "最低单体", value: "12.6 V" },
      { label: "告警", value: "单体离散" },
    ],
  })
  patch(list, STORY.offlinePdu, {
    health: "offline",
    note: "计量网关离线，插座侧指示灯仍亮。RFID 标签还在机柜里，和通信中断不是同一件事。",
    telemetry: [
      { label: "计量", value: "网关离线" },
      { label: "标签", value: "仍在 A04" },
      { label: "上次电流", value: "9.4 A" },
    ],
  })
  patch(list, STORY.offlineArray, {
    health: "offline",
    note: "阵列控制器带外不可达，盘笼指示灯熄灭。标签仍在 B06 覆盖范围内。",
    telemetry: [
      { label: "控制器", value: "不可达" },
      { label: "带外", value: "超时" },
      { label: "标签", value: "在位" },
    ],
  })
  patch(list, STORY.maintenance, {
    health: "maintenance",
    note: "计划内维护：内存扩容，变更窗口到今天 22:00。标签应保持在位。",
    telemetry: [
      { label: "变更", value: "内存扩容" },
      { label: "窗口", value: "今日 22:00 前" },
      { label: "带外", value: "维护模式" },
    ],
  })
  patch(list, STORY.switchWarn, {
    health: "warning",
    note: "电源冗余失效，目前只有电源模块 A 在线。",
    telemetry: [
      { label: "电源", value: "冗余失效" },
      { label: "上行", value: "100GbE ×2" },
      { label: "温度", value: "47 °C" },
    ],
  })
  patch(list, STORY.missingPsu, {
    rfid: "tag_missing",
    note: "模块在位指示灯不亮，标签也没有响应。需要确认是模块被拔出，还是只是标签损坏。",
    lastSeen: seen(STORY.missingPsu, "row-c", now, 6 * HOUR),
  })
}

export function buildCatalog(now = Date.now()): Asset[] {
  const drafts: Draft[] = []

  for (const item of INFRA) {
    const pose = POSES[item.id]
    if (!pose) throw new Error(`缺少空间位姿 ${item.id}`)
    drafts.push({
      ...item,
      anchor: { position: pose.position, rotationY: pose.rotationY, size: pose.size },
    })
  }

  for (const plan of PLANS) {
    const place = rackPlacement(plan.row, plan.index)
    const zone = zoneOf(plan.row)
    const rackAssetId = `rack-${plan.id}`
    drafts.push({
      id: rackAssetId,
      name: `机柜 ${plan.id}`,
      type: "rack",
      manufacturer: "图腾",
      model: "42U 服务器机柜",
      owner: OWNERS.facility,
      criticality: "high",
      zone,
      row: plan.row,
      rackId: plan.id,
      depth: 0,
      rackRole: plan.role,
      anchor: {
        position: [place.x, RACK.h / 2, place.z],
        rotationY: place.rot,
        size: [RACK.w, RACK.h, RACK.d],
      },
    })
    drafts.push({
      id: `pdu-${plan.id}`,
      name: `${plan.id} 智能 PDU`,
      type: "pdu",
      manufacturer: "施耐德",
      model: "计量式机架 PDU",
      owner: OWNERS.facility,
      criticality: "high",
      zone,
      row: plan.row,
      rackId: plan.id,
      parentId: rackAssetId,
      slot: "PDU-A",
      depth: 1,
      telemetry: pduTelemetry(`pdu-${plan.id}`),
      anchor: {
        position: localToWorld(place, PDU_LOCAL),
        rotationY: place.rot,
        size: PDU_SIZE,
      },
    })

    for (const spec of recipe(plan)) {
      const id = `${plan.id}-${spec.key}`
      const span = uSpan(spec.u, spec.h)
      drafts.push({
        id,
        name: spec.name,
        type: spec.type,
        manufacturer: spec.manufacturer,
        model: spec.model,
        owner: spec.owner,
        criticality: spec.criticality,
        zone,
        row: plan.row,
        rackId: plan.id,
        u: spec.u,
        uHeight: spec.h,
        parentId: rackAssetId,
        depth: 1,
        telemetry: chassisTelemetry(spec, id),
        anchor: {
          position: localToWorld(place, [0, span.y, SERVER_Z]),
          rotationY: place.rot,
          size: [SERVER_W, span.height, SERVER_D],
        },
      })
      for (const part of partsFor(spec, id)) {
        drafts.push({
          id: `${id}-${part.slot}`,
          name: part.name,
          type: part.type,
          manufacturer: part.manufacturer,
          model: part.model,
          owner: spec.owner,
          criticality: part.criticality ?? "medium",
          zone,
          row: plan.row,
          rackId: plan.id,
          u: spec.u,
          uHeight: spec.h,
          parentId: id,
          slot: part.slot,
          depth: 2,
          bay: part.bay,
        })
      }
    }
  }

  const assets = drafts.map((draft) => materialize(draft, now))
  applyStory(assets, now)
  return assets
}

export function unboundAsset(epcCode: string, rssi: number, note: string, now: number): Asset {
  return {
    id: `unbound-${epcCode.slice(-4).toLowerCase()}`,
    epc: epcCode,
    name: "待认领标签",
    type: "unknown",
    manufacturer: "未知",
    model: "未绑定",
    serial: "—",
    owner: "未分配",
    criticality: "medium",
    rfid: "unauthorized_move",
    health: "ok",
    note,
    location: { room: ROOM_ID, zone: "portal", depth: 0 },
    homeZone: "portal",
    observedZone: "portal",
    lastSeen: { readerId: "RDR-PORTAL-01", at: now, rssi, reads: 1 },
  }
}

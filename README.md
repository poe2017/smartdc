# 澄湾示范机房 · RFID 数字孪生

一套可在浏览器里走动的中型企业机房数字孪生原型。场景、标签和告警都是虚构演示数据，不是任何真实机房的测绘。

机柜、服务器、存储、交换机，以及机箱里的电源、磁盘、内存、网卡和加速卡，都有独立的 RFID 资产护照。可以检索台账、在三维场景里定位，也可以跑一次模拟盘点，看缺失、移位和外来标签。

## 环境

- Node.js 20 或更高
- 支持 WebGL 的桌面浏览器

## 安装和运行

```bash
npm install
npm run dev
```

开发服务器默认开在 [http://127.0.0.1:43127](http://127.0.0.1:43127)。

```bash
npm test        # RFID 事件归约的节点测试
npm run build   # 类型检查并构建
npm run preview # 预览构建结果
```

## 演示里有什么

虚构场地是「澄湾科技园 B1-A」：三列机柜、一条冷通道、一条热通道，加上精密空调、UPS、电池柜、智能 PDU、七氟丙烷钢瓶组和南门 RFID 通道。

开机时台账里已经有一批异常，用来走查，而不是等盘点才出现：

| 现象 | 例子 |
| --- | --- |
| 标签缺失 | A03 GPU 节点的加速卡 2，卡还在，标签无响应 |
| 异常移位 | B02 计算节点 2 的数据盘，最近由南门通道读到 |
| 久未读取 | A05 计算节点 1 的内存 A1，超过 48 小时无读取 |
| 健康告警 | 精密空调 2 回风温度偏高，电池柜 1 单体电压离散 |
| 离线 | A04 智能 PDU 计量网关离线，但标签仍在位 |
| 维护中 | B03 计算节点 2 处于内存扩容窗口 |

机柜里其余 U 位是盲板和理线位，不单独挂牌。

## 怎么操作

- 拖拽旋转，滚轮缩放，右键平移。左侧可切到总览、冷通道、电力区、门户。
- 点场景里的机柜、设备或部件，或在右侧台账里点一条记录。两边会一起高亮，并打开资产护照。
- 选中服务器后，机柜侧面会展开部件全息条，可直接点电源、磁盘、内存、网卡、加速卡。
- 「开始盘点」可选冷通道手持、C 列、门户复核或全室轮询。扫描光幕扫过对应区域，结束后给出应读 / 实读 / 缺失 / 移位 / 外来标签。
- 门户复核会发现一枚未在册标签，可以「记入待认领」。
- 健康告警不会因为标签被读到就消失。久未读取的标签，在它所属区域被扫到后会恢复为在位。
- `Esc` 取消选中。右上角「重置演示」恢复初始数据。

深链示例：`http://127.0.0.1:43127/#asset=B02-srv2-SSD-1`

## RFID 模型

资产上有两条互不覆盖的状态：

- `rfid`：在位、标签缺失、异常移位、久未读取
- `health`：正常、告警、离线、维护中

界面上的主徽章取更严重的一条。护照里两条都看得到，所以「PDU 通信中断但标签仍在机柜里」这种差别不会被揉成一个状态。

真实中间件以后可以按标签喂事件，不用改三维场景。事件定义在 `src/rfid/scan.ts`：

```ts
type RfidEvent =
  | { type: "tag_seen"; epc: string; readerId: string; at: number; zone: ZoneId; rssi?: number }
  | { type: "tag_not_seen"; epc: string; readerId: string; at: number; zone: ZoneId }
  | { type: "tag_moved"; epc: string; readerId: string; at: number; zone: ZoneId; fromZone?: ZoneId; toZone?: ZoneId; rssi?: number }
```

`reduceAsset` 处理单条事件，`applyEvents` 把一批事件折叠进资产列表，`simulateScan` 是现在的前端模拟器。盘点报告里的 `events` 就是这批记录。

主要文件：

- `src/model/catalog.ts` 演示资产、EPC 和预设异常
- `src/model/layout.ts` 房间、机柜和读写器的空间位置
- `src/model/types.ts` 资产、锚点和事件类型
- `src/store/twin.ts` 选择、筛选、盘点进度
- `src/scene/` 三维机房
- `src/ui/` 护照、台账、异常和盘点条

标签号是 96-bit 十六进制 EPC，前缀 `E2801160`，由资产 id 稳定生成，方便和以后的读写器缓存对齐。

## 截图

- [机房总览](docs/screenshots/01-room.png)
- [资产护照与部件条](docs/screenshots/02-passport.png)
- [门户盘点与异常](docs/screenshots/03-scan.png)

## 技术栈

Vite、React、TypeScript、Three.js、React Three Fiber、Tailwind CSS。数据全在浏览器里，没有账号，也没有后端。

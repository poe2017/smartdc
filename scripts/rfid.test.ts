import assert from "node:assert/strict"
import { STORY, buildCatalog } from "../src/model/catalog.ts"
import { primaryStatus } from "../src/model/status.ts"
import { reduceAsset } from "../src/rfid/scan.ts"
import { FOREIGN_TAG, claimForeign, simulateScan } from "../src/rfid/scan.ts"

const now = Date.parse("2026-11-27T18:42:00+08:00")
const assets = buildCatalog(now)

const ids = new Set<string>()
const epcs = new Set<string>()
for (const asset of assets) {
  assert.equal(ids.has(asset.id), false, `重复 id ${asset.id}`)
  assert.equal(epcs.has(asset.epc), false, `重复 EPC ${asset.epc}`)
  ids.add(asset.id)
  epcs.add(asset.epc)
  assert.equal(asset.epc.length, 24)
  assert.equal(asset.epc.startsWith("E280"), true)
  if (asset.location.u && asset.location.uHeight) {
    assert.ok(asset.location.u + asset.location.uHeight - 1 <= 42, asset.id)
  }
  if (asset.location.parentId) assert.equal(ids.has(asset.location.parentId) || assets.some((item) => item.id === asset.location.parentId), true)
  if (asset.anchor) asset.anchor.position.forEach((value) => assert.ok(Number.isFinite(value)))
}

const byId = new Map(assets.map((asset) => [asset.id, asset]))
assert.equal(byId.get(STORY.missingGpu)?.rfid, "tag_missing")
assert.equal(byId.get(STORY.movedDisk)?.rfid, "unauthorized_move")
assert.equal(byId.get(STORY.movedDisk)?.observedZone, "portal")
assert.equal(byId.get(STORY.staleDimm)?.rfid, "stale")
assert.equal(byId.get(STORY.hotCrac)?.health, "warning")
assert.equal(byId.get(STORY.offlinePdu)?.health, "offline")
assert.equal(byId.get(STORY.offlinePdu)?.rfid, "in_place")
assert.equal(byId.get(STORY.maintenance)?.health, "maintenance")
assert.ok((byId.get("rack-A01")?.anchor?.position.length ?? 0) === 3)

const aisle = simulateScan(assets, "aisle-ab", now + 5000)
const aisleById = new Map(aisle.assets.map((asset) => [asset.id, asset]))
assert.equal(aisleById.get(STORY.staleDimm)?.rfid, "in_place")
assert.ok((aisleById.get(STORY.staleDimm)?.lastSeen?.at ?? 0) >= now + 5000)
assert.equal(aisle.report.refreshedIds.includes(STORY.staleDimm), true)
assert.equal(aisleById.get(STORY.missingGpu)?.rfid, "tag_missing")
assert.equal(aisleById.get(STORY.missingGpu)?.lastSeen?.at, byId.get(STORY.missingGpu)?.lastSeen?.at)
assert.equal(aisleById.get(STORY.movedDisk)?.rfid, "unauthorized_move")
assert.equal(aisleById.get(STORY.movedDisk)?.lastSeen?.readerId, "RDR-PORTAL-01")
assert.equal(aisleById.get(STORY.offlinePdu)?.health, "offline")
assert.ok((aisleById.get(STORY.offlinePdu)?.lastSeen?.reads ?? 0) > (byId.get(STORY.offlinePdu)?.lastSeen?.reads ?? 0))
assert.equal(aisle.report.missingIds.includes(STORY.missingGpu), true)
assert.equal(aisle.report.movedIds.includes(STORY.movedDisk), true)
assert.equal(aisle.report.foreign.length, 0)

const portal = simulateScan(assets, "portal", now + 8000)
assert.equal(portal.report.foreign.length, 1)
assert.equal(portal.report.foreign[0]?.epc, FOREIGN_TAG.epc)
assert.equal(portal.report.movedIds.includes(STORY.movedDisk), true)
const portalDisk = portal.assets.find((asset) => asset.id === STORY.movedDisk)
assert.equal(portalDisk?.rfid, "unauthorized_move")
assert.equal(portalDisk?.lastSeen?.readerId, "RDR-PORTAL-01")
assert.equal(portalDisk?.health, "ok")
assert.equal(primaryStatus(byId.get(STORY.missingGpu)!), "tag_missing")
assert.equal(primaryStatus(byId.get(STORY.offlineArray)!), "offline")

const claimed = [...portal.assets, claimForeign(FOREIGN_TAG, now + 9000)]
const again = simulateScan(claimed, "portal", now + 9000)
assert.equal(again.report.foreign.length, 0)

const server = byId.get("A01-srv1")
assert.ok(server)
const moved = reduceAsset(server, {
  type: "tag_seen",
  epc: server.epc,
  readerId: "RDR-PORTAL-01",
  at: now,
  zone: "portal",
  rssi: -50,
})
assert.equal(moved.rfid, "unauthorized_move")
assert.equal(moved.health, server.health)

const full = simulateScan(assets, "full", now + 12000)
const fullDisk = full.assets.find((asset) => asset.id === STORY.movedDisk)
assert.equal(fullDisk?.rfid, "unauthorized_move")
assert.equal(fullDisk?.observedZone, "portal")
assert.equal(full.report.missingIds.includes(STORY.missingPsu), true)

console.log(`rfid ok · ${assets.length} assets · aisle seen ${aisle.report.seen}/${aisle.report.expected}`)

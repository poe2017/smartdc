import * as THREE from "three"
import { UH, SERVER_W } from "../model/layout.ts"
import { canvasTexture, mat } from "./materials.ts"

const cache = new Map<string, THREE.CanvasTexture>()
const materialCache = new Map<string, THREE.MeshStandardMaterial>()
const arrayCache = new Map<string, THREE.MeshStandardMaterial[]>()

function ctx2d(width: number, height: number) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("无法创建画布")
  return { canvas, ctx }
}

export function tileTexture(cold: boolean) {
  const key = cold ? "tile-cold" : "tile"
  const hit = cache.get(key)
  if (hit) return hit
  const { canvas, ctx } = ctx2d(256, 256)
  ctx.fillStyle = cold ? "#16383c" : "#222830"
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = cold ? "#0e2c30" : "#141a21"
  ctx.fillRect(14, 14, 228, 228)
  ctx.strokeStyle = cold ? "rgba(140,255,236,0.28)" : "rgba(255,255,255,0.16)"
  ctx.strokeRect(14.5, 14.5, 227, 227)
  ctx.fillStyle = cold ? "#071416" : "#07090c"
  for (let y = 36; y < 220; y += 18) {
    for (let x = 36; x < 220; x += 18) {
      ctx.beginPath()
      ctx.arc(x, y, cold ? 3.4 : 2.6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const texture = canvasTexture(canvas)
  cache.set(key, texture)
  return texture
}

export function wallTexture() {
  const hit = cache.get("wall")
  if (hit) return hit
  const { canvas, ctx } = ctx2d(512, 512)
  ctx.fillStyle = "#161c24"
  ctx.fillRect(0, 0, 512, 512)
  for (let x = 0; x < 512; x += 86) {
    ctx.fillStyle = "rgba(255,255,255,0.035)"
    ctx.fillRect(x, 0, 2, 512)
    ctx.fillStyle = "rgba(0,0,0,0.35)"
    ctx.fillRect(x + 2, 0, 4, 512)
  }
  for (let y = 40; y < 512; y += 120) {
    ctx.fillStyle = "rgba(0,0,0,0.28)"
    ctx.fillRect(0, y, 512, 3)
  }
  const texture = canvasTexture(canvas, [2.4, 1.6])
  cache.set("wall", texture)
  return texture
}

export function rackPlate(text: string) {
  const key = `plate:${text}`
  const hit = cache.get(key)
  if (hit) return hit
  const { canvas, ctx } = ctx2d(256, 64)
  ctx.fillStyle = "#0b1014"
  ctx.fillRect(0, 0, 256, 64)
  ctx.strokeStyle = "#6ef0dc"
  ctx.lineWidth = 3
  ctx.strokeRect(4, 4, 248, 56)
  ctx.fillStyle = "#e7fff8"
  ctx.font = "600 34px 'IBM Plex Mono', monospace"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(text, 128, 34)
  const texture = canvasTexture(canvas)
  cache.set(key, texture)
  return texture
}

export function floorDecal(text: string) {
  const key = `decal:${text}`
  const hit = cache.get(key)
  if (hit) return hit
  const { canvas, ctx } = ctx2d(512, 128)
  ctx.clearRect(0, 0, 512, 128)
  ctx.strokeStyle = "rgba(110,240,220,0.55)"
  ctx.lineWidth = 4
  ctx.strokeRect(8, 16, 496, 96)
  ctx.fillStyle = "rgba(214,255,246,0.82)"
  ctx.font = "600 54px 'IBM Plex Mono', monospace"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(text, 256, 66)
  const texture = canvasTexture(canvas)
  cache.set(key, texture)
  return texture
}

export function lcdTexture(lines: string[], accent = "#8dffe8") {
  const key = `lcd:${accent}:${lines.join("|")}`
  const hit = cache.get(key)
  if (hit) return hit
  const { canvas, ctx } = ctx2d(320, 160)
  ctx.fillStyle = "#061014"
  ctx.fillRect(0, 0, 320, 160)
  ctx.strokeStyle = "#1c4e4a"
  ctx.lineWidth = 4
  ctx.strokeRect(6, 6, 308, 148)
  lines.forEach((line, index) => {
    ctx.fillStyle = index === 0 ? accent : "#b7d4cf"
    ctx.font = `${index === 0 ? 700 : 500} ${index === 0 ? 42 : 22}px 'IBM Plex Mono', monospace`
    ctx.textAlign = "left"
    ctx.textBaseline = "middle"
    ctx.fillText(line, 20, 48 + index * 36)
  })
  const texture = canvasTexture(canvas)
  cache.set(key, texture)
  return texture
}

export function railTexture() {
  const hit = cache.get("rail")
  if (hit) return hit
  const { canvas, ctx } = ctx2d(80, 1024)
  ctx.clearRect(0, 0, 80, 1024)
  const slot = 1024 / 42
  ctx.font = "600 18px 'IBM Plex Mono', monospace"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  for (let u = 1; u <= 42; u++) {
    const y = (42 - u) * slot + slot / 2
    ctx.fillStyle = "rgba(190,210,214,0.35)"
    ctx.fillRect(62, y, 14, 1)
    if (u % 2 === 0 || u === 1 || u === 42) {
      ctx.fillStyle = "#d5e4e6"
      ctx.fillText(String(u), 32, y)
    }
  }
  const texture = canvasTexture(canvas)
  cache.set("rail", texture)
  return texture
}

const OCCUPIED: Record<string, [number, number][]> = {
  compute: [[4, 2], [18, 2], [32, 2]],
  gpu: [[6, 2], [16, 4]],
  storage: [[8, 4], [24, 4]],
  network: [[16, 1], [18, 1], [28, 2]],
}

export function blankingTexture(role: string) {
  const key = `blank:${role}`
  const hit = cache.get(key)
  if (hit) return hit
  const { canvas, ctx } = ctx2d(256, 1024)
  const ranges = OCCUPIED[role] ?? []
  const slot = 1024 / 42
  for (let u = 1; u <= 42; u++) {
    const y = (42 - u) * slot
    const taken = ranges.some(([start, height]) => u >= start && u < start + height)
    ctx.fillStyle = taken ? "#07090c" : u % 2 === 0 ? "#141a22" : "#10161c"
    ctx.fillRect(0, y + 1, 256, slot - 2)
    if (!taken) {
      ctx.fillStyle = "rgba(255,255,255,0.05)"
      ctx.fillRect(8, y + 2, 240, 1)
    }
  }
  const texture = canvasTexture(canvas)
  cache.set(key, texture)
  return texture
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function paintFront(ctx: CanvasRenderingContext2D, w: number, h: number, kind: string, model: string) {
  ctx.fillStyle = "#14181e"
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = "#3a4654"
  ctx.lineWidth = Math.max(2, h * 0.035)
  ctx.strokeRect(3, 3, w - 6, h - 6)
  ctx.fillStyle = "#c9d5de"
  ctx.font = `600 ${Math.max(11, Math.floor(h * (kind === "switch" ? 0.34 : 0.16)))}px "IBM Plex Mono", monospace`
  ctx.textAlign = "left"
  ctx.textBaseline = "middle"
  ctx.fillText(model, 14, kind === "switch" ? h * 0.5 : h * 0.28)

  const bay = (x: number, y: number, bw: number, bh: number) => {
    ctx.fillStyle = "#0a0d11"
    roundRect(ctx, x, y, bw, bh, 4)
    ctx.fill()
    ctx.strokeStyle = "#2c3642"
    ctx.stroke()
    ctx.fillStyle = "#6ef0dc"
    ctx.fillRect(x + 6, y + bh * 0.45, 8, 3)
  }

  if (kind === "switch") {
    const left = w * 0.28
    const cols = 24
    const bw = (w - left - 16) / cols
    for (let i = 0; i < cols; i++) {
      ctx.fillStyle = i % 7 === 0 ? "#1f8f78" : "#070b0e"
      ctx.fillRect(left + i * bw, h * 0.22, bw - 2, h * 0.56)
    }
    return
  }

  if (kind === "storage") {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 6; col++) {
        bay(w * (0.08 + col * 0.09), h * (0.42 + row * 0.24), w * 0.075, h * 0.18)
      }
    }
    return
  }

  if (kind === "gpu") {
    bay(w * 0.08, h * 0.14, w * 0.12, h * 0.16)
    bay(w * 0.22, h * 0.14, w * 0.12, h * 0.16)
    ctx.strokeStyle = "rgba(120,140,150,0.25)"
    for (let i = 0; i < 18; i++) ctx.strokeRect(w * 0.08, h * (0.4 + i * 0.028), w * 0.62, 1)
    ctx.fillStyle = "#8dffe8"
    ctx.font = `700 ${Math.floor(h * 0.08)}px "IBM Plex Mono", monospace`
    ctx.fillText("GPU NODE", w * 0.72, h * 0.55)
    return
  }

  bay(w * 0.2, h * 0.38, w * 0.11, h * 0.42)
  bay(w * 0.33, h * 0.38, w * 0.11, h * 0.42)
  ctx.strokeStyle = "rgba(150,170,180,0.18)"
  for (let i = 0; i < 7; i++) ctx.strokeRect(w * 0.52, h * (0.3 + i * 0.07), w * 0.28, 1)
}

function paintRear(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#10141a"
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = "#0a0d11"
  roundRect(ctx, w * 0.62, h * 0.18, w * 0.14, h * 0.64, 4)
  ctx.fill()
  roundRect(ctx, w * 0.8, h * 0.18, w * 0.14, h * 0.64, 4)
  ctx.fill()
  ctx.fillStyle = "#24303a"
  for (let i = 0; i < 4; i++) ctx.fillRect(w * 0.08 + i * 18, h * 0.35, 12, h * 0.3)
}

function faceSize(kind: string) {
  const units = kind === "gpu" || kind === "storage" ? 4 : kind === "switch" ? 1 : 2
  const height = Math.max(0.02, units * UH - 0.005)
  return { w: SERVER_W, h: height, canvasH: Math.max(64, Math.round(1024 * (height / SERVER_W))) }
}

function frontMaterial(kind: string, model: string) {
  const key = `front:${kind}:${model}`
  const hit = materialCache.get(key)
  if (hit) return hit
  const size = faceSize(kind)
  const { canvas, ctx } = ctx2d(1024, size.canvasH)
  paintFront(ctx, 1024, size.canvasH, kind, model)
  const material = new THREE.MeshStandardMaterial({
    map: canvasTexture(canvas),
    color: "#f2f5f7",
    roughness: 0.62,
    metalness: 0.28,
    envMapIntensity: 0.25,
  })
  materialCache.set(key, material)
  return material
}

function rearMaterial(kind: string) {
  const key = `rear:${kind}`
  const hit = materialCache.get(key)
  if (hit) return hit
  const size = faceSize(kind)
  const { canvas, ctx } = ctx2d(1024, size.canvasH)
  paintRear(ctx, 1024, size.canvasH)
  const material = new THREE.MeshStandardMaterial({
    map: canvasTexture(canvas),
    color: "#f4f7f8",
    roughness: 0.7,
    metalness: 0.22,
    envMapIntensity: 0.2,
  })
  materialCache.set(key, material)
  return material
}

export function chassisMaterials(kind: string, model: string) {
  const key = `${kind}:${model}`
  const hit = arrayCache.get(key)
  if (hit) return hit
  const list = [mat.chassis, mat.chassis, mat.chassis, mat.chassis, frontMaterial(kind, model), rearMaterial(kind)]
  arrayCache.set(key, list)
  return list
}

export function pduTexture() {
  const hit = cache.get("pdu")
  if (hit) return hit
  const { canvas, ctx } = ctx2d(64, 512)
  ctx.fillStyle = "#1a2129"
  ctx.fillRect(0, 0, 64, 512)
  for (let y = 16; y < 500; y += 22) {
    ctx.fillStyle = "#0b0e12"
    ctx.fillRect(10, y, 44, 12)
    ctx.fillStyle = "#c8d0d6"
    ctx.fillRect(16, y + 4, 8, 4)
    ctx.fillRect(40, y + 4, 8, 4)
  }
  const texture = canvasTexture(canvas)
  cache.set("pdu", texture)
  return texture
}

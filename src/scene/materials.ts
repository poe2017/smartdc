import * as THREE from "three"

export const mat = {
  steel: new THREE.MeshStandardMaterial({ color: "#2a333d", metalness: 0.78, roughness: 0.42, envMapIntensity: 0.32 }),
  steelDark: new THREE.MeshStandardMaterial({ color: "#171d25", metalness: 0.64, roughness: 0.55, envMapIntensity: 0.22 }),
  chassis: new THREE.MeshStandardMaterial({ color: "#0c1016", metalness: 0.48, roughness: 0.52, envMapIntensity: 0.18 }),
  wall: new THREE.MeshStandardMaterial({ color: "#10151c", metalness: 0.28, roughness: 0.86, envMapIntensity: 0.12 }),
  cable: new THREE.MeshStandardMaterial({ color: "#12161b", metalness: 0.25, roughness: 0.78 }),
  glass: new THREE.MeshStandardMaterial({
    color: "#c9e7ee",
    metalness: 0.08,
    roughness: 0.06,
    transparent: true,
    opacity: 0.16,
    envMapIntensity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  brass: new THREE.MeshStandardMaterial({ color: "#b7a48a", metalness: 0.75, roughness: 0.32 }),
  bottle: new THREE.MeshStandardMaterial({ color: "#7d2e2c", metalness: 0.62, roughness: 0.34, envMapIntensity: 0.45 }),
}

export function canvasTexture(canvas: HTMLCanvasElement, repeat?: [number, number]) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(repeat[0], repeat[1])
  }
  return texture
}

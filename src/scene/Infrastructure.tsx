import { useMemo, type ReactNode } from "react"
import { DoubleSide } from "three"
import { STATUS_META, primaryStatus } from "../model/status.ts"
import { useTwin } from "../store/twin.ts"
import { mat } from "./materials.ts"
import { lcdTexture } from "./textures.ts"
import { FloatLabel, Led, Pick, RfidPip } from "./widgets.tsx"

function Shell({ id, children }: { id: string; children: ReactNode }) {
  const asset = useTwin((state) => state.byId.get(id))
  const selected = useTwin((state) => state.selectedId === id)
  if (!asset?.anchor) return null
  const { position, rotationY, size } = asset.anchor
  const status = primaryStatus(asset)
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Pick id={id} size={size}>
        {children}
        <RfidPip
          position={[size[0] * 0.32, size[1] / 2 + 0.012, size[2] / 2 - 0.05]}
          color={STATUS_META[status].color}
          hot={status !== "in_place"}
        />
        {selected && <FloatLabel position={[0, size[1] / 2 + 0.16, 0]} title={asset.name} detail={STATUS_META[status].label} />}
      </Pick>
    </group>
  )
}

function Crac({ id }: { id: string }) {
  const asset = useTwin((state) => state.byId.get(id))
  const hot = id === "crac-02"
  const screen = useMemo(
    () => (hot ? lcdTexture(["29.1°C", "RET HIGH"], "#f0b429") : lcdTexture(["18.6°C", "SUPPLY OK"])),
    [hot],
  )
  if (!asset?.anchor) return null
  const [w, h, d] = asset.anchor.size
  const status = primaryStatus(asset)
  return (
    <Shell id={id}>
      <mesh castShadow receiveShadow material={mat.steel}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[0, 0, d / 2 + 0.008]} material={mat.steelDark}>
        <boxGeometry args={[w * 0.86, h * 0.72, 0.02]} />
      </mesh>
      <mesh position={[-w * 0.18, h * 0.18, d / 2 + 0.03]}>
        <planeGeometry args={[0.34, 0.16]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      <Led position={[w * 0.32, h * 0.28, d / 2 + 0.03]} color={STATUS_META[status].color} blink={status !== "in_place"} radius={0.012} />
      <mesh position={[0, h / 2 + 0.04, 0]} material={mat.steelDark}>
        <boxGeometry args={[w * 0.7, 0.06, d * 0.7]} />
      </mesh>
    </Shell>
  )
}

function Ups() {
  const asset = useTwin((state) => state.byId.get("ups-01"))
  const screen = useMemo(() => lcdTexture(["42%", "ONLINE"]), [])
  if (!asset?.anchor) return null
  const [w, h, d] = asset.anchor.size
  return (
    <Shell id="ups-01">
      <mesh castShadow receiveShadow material={mat.steel}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[0, -h * 0.08, d / 2 + 0.01]} material={mat.steelDark}>
        <boxGeometry args={[w * 0.72, h * 0.55, 0.02]} />
      </mesh>
      <mesh position={[0, h * 0.22, d / 2 + 0.03]}>
        <planeGeometry args={[0.32, 0.16]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      <Led position={[w * 0.28, h * 0.34, d / 2 + 0.03]} color="#6ef0dc" />
    </Shell>
  )
}

function Battery({ id }: { id: string }) {
  const asset = useTwin((state) => state.byId.get(id))
  if (!asset?.anchor) return null
  const [w, h, d] = asset.anchor.size
  const status = primaryStatus(asset)
  return (
    <Shell id={id}>
      <mesh castShadow receiveShadow material={mat.steelDark}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {[-0.28, 0, 0.28].map((x) => (
        <mesh key={x} position={[x, 0, d / 2 + 0.012]} material={mat.steel}>
          <boxGeometry args={[0.22, h * 0.78, 0.02]} />
        </mesh>
      ))}
      <Led position={[0, h * 0.42, d / 2 + 0.04]} color={STATUS_META[status].color} blink={status !== "in_place"} />
    </Shell>
  )
}

function Fire() {
  return (
    <Shell id="fire-01">
      {[-0.62, -0.2, 0.22, 0.64].map((x) => (
        <mesh key={x} position={[x, -0.02, 0]} castShadow material={mat.bottle}>
          <cylinderGeometry args={[0.16, 0.17, 1.28, 20]} />
        </mesh>
      ))}
      <mesh position={[0, 0.72, 0]} rotation={[0, 0, Math.PI / 2]} material={mat.brass}>
        <cylinderGeometry args={[0.035, 0.035, 1.55, 10]} />
      </mesh>
      <mesh position={[1.05, -0.15, 0]} material={mat.steelDark} castShadow>
        <boxGeometry args={[0.28, 0.46, 0.18]} />
      </mesh>
      <Led position={[1.05, 0.02, 0.1]} color="#6ef0dc" radius={0.01} />
    </Shell>
  )
}

function Pedestal({ id }: { id: string }) {
  const asset = useTwin((state) => state.byId.get(id))
  if (!asset?.anchor) return null
  const [w, h, d] = asset.anchor.size
  return (
    <Shell id={id}>
      <mesh castShadow material={mat.steelDark}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[0, 0.15, d / 2 + 0.01]}>
        <boxGeometry args={[0.02, h * 0.62, 0.012]} />
        <meshStandardMaterial color="#9dfff2" emissive="#6ef0dc" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
    </Shell>
  )
}

function Antenna({ id }: { id: string }) {
  const asset = useTwin((state) => state.byId.get(id))
  if (!asset?.anchor) return null
  const [w, h, d] = asset.anchor.size
  return (
    <Shell id={id}>
      <mesh material={mat.steelDark}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[0, 0, d / 2 + 0.004]}>
        <planeGeometry args={[w * 0.82, h * 0.55]} />
        <meshBasicMaterial color="#143f3c" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.22, 0]} material={mat.steel}>
        <cylinderGeometry args={[0.008, 0.008, 0.36, 6]} />
      </mesh>
      <Led position={[w * 0.28, 0, d / 2 + 0.01]} color="#6ef0dc" radius={0.01} />
    </Shell>
  )
}

function Handheld() {
  return (
    <Shell id="reader-hh">
      <mesh position={[0, -0.72, 0]} material={mat.steelDark}>
        <cylinderGeometry args={[0.025, 0.04, 1.15, 8]} />
      </mesh>
      <mesh material={mat.steel} castShadow>
        <boxGeometry args={[0.16, 0.28, 0.05]} />
      </mesh>
      <mesh position={[0, 0.02, 0.03]}>
        <planeGeometry args={[0.1, 0.12]} />
        <meshBasicMaterial color="#06211f" />
      </mesh>
      <Led position={[0, 0.1, 0.03]} color="#6ef0dc" radius={0.006} />
    </Shell>
  )
}

export function Infrastructure() {
  return (
    <group>
      <Crac id="crac-01" />
      <Crac id="crac-02" />
      <Ups />
      <Battery id="bat-01" />
      <Battery id="bat-02" />
      <Fire />
      <Pedestal id="portal-in" />
      <Pedestal id="portal-out" />
      <mesh position={[0, 2.18, -5.68]} raycast={() => {}} material={mat.steel}>
        <boxGeometry args={[1.72, 0.08, 0.22]} />
      </mesh>
      <mesh position={[0, 1.12, -5.68]} raycast={() => {}}>
        <planeGeometry args={[1.42, 2.02]} />
        <meshBasicMaterial color="#7dffe8" transparent opacity={0.045} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
      <Antenna id="reader-ab" />
      <Antenna id="reader-c" />
      <Antenna id="reader-pwr" />
      <Antenna id="reader-cool" />
      <Antenna id="reader-fire" />
      <Handheld />
    </group>
  )
}

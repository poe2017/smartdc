import { OrbitControls } from "@react-three/drei"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Bloom, EffectComposer, Noise, SMAA, Vignette } from "@react-three/postprocessing"
import { useLayoutEffect, useRef, useState } from "react"
import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { PRESETS } from "../model/pose.ts"
import { useTwin } from "../store/twin.ts"
import { Architecture } from "./Architecture.tsx"
import { Infrastructure } from "./Infrastructure.tsx"
import { Racks } from "./Racks.tsx"
import { ScanBeam } from "./ScanBeam.tsx"

const cameraProps = {
  position: PRESETS.overview.pos,
  fov: 40,
  near: 0.08,
  far: 70,
}

function Studio() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = environment
    scene.environmentIntensity = 0.22
    return () => {
      scene.environment = null
      environment.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

function CameraRig() {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls) as { target: THREE.Vector3 } | null
  const intent = useTwin((state) => state.camera)
  const seen = useRef(0)
  const anim = useRef<{
    sp: THREE.Vector3
    st: THREE.Vector3
    ep: THREE.Vector3
    et: THREE.Vector3
    t: number
  } | null>(null)

  useFrame((_, delta) => {
    if (!controls || !intent) return
    if (intent.cancelled) {
      anim.current = null
      seen.current = intent.nonce
      return
    }
    if (intent.nonce !== seen.current) {
      seen.current = intent.nonce
      anim.current = {
        sp: camera.position.clone(),
        st: controls.target.clone(),
        ep: new THREE.Vector3(...intent.pos),
        et: new THREE.Vector3(...intent.target),
        t: 0,
      }
    }
    const current = anim.current
    if (!current) return
    current.t = Math.min(1, current.t + delta / 0.9)
    const k = 1 - (1 - current.t) ** 3
    camera.position.lerpVectors(current.sp, current.ep, k)
    controls.target.lerpVectors(current.st, current.et, k)
    if (current.t >= 1) anim.current = null
  }, 1)
  return null
}

function Effects() {
  const quality = useTwin((state) => state.quality)
  if (quality !== "high") return null
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <SMAA />
      <Bloom luminanceThreshold={1.05} mipmapBlur intensity={0.42} radius={0.45} />
      <Vignette offset={0.18} darkness={0.72} />
      <Noise opacity={0.016} />
    </EffectComposer>
  )
}

export function RoomScene() {
  const [ready, setReady] = useState(false)
  return (
    <>
      <Canvas
        className="webgl"
        dpr={[1, 1.5]}
        shadows
        camera={cameraProps}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
          powerPreference: "high-performance",
        }}
        onPointerMissed={() => useTwin.getState().select(null)}
        onCreated={({ gl, camera }) => {
          gl.setClearColor("#07090d")
          gl.domElement.addEventListener("contextmenu", (event) => event.preventDefault())
          camera.lookAt(...PRESETS.overview.target)
          gl.domElement.style.cursor = "grab"
          setReady(true)
        }}
      >
        <Studio />
        <Architecture />
        <Racks />
        <Infrastructure />
        <ScanBeam />
        <OrbitControls
          makeDefault
          target={PRESETS.overview.target}
          enableDamping
          dampingFactor={0.08}
          maxPolarAngle={Math.PI * 0.49}
          minDistance={1.15}
          maxDistance={16}
          zoomToCursor
          onStart={() => useTwin.getState().cancelCamera()}
        />
        <CameraRig />
        <Effects />
      </Canvas>
      {!ready && <div className="boot">正在生成机房孪生…</div>}
    </>
  )
}

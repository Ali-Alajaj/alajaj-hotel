import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { OrbitControls as OrbitImpl } from 'three-stdlib'
import { useStay } from '../store/stay'
import { computeLayout, type Placed } from './layout'
import { FloorPlate, ModuleView, Quality } from './modules'
import Animated from './Animated'
import Studio from './Studio'

interface Entry {
  mod: Placed
  present: boolean
  delay: number
}

/** Keeps removed modules mounted until their exit animation finishes. */
function useModuleEntries(mods: Placed[]) {
  const [entries, setEntries] = useState<Entry[]>(() => mods.map((m) => ({ mod: m, present: true, delay: 0 })))
  useEffect(() => {
    setEntries((prev) => {
      const next: Entry[] = []
      const keys = new Set(mods.map((m) => m.key))
      let fresh = 0
      for (const m of mods) {
        const old = prev.find((e) => e.mod.key === m.key)
        next.push({ mod: m, present: true, delay: old?.present ? 0 : 120 + 90 * fresh++ })
      }
      for (const e of prev) if (!keys.has(e.mod.key)) next.push({ ...e, present: false })
      return next
    })
  }, [mods])
  const remove = (key: string) => setEntries((p) => p.filter((e) => e.mod.key !== key || e.present))
  return { entries, remove }
}

function Rig({ radius, reduced }: { radius: number; reduced: boolean }) {
  const { camera, size } = useThree()
  const controls = useRef<OrbitImpl>(null)
  const resume = useRef<number | undefined>(undefined)
  const dist = useRef(0)

  // fit the bounding sphere into the view (portrait screens need more distance)
  const aspect = size.width / size.height
  const fov = (camera as THREE.PerspectiveCamera).fov * (Math.PI / 180)
  const fitH = radius / Math.sin(fov / 2)
  const fitW = radius / Math.sin(Math.atan(Math.tan(fov / 2) * aspect))
  // wide screens frame the whole suite; tall phone screens zoom in so the rooms read clearly,
  // letting the far corners drift off the sides as the model turns
  const want = aspect >= 1.1 ? Math.max(fitH, fitW) * 0.9 + 2.2 : Math.max(fitH * 0.62, fitW * 0.55) + 0.6

  useEffect(() => {
    if (!dist.current) {
      dist.current = want
      camera.position.set(want * 0.66, want * 0.5, want * 0.56)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame((_, dt) => {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 2.2)
    dist.current += (want - dist.current) * k
    camera.position.setLength(dist.current)
    controls.current?.update()
  })

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const start = () => {
      window.clearTimeout(resume.current)
      c.autoRotate = false
    }
    const end = () => {
      window.clearTimeout(resume.current)
      if (!reduced) c.autoRotate = true
    }
    c.addEventListener('start', start)
    c.addEventListener('end', end)
    return () => {
      c.removeEventListener('start', start)
      c.removeEventListener('end', end)
      window.clearTimeout(resume.current)
    }
  }, [reduced])

  return (
    <OrbitControls
      ref={controls as never}
      makeDefault
      enablePan={false}
      enableZoom={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      autoRotate={!reduced}
      autoRotateSpeed={0.55}
      minPolarAngle={0.7}
      maxPolarAngle={1.16}
      target={[0, 0, 0]}
    />
  )
}

function Room({ reduced, low }: { reduced: boolean; low: boolean }) {
  const config = useStay((s) => s.config)
  // layout only depends on room-shaping fields
  const layoutKey = `${config.bedrooms}|${config.bathrooms}|${config.seating}|${[...config.extras].sort().join(',')}`
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const layout = useMemo(() => computeLayout(config), [layoutKey])
  const { entries, remove } = useModuleEntries(layout.modules)

  return (
    <Quality.Provider value={{ shadows: !low, snap: reduced }}>
      <Studio low={low} />
      <group>
        <FloorPlate floor={layout.floor} bounds={layout.bounds} />
        {entries.map((e) => (
          <Animated
            key={e.mod.key}
            x={e.mod.x}
            z={e.mod.z}
            present={e.present}
            snap={reduced}
            delay={e.delay}
            onGone={() => remove(e.mod.key)}
          >
            <ModuleView mod={e.mod} />
          </Animated>
        ))}
      </group>
      <ContactShadows position={[0, -0.68, 0]} scale={layout.radius * 3.2} blur={2.8} opacity={0.28} far={2} />
      <Rig radius={layout.radius} reduced={reduced} />
    </Quality.Provider>
  )
}

/** Tells the page once the first frame has actually been drawn. */
function FirstFrame({ onReady }: { onReady?: () => void }) {
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    requestAnimationFrame(() => onReady?.())
  })
  return null
}

export default function RoomScene({ active, reduced, low, onReady }: { active: boolean; reduced: boolean; low: boolean; onReady?: () => void }) {
  return (
    <Canvas
      className="room-canvas"
      shadows={low ? false : { type: THREE.PCFShadowMap }}
      dpr={low ? [1, 1.5] : [1, 2]}
      frameloop={active ? 'always' : 'never'}
      camera={{ fov: 32, near: 0.5, far: 400, position: [14, 13, 12] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      aria-label="نموذج ثلاثي الأبعاد للجناح، اسحب لتدويره"
      role="img"
    >
      <Room reduced={reduced} low={low} />
      <FirstFrame onReady={onReady} />
    </Canvas>
  )
}

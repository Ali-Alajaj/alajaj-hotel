import { useRef, useEffect, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface Props {
  x: number
  z: number
  present: boolean
  snap: boolean
  delay?: number
  onGone?: () => void
  children: ReactNode
}

/**
 * Damps a module toward its target position; fades + grows it in when it appears,
 * and shrinks + fades it out before it unmounts. No overshoot (critically damped).
 */
export default function Animated({ x, z, present, snap, delay = 0, onGone, children }: Props) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(snap ? 1 : 0) // 0..1 presence
  const born = useRef(performance.now())
  const mats = useRef<THREE.Material[]>([])
  const gone = useRef(false)

  useEffect(() => {
    const grp = g.current
    if (!grp) return
    if (snap) grp.position.set(x, 0, z)
    else grp.position.set(x, 0, z)
    // collect materials once (children materials are stable per module)
    const list: THREE.Material[] = []
    grp.traverse((o) => {
      const m = (o as THREE.Mesh).material
      if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => list.includes(mm) || list.push(mm))
    })
    mats.current = list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame((_, dt) => {
    const grp = g.current
    if (!grp) return
    const waiting = present && performance.now() - born.current < delay
    const target = present && !waiting ? 1 : 0
    const k = snap ? 1 : 1 - Math.exp(-dt * (present ? 5.5 : 8))
    t.current += (target - t.current) * k
    if (Math.abs(target - t.current) < 0.002) t.current = target

    const pk = snap ? 1 : 1 - Math.exp(-dt * 5)
    grp.position.x += (x - grp.position.x) * pk
    grp.position.z += (z - grp.position.z) * pk

    const e = t.current
    const s = 0.86 + 0.14 * e
    grp.scale.set(s, Math.max(0.001, e), s)
    grp.position.y = (1 - e) * 0.6
    grp.visible = e > 0.004

    for (const m of mats.current) {
      const base = (m.userData.baseOpacity as number) ?? 1
      const so = (m.userData.styleOpacity as number) ?? 1
      const o = base * so * e
      const needT = o < 0.999 || base < 1 || so < 1
      if (m.transparent !== needT) {
        m.transparent = needT
        m.needsUpdate = true
      }
      m.opacity = o
      m.depthWrite = o > 0.6
    }

    if (!present && e === 0 && !gone.current) {
      gone.current = true
      onGone?.()
    }
  })

  return <group ref={g}>{children}</group>
}

import * as THREE from 'three'
import { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { useMats, type MatSet } from './materials'
import { DOOR_W, type Placed } from './layout'

/* ---------------- shared unit geometry ---------------- */
const BOX = new THREE.BoxGeometry(1, 1, 1)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 28)
const CYL_LO = new THREE.CylinderGeometry(1, 1, 1, 12)
const SPH = new THREE.SphereGeometry(1, 20, 14)
const PYR = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1)
PYR.rotateY(Math.PI / 4)
const PLANE = new THREE.PlaneGeometry(1, 1)
PLANE.rotateX(-Math.PI / 2)

export const Quality = createContext({ shadows: true, snap: false })

type V3 = [number, number, number]

function B({ p, s, m, r }: { p: V3; s: V3; m: THREE.Material; r?: V3 }) {
  const { shadows } = useContext(Quality)
  return <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} castShadow={shadows} receiveShadow={shadows} />
}
function C({ p, r: rad, h, m, lo, rot }: { p: V3; r: number; h: number; m: THREE.Material; lo?: boolean; rot?: V3 }) {
  const { shadows } = useContext(Quality)
  return <mesh geometry={lo ? CYL_LO : CYL} material={m} position={p} scale={[rad, h, rad]} rotation={rot} castShadow={shadows} receiveShadow={shadows} />
}
function S({ p, s, m }: { p: V3; s: V3; m: THREE.Material }) {
  const { shadows } = useContext(Quality)
  return <mesh geometry={SPH} material={m} position={p} scale={s} castShadow={shadows} />
}
function R({ p, a, m, rad = 0.06, r }: { p: V3; a: V3; m: THREE.Material; rad?: number; r?: V3 }) {
  const { shadows } = useContext(Quality)
  return (
    <RoundedBox args={a} radius={rad} smoothness={3} position={p} rotation={r} material={m} castShadow={shadows} receiveShadow={shadows} />
  )
}
/** flat plane lying on the floor */
function F({ p, s, m, rot = 0 }: { p: V3; s: [number, number]; m: THREE.Material; rot?: number }) {
  const { shadows } = useContext(Quality)
  return <mesh geometry={PLANE} material={m} position={p} scale={[s[0], 1, s[1]]} rotation={[0, rot, 0]} receiveShadow={shadows} />
}

/* ---------------- shared small pieces ---------------- */
function Rug({ w, d, m, z = 0, x = 0 }: { w: number; d: number; m: MatSet; z?: number; x?: number }) {
  return (
    <group position={[x, 0, z]}>
      <F p={[0, 0.012, 0]} s={[w, d]} m={m.rug} />
    </group>
  )
}

function Lamp({ p, m, tall = 0.42 }: { p: V3; m: MatSet; tall?: number }) {
  return (
    <group position={p}>
      <C p={[0, tall / 2, 0]} r={0.03} h={tall} m={m.metal} lo />
      <C p={[0, tall + 0.1, 0]} r={0.14} h={0.2} m={m.lamp} />
    </group>
  )
}

function Plant({ p, m, s = 1 }: { p: V3; m: MatSet; s?: number }) {
  return (
    <group position={p} scale={s}>
      <C p={[0, 0.2, 0]} r={0.2} h={0.4} m={m.stone} />
      <S p={[0, 0.62, 0]} s={[0.3, 0.32, 0.3]} m={m.green} />
      <S p={[0.12, 0.85, 0.05]} s={[0.2, 0.24, 0.2]} m={m.green} />
      <S p={[-0.1, 0.8, -0.08]} s={[0.18, 0.2, 0.18]} m={m.green} />
    </group>
  )
}

function Lounger({ p, m, rot = 0 }: { p: V3; m: MatSet; rot?: number }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <B p={[0, 0.2, 0.15]} s={[0.62, 0.08, 1.3]} m={m.wood} />
      <R p={[0, 0.3, 0.15]} a={[0.58, 0.08, 1.25]} m={m.fabric} rad={0.03} />
      <R p={[0, 0.48, -0.62]} a={[0.58, 0.08, 0.6]} m={m.fabric} rad={0.03} r={[-0.7, 0, 0]} />
      <B p={[0.26, 0.09, 0.6]} s={[0.05, 0.18, 0.05]} m={m.wood} />
      <B p={[-0.26, 0.09, 0.6]} s={[0.05, 0.18, 0.05]} m={m.wood} />
    </group>
  )
}

/* ---------------- partitions ---------------- */
/** Walls stand a little taller than the tallest furniture (the 1.27 m headboards). */
const WALL_H = 1.45
const WALL_T = 0.12
/** A partition of length `len` with doorways cut at `doors` (centres along the wall). No doors = solid wall. */
function Partition({ len, m, axis, at, doors }: { len: number; m: MatSet; axis: 'x' | 'z'; at: V3; doors: number[] }) {
  const segs: [number, number][] = []
  let from = -len / 2
  for (const c of [...doors].sort((a, b) => a - b)) {
    segs.push([from, c - DOOR_W / 2])
    from = c + DOOR_W / 2
  }
  segs.push([from, len / 2])
  return (
    <group position={at}>
      {segs
        .filter(([a, b]) => b - a > 0.04)
        .map(([a, b]) => {
          const o = (a + b) / 2
          const l = b - a
          const pos: V3 = axis === 'x' ? [o, WALL_H / 2, 0] : [0, WALL_H / 2, o]
          const size: V3 = axis === 'x' ? [l, WALL_H, WALL_T] : [WALL_T, WALL_H, l]
          return (
            <group key={`${a.toFixed(2)}:${b.toFixed(2)}`}>
              <B p={pos} s={size} m={m.wall} />
              <B p={[pos[0], WALL_H + 0.006, pos[2]]} s={[size[0] + 0.002, 0.012, size[2] + 0.002]} m={m.metal} />
            </group>
          )
        })}
    </group>
  )
}

function Walls({ mod, m }: { mod: Placed; m: MatSet }) {
  return (
    <>
      {mod.wallSide && <Partition len={mod.d} m={m} axis="z" at={[-mod.w / 2, 0, 0]} doors={mod.doorsSide} />}
      {mod.wallBack && <Partition len={mod.w} m={m} axis="x" at={[0, 0, -mod.d / 2]} doors={mod.doorsBack} />}
      {mod.wallEnd && <Partition len={mod.d} m={m} axis="z" at={[mod.w / 2, 0, 0]} doors={mod.doorsEnd} />}
    </>
  )
}

/* ================= modules ================= */
interface MP {
  w: number
  d: number
  m: MatSet
}

function Bedroom({ w, d, m }: MP) {
  const bz = -d / 2 + 0.3 + 1.1
  return (
    <group>
      <Rug w={2.9} d={1.9} m={m} z={bz + 0.7} />
      {/* bed */}
      <B p={[0, 0.16, bz]} s={[2.0, 0.3, 2.25]} m={m.woodDark} />
      <R p={[0, 0.42, bz + 0.02]} a={[1.92, 0.24, 2.1]} m={m.bedding} rad={0.07} />
      <R p={[0, 0.5, bz + 0.38]} a={[1.98, 0.14, 1.42]} m={m.fabric} rad={0.06} />
      <R p={[0, 0.53, bz + 0.86]} a={[2.0, 0.12, 0.38]} m={m.fabric2} rad={0.05} />
      <R p={[-0.47, 0.62, bz - 0.78]} a={[0.78, 0.18, 0.42]} m={m.bedding} rad={0.08} />
      <R p={[0.47, 0.62, bz - 0.78]} a={[0.78, 0.18, 0.42]} m={m.bedding} rad={0.08} />
      {/* upholstered headboard */}
      <R p={[0, 0.72, -d / 2 + 0.22]} a={[2.4, 1.1, 0.16]} m={m.fabric} rad={0.07} />
      {/* nightstands */}
      {[-1.4, 1.4].map((x) => (
        <group key={x}>
          <B p={[x, 0.24, -d / 2 + 0.5]} s={[0.55, 0.48, 0.48]} m={m.wood} />
          <Lamp p={[x, 0.48, -d / 2 + 0.5]} m={m} tall={0.32} />
        </group>
      ))}
      {/* bench */}
      <R p={[0, 0.24, bz + 1.5]} a={[1.5, 0.12, 0.42]} m={m.fabric2} rad={0.04} />
      <B p={[0, 0.1, bz + 1.5]} s={[1.4, 0.2, 0.36]} m={m.woodDark} />
      {/* wardrobe (cut low) */}
      <B p={[w / 2 - 0.35, 0.45, d / 2 - 1.3]} s={[0.55, 0.9, 1.4]} m={m.wood} />
      <Plant p={[-w / 2 + 0.45, 0, d / 2 - 0.5]} m={m} s={0.9} />
    </group>
  )
}

let mirrorTex: THREE.CanvasTexture | null = null
/** Pale sky-blue glass with soft diagonal highlights, so it reads as a mirror rather than a screen. */
function mirrorTexture() {
  if (mirrorTex) return mirrorTex
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 128, 256)
  grad.addColorStop(0, '#f4fbff')
  grad.addColorStop(0.45, '#cfe6f1')
  grad.addColorStop(1, '#a9cde0')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 256)
  g.fillStyle = 'rgba(255,255,255,0.55)'
  g.beginPath()
  g.moveTo(18, 256); g.lineTo(58, 256); g.lineTo(128, 120); g.lineTo(128, 70)
  g.closePath()
  g.fill()
  g.fillStyle = 'rgba(255,255,255,0.35)'
  g.beginPath()
  g.moveTo(70, 256); g.lineTo(84, 256); g.lineTo(128, 170); g.lineTo(128, 142)
  g.closePath()
  g.fill()
  mirrorTex = new THREE.CanvasTexture(c)
  mirrorTex.colorSpace = THREE.SRGBColorSpace
  return mirrorTex
}

function Mirror({ p, m }: { p: V3; m: MatSet }) {
  const glass = useMemo(() => {
    const t = mirrorTexture()
    const mm = new THREE.MeshStandardMaterial({ map: t, emissive: new THREE.Color('#ffffff'), emissiveMap: t, emissiveIntensity: 0.45, roughness: 0.06, metalness: 0.15 })
    mm.userData.baseOpacity = 1
    return mm
  }, [])
  return (
    <group position={p}>
      {/* slim white frame, the glass sits just in front of it, and a warm light bar above */}
      <B p={[0, 0, 0]} s={[0.03, 0.78, 0.82]} m={m.bedding} />
      <mesh geometry={BOX} material={glass} position={[-0.02, 0, 0]} scale={[0.012, 0.7, 0.74]} />
      <B p={[-0.03, 0.45, 0]} s={[0.05, 0.03, 0.5]} m={m.lamp} />
    </group>
  )
}

function Bathtub({ p, m }: { p: V3; m: MatSet }) {
  // freestanding tub built as a hollow shell: four rounded sides, a floor, and water sitting below the rim
  const L = 1.7
  const W = 0.78
  const H = 0.56
  const t = 0.08
  return (
    <group position={p}>
      <R p={[0, H / 2, -W / 2 + t / 2]} a={[L, H, t]} m={m.bedding} rad={0.035} />
      <R p={[0, H / 2, W / 2 - t / 2]} a={[L, H, t]} m={m.bedding} rad={0.035} />
      <R p={[-L / 2 + t / 2, H / 2, 0]} a={[t, H, W]} m={m.bedding} rad={0.035} />
      <R p={[L / 2 - t / 2, H / 2, 0]} a={[t, H, W]} m={m.bedding} rad={0.035} />
      <B p={[0, 0.07, 0]} s={[L - 0.1, 0.1, W - 0.1]} m={m.bedding} />
      <mesh geometry={PLANE} material={m.water} position={[0, 0.42, 0]} scale={[L - t * 2, 1, W - t * 2]} />
      {/* short legs */}
      {[-1, 1].map((sx) => [-1, 1].map((sz) => <C key={`${sx}${sz}`} p={[sx * (L / 2 - 0.15), 0.02, sz * (W / 2 - 0.12)]} r={0.035} h={0.04} m={m.metal} lo />))}
      {/* floor-standing mixer at the foot of the tub */}
      <C p={[L / 2 + 0.12, 0.42, 0]} r={0.022} h={0.84} m={m.metal} lo />
      <B p={[L / 2 + 0.02, 0.83, 0]} s={[0.22, 0.03, 0.03]} m={m.metal} />
      <C p={[L / 2 + 0.12, 0.62, 0.05]} r={0.018} h={0.1} m={m.metal} lo rot={[Math.PI / 2, 0, 0]} />
      {/* rolled towel on the rim */}
      <C p={[-L / 2 + 0.3, H + 0.04, -W / 2 + 0.1]} r={0.05} h={0.36} m={m.fabric2} rot={[0, 0, Math.PI / 2]} />
    </group>
  )
}

function Toilet({ p, m }: { p: V3; m: MatSet }) {
  // wall-hung style: cistern box against the wall, an oval bowl with a seat and a closed lid
  return (
    <group position={p}>
      <R p={[0, 0.52, -0.3]} a={[0.42, 0.42, 0.16]} m={m.bedding} rad={0.04} />
      <C p={[0, 0.74, -0.3]} r={0.04} h={0.012} m={m.metal} />
      <R p={[0, 0.2, -0.14]} a={[0.26, 0.38, 0.3]} m={m.bedding} rad={0.09} />
      <mesh geometry={CYL} material={m.bedding} position={[0, 0.32, -0.02]} scale={[0.19, 0.2, 0.26]} castShadow />
      <mesh geometry={CYL} material={m.stone} position={[0, 0.43, -0.02]} scale={[0.2, 0.025, 0.27]} />
      <mesh geometry={CYL} material={m.bedding} position={[0, 0.455, -0.03]} scale={[0.19, 0.022, 0.255]} castShadow />
    </group>
  )
}

function Bathroom({ w, d, m }: MP) {
  const hw = w / 2
  const hd = d / 2
  return (
    <group>
      <mesh geometry={PLANE} material={m.tile} position={[0, 0.01, 0]} scale={[w - 0.14, 1, d - 0.14]} receiveShadow />
      <Bathtub p={[-hw + 0.1 + 0.85, 0, -hd + 0.08 + 0.39]} m={m} />
      <F p={[-0.45, 0.016, -hd + 1.12]} s={[0.7, 0.42]} m={m.fabric2} />
      <Toilet p={[0.95, 0, -hd + 0.38]} m={m} />
      {/* floating vanity along the right side, vessel basin and a lit mirror */}
      <B p={[hw - 0.3, 0.62, 0.8]} s={[0.46, 0.3, 0.84]} m={m.wood} />
      <B p={[hw - 0.3, 0.79, 0.8]} s={[0.5, 0.04, 0.88]} m={m.stone} />
      <C p={[hw - 0.32, 0.86, 0.8]} r={0.17} h={0.1} m={m.bedding} />
      <C p={[hw - 0.12, 0.9, 0.8]} r={0.015} h={0.18} m={m.metal} lo />
      <B p={[hw - 0.18, 0.98, 0.8]} s={[0.12, 0.015, 0.015]} m={m.metal} />
      <Mirror p={[hw - 0.08, 1.2, 0.8]} m={m} />
      {/* walk-in shower in the front corner */}
      <F p={[-hw + 0.52, 0.02, hd - 0.54]} s={[0.92, 0.94]} m={m.stone} />
      <B p={[-0.4, 0.62, hd - 0.6]} s={[0.02, 1.24, 0.84]} m={m.glass} />
      <B p={[-0.4, 1.25, hd - 0.6]} s={[0.03, 0.02, 0.86]} m={m.metal} />
      <C p={[-hw + 0.12, 0.66, hd - 0.2]} r={0.018} h={1.32} m={m.metal} lo />
      <B p={[-hw + 0.3, 1.32, hd - 0.2]} s={[0.36, 0.02, 0.02]} m={m.metal} />
      <C p={[-hw + 0.48, 1.31, hd - 0.2]} r={0.13} h={0.02} m={m.metal} />
    </group>
  )
}

function Sofa({ p, m, len, rot = 0 }: { p: V3; m: MatSet; len: number; rot?: number }) {
  // built along its local x; the back faces local -z
  const seats = Math.max(2, Math.round(len / 0.85))
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <R p={[0, 0.22, 0]} a={[len, 0.38, 0.92]} m={m.fabric} rad={0.1} />
      <R p={[0, 0.56, -0.36]} a={[len, 0.44, 0.2]} m={m.fabric} rad={0.09} />
      <R p={[-len / 2 + 0.09, 0.42, 0]} a={[0.18, 0.4, 0.92]} m={m.fabric} rad={0.07} />
      <R p={[len / 2 - 0.09, 0.42, 0]} a={[0.18, 0.4, 0.92]} m={m.fabric} rad={0.07} />
      {Array.from({ length: seats }, (_, i) => {
        const x = -len / 2 + 0.3 + ((len - 0.6) / (seats - 1 || 1)) * i
        return <R key={i} p={[x, 0.56, -0.18]} a={[0.5, 0.34, 0.15]} m={i % 2 ? m.fabric2 : m.cushion} rad={0.06} r={[-0.25, 0, 0]} />
      })}
    </group>
  )
}

function Armchair({ p, m, rot }: { p: V3; m: MatSet; rot: number }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <R p={[0, 0.22, 0]} a={[0.84, 0.36, 0.8]} m={m.fabric2} rad={0.12} />
      <R p={[0, 0.5, -0.32]} a={[0.84, 0.42, 0.18]} m={m.fabric2} rad={0.08} />
    </group>
  )
}

function Salon({ w, d, m }: MP) {
  const hw = w / 2
  const hd = d / 2
  return (
    <group>
      <Rug w={3.0} d={2.4} m={m} x={-0.2} z={0.35} />
      <Sofa p={[-hw + 0.62, 0, 0.35]} len={2.2} m={m} rot={Math.PI / 2} />
      <Armchair p={[hw - 0.75, 0, -0.3]} m={m} rot={-Math.PI / 2} />
      <Armchair p={[hw - 0.75, 0, 0.95]} m={m} rot={-Math.PI / 2} />
      {/* round coffee table */}
      <C p={[-0.15, 0.2, 0.35]} r={0.55} h={0.06} m={m.stone} />
      <C p={[-0.15, 0.09, 0.35]} r={0.14} h={0.18} m={m.woodDark} />
      <C p={[0.05, 0.27, 0.3]} r={0.08} h={0.08} m={m.bedding} />
      <Lamp p={[-hw + 0.45, 0, hd - 0.25]} m={m} tall={1.2} />
      <Plant p={[hw - 0.45, 0, hd - 0.3]} m={m} />
    </group>
  )
}

function Majlis({ w, d, m }: MP) {
  const hw = w / 2
  return (
    <group>
      <Rug w={w - 1.2} d={d - 1.0} m={m} z={0.4} />
      {/* two sofas facing each other along the side walls; the back wall and the back of each side stay open for doorways */}
      <Sofa p={[-hw + 0.6, 0, 0.4]} len={2.4} m={m} rot={Math.PI / 2} />
      <Sofa p={[hw - 0.6, 0, 0.4]} len={2.4} m={m} rot={-Math.PI / 2} />
      {/* long low table and two poufs */}
      <B p={[0, 0.2, 0.35]} s={[1.6, 0.05, 0.9]} m={m.stone} />
      <B p={[0, 0.09, 0.35]} s={[1.4, 0.18, 0.7]} m={m.woodDark} />
      <C p={[0.4, 0.27, 0.35]} r={0.09} h={0.1} m={m.bedding} />
      <C p={[-0.35, 0.25, 0.4]} r={0.16} h={0.04} m={m.metal} />
      {[-0.5, 0.5].map((x) => (
        <R key={x} p={[x, 0.18, 1.3]} a={[0.5, 0.36, 0.5]} m={m.fabric2} rad={0.16} />
      ))}
    </group>
  )
}

function Kitchen({ d, m }: MP) {
  const bz = -d / 2 + 0.4 // centre line of the back counter
  const fz = -d / 2 + 0.715 // front face of the cabinets
  return (
    <group>
      <mesh geometry={PLANE} material={m.tile} position={[0, 0.008, 0]} scale={[2.9, 1, d - 0.2]} receiveShadow />
      {/* base cabinets and stone worktop (the fridge takes the right end) */}
      <B p={[-0.3, 0.44, bz]} s={[2.3, 0.88, 0.62]} m={m.wood} />
      <B p={[-0.3, 0.9, bz]} s={[2.34, 0.05, 0.66]} m={m.stone} />
      {/* door seams and handles */}
      {[-1.02, -0.6, 0.06, 0.64].map((x) => (
        <B key={x} p={[x, 0.44, fz]} s={[0.012, 0.8, 0.01]} m={m.cushion} />
      ))}
      {[-1.2, -0.84, -0.36].map((x) => (
        <B key={x} p={[x, 0.76, fz + 0.012]} s={[0.16, 0.022, 0.022]} m={m.metal} />
      ))}
      {/* oven under the hob: dark glass door with a bar handle */}
      <B p={[0.35, 0.42, fz + 0.004]} s={[0.52, 0.42, 0.01]} m={m.dark} />
      <B p={[0.35, 0.68, fz + 0.02]} s={[0.44, 0.022, 0.022]} m={m.metal} />
      {/* hob with four burners */}
      <B p={[0.35, 0.93, bz]} s={[0.56, 0.012, 0.44]} m={m.dark} />
      {[[-0.13, -0.1], [0.13, -0.1], [-0.13, 0.1], [0.13, 0.1]].map(([x, z]) => (
        <C key={`${x}${z}`} p={[0.35 + x, 0.94, bz + z]} r={x < 0 && z < 0 ? 0.08 : 0.06} h={0.008} m={m.cushion} lo />
      ))}
      {/* sink and mixer tap */}
      <B p={[-0.85, 0.932, bz]} s={[0.52, 0.012, 0.38]} m={m.metal} />
      <B p={[-0.85, 0.9405, bz + 0.01]} s={[0.42, 0.005, 0.28]} m={m.cushion} />
      <C p={[-0.85, 1.07, bz - 0.2]} r={0.015} h={0.3} m={m.metal} lo />
      <B p={[-0.85, 1.21, bz - 0.13]} s={[0.025, 0.025, 0.16]} m={m.metal} />
      {/* storage jars, herb pot, kettle and a cutting board with vegetables */}
      {[-1.34, -1.22].map((x, i) => (
        <C key={x} p={[x, 0.99 + i * 0.02, bz - 0.17]} r={0.05} h={0.14 + i * 0.04} m={m.glass} />
      ))}
      <C p={[-0.45, 0.98, bz - 0.17]} r={0.07} h={0.12} m={m.stone} />
      <S p={[-0.45, 1.1, bz - 0.17]} s={[0.11, 0.09, 0.11]} m={m.green} />
      <C p={[0.85, 1.0, bz - 0.12]} r={0.075} h={0.16} m={m.metal} />
      <B p={[-0.12, 0.935, bz + 0.05]} s={[0.36, 0.02, 0.24]} m={m.deck} />
      <S p={[-0.2, 0.97, bz + 0.05]} s={[0.045, 0.045, 0.045]} m={m.fabric2} />
      <S p={[-0.08, 0.97, bz + 0.08]} s={[0.04, 0.04, 0.04]} m={m.lamp} />
      {/* fridge */}
      <B p={[1.16, 0.71, bz]} s={[0.58, 1.42, 0.66]} m={m.stone} />
      <B p={[1.16, 0.98, fz + 0.03]} s={[0.56, 0.01, 0.01]} m={m.cushion} />
      <B p={[0.92, 1.18, fz + 0.04]} s={[0.022, 0.3, 0.022]} m={m.metal} />
      <B p={[0.92, 0.66, fz + 0.04]} s={[0.022, 0.4, 0.022]} m={m.metal} />
      {/* island with a fruit bowl and a small vase */}
      <B p={[0, 0.42, 0.45]} s={[1.3, 0.84, 0.8]} m={m.wood} />
      <B p={[0, 0.86, 0.45]} s={[1.4, 0.05, 0.9]} m={m.stone} />
      <C p={[0.35, 0.92, 0.4]} r={0.15} h={0.07} m={m.stone} />
      {[[0.3, 0.36, m.lamp], [0.4, 0.42, m.fabric2], [0.33, 0.46, m.green]].map(([x, z, mat], i) => (
        <S key={i} p={[x as number, 0.98, z as number]} s={[0.055, 0.055, 0.055]} m={mat as THREE.Material} />
      ))}
      <C p={[-0.4, 0.97, 0.45]} r={0.045} h={0.18} m={m.glass} />
      <S p={[-0.4, 1.1, 0.45]} s={[0.09, 0.08, 0.09]} m={m.green} />
      {[-0.3, 0.3].map((x) => (
        <group key={x}>
          <C p={[x, 0.62, 1.15]} r={0.17} h={0.06} m={m.fabric2} />
          <C p={[x, 0.3, 1.15]} r={0.025} h={0.6} m={m.metal} lo />
          <C p={[x, 0.18, 1.15]} r={0.13} h={0.015} m={m.metal} lo />
        </group>
      ))}
    </group>
  )
}

function Desk({ w, d, m }: MP) {
  return (
    <group>
      <Rug w={1.8} d={1.6} m={m} z={-0.1} />
      <B p={[0, 0.74, -d / 2 + 0.6]} s={[1.5, 0.05, 0.7]} m={m.wood} />
      {[-0.68, 0.68].map((x) => (
        <B key={x} p={[x, 0.36, -d / 2 + 0.6]} s={[0.05, 0.72, 0.62]} m={m.metal} />
      ))}
      <B p={[0.3, 0.9, -d / 2 + 0.5]} s={[0.5, 0.3, 0.02]} m={m.dark} />
      <Lamp p={[-0.5, 0.76, -d / 2 + 0.45]} m={m} tall={0.3} />
      {/* chair */}
      <group position={[0, 0, -d / 2 + 1.35]}>
        <R p={[0, 0.46, 0]} a={[0.55, 0.08, 0.52]} m={m.fabric2} rad={0.03} />
        <R p={[0, 0.78, 0.24]} a={[0.55, 0.55, 0.06]} m={m.fabric2} rad={0.03} />
        <C p={[0, 0.22, 0]} r={0.03} h={0.44} m={m.metal} lo />
        <C p={[0, 0.02, 0]} r={0.28} h={0.03} m={m.metal} lo />
      </group>
      {/* shelf */}
      <B p={[0, 0.4, d / 2 - 0.35]} s={[1.4, 0.8, 0.35]} m={m.wood} />
      {[-0.4, -0.25, -0.1, 0.25].map((x, i) => (
        <B key={i} p={[x, 0.92, d / 2 - 0.35]} s={[0.08, 0.24 + (i % 2) * 0.05, 0.22]} m={i % 2 ? m.fabric2 : m.cushion} />
      ))}
      <Plant p={[w / 2 - 0.35, 0, -d / 2 + 0.4]} m={m} s={0.7} />
    </group>
  )
}

let prayerTex: THREE.CanvasTexture | null = null
function prayerRugTexture() {
  if (prayerTex) return prayerTex
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 208
  const g = c.getContext('2d')!
  g.fillStyle = '#dcdad5'
  g.fillRect(0, 0, 128, 208)
  g.strokeStyle = '#313131'
  g.lineWidth = 4
  g.strokeRect(8, 8, 112, 192)
  g.fillStyle = '#c9c7c1'
  g.beginPath()
  g.moveTo(22, 190)
  g.lineTo(22, 70)
  g.quadraticCurveTo(64, 10, 106, 70)
  g.lineTo(106, 190)
  g.closePath()
  g.fill()
  g.strokeStyle = '#313131'
  g.lineWidth = 2
  g.stroke()
  g.fillStyle = '#313131'
  for (let y = 100; y < 180; y += 20) g.fillRect(56, y, 16, 4)
  prayerTex = new THREE.CanvasTexture(c)
  prayerTex.colorSpace = THREE.SRGBColorSpace
  return prayerTex
}

function Prayer({ d, m }: MP) {
  const mat = useMemo(() => {
    const mm = new THREE.MeshStandardMaterial({ map: prayerRugTexture(), roughness: 1 })
    mm.userData.baseOpacity = 1
    return mm
  }, [])
  return (
    <group>
      <mesh geometry={PLANE} material={mat} position={[0, 0.014, -0.15]} scale={[0.85, 1, 1.4]} receiveShadow />
      {/* low shelf + rahl stand */}
      <B p={[0, 0.18, -d / 2 + 0.3]} s={[1.3, 0.36, 0.32]} m={m.wood} />
      <group position={[0.3, 0.36, -d / 2 + 0.3]}>
        <B p={[0, 0.1, 0]} s={[0.3, 0.02, 0.2]} m={m.woodDark} r={[0.5, 0, 0]} />
        <B p={[0, 0.06, 0]} s={[0.3, 0.02, 0.2]} m={m.woodDark} r={[-0.5, 0, 0]} />
      </group>
      {/* lantern */}
      <group position={[-0.35, 0.36, -d / 2 + 0.3]}>
        <B p={[0, 0.12, 0]} s={[0.16, 0.22, 0.16]} m={m.lamp} />
        <mesh geometry={PYR} material={m.metal} position={[0, 0.3, 0]} scale={[0.2, 0.14, 0.2]} />
      </group>
      <R p={[0, 0.06, d / 2 - 0.6]} a={[0.9, 0.12, 0.5]} m={m.cushion} rad={0.05} />
    </group>
  )
}

function Railing({ w, z, m }: { w: number; z: number; m: MatSet }) {
  return (
    <group position={[0, 0, z]}>
      <B p={[0, 0.45, 0]} s={[w, 0.8, 0.02]} m={m.glass} />
      <B p={[0, 0.86, 0]} s={[w, 0.03, 0.05]} m={m.metal} />
    </group>
  )
}

function Balcony({ w, d, m }: MP) {
  return (
    <group position={[0, -0.12, 0]}>
      <B p={[0, 0.04, 0]} s={[w, 0.08, d]} m={m.deck} />
      <Railing w={w} z={d / 2 - 0.05} m={m} />
      <Lounger p={[-0.75, 0.08, -0.1]} m={m} rot={Math.PI} />
      <Lounger p={[0.45, 0.08, -0.1]} m={m} rot={Math.PI} />
      <C p={[-0.15, 0.3, 0.5]} r={0.2} h={0.04} m={m.stone} />
      <C p={[-0.15, 0.17, 0.5]} r={0.03} h={0.3} m={m.metal} lo />
      <Plant p={[w / 2 - 0.4, 0.08, -d / 2 + 0.45]} m={m} />
    </group>
  )
}

function Pool({ w, d, m }: MP) {
  return (
    <group position={[0, -0.12, 0]}>
      <B p={[0, 0.06, 0]} s={[w, 0.12, d]} m={m.stone} />
      <B p={[0.4, 0.07, 0]} s={[w - 1.6, 0.12, d - 0.7]} m={m.tile} />
      <mesh geometry={PLANE} material={m.water} position={[0.4, 0.15, 0]} scale={[w - 1.65, 1, d - 0.75]} />
      {[-0.25, 0.25].map((z) => (
        <C key={z} p={[w / 2 - 0.52, 0.32, z * 1.2]} r={0.02} h={0.45} m={m.metal} lo />
      ))}
      <Lounger p={[-w / 2 + 0.45, 0.12, -0.2]} m={m} rot={Math.PI} />
      {/* parasol */}
      <C p={[-w / 2 + 0.5, 0.95, 0.9]} r={0.025} h={1.7} m={m.metal} lo />
      <mesh geometry={PYR} material={m.fabric} position={[-w / 2 + 0.5, 1.82, 0.9]} scale={[1.6, 0.35, 1.6]} castShadow />
    </group>
  )
}

/* ---------- hot tub: hollow shell, rim, glowing water below the rim, bubbles and a little steam ---------- */
const TUB_R = 1.0 // outer radius
const TUB_H = 0.62 // shell height above the deck
const SHELL_OUT = new THREE.CylinderGeometry(TUB_R, TUB_R * 1.02, TUB_H, 48, 1, true)
const SHELL_IN = new THREE.CylinderGeometry(TUB_R - 0.13, TUB_R - 0.16, TUB_H - 0.1, 48, 1, true)
const RIM = new THREE.TorusGeometry(TUB_R - 0.065, 0.075, 12, 56)
RIM.rotateX(Math.PI / 2)
const LEDGE = new THREE.TorusGeometry(TUB_R - 0.3, 0.13, 8, 48)
LEDGE.rotateX(Math.PI / 2)
const DISC = new THREE.CircleGeometry(1, 48)
DISC.rotateX(-Math.PI / 2)
const BUBBLE = new THREE.SphereGeometry(1, 10, 8)

function jacuzziMats() {
  const water = new THREE.MeshStandardMaterial({ color: '#3fc6dc', emissive: new THREE.Color('#14a9c9'), emissiveIntensity: 0.45, roughness: 0.04, metalness: 0.1, transparent: true, side: THREE.DoubleSide })
  water.userData.baseOpacity = 0.82
  const deep = new THREE.MeshStandardMaterial({ color: '#1f9fb8', emissive: new THREE.Color('#0e7f99'), emissiveIntensity: 0.35, roughness: 0.3 })
  deep.userData.baseOpacity = 1
  const shell = new THREE.MeshStandardMaterial({ color: '#f4f6f6', roughness: 0.25, side: THREE.DoubleSide })
  shell.userData.baseOpacity = 1
  const light = new THREE.MeshStandardMaterial({ color: '#dffbff', emissive: new THREE.Color('#9ff3ff'), emissiveIntensity: 1.6 })
  light.userData.baseOpacity = 1
  const foam = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, transparent: true })
  foam.userData.baseOpacity = 0.85
  const steam = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, depthWrite: false })
  steam.userData.baseOpacity = 0.16
  return { water, deep, shell, light, foam, steam }
}

function Jacuzzi({ w, d, m }: MP) {
  const jm = useMemo(jacuzziMats, [])
  const { snap } = useContext(Quality)
  const bubbles = useRef<THREE.Group>(null)
  const steam = useRef<THREE.Group>(null)
  // fixed pseudo-random bubble spots so every render looks the same
  const spots = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const a = i * 2.39996
        const r = 0.12 + 0.62 * Math.sqrt(((i * 37) % 22) / 22)
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.025 + ((i * 13) % 5) * 0.008, ph: i * 0.77 }
      }),
    [],
  )
  useEffect(() => () => Object.values(jm).forEach((mm) => mm.dispose()), [jm])
  useFrame(({ clock }) => {
    if (snap) return
    const t = clock.elapsedTime
    bubbles.current?.children.forEach((b, i) => {
      const sp = spots[i]
      const k = (Math.sin(t * 3 + sp.ph) + 1) / 2
      b.scale.setScalar(sp.s * (0.6 + 0.6 * k))
      b.position.y = 0.005 + 0.02 * k
    })
    steam.current?.children.forEach((p, i) => {
      const u = (t * 0.18 + i / 3) % 1
      p.position.y = 0.1 + u * 0.9
      p.scale.setScalar(0.18 + u * 0.32)
    })
  })
  const waterY = TUB_H - 0.13
  return (
    <group position={[0, -0.12, 0]}>
      <B p={[0, 0.06, 0]} s={[w, 0.12, d]} m={m.deck} />
      <group position={[0, 0.12, 0]}>
        {/* shell: outer skin, inner skin, floor and a rounded rim */}
        <mesh geometry={SHELL_OUT} material={jm.shell} position={[0, TUB_H / 2, 0]} castShadow receiveShadow />
        <mesh geometry={SHELL_IN} material={jm.shell} position={[0, TUB_H / 2 + 0.05, 0]} />
        <mesh geometry={DISC} material={jm.deep} position={[0, 0.1, 0]} scale={TUB_R - 0.16} />
        <mesh geometry={RIM} material={jm.shell} position={[0, TUB_H, 0]} castShadow />
        {/* bench ledge you sit on, under the water */}
        <mesh geometry={LEDGE} material={jm.deep} position={[0, 0.3, 0]} />
        {/* underwater lights */}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} geometry={BUBBLE} material={jm.light} position={[Math.cos(i * 1.571 + 0.78) * (TUB_R - 0.15), 0.22, Math.sin(i * 1.571 + 0.78) * (TUB_R - 0.15)]} scale={0.045} />
        ))}
        {/* the water surface sits a hand's width below the rim */}
        <mesh geometry={DISC} material={jm.water} position={[0, waterY, 0]} scale={TUB_R - 0.13} />
        <group ref={bubbles} position={[0, waterY, 0]}>
          {spots.map((b, i) => (
            <mesh key={i} geometry={BUBBLE} material={jm.foam} position={[b.x, 0.01, b.z]} scale={b.s} />
          ))}
        </group>
        <group ref={steam} position={[0, waterY, 0]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} geometry={BUBBLE} material={jm.steam} position={[(i - 1) * 0.3, 0.3, (i % 2) * 0.2 - 0.1]} scale={0.25} />
          ))}
        </group>
      </group>
      {/* two steps up to the rim */}
      <B p={[TUB_R - 0.02, 0.2, 0.6]} s={[0.36, 0.16, 0.7]} m={m.deck} r={[0, -0.5, 0]} />
      <B p={[TUB_R + 0.16, 0.12, 0.7]} s={[0.36, 0.08, 0.7]} m={m.deck} r={[0, -0.5, 0]} />
      {/* rolled towels and a plant */}
      <C p={[-w / 2 + 0.35, 0.18, -d / 2 + 0.35]} r={0.07} h={0.5} m={m.bedding} rot={[0, 0, Math.PI / 2]} />
      <C p={[-w / 2 + 0.35, 0.18, -d / 2 + 0.52]} r={0.07} h={0.5} m={m.fabric2} rot={[0, 0, Math.PI / 2]} />
      <Plant p={[w / 2 - 0.3, 0.12, -d / 2 + 0.3]} m={m} s={0.8} />
    </group>
  )
}

const MAP = {
  bedroom: Bedroom,
  bathroom: Bathroom,
  salon: Salon,
  majlis: Majlis,
  kitchen: Kitchen,
  desk: Desk,
  prayer: Prayer,
  balcony: Balcony,
  pool: Pool,
  jacuzzi: Jacuzzi,
} as const

export function ModuleView({ mod }: { mod: Placed }) {
  const { snap } = useContext(Quality)
  const m = useMats({ snap, floorRepeat: [mod.w / 2.2, mod.d / 2.2] })
  const Comp = MAP[mod.type]
  return (
    <group>
      {!mod.outdoor && <Walls mod={mod} m={m} />}
      {/* rooms in front of another may be mirrored so their fixtures leave the shared wall free for a doorway */}
      <group scale={[mod.flipX ? -1 : 1, 1, mod.flipZ ? -1 : 1]}>
        <Comp w={mod.w} d={mod.d} m={m} />
      </group>
    </group>
  )
}

/* ================= floor plate, perimeter, plinth ================= */
export function FloorPlate({
  floor,
  bounds,
}: {
  floor: { x: number; z: number; w: number; d: number }
  bounds: { x: number; z: number; w: number; d: number }
}) {
  const { snap, shadows } = useContext(Quality)
  const m = useMats({ snap, floorRepeat: [6, 6] })
  const plinthMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9fd18a', roughness: 0.95 }), [])
  const cur = useRef({ ...floor, bw: bounds.w, bd: bounds.d, bx: bounds.x })
  const plate = useRef<THREE.Mesh>(null)
  const plinth = useRef<THREE.Mesh>(null)
  const wb = useRef<THREE.Group>(null)
  const wl = useRef<THREE.Group>(null)
  const wr = useRef<THREE.Group>(null)
  const modernCap = useRef<THREE.Group>(null)

  useFrame((_, dt) => {
    const k = snap ? 1 : 1 - Math.exp(-dt * 4.5)
    const c = cur.current
    c.x += (floor.x - c.x) * k
    c.z += (floor.z - c.z) * k
    c.w += (floor.w - c.w) * k
    c.d += (floor.d - c.d) * k
    c.bw += (bounds.w + 1.6 - c.bw) * k
    c.bd += (bounds.d + 1.2 - c.bd) * k
    c.bx += (bounds.x - c.bx) * k
    if (plate.current) {
      plate.current.position.set(c.x, -0.09, c.z)
      plate.current.scale.set(c.w, 0.18, c.d)
      const map = (plate.current.material as THREE.MeshStandardMaterial).map
      map?.repeat.set(c.w / 1.6, c.d / 1.6)
    }
    if (plinth.current) {
      plinth.current.position.set(c.bx, -0.42, 0)
      plinth.current.scale.set(c.bw, 0.5, c.bd)
    }
    const T = 0.14
    const H = WALL_H + 0.02
    const x0 = c.x - c.w / 2
    const x1 = c.x + c.w / 2
    const z0 = c.z - c.d / 2
    if (wb.current) {
      wb.current.position.set(c.x, H / 2, z0 + T / 2)
      wb.current.scale.set(c.w, H, T)
    }
    if (wl.current) {
      wl.current.position.set(x0 + T / 2, H / 2, c.z)
      wl.current.scale.set(T, H, c.d)
    }
    if (wr.current) {
      wr.current.position.set(x1 - T / 2, H / 2, c.z)
      wr.current.scale.set(T, H, c.d)
    }
    if (modernCap.current) {
      modernCap.current.position.set(c.x, H + 0.006, z0 + T / 2)
      modernCap.current.scale.set(c.w, 1, 1)
    }
  })

  return (
    <group>
      <mesh ref={plinth} geometry={BOX} material={plinthMat} receiveShadow={shadows} />
      <mesh ref={plate} geometry={BOX} material={m.floor} receiveShadow={shadows} />
      <group ref={wb}>
        <mesh geometry={BOX} material={m.wall} castShadow={shadows} receiveShadow={shadows} />
      </group>
      <group ref={wl}>
        <mesh geometry={BOX} material={m.wall} castShadow={shadows} receiveShadow={shadows} />
      </group>
      <group ref={wr}>
        <mesh geometry={BOX} material={m.wall} castShadow={shadows} receiveShadow={shadows} />
      </group>
      <group ref={modernCap}>
        <mesh geometry={BOX} material={m.metal} scale={[1, 0.012, 0.15]} />
      </group>
    </group>
  )
}

import * as THREE from 'three'
import { useMemo, useEffect } from 'react'

export type MatKey =
  | 'floor' | 'wall' | 'wood' | 'woodDark' | 'fabric' | 'fabric2' | 'bedding' | 'rug'
  | 'metal' | 'stone' | 'tile' | 'water' | 'glass' | 'green' | 'lamp'
  | 'cushion' | 'deck' | 'dark'

type Spec = { color: string; rough: number; metal?: number }
type Palette = Record<MatKey, Spec>

const common = {
  water: { color: '#5fb3b9', rough: 0.08, metal: 0.1 },
  glass: { color: '#cfe3e4', rough: 0.05, metal: 0.2 },
  green: { color: '#5c7344', rough: 0.9 },
  lamp: { color: '#ffd9a0', rough: 0.6 },
}

/** One modern palette: warm cream walls, light oak, charcoal metal and a fresh green-teal accent. */
export const PALETTE: Palette = {
  floor: { color: '#cdb293', rough: 0.6 },
  wall: { color: '#fae8bb', rough: 0.9 },
  wood: { color: '#b8946c', rough: 0.55 },
  woodDark: { color: '#3a3a3a', rough: 0.5 },
  fabric: { color: '#e6e5e1', rough: 0.95 },
  fabric2: { color: '#2fae8a', rough: 0.85 },
  bedding: { color: '#fbfbfa', rough: 0.95 },
  rug: { color: '#d9d8d4', rough: 1 },
  metal: { color: '#313131', rough: 0.38, metal: 0.6 },
  stone: { color: '#ecebe8', rough: 0.35 },
  tile: { color: '#e2e1dd', rough: 0.35 },
  cushion: { color: '#9a9a98', rough: 0.95 },
  deck: { color: '#b8946c', rough: 0.75 },
  dark: { color: '#313131', rough: 0.6 },
  ...common,
}

/* ---------------- procedural textures (shared, created once) ---------------- */
let plankTex: THREE.CanvasTexture | null = null
/** Neutral plank grain (multiplied by the floor colour). */
export function plankTexture() {
  if (plankTex) return plankTex
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y += 32) {
    const shade = 228 + ((y * 7) % 27)
    g.fillStyle = `rgb(${shade},${shade - 4},${shade - 10})`
    g.fillRect(0, y, 256, 31)
    g.fillStyle = 'rgba(80,60,40,0.18)'
    g.fillRect(0, y + 31, 256, 1)
    const off = (y * 13) % 256
    g.fillRect(off, y, 1, 31)
    for (let i = 0; i < 6; i++) {
      g.fillStyle = `rgba(120,90,60,${0.03 + (i % 3) * 0.015})`
      g.fillRect(0, y + 4 + i * 4, 256, 1)
    }
  }
  plankTex = new THREE.CanvasTexture(c)
  plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping
  plankTex.colorSpace = THREE.SRGBColorSpace
  return plankTex
}

let tileTex: THREE.CanvasTexture | null = null
export function tileTexture() {
  if (tileTex) return tileTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 128, 128)
  g.strokeStyle = 'rgba(70,55,40,0.22)'
  g.lineWidth = 2
  for (let i = 0; i <= 128; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke()
    g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke()
  }
  tileTex = new THREE.CanvasTexture(c)
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping
  tileTex.colorSpace = THREE.SRGBColorSpace
  return tileTex
}

/* ---------------- per-module material set with colour cross-fade ---------------- */
export type MatSet = Record<MatKey, THREE.MeshStandardMaterial>

/** Creates this module's own materials (so it can fade independently). */
export function useMats(opts?: { floorRepeat?: [number, number]; snap?: boolean }): MatSet {
  const mats = useMemo(() => {
    const p = PALETTE
    const m = {} as MatSet
    ;(Object.keys(p) as MatKey[]).forEach((k) => {
      const s = p[k]
      m[k] = new THREE.MeshStandardMaterial({
        color: s.color,
        roughness: s.rough,
        metalness: s.metal ?? 0,
      })
      m[k].userData.baseOpacity = 1
    })
    m.water.transparent = true
    m.water.userData.baseOpacity = 0.86
    m.glass.transparent = true
    m.glass.userData.baseOpacity = 0.28
    m.lamp.emissive = new THREE.Color('#ffc477')
    m.lamp.emissiveIntensity = 1.4
    m.floor.map = plankTexture().clone()
    m.floor.map.needsUpdate = true
    const r = opts?.floorRepeat ?? [2, 2]
    m.floor.map.repeat.set(r[0], r[1])
    m.deck.map = m.floor.map
    m.tile.map = tileTexture()
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose())
      mats.floor.map?.dispose()
    },
    [mats],
  )

  return mats
}

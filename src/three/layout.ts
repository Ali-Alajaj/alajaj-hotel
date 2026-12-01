import type { RoomConfig } from '../store/stay'

export type ModuleType =
  | 'bedroom'
  | 'bathroom'
  | 'salon'
  | 'majlis'
  | 'kitchen'
  | 'desk'
  | 'prayer'
  | 'balcony'
  | 'pool'
  | 'jacuzzi'

export interface Placed {
  key: string
  type: ModuleType
  x: number
  z: number
  w: number
  d: number
  /** draw a low partition along the module's -x edge */
  wallSide: boolean
  /** draw a low partition along the module's back (-z) edge */
  wallBack: boolean
  /** wall along the module's +x edge (end of a row that stops short of the outer wall) */
  wallEnd: boolean
  /** door centres in that end wall (local z); only used when the room has no other way in */
  doorsEnd: number[]
  /** the -x wall is a row end (no room behind it), not a partition shared with a neighbour */
  sideIsEnd: boolean
  outdoor: boolean
  index: number
  /** door centres along the side partition (local z); empty = solid wall */
  doorsSide: number[]
  /** door centres along the back partition (local x); empty = solid wall */
  doorsBack: number[]
  /** furniture mirrored front-to-back / left-to-right (fixtures moved off the shared back wall so a doorway fits) */
  flipZ: boolean
  flipX: boolean
}

export interface Layout {
  modules: Placed[]
  /** indoor floor plate (centre & size) */
  floor: { x: number; z: number; w: number; d: number }
  /** bounding radius of everything, for camera framing */
  radius: number
  /** bounding box of everything (plinth) */
  bounds: { x: number; z: number; w: number; d: number }
}

const SIZE: Record<ModuleType, [number, number]> = {
  bedroom: [4.2, 4.6],
  bathroom: [2.8, 3.2],
  salon: [4.8, 4.0],
  majlis: [5.4, 4.0],
  kitchen: [3.2, 3.2],
  desk: [2.4, 3.2],
  prayer: [2.0, 3.2],
  balcony: [3.8, 2.6],
  pool: [5.2, 3.0],
  jacuzzi: [2.8, 2.8],
}

interface Item {
  key: string
  type: ModuleType
  w: number
  d: number
  index: number
}

const item = (type: ModuleType, index = 0): Item => ({
  key: `${type}-${index}`,
  type,
  w: SIZE[type][0],
  d: SIZE[type][1],
  index,
})

const rowWidth = (r: Item[]) => r.reduce((s, i) => s + i.w, 0)

/** Pure function: config -> placed modules. Same input always gives the same layout.
 *  A few room arrangements are tried in order; the first one where every room has a real doorway and can be
 *  reached wins (otherwise the one with the fewest problems). */
const memo = new Map<string, Layout>()
export function computeLayout(c: RoomConfig): Layout {
  const key = `${c.bedrooms}|${c.bathrooms}|${c.seating}|${[...c.extras].sort().join(',')}`
  const hit = memo.get(key)
  if (hit) return hit
  const L = searchLayout(c)
  if (memo.size > 80) memo.clear()
  memo.set(key, L)
  return L
}

function searchLayout(c: RoomConfig): Layout {
  let best: { L: Layout; q: number } | null = null
  for (let strategy = 0; strategy < 7; strategy++) {
    const L = buildLayout(c, strategy)
    const dead = deadSpace(L)
    const q = quality(L.modules) + (dead > 0 ? 50 + dead * 10 : 0)
    if (!best || q < best.q) best = { L, q }
    if (q === 0) break
  }
  return best!.L
}

/** Width of empty floor walled in behind the front row: back-row stretches with no room in them but with a
 *  room in front, so they read as empty closed rooms. Gaps under 0.6 m are ignored. */
export function deadSpace(L: Layout) {
  const indoor = L.modules.filter((m) => !m.outdoor)
  const back = indoor.filter((m) => !m.wallBack)
  const front = indoor.filter((m) => m.wallBack)
  if (!front.length) return 0
  const x0 = L.floor.x - L.floor.w / 2 + 0.35
  const x1 = L.floor.x + L.floor.w / 2 - 0.35
  let gaps: [number, number][] = [[x0, x1]]
  for (const m of back) {
    const a = m.x - m.w / 2
    const b = m.x + m.w / 2
    gaps = gaps.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]] as [number, number][]).filter(([p, q]) => q - p > 0.001)
  }
  let dead = 0
  for (const [p, q] of gaps) {
    let covered = 0
    for (const m of front) covered += Math.max(0, Math.min(q, m.x + m.w / 2) - Math.max(p, m.x - m.w / 2))
    if (covered >= 0.6) dead += covered
  }
  return dead
}

/** 0 = perfect. Counts rooms without any doorway, and rooms that can't be reached from the open front of the suite. */
export function quality(modules: Placed[]) {
  const indoor = modules.filter((m) => !m.outdoor)
  if (indoor.length < 2) return 0
  const adj = doorGraph(indoor)
  const HALL = '__hall'
  adj.set(HALL, new Set())
  const link = (a: string) => {
    adj.get(a)!.add(HALL)
    adj.get(HALL)!.add(a)
  }
  const hasMid = indoor.some((m) => m.wallBack)
  for (const m of indoor) {
    if (m.doorsEnd.length || (m.sideIsEnd && m.doorsSide.length)) link(m.key)
    // rooms in the front row open onto the terrace side of the cutaway
    if (m.wallBack || !hasMid) link(m.key)
  }
  const doorCount = (m: Placed) => {
    let n = adj.get(m.key)!.size
    if (adj.get(m.key)!.has(HALL)) n -= 1
    return n + m.doorsEnd.length + (m.sideIsEnd ? m.doorsSide.length : 0)
  }
  const lonely = indoor.filter((m) => doorCount(m) === 0).length
  const seen = new Set([HALL])
  const q = [HALL]
  while (q.length) for (const n of adj.get(q.pop()!)!) if (!seen.has(n)) (seen.add(n), q.push(n))
  const unreachable = indoor.filter((m) => !seen.has(m.key)).length
  return lonely * 1000 + unreachable * 100
}

export function buildLayout(c: RoomConfig, strategy: number): Layout {
  const back: Item[] = []
  const mid: Item[] = []
  const front: Item[] = []

  for (let i = 0; i < c.bedrooms; i++) back.push(item('bedroom', i))
  if (c.seating !== 'none') mid.push(item(c.seating === 'salon' ? 'salon' : 'majlis'))

  const small: Item[] = []
  const baths: Item[] = []
  for (let i = 0; i < c.bathrooms; i++) baths.push(item('bathroom', i))
  if (c.extras.includes('kitchen')) small.push(item('kitchen'))
  if (c.extras.includes('desk')) small.push(item('desk'))
  if (c.extras.includes('prayer')) small.push(item('prayer'))
  const toMid = (s: Item) => {
    // alternate sides so the seating stays central
    if (mid.length % 2 === 0) mid.unshift(s)
    else mid.push(s)
  }
  const balanced = (s: Item) => (rowWidth(mid) <= rowWidth(back) - 1 || mid.length === 0 ? toMid(s) : back.push(s))
  if (strategy === 1 || strategy === 2) {
    // en-suite: each bathroom sits right beside a bedroom
    const beds = back.splice(0)
    beds.forEach((b, i) => {
      back.push(b)
      if (baths[i]) back.push(baths[i])
    })
    baths.slice(beds.length).forEach((b) => back.push(b))
    small.forEach((s) => (strategy === 1 ? balanced(s) : toMid(s)))
  } else if (strategy === 5 || strategy === 6) {
    // the front row never gets wider than the back row, so nothing behind it is left empty
    if (strategy === 6) {
      const beds = back.splice(0)
      beds.forEach((b, i) => {
        back.push(b)
        if (baths[i]) back.push(baths[i])
      })
      baths.slice(beds.length).forEach((b) => back.push(b))
    } else small.unshift(...baths)
    for (const s of [...small].sort((a, b) => b.w - a.w)) {
      if (rowWidth(mid) + s.w <= rowWidth(back) || (mid.length === 0 && s.w <= rowWidth(back))) toMid(s)
      else back.push(s)
    }
  } else if (strategy === 3) {
    ;[...baths, ...small].forEach(toMid)
  } else if (strategy === 4) {
    ;[...baths, ...small].forEach((s) => back.push(s))
  } else {
    // smaller rooms go to whichever indoor row is currently narrower (keeps the plan compact)
    ;[...baths, ...small].forEach(balanced)
  }

  if (c.extras.includes('pool')) front.push(item('pool'))
  if (c.extras.includes('jacuzzi')) front.push(item('jacuzzi'))
  if (c.extras.includes('balcony')) front.unshift(item('balcony'))

  const rows = [back, mid, front].filter((r) => r.length)
  const indoorRows = [back, mid].filter((r) => r.length)
  const rowDepth = (r: Item[]) => Math.max(...r.map((i) => i.d))

  const modules: Placed[] = []
  let z = 0
  let minX = Infinity
  let maxX = -Infinity
  let indoorMaxZ = 0
  for (const r of rows) {
    const depth = rowDepth(r)
    const width = rowWidth(r)
    let x = -width / 2
    const outdoor = r === front
    const gap = outdoor ? 0.35 : 0
    const totalW = width + gap * (r.length - 1)
    x = -totalW / 2
    r.forEach((it, i) => {
      const cx = x + it.w / 2
      // indoor rooms fill the whole depth of their row, so neighbours always share a full wall (no gaps)
      const d = outdoor ? it.d : depth
      const cz = z + d / 2 + (outdoor ? 0.5 : 0)
      modules.push({
        key: it.key,
        type: it.type,
        x: cx,
        z: cz,
        w: it.w,
        d,
        wallSide: !outdoor && i > 0,
        wallBack: !outdoor && r !== indoorRows[0],
        wallEnd: false,
        doorsEnd: [],
        sideIsEnd: false,
        outdoor,
        index: it.index,
        doorsSide: [],
        doorsBack: [],
        flipZ: false,
        flipX: false,
      })
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x + it.w)
      x += it.w + gap
    })
    z += depth + (outdoor ? 0.5 : 0)
    if (!outdoor) indoorMaxZ = z
  }

  // indoor floor
  const indoor = modules.filter((m) => !m.outdoor)
  let fMinX = Infinity
  let fMaxX = -Infinity
  for (const m of indoor) {
    fMinX = Math.min(fMinX, m.x - m.w / 2)
    fMaxX = Math.max(fMaxX, m.x + m.w / 2)
  }
  if (!indoor.length) {
    fMinX = -2
    fMaxX = 2
    indoorMaxZ = 4
  }

  // centre the whole composition on the origin
  const cz = z / 2
  for (const m of modules) m.z -= cz
  closeRowEnds(modules, fMinX, fMaxX)
  placeDoors(modules)
  const margin = 0.35
  const floor = {
    x: (fMinX + fMaxX) / 2,
    z: indoorMaxZ / 2 - cz,
    w: fMaxX - fMinX + margin * 2,
    d: indoorMaxZ + margin * 2,
  }
  const bx0 = Math.min(minX, floor.x - floor.w / 2)
  const bx1 = Math.max(maxX, floor.x + floor.w / 2)
  const W = bx1 - bx0
  const D = z + margin * 2
  const radius = 0.5 * Math.sqrt(W * W + D * D)
  const bounds = { x: (bx0 + bx1) / 2, z: 0, w: W, d: D }
  return { modules, floor, radius, bounds }
}

/* ================= doors =================
   Every inner partition gets a doorway only where it is clear on both sides; if furniture stands in front of
   every possible spot, the partition stays a solid wall. Footprints mirror the furniture in modules.tsx. */

/** [x0, z0, x1, z1] in the module's local coordinates */
export type Rect = [number, number, number, number]

export const DOOR_W = 0.9
const CLEAR = 0.55 // free floor needed in front of a doorway, on each side
const CLEAR_TIGHT = 0.42
let clear = CLEAR
const EDGE = 0.18 // keep doorways off the wall ends

export function footprint(type: ModuleType, w: number, d: number): Rect[] {
  const hw = w / 2
  const hd = d / 2
  switch (type) {
    case 'bedroom': {
      const bz = -hd + 1.4
      return [
        [-1.2, -hd, 1.2, bz + 1.13], // bed + headboard
        [-1.68, -hd + 0.26, -1.12, -hd + 0.74], // nightstands
        [1.12, -hd + 0.26, 1.68, -hd + 0.74],
        [-0.76, bz + 1.28, 0.76, bz + 1.72], // bench
        [hw - 0.63, hd - 2.0, hw - 0.07, hd - 0.6], // wardrobe
        [-hw + 0.18, hd - 0.78, -hw + 0.72, hd - 0.22], // plant
      ]
    }
    case 'bathroom':
      return [
        [-hw + 0.1, -hd + 0.08, 0.58, -hd + 0.86], // bathtub and its mixer
        [0.73, -hd + 0.04, 1.17, -hd + 0.8], // toilet
        [hw - 0.55, 0.36, hw - 0.05, 1.24], // vanity
        [-hw + 0.05, hd - 1.02, -0.38, hd - 0.05], // shower
      ]
    case 'salon':
      return [
        [-hw + 0.14, -0.77, -hw + 1.1, 1.47], // sofa along the side wall
        [hw - 1.17, -0.74, hw - 0.33, 0.14], // armchairs
        [hw - 1.17, 0.51, hw - 0.33, 1.39],
        [-0.72, -0.22, 0.42, 0.92], // coffee table
        [-hw + 0.3, hd - 0.4, -hw + 0.6, hd - 0.1], // floor lamp
        [hw - 0.75, hd - 0.6, hw - 0.15, hd], // plant
      ]
    case 'majlis':
      return [
        [-hw + 0.13, -0.82, -hw + 1.07, 1.62], // facing sofas along both side walls
        [hw - 1.07, -0.82, hw - 0.13, 1.62],
        [-0.82, -0.12, 0.82, 0.82], // coffee table
        [-0.77, 1.03, 0.77, 1.57], // poufs
      ]
    case 'kitchen':
      return [
        [-1.48, -hd + 0.07, 1.48, -hd + 0.74], // counter
        [-0.71, 0, 0.71, 0.91], // island
        [-0.49, 0.96, 0.49, 1.34], // two stools
      ]
    case 'desk':
      return [
        [-0.77, -hd + 0.24, 0.77, -hd + 0.96], // desk
        [-0.31, -hd + 1.03, 0.31, -hd + 1.67], // chair
        [-0.72, hd - 0.54, 0.72, hd - 0.16], // shelf
        [hw - 0.57, -hd + 0.19, hw - 0.13, -hd + 0.61], // plant
      ]
    case 'prayer':
      return [
        [-0.66, -hd + 0.13, 0.66, -hd + 0.47], // low shelf
        [-0.46, hd - 0.86, 0.46, hd - 0.34], // floor cushion
      ]
    default:
      return []
  }
}

const hits = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
/** footprints in world space, after any mirroring */
const rectCache = new WeakMap<Placed, { k: number; r: Rect[] }>()
export const worldRects = (m: Placed): Rect[] => {
  // cached per room and orientation: the door search asks for these thousands of times
  const k = (m.flipX ? 1 : 0) + (m.flipZ ? 2 : 0)
  const hit = rectCache.get(m)
  if (hit && hit.k === k) return hit.r
  const r = footprint(m.type, m.w, m.d).map((r): Rect => {
    const [x0, x1] = m.flipX ? [-r[2], -r[0]] : [r[0], r[2]]
    const [z0, z1] = m.flipZ ? [-r[3], -r[1]] : [r[1], r[3]]
    return [x0 + m.x, z0 + m.z, x1 + m.x, z1 + m.z]
  })
  rectCache.set(m, { k, r })
  return r
}
const free = (m: Placed, zone: Rect) => !worldRects(m).some((r) => hits(r, zone))

/** First clear doorway centre in [lo, hi], searching outward from the middle; null if none fits. */
function findDoor(lo: number, hi: number, ok: (c: number) => boolean): number | null {
  const a = lo + EDGE + DOOR_W / 2
  const b = hi - EDGE - DOOR_W / 2
  if (a > b) return null
  const mid = (a + b) / 2
  const n = Math.ceil((b - a) / 2 / 0.05)
  for (let k = 0; k <= n; k++) {
    for (const c of k ? [mid - k * 0.05, mid + k * 0.05] : [mid]) {
      if (c < a - 1e-6 || c > b + 1e-6) continue
      if (ok(c)) return c
    }
  }
  return null
}

function backDoors(m: Placed, indoor: Placed[]) {
  // one doorway into each room behind it that it shares enough wall with
  const out: number[] = []
  const Z = m.z - m.d / 2
  for (const b of indoor) {
    if (Math.abs(b.z + b.d / 2 - Z) > 0.01) continue
    const lo = Math.max(m.x - m.w / 2, b.x - b.w / 2)
    const hi = Math.min(m.x + m.w / 2, b.x + b.w / 2)
    const c = findDoor(lo, hi, (c) => free(m, [c - DOOR_W / 2, Z, c + DOOR_W / 2, Z + clear]) && free(b, [c - DOOR_W / 2, Z - clear, c + DOOR_W / 2, Z]))
    if (c !== null) out.push(c - m.x)
  }
  return out
}

/** Which mirrorings each room type may use: small rooms can turn any way, the rest only swap left and right. */
const ORIENT: Partial<Record<ModuleType, [boolean, boolean][]>> = {
  bathroom: [[false, false], [true, false], [false, true], [true, true]],
  kitchen: [[false, false], [true, false], [false, true], [true, true]],
  desk: [[false, false], [true, false], [false, true], [true, true]],
  prayer: [[false, false], [true, false], [false, true], [true, true]],
  bedroom: [[false, false], [true, false]],
  salon: [[false, false], [true, false]],
  majlis: [[false, false], [true, false]],
}

function computeDoors(indoor: Placed[]) {
  const rowOf = (m: Placed) => Math.round((m.z - m.d / 2) * 100) // modules in a row share their back edge
  for (const m of indoor) {
    m.doorsSide = []
    m.doorsBack = []
    if (m.wallSide && !m.sideIsEnd) {
      // the neighbour on the -x side in the same row
      const X = m.x - m.w / 2
      const n = indoor.find((o) => o !== m && rowOf(o) === rowOf(m) && Math.abs(o.x + o.w / 2 - X) < 0.01)
      if (n) {
        const lo = Math.max(m.z - m.d / 2, n.z - n.d / 2)
        const hi = Math.min(m.z + m.d / 2, n.z + n.d / 2)
        const c = findDoor(lo, hi, (c) => free(m, [X, c - DOOR_W / 2, X + clear, c + DOOR_W / 2]) && free(n, [X - clear, c - DOOR_W / 2, X, c + DOOR_W / 2]))
        if (c !== null) m.doorsSide.push(c - m.z)
      }
    }
    if (m.wallBack) m.doorsBack = backDoors(m, indoor)
  }
}

/** Which rooms each doorway joins. */
function doorGraph(indoor: Placed[]) {
  const rowOf = (m: Placed) => Math.round((m.z - m.d / 2) * 100)
  const adj = new Map<string, Set<string>>(indoor.map((m) => [m.key, new Set()]))
  const link = (a: Placed, b: Placed) => {
    adj.get(a.key)!.add(b.key)
    adj.get(b.key)!.add(a.key)
  }
  for (const m of indoor) {
    if (m.doorsSide.length && !m.sideIsEnd) {
      const X = m.x - m.w / 2
      const n = indoor.find((o) => o !== m && rowOf(o) === rowOf(m) && Math.abs(o.x + o.w / 2 - X) < 0.01)
      if (n) link(m, n)
    }
    for (const c of m.doorsBack) {
      const wx = m.x + c
      const Z = m.z - m.d / 2
      const b = indoor.find((o) => Math.abs(o.z + o.d / 2 - Z) < 0.01 && wx > o.x - o.w / 2 && wx < o.x + o.w / 2)
      if (b) link(m, b)
    }
  }
  return adj
}

/** Higher is better: no room without a doorway, then one connected suite, then fewer mirrored rooms. */
function score(indoor: Placed[]) {
  computeDoors(indoor)
  if (indoor.length < 2) return 0
  const adj = doorGraph(indoor)
  const lonely = indoor.filter((m) => adj.get(m.key)!.size === 0).length
  let comps = 0
  const seen = new Set<string>()
  for (const m of indoor) {
    if (seen.has(m.key)) continue
    comps++
    const q = [m.key]
    seen.add(m.key)
    while (q.length) for (const n of adj.get(q.pop()!)!) if (!seen.has(n)) (seen.add(n), q.push(n))
  }
  const flips = indoor.reduce((s, m) => s + (m.flipX ? 1 : 0) + (m.flipZ ? 1 : 0), 0)
  return -1000 * lonely - 100 * (comps - 1) - 0.1 * flips
}

/** Doorways go only where the floor is clear on both sides. Rooms may be mirrored (left/right, and small rooms
 *  front/back) so that every room gets a doorway and the whole suite connects; if furniture still blocks a wall,
 *  it stays solid. */
function placeDoors(modules: Placed[]) {
  const indoor = modules.filter((m) => !m.outdoor)
  for (const m of indoor) m.flipX = m.flipZ = false
  const search = () => {
    let best = score(indoor)
    for (let pass = 0; pass < 4 && best < 0; pass++) {
      let improved = false
      for (const m of indoor) {
        const opts = ORIENT[m.type] ?? [[false, false]]
        let keep: [boolean, boolean] = [m.flipX, m.flipZ]
        for (const [x, z] of opts) {
          if (x === keep[0] && z === keep[1]) continue
          m.flipX = x
          m.flipZ = z
          const s = score(indoor)
          if (s > best + 1e-9) {
            best = s
            keep = [x, z]
            improved = true
          }
        }
        m.flipX = keep[0]
        m.flipZ = keep[1]
      }
      if (!improved) break
    }
    // some fixes need two rooms to turn together (e.g. a bedroom and the bathroom in front of it)
    for (let pass = 0; pass < 3 && best < 0; pass++) {
      let improved = false
      for (let i = 0; i < indoor.length; i++)
        for (let j = i + 1; j < indoor.length; j++) {
          const a = indoor[i]
          const b = indoor[j]
          const oa = ORIENT[a.type] ?? [[false, false]]
          const ob = ORIENT[b.type] ?? [[false, false]]
          if (oa.length < 2 && ob.length < 2) continue
          let keep = { a: [a.flipX, a.flipZ], b: [b.flipX, b.flipZ] }
          for (const [ax, az] of oa)
            for (const [bx, bz] of ob) {
              a.flipX = ax
              a.flipZ = az
              b.flipX = bx
              b.flipZ = bz
              const s = score(indoor)
              if (s > best + 1e-9) {
                best = s
                keep = { a: [ax, az], b: [bx, bz] }
                improved = true
              }
            }
          ;[a.flipX, a.flipZ] = keep.a
          ;[b.flipX, b.flipZ] = keep.b
        }
      if (!improved) break
    }
    return best
  }
  clear = CLEAR
  if (search() > -1) {
    computeDoors(indoor)
    return
  }
  // tight layouts: accept a slightly narrower strip of free floor in front of a doorway
  clear = CLEAR_TIGHT
  search()
  computeDoors(indoor)
  endDoors(indoor)
}

/** A room at the end of a row that stops short of the outer wall gets a solid wall on that open side,
 *  so no room shows a stray opening to the left or right. Doors are never added here. */
/** Last resort for a room that still has no doorway: open its row-end wall onto the hallway floor beside it,
 *  where the room's own floor is clear. */
function endDoors(indoor: Placed[]) {
  const adj = doorGraph(indoor)
  for (const m of indoor) {
    m.doorsEnd = []
    if (indoor.length > 1 && adj.get(m.key)!.size > 0) continue
    if (indoor.length === 1) continue
    const lo = m.z - m.d / 2
    const hi = m.z + m.d / 2
    if (m.wallEnd) {
      const X = m.x + m.w / 2
      const c = findDoor(lo, hi, (c) => free(m, [X - clear, c - DOOR_W / 2, X, c + DOOR_W / 2]))
      if (c !== null) {
        m.doorsEnd.push(c - m.z)
        continue
      }
    }
    if (m.sideIsEnd) {
      const X = m.x - m.w / 2
      const c = findDoor(lo, hi, (c) => free(m, [X, c - DOOR_W / 2, X + clear, c + DOOR_W / 2]))
      if (c !== null) m.doorsSide = [c - m.z]
    }
  }
}

/** narrower than this, the strip between a row end and the outer wall counts as part of that room */
const END_GAP = 1.2

function closeRowEnds(modules: Placed[], minX: number, maxX: number) {
  const indoor = modules.filter((m) => !m.outdoor)
  const rowOf = (m: Placed) => Math.round((m.z - m.d / 2) * 100)
  for (const m of indoor) {
    const x0 = m.x - m.w / 2
    const x1 = m.x + m.w / 2
    const leftNeighbour = indoor.some((o) => o !== m && rowOf(o) === rowOf(m) && Math.abs(o.x + o.w / 2 - x0) < 0.01)
    const rightNeighbour = indoor.some((o) => o !== m && rowOf(o) === rowOf(m) && Math.abs(o.x - o.w / 2 - x1) < 0.01)
    // only a real gap gets its own wall; a short one is closed by the outer wall alone (no double walls)
    if (!leftNeighbour && !m.wallSide && x0 - minX >= END_GAP) {
      m.wallSide = true
      m.sideIsEnd = true
      m.doorsSide = []
    }
    m.wallEnd = !rightNeighbour && maxX - x1 >= END_GAP
  }
}

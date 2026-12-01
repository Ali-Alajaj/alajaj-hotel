import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Seating = 'none' | 'salon' | 'majlis'
export type Extra = 'balcony' | 'pool' | 'kitchen' | 'desk' | 'jacuzzi' | 'prayer'

export interface RoomConfig {
  bedrooms: 1 | 2 | 3 | 4
  bathrooms: 1 | 2 | 3
  seating: Seating
  extras: Extra[]
  adults: number
  children: number
  from: string | null // ISO yyyy-mm-dd
  to: string | null
}

export interface Booking {
  ref: string
  name: string
  phone: string
  email: string
  notes: string
  createdAt: string
  total: number
}

export const STEP_COUNT = 6 // 0..4 questions, 5 summary

export const defaultConfig: RoomConfig = {
  bedrooms: 1,
  bathrooms: 1,
  seating: 'salon',
  extras: ['balcony'],
  adults: 2,
  children: 0,
  from: null,
  to: null,
}

interface StayState {
  config: RoomConfig
  step: number
  visited: number
  breakfast: Record<string, number> // itemId -> qty per stay
  services: string[]
  booking: Booking | null
  set: <K extends keyof RoomConfig>(key: K, value: RoomConfig[K]) => void
  toggleExtra: (e: Extra) => void
  goTo: (n: number) => void
  next: () => void
  back: () => void
  loadPreset: (c: Partial<RoomConfig>) => void
  addBreakfast: (id: string) => void
  removeBreakfast: (id: string) => void
  toggleService: (id: string) => void
  confirm: (b: Booking) => void
  resetBooking: () => void
}

export const useStay = create<StayState>()(
  persist(
    (set) => ({
      config: defaultConfig,
      step: 0,
      visited: 0,
      breakfast: {},
      services: [],
      booking: null,
      set: (key, value) => set((s) => ({ config: { ...s.config, [key]: value } })),
      toggleExtra: (e) =>
        set((s) => {
          const has = s.config.extras.includes(e)
          return {
            config: {
              ...s.config,
              extras: has ? s.config.extras.filter((x) => x !== e) : [...s.config.extras, e],
            },
          }
        }),
      goTo: (n) =>
        set((s) => {
          const step = Math.max(0, Math.min(STEP_COUNT - 1, n))
          return { step, visited: Math.max(s.visited, step) }
        }),
      next: () =>
        set((s) => {
          const step = Math.min(STEP_COUNT - 1, s.step + 1)
          return { step, visited: Math.max(s.visited, step) }
        }),
      back: () => set((s) => ({ step: Math.max(0, s.step - 1) })),
      loadPreset: (c) =>
        set((s) => ({
          config: { ...s.config, ...c },
          step: STEP_COUNT - 1,
          visited: STEP_COUNT - 1,
        })),
      addBreakfast: (id) =>
        set((s) => ({ breakfast: { ...s.breakfast, [id]: (s.breakfast[id] ?? 0) + 1 } })),
      removeBreakfast: (id) =>
        set((s) => {
          const next = { ...s.breakfast }
          const q = (next[id] ?? 0) - 1
          if (q <= 0) delete next[id]
          else next[id] = q
          return { breakfast: next }
        }),
      toggleService: (id) =>
        set((s) => ({
          services: s.services.includes(id)
            ? s.services.filter((x) => x !== id)
            : [...s.services, id],
        })),
      confirm: (b) => set({ booking: b }),
      resetBooking: () => set({ booking: null }),
    }),
    {
      name: 'alajaj-stay-v3',
      version: 3,
      partialize: (s) => ({
        config: s.config,
        step: s.step,
        visited: s.visited,
        breakfast: s.breakfast,
        services: s.services,
        booking: s.booking,
      }),
    },
  ),
)

/* ---------- toasts (not persisted) ---------- */
export interface Toast {
  id: number
  text: string
}
interface ToastState {
  toasts: Toast[]
  push: (text: string) => void
  dismiss: (id: number) => void
}
let tid = 0
export const useToasts = create<ToastState>()((set) => ({
  toasts: [],
  push: (text) => {
    const id = ++tid
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text }] }))
    window.setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3200)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/* ---------- UI state shared by the header and the hero's own top bar ---------- */
interface UIState {
  menu: boolean
  setMenu: (open: boolean) => void
}
export const useUI = create<UIState>()((set) => ({
  menu: false,
  setMenu: (menu) => set({ menu }),
}))

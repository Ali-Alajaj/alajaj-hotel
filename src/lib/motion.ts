import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* The page uses the browser's own scrolling (no smooth-scroll library). */

export function scrollToId(id: string, offset = -80) {
  const el = document.getElementById(id)
  if (!el) return
  // in-page links jump straight to the section, no animated scroll
  const y = el.getBoundingClientRect().top + window.scrollY + offset
  window.scrollTo({ top: y, behavior: 'instant' })
}

export function scrollTop(smooth = true) {
  window.scrollTo({ top: 0, behavior: smooth && !prefersReduced() ? 'smooth' : 'instant' })
}

/** Smoothly brings an element's top edge to just under the fixed header. */
export function alignTop(el: HTMLElement, offset: number) {
  if (Math.abs(el.getBoundingClientRect().top - offset) < 3) return
  const y = el.getBoundingClientRect().top + window.scrollY - offset
  window.scrollTo({ top: y, behavior: prefersReduced() ? 'instant' : 'smooth' })
}

export function lockScroll(on: boolean) {
  document.documentElement.style.overflow = on ? 'hidden' : ''
}

export { gsap, ScrollTrigger }

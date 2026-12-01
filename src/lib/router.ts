import { useSyncExternalStore } from 'react'

/** A tiny history router: the home page and the booking pages share one bundle. */
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

if (typeof window !== 'undefined') window.addEventListener('popstate', emit)

export const cleanPath = (p: string) => {
  const s = p.replace(/\/index\.html$/, '/').replace(/\/+$/, '')
  return s === '' ? '/' : s
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const url = new URL(to, window.location.href)
  const same = cleanPath(url.pathname) === cleanPath(window.location.pathname)
  if (opts.replace) window.history.replaceState(null, '', url)
  else window.history.pushState(null, '', url)
  if (same && url.hash) {
    // same page: just jump to the section
    window.dispatchEvent(new CustomEvent('app:hash', { detail: url.hash.slice(1) }))
    return
  }
  emit()
}

export function usePath() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => cleanPath(window.location.pathname),
  )
}

/** onClick helper for <a href="/..."> links so they stay real links (open in new tab still works). */
export const go = (to: string) => (e: React.MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
  e.preventDefault()
  navigate(to)
}

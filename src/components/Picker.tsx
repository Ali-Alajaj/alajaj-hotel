import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import * as I from './Icons'

export interface PickOption {
  value: string
  label: string
  /** extra text shown at the end of the row and searched too (e.g. "+966") */
  meta?: string
}

/**
 * A custom dropdown (not the browser's native select): a button that opens a list,
 * with an optional search box, full keyboard support and click-outside to close.
 */
export function Picker({
  id,
  value,
  options,
  onChange,
  placeholder,
  search,
  searchPlaceholder = 'ابحث',
  renderValue,
  invalid,
  describedBy,
  className = '',
  label,
}: {
  id: string
  value: string | null
  options: PickOption[]
  onChange: (v: string) => void
  placeholder?: string
  search?: boolean
  searchPlaceholder?: string
  renderValue?: (o: PickOption) => ReactNode
  invalid?: boolean
  describedBy?: string
  className?: string
  label: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const listId = useId()
  const current = options.find((o) => o.value === value) ?? null

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase().replace(/^\+/, '')
    if (!t) return options
    return options.filter((o) => (o.label + ' ' + (o.meta ?? '')).toLowerCase().replace(/\+/g, '').includes(t))
  }, [q, options])

  // close on outside tap
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // on open: start on the chosen row and focus the search box (or the list)
  useEffect(() => {
    if (!open) return
    setQ('')
    setHi(Math.max(0, options.findIndex((o) => o.value === value)))
    requestAnimationFrame(() => (search ? input.current : list.current)?.focus({ preventScroll: true }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [hi, open])

  const pick = (o: PickOption) => {
    onChange(o.value)
    setOpen(false)
    btn.current?.focus({ preventScroll: true })
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), setHi((h) => Math.min(shown.length - 1, h + 1)))
    else if (e.key === 'ArrowUp') (e.preventDefault(), setHi((h) => Math.max(0, h - 1)))
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (shown[hi]) pick(shown[hi])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      btn.current?.focus({ preventScroll: true })
    }
  }

  return (
    <div className={`picker${open ? ' is-open' : ''}${invalid ? ' is-invalid' : ''} ${className}`} ref={root}>
      <button
        ref={btn}
        id={id}
        type="button"
        className="picker__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={current ? `${label}: ${current.label}` : label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) (e.preventDefault(), setOpen(true))
        }}
      >
        <span className={`picker__value${current ? '' : ' is-empty'}`}>{current ? (renderValue ? renderValue(current) : current.label) : placeholder}</span>
        <svg className="picker__chev" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="picker__pop" onKeyDown={onKey}>
          {search && (
            <div className="picker__search">
              <I.Search />
              <input
                ref={input}
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setHi(0)
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-controls={listId}
                aria-activedescendant={shown[hi] ? `${listId}-${hi}` : undefined}
                autoComplete="off"
              />
            </div>
          )}
          <ul className="picker__list" id={listId} role="listbox" ref={list} tabIndex={-1} aria-label={label} aria-activedescendant={shown[hi] ? `${listId}-${hi}` : undefined}>
            {shown.map((o, i) => (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                data-i={i}
                role="option"
                aria-selected={o.value === value}
                className={`picker__opt${i === hi ? ' is-hi' : ''}${o.value === value ? ' is-on' : ''}`}
                onPointerEnter={() => setHi(i)}
                onClick={() => pick(o)}
              >
                <span>{o.label}</span>
                {o.meta && <span className="picker__meta latin">{o.meta}</span>}
                {o.value === value && <I.Check className="picker__tick" />}
              </li>
            ))}
            {!shown.length && <li className="picker__none">لا توجد نتائج</li>}
          </ul>
        </div>
      )}
    </div>
  )
}

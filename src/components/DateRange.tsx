import { useMemo, useRef, useState, type KeyboardEvent } from 'react'

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const DAYS_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => new Date(s + 'T00:00:00')
export const longDate = (s: string) => {
  const d = parse(s)
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

interface Props {
  from: string | null
  to: string | null
  onChange: (from: string | null, to: string | null) => void
}

/** RTL range calendar: weeks start on Sunday at the right, arrows follow reading direction. */
export default function DateRange({ from, to, onChange }: Props) {
  const today = useMemo(() => {
    const t = new Date()
    t.setHours(0, 0, 0, 0)
    return t
  }, [])
  const [month, setMonth] = useState(() => {
    const b = from ? parse(from) : today
    return new Date(b.getFullYear(), b.getMonth(), 1)
  })
  const [focus, setFocus] = useState<string>(from ?? iso(today))
  const [hover, setHover] = useState<string | null>(null)
  const grid = useRef<HTMLDivElement>(null)

  /** Only this month's days; leading and trailing slots stay empty so weekdays still line up. */
  const cells = useMemo(() => {
    const lead = new Date(month.getFullYear(), month.getMonth(), 1).getDay()
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    const total = Math.ceil((lead + count) / 7) * 7
    return Array.from({ length: total }, (_, i) => {
      const day = i - lead + 1
      return day >= 1 && day <= count ? new Date(month.getFullYear(), month.getMonth(), day) : null
    })
  }, [month])
  // keep one day tabbable even after the arrows change the month
  const days = cells.filter((d): d is Date => !!d)
  const tabbable = days.some((d) => iso(d) === focus) ? focus : iso(days.find((d) => d >= today) ?? days[0])

  const pick = (d: Date) => {
    const s = iso(d)
    if (d < today) return
    if (!from || (from && to) || s <= from) onChange(s, null)
    else onChange(from, s)
    setFocus(s)
  }

  const shiftMonth = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const canPrev = month > new Date(today.getFullYear(), today.getMonth(), 1)

  const onKey = (e: KeyboardEvent) => {
    const d = parse(focus)
    let n = 0
    // RTL: the visually "left" arrow moves forward in time
    if (e.key === 'ArrowLeft') n = 1
    else if (e.key === 'ArrowRight') n = -1
    else if (e.key === 'ArrowDown') n = 7
    else if (e.key === 'ArrowUp') n = -7
    else if (e.key === 'PageDown') n = 30
    else if (e.key === 'PageUp') n = -30
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      pick(d)
      return
    } else return
    e.preventDefault()
    d.setDate(d.getDate() + n)
    if (d < today) return
    const s = iso(d)
    setFocus(s)
    if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear())
      setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-d="${s}"]`)?.focus())
  }

  const end = to ?? (from && hover && hover > from ? hover : null)

  return (
    <div className="cal">
      <div className="cal__head">
        <button type="button" className="cal__nav" onClick={() => shiftMonth(-1)} disabled={!canPrev} aria-label="الشهر السابق">
          <span className="ico ico--right" aria-hidden="true" />
        </button>
        <p className="cal__title" aria-live="polite">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </p>
        <button type="button" className="cal__nav" onClick={() => shiftMonth(1)} aria-label="الشهر التالي">
          <span className="ico ico--left" aria-hidden="true" />
        </button>
      </div>
      <div className="cal__grid" role="grid" aria-label="اختر تاريخ الوصول ثم المغادرة" ref={grid} onKeyDown={onKey}>
        <div role="row" className="cal__row">
          {DAYS_SHORT.map((d, i) => (
            <span role="columnheader" key={d} className="cal__dow" aria-label={DAYS[i]}>
              {d}
            </span>
          ))}
        </div>
        {Array.from({ length: cells.length / 7 }, (_, w) => (
          <div role="row" className="cal__row" key={w}>
            {cells.slice(w * 7, w * 7 + 7).map((d, i) => {
              if (!d) return <span key={`e${w}-${i}`} role="gridcell" className="cal__blank" aria-hidden="true" />
              const s = iso(d)
              const past = d < today
              const isStart = s === from
              const isEnd = s === end
              const inRange = !!from && !!end && s > from && s < end
              return (
                <button
                  type="button"
                  role="gridcell"
                  key={s}
                  data-d={s}
                  tabIndex={s === tabbable ? 0 : -1}
                  disabled={past}
                  aria-selected={isStart || isEnd}
                  aria-label={`${longDate(s)} ${d.getFullYear()}${isStart ? '، يوم الوصول' : ''}${isEnd ? '، يوم المغادرة' : ''}`}
                  className={`cal__day${isStart ? ' is-start' : ''}${isEnd ? ' is-end' : ''}${inRange ? ' is-in' : ''}`}
                  onClick={() => pick(d)}
                  onMouseEnter={() => setHover(s)}
                  onFocus={() => setFocus(s)}
                >
                  {d.getDate()}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

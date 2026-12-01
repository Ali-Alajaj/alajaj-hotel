import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useStay, STEP_COUNT, type Extra, type RoomConfig } from '../store/stay'
import { labels, nightsBetween, priceLines, sar, steps, stepShort, prices, fmt } from '../data/content'
import { prefersReduced } from '../lib/motion'
import { navigate } from '../lib/router'
import DateRange, { longDate } from './DateRange'
import * as I from './Icons'

const RoomScene = lazy(() => import('../three/RoomScene'))

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}


interface Opt<T> {
  value: T
  label: string
  icon: ReactNode
  note?: string
}

function Options<T extends string | number>({
  opts,
  isOn,
  onPick,
  multi,
  name,
}: {
  opts: Opt<T>[]
  isOn: (v: T) => boolean
  onPick: (v: T) => void
  multi?: boolean
  name: string
}) {
  const box = useRef<HTMLDivElement>(null)
  // normalise every stroke to length 1 so the draw-in animation finishes exactly when the line does
  useLayoutEffect(() => {
    box.current?.querySelectorAll('.draw svg *').forEach((el) => el.setAttribute('pathLength', '1'))
  })
  return (
    <div ref={box} className={`opts opts--${opts.length}`} role={multi ? 'group' : 'radiogroup'} aria-label={name}>
      {opts.map((o, i) => {
        const on = isOn(o.value)
        return (
          <button
            key={String(o.value)}
            type="button"
            className={`opt${on ? ' is-on' : ''}`}
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={on}
            style={{ '--i': i } as React.CSSProperties}
            onClick={() => onPick(o.value)}
          >
            {/* line icons draw themselves in, then the chosen one gets a mint accent and a small hop */}
            <span className="opt__icon draw">{o.icon}</span>
            <span className="opt__text">
              <span className="opt__label">{o.label}</span>
              {o.note && <span className="opt__note">{o.note}</span>}
            </span>
            <span className="opt__tick" aria-hidden="true">
              <I.Check />
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Counter({ label, sub, value, min, max, onChange }: { label: string; sub: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="counter">
      <div>
        <p className="counter__label">{label}</p>
        <p className="counter__sub">{sub}</p>
      </div>
      <div className="counter__ctl">
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`زيادة ${label}`}>
          <span className="ico ico--plus" aria-hidden="true" />
        </button>
        <output aria-live="polite">{value}</output>
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`إنقاص ${label}`}>
          <span className="ico ico--minus" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export const adultsLabel = (n: number) => (n === 1 ? 'بالغ واحد' : n === 2 ? 'بالغان' : `${n} بالغين`)
export const kidsLabel = (n: number) => (n === 1 ? 'طفل واحد' : n === 2 ? 'طفلان' : `${n} أطفال`)
export const nightsLabel = (n: number) => (n === 1 ? 'ليلة واحدة' : n === 2 ? 'ليلتان' : n <= 10 ? `${n} ليالٍ` : `${n} ليلة`)
export const roomsLabel = (c: RoomConfig) =>
  `${c.bedrooms === 1 ? 'غرفة نوم' : c.bedrooms === 2 ? 'غرفتا نوم' : `${c.bedrooms} غرف نوم`} · ${c.bathrooms === 1 ? 'حمام' : c.bathrooms === 2 ? 'حمامان' : `${c.bathrooms} حمامات`} · ${labels.seating[c.seating] === 'بدون' ? 'بدون صالة' : labels.seating[c.seating]}`

export function Summary({ c, compact }: { c: RoomConfig; compact?: boolean }) {
  const { lines, night } = priceLines(c)
  const nights = nightsBetween(c.from, c.to)
  const n = Math.max(1, nights)
  const sub = night * n
  const vat = sub * prices.vat
  return (
    <div className={`summary${compact ? ' summary--compact' : ''}`}>
      <ul className="spec">
        <li><span>غرف النوم</span><b>{c.bedrooms}</b></li>
        <li><span>الحمامات</span><b>{c.bathrooms}</b></li>
        <li><span>الجلوس</span><b>{labels.seating[c.seating]}</b></li>
        <li><span>الضيوف</span><b>{adultsLabel(c.adults)}{c.children ? ` · ${kidsLabel(c.children)}` : ''}</b></li>
        <li className="spec__wide"><span>الإضافات</span><b>{c.extras.length ? c.extras.map((e) => labels.extras[e]).join('، ') : 'لا شيء'}</b></li>
        <li className="spec__wide"><span>الإقامة</span><b>{c.from && c.to ? `${longDate(c.from)} إلى ${longDate(c.to)}` : 'لم تحدّد التواريخ بعد'}</b></li>
      </ul>
      <div className="bill">
        <dl className="bill__items" aria-label="تفاصيل سعر الليلة">
          {lines.map((l) => (
            <div key={l.label} className="bill__row">
              <dt>{l.label}</dt>
              <dd>{l.amount ? sar(l.amount) : 'مجاناً'}</dd>
            </div>
          ))}
        </dl>
        <dl className="bill__totals">
          <div className="bill__row bill__row--sum">
            <dt>سعر الليلة</dt>
            <dd>{sar(night)}</dd>
          </div>
          <div className="bill__row">
            <dt>{nights ? nightsLabel(nights) : 'ليلة واحدة'}</dt>
            <dd>{sar(sub)}</dd>
          </div>
          <div className="bill__row">
            <dt>ضريبة القيمة المضافة 15٪</dt>
            <dd>{sar(vat)}</dd>
          </div>
          <div className="bill__row bill__row--total">
            <dt>الإجمالي</dt>
            <dd>{sar(sub + vat)}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}

/**
 * The five questions (plus a summary on the home page).
 * mode "edit" is the booking page: no summary step, no auto-advance, and the parent shows a permanent save button.
 */
export function Interview({ mode = 'home' }: { mode?: 'home' | 'edit' }) {
  const { config: c, step, visited, set, toggleExtra, goTo, next, back } = useStay()
  const last = mode === 'edit' ? 4 : STEP_COUNT - 1
  const cur = Math.min(step, last)
  const auto = useRef<number | undefined>(undefined)
  const panel = useRef<HTMLDivElement>(null)

  // the question card flips over: the old one turns away, the new one turns in
  const [shown, setShown] = useState(cur)
  const [phase, setPhase] = useState<'idle' | 'out' | 'in'>('idle')
  const dir = useRef(1)
  useEffect(() => {
    if (cur === shown) return
    dir.current = cur > shown ? 1 : -1
    if (prefersReduced()) {
      setShown(cur)
      return
    }
    setPhase('out')
    const t = window.setTimeout(() => {
      setShown(cur)
      setPhase('in')
    }, 230)
    return () => window.clearTimeout(t)
  }, [cur, shown])
  useEffect(() => {
    if (phase !== 'in') return
    // move focus to the new question for keyboard and screen-reader users
    panel.current?.querySelector<HTMLElement>('.q__title')?.focus({ preventScroll: true })
    const t = window.setTimeout(() => setPhase('idle'), 1800)
    return () => window.clearTimeout(t)
  }, [phase])

  useEffect(() => () => window.clearTimeout(auto.current), [])

  const single = <K extends keyof RoomConfig>(key: K, v: RoomConfig[K]) => {
    set(key, v)
    window.clearTimeout(auto.current)
    // first time through, a pick moves on by itself; when editing an earlier answer the guest presses "التالي"
    const editing = mode === 'edit' || step < visited
    if (!editing) auto.current = window.setTimeout(next, prefersReduced() ? 0 : 450)
  }

  const nights = nightsBetween(c.from, c.to)
  const s = steps[shown]

  let body: ReactNode = null
  if (shown === 0)
    body = (
      <Options
        name={s.title}
        opts={[1, 2, 3, 4].map((n) => ({ value: n, label: String(n), note: n === 1 ? 'غرفة' : 'غرف', icon: <I.IcBed /> }))}
        isOn={(v) => c.bedrooms === v}
        onPick={(v) => single('bedrooms', v as RoomConfig['bedrooms'])}
      />
    )
  else if (shown === 1)
    body = (
      <Options
        name={s.title}
        opts={[1, 2, 3].map((n) => ({ value: n, label: String(n), note: n === 1 ? 'حمام' : 'حمامات', icon: <I.IcBath /> }))}
        isOn={(v) => c.bathrooms === v}
        onPick={(v) => single('bathrooms', v as RoomConfig['bathrooms'])}
      />
    )
  else if (shown === 2)
    body = (
      <Options
        name={s.title}
        opts={[
          { value: 'none', label: 'بدون', icon: <I.IcNone /> },
          { value: 'salon', label: 'صالة', note: `+${fmt(prices.seating.salon)} ر.س`, icon: <I.IcSofa /> },
          { value: 'majlis', label: 'صالة ضيوف', note: `+${fmt(prices.seating.majlis)} ر.س`, icon: <I.IcMajlis /> },
        ]}
        isOn={(v) => c.seating === v}
        onPick={(v) => single('seating', v as RoomConfig['seating'])}
      />
    )
  else if (shown === 3)
    body = (
      <Options
        multi
        name={s.title}
        opts={(
          [
            ['balcony', <I.IcBalcony />],
            ['pool', <I.IcPool />],
            ['kitchen', <I.IcKitchen />],
            ['desk', <I.IcDesk />],
            ['jacuzzi', <I.IcJacuzzi />],
            ['prayer', <I.IcPrayer />],
          ] as [Extra, ReactNode][]
        ).map(([v, icon]) => ({
          value: v,
          label: labels.extras[v],
          icon,
          note: prices.extras[v] ? `+${fmt(prices.extras[v])} ر.س` : 'مجاناً',
        }))}
        isOn={(v) => c.extras.includes(v as Extra)}
        onPick={(v) => toggleExtra(v as Extra)}
      />
    )
  else if (shown === 4)
    body = (
      <div className="q__dates">
        <div className="counters">
          <Counter label="البالغون" sub="15 سنة فأكثر" value={c.adults} min={1} max={10} onChange={(n) => set('adults', n)} />
          <Counter label="الأطفال" sub="حتى 14 سنة" value={c.children} min={0} max={6} onChange={(n) => set('children', n)} />
        </div>
        <DateRange
          from={c.from}
          to={c.to}
          onChange={(f, t) => {
            set('from', f)
            set('to', t)
          }}
        />
        <p className="q__range" aria-live="polite">
          {c.from && c.to
            ? `${longDate(c.from)} إلى ${longDate(c.to)} · ${nightsLabel(nights)}`
            : c.from
              ? `الوصول ${longDate(c.from)}، اختر يوم المغادرة`
              : 'اختر يوم الوصول'}
        </p>
      </div>
    )
  else body = <Summary c={c} />

  const canNext = cur === 4 && mode === 'home' ? !!(c.from && c.to) : true

  return (
    <div className={`interview interview--${mode}`} ref={panel}>
      {/* progress: one short mint segment per question, filled up to the current one */}
      <ol className="progress" aria-label={`السؤال ${Math.min(cur + 1, last + 1)} من ${last + 1}`}>
        {Array.from({ length: last + 1 }, (_, i) => (
          <li key={i} className={`progress__seg${i <= cur ? ' is-on' : ''}`} aria-current={i === cur ? 'step' : undefined}>
            <span className="sr-only">{stepShort[i]}</span>
          </li>
        ))}
      </ol>

      <div className="q-flip">
        <div className={`q q--${phase}${dir.current < 0 ? ' q--back' : ''}`} key={shown}>
          <h3 className="q__title" tabIndex={-1}>
            {s.title}
          </h3>
          <p className="q__hint">{s.hint}</p>
          <div className="q__body">{body}</div>
        </div>
      </div>

      <div className="q__nav">
        {cur === 5 ? (
          // on the summary, go back to the first question to change anything
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => goTo(0)}>
            <I.Edit /> تعديل
          </button>
        ) : (
          <button type="button" className="btn btn--secondary btn--sm" onClick={back} disabled={cur === 0}>
            <I.ArrowBack /> السابق
          </button>
        )}
        {cur < last ? (
          <button type="button" className="btn btn--primary btn--sm" onClick={next} disabled={!canNext}>
            {cur === 4 ? 'اعرض ملخّص جناحي' : <>التالي <I.ArrowFwd /></>}
          </button>
        ) : mode === 'home' ? (
          <a href="/book" className="btn btn--primary" onClick={(e) => (e.preventDefault(), navigate('/book'))}>
            احجز الآن
          </a>
        ) : null}
      </div>
    </div>
  )
}

/** The 3D model with its price/rooms labels. Mounts shortly before it scrolls into view and pauses when off screen. */
export function RoomStage({ className = '', showDrag = true }: { className?: string; showDrag?: boolean }) {
  const stage = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const [active, setActive] = useState(false)
  const [gl] = useState(hasWebGL)
  const [low, setLow] = useState(() => window.matchMedia('(max-width: 820px), (pointer: coarse)').matches)
  const [reduced, setReduced] = useState(prefersReduced)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 820px), (pointer: coarse)')
    const rq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const a = () => setLow(mq.matches)
    const b = () => setReduced(rq.matches)
    mq.addEventListener('change', a)
    rq.addEventListener('change', b)
    return () => {
      mq.removeEventListener('change', a)
      rq.removeEventListener('change', b)
    }
  }, [])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const near = new IntersectionObserver(([e]) => e.isIntersecting && setMounted(true), { rootMargin: '600px 0px' })
    const vis = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '80px 0px' })
    near.observe(el)
    vis.observe(el)
    return () => {
      near.disconnect()
      vis.disconnect()
    }
  }, [])

  return (
    <div className={`stage ${className}`} ref={stage}>
      {gl && mounted && (
        <Suspense fallback={null}>
          <RoomScene active={active} reduced={reduced} low={low} onReady={() => setReady(true)} />
        </Suspense>
      )}
      {/* the spinner stays on top until the model has actually drawn its first frame */}
      {gl && (
        <div className={`stage__loading${ready ? ' is-done' : ''}`} role="status" aria-hidden={ready}>
          <span className="spinner" aria-hidden="true" />
          جارٍ تجهيز النموذج
        </div>
      )}
      {!gl && (
        <div className="stage__fallback">
          <p>متصفحك لا يدعم العرض ثلاثي الأبعاد، لكن يمكنك تصميم جناحك بالكامل من الأسئلة.</p>
        </div>
      )}
      {showDrag && (
        <p className="stage__drag" aria-hidden="true">
          <I.Drag /> اسحب للتدوير
        </p>
      )}
    </div>
  )
}

export default function Configurator() {
  const step = useStay((s) => s.step)
  const studio = useRef<HTMLDivElement>(null)

  return (
    <section className="section configurator" id="design" aria-labelledby="design-title">
      <div className="wrap">
        <div className="head head--split">
          <div>
            <h2 className="h2" id="design-title">
              <span className="soft">صمّم جناحك</span> في 60 ثانية.
            </h2>
          </div>
          <p className="lead">أجب عن خمسة أسئلة قصيرة، وشاهد الغرف والجلسة والإضافات تتبدّل في النموذج مباشرة. اسحب النموذج لتدويره، وعدّل أي إجابة في أي وقت.</p>
        </div>

        <div className="studio" ref={studio} data-step={step}>
          <RoomStage />
          <div className="sheet" data-step={step}>
            <Interview />
          </div>
        </div>
      </div>
    </section>
  )
}

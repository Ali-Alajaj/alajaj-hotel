import { useEffect, useRef, useState } from 'react'
import Photo from './Photo'
import * as I from './Icons'
import { useStay, useToasts } from '../store/stay'
import { breakfast, faq, journey, labels, priceLines, projects, reviews, sar, services, suites, fmt, RATING, REVIEW_COUNT, CONTACT, type Project } from '../data/content'
import { gsap, lockScroll, prefersReduced, scrollToId, ScrollTrigger } from '../lib/motion'
import { navigate } from '../lib/router'

/* ================= Signature suites (RTL rail) ================= */
/** Drag-to-scroll for mouse users and a thin progress line under the rail. */
function useRail(rail: React.RefObject<HTMLDivElement | null>, bar: React.RefObject<HTMLSpanElement | null>) {
  useEffect(() => {
    const r = rail.current
    if (!r) return
    let down = false
    let moved = 0
    let startX = 0
    let startLeft = 0

    const progress = () => {
      const max = r.scrollWidth - r.clientWidth
      const p = max > 0 ? Math.abs(r.scrollLeft) / max : 0
      const w = r.clientWidth / r.scrollWidth
      if (bar.current) {
        bar.current.style.inlineSize = `${w * 100}%`
        bar.current.style.insetInlineStart = `${p * (1 - w) * 100}%`
      }
    }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      down = true
      moved = 0
      startX = e.clientX
      startLeft = r.scrollLeft
      r.classList.add('is-dragging')
    }
    const onMove = (e: PointerEvent) => {
      if (!down) return
      const dx = e.clientX - startX
      moved = Math.max(moved, Math.abs(dx))
      r.scrollLeft = startLeft - dx
    }
    const onUp = () => {
      down = false
      r.classList.remove('is-dragging')
    }
    // a real drag should not also count as a click on the card's button
    const onClick = (e: MouseEvent) => {
      if (moved > 6) {
        e.preventDefault()
        e.stopPropagation()
        moved = 0
      }
    }
    progress()
    r.addEventListener('scroll', progress, { passive: true })
    window.addEventListener('resize', progress)
    r.addEventListener('pointerdown', onDown)
    r.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    r.addEventListener('click', onClick, true)
    return () => {
      r.removeEventListener('scroll', progress)
      window.removeEventListener('resize', progress)
      r.removeEventListener('pointerdown', onDown)
      r.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      r.removeEventListener('click', onClick, true)
    }
  }, [rail, bar])
}

export function Suites() {
  const root = useRef<HTMLElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const loadPreset = useStay((s) => s.loadPreset)
  const push = useToasts((s) => s.push)
  useRail(rail, bar)

  const scrollBy = (dir: 1 | -1) => {
    const r = rail.current
    if (!r) return
    const card = r.querySelector<HTMLElement>('.suite')
    const step = (card?.offsetWidth ?? 400) + 24
    // in RTL, scrollLeft goes negative as you move forward
    r.scrollBy({ left: -dir * step, behavior: prefersReduced() ? 'auto' : 'smooth' })
  }

  return (
    <section className="section section--paper" id="suites" ref={root} aria-labelledby="suites-title">
      <div className="wrap">
        <div className="head head--rail">
          <div>
            <h2 className="h2" id="suites-title">
              ثلاثة أجنحة جاهزة، <span className="soft">جرّبها ثم عدّل ما تشاء.</span>
            </h2>
          </div>
          <div className="rail-ctl">
            <button type="button" className="round" onClick={() => scrollBy(-1)} aria-label="الجناح السابق">
              <I.ArrowBack />
            </button>
            <button type="button" className="round" onClick={() => scrollBy(1)} aria-label="الجناح التالي">
              <I.ArrowFwd />
            </button>
          </div>
        </div>
      </div>
      <div className="rail-wrap">
        <div className="rail" ref={rail} tabIndex={0} aria-label="قائمة الأجنحة، مرّر أفقياً">
          {suites.map((s) => {
            const night = priceLines({ ...useStay.getState().config, ...s.config }).night
            return (
              <article className="suite" key={s.id}>
                <div className="suite__frame">
                  <Photo name={s.image} alt={`${s.name} في فندق العجاج`} ratio="4 / 5" tone={s.id === 'single' ? 'cool' : s.id === 'family' ? 'green' : 'warm'} className="suite__photo" />
                  <div className="suite__over on-dark">
                    <div className="suite__row">
                      <h3 className="suite__name">{s.name}</h3>
                      <p className="suite__price">
                        <small>من</small> {sar(night)}
                      </p>
                    </div>
                    <p className="suite__meta">
                      <span>{s.config.bedrooms} غرف نوم</span>
                      <span>{s.config.bathrooms} حمام</span>
                      <span>{s.size} م²</span>
                    </p>
                    <p className="suite__where">
                      <I.Pin /> {labels.seating[s.config.seating!]} · <span className="latin">{s.latin}</span>
                    </p>
                  </div>
                </div>
                <p className="suite__blurb">{s.blurb}</p>
                <button
                  type="button"
                  className="pill-link"
                  onClick={() => {
                    loadPreset(s.config)
                    push(`حمّلنا ${s.name} في المصمّم، عدّل ما تشاء.`)
                    scrollToId('design')
                  }}
                >
                  <span>جرّب هذا الجناح</span>
                </button>
              </article>
            )
          })}
          <span className="rail__end" aria-hidden="true" />
        </div>
        <div className="wrap">
          <span className="rail-track" aria-hidden="true">
            <span ref={bar} />
          </span>
        </div>
      </div>
    </section>
  )
}

/* ================= Projects gallery + lightbox ================= */
function Lightbox({ index, onClose, onMove }: { index: number; onClose: () => void; onMove: (i: number) => void }) {
  const p = projects[index]
  const dialog = useRef<HTMLDivElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    lastFocus.current = document.activeElement as HTMLElement
    lockScroll(true)
    dialog.current?.querySelector<HTMLElement>('.lb__close')?.focus()
    if (!prefersReduced() && dialog.current)
      gsap.fromTo(dialog.current.querySelector('.lb__panel'), { opacity: 0, y: 24, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'expo.out' })
    return () => {
      lockScroll(false)
      lastFocus.current?.focus()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      // RTL: left arrow = next
      if (e.key === 'ArrowLeft') onMove((index + 1) % projects.length)
      if (e.key === 'ArrowRight') onMove((index - 1 + projects.length) % projects.length)
      if (e.key === 'Tab' && dialog.current) {
        const f = dialog.current.querySelectorAll<HTMLElement>('button, a[href]')
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, onClose, onMove])

  return (
    <div className="lb" role="dialog" aria-modal="true" aria-labelledby="lb-title" ref={dialog} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="lb__panel">
        <Photo name={p.image} alt={p.title} className="lb__photo" tone="warm" />
        <div className="lb__body">
          <div className="lb__head">
            <p className="lb__meta">
              مشروع {p.year} · {index + 1} من {projects.length}
            </p>
            <button type="button" className="round lb__close" onClick={onClose} aria-label="إغلاق التفاصيل">
              <I.Close />
            </button>
          </div>
          <h3 className="lb__title" id="lb-title">
            {p.title}
          </h3>
          <p className="lb__summary">{p.summary}</p>
          <dl className="lb__facts">
            <div>
              <dt>التكلفة</dt>
              <dd>{sar(p.cost)}</dd>
            </div>
            <div>
              <dt>المدة</dt>
              <dd>{p.duration}</dd>
            </div>
            <div>
              <dt>المساحة</dt>
              <dd>{fmt(p.area)} م²</dd>
            </div>
          </dl>
          <ul className="lb__scope">
            {p.scope.map((s) => (
              <li key={s}>
                <I.Check /> {s}
              </li>
            ))}
          </ul>
          <figure className="lb__review">
            <I.Stars n={p.review.stars} />
            <blockquote>{p.review.text}</blockquote>
            <figcaption>{p.review.name} · ضيف</figcaption>
          </figure>
          <button type="button" className="btn btn--secondary lb__back" onClick={onClose}>
            عودة
          </button>
        </div>
      </div>
    </div>
  )
}

function ProjectTile({ p, i, onOpen }: { p: Project; i: number; onOpen: (i: number) => void }) {
  const [first, ...rest] = p.title.split(' ')
  return (
    <button type="button" className={`proj proj--${i}`} onClick={() => onOpen(i)}>
      <span className="proj__frame">
        <Photo name={p.image} alt="" tone={i % 2 ? 'warm' : 'dusk'} className="proj__photo" />
      </span>
      <span className="proj__pill">{p.duration}</span>
      <span className="proj__label on-dark">
        <span>
          <span className="proj__title">
            <span className="proj__thin">{first}</span> {rest.join(' ')}
          </span>
          <span className="proj__year">
            {p.year} · {fmt(p.area)} م²
          </span>
          <span className="sr-only">، اعرض تفاصيل المشروع</span>
        </span>
        <span className="proj__go" aria-hidden="true">
          <I.Plus />
        </span>
      </span>
    </button>
  )
}

export function Projects() {
  const root = useRef<HTMLElement>(null)
  const [open, setOpen] = useState<number | null>(null)
  useEffect(() => {
    const el = root.current
    if (!el || prefersReduced()) return
    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>('.proj__photo').forEach((ph) => {
        gsap.fromTo(ph, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: ph, start: 'top bottom', end: 'bottom top', scrub: true } })
      })
    }, el)
    return () => ctx.revert()
  }, [])
  return (
    <section className="section" id="projects" ref={root} aria-labelledby="projects-title">
      <div className="wrap">
        <div className="head">
          <h2 className="h2" id="projects-title">
            مشاريعنا في السنوات الثلاث الأخيرة
          </h2>
        </div>
        <div className="projgrid">
          {projects.map((p, i) => (
            <ProjectTile key={p.id} p={p} i={i} onOpen={setOpen} />
          ))}
        </div>
      </div>
      {open !== null && <Lightbox index={open} onClose={() => setOpen(null)} onMove={setOpen} />}
    </section>
  )
}

/* ================= Four stages ================= */
export function Journey() {
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const line = el.querySelector<HTMLElement>('.journey')
    const cards = Array.from(el.querySelectorAll<HTMLElement>('.stage-card'))
    if (!line) return
    const lit = (p: number) => cards.forEach((c, i) => c.classList.toggle('is-lit', p >= 1 || p > i / cards.length))
    if (prefersReduced()) {
      line.style.setProperty('--p', '1')
      lit(1)
      return
    }
    // the line fills by itself in exactly three seconds once the steps come into view
    const o = { p: 0 }
    line.style.setProperty('--p', '0')
    let tween: gsap.core.Tween | undefined
    const st = ScrollTrigger.create({
      trigger: line,
      start: 'top 78%',
      once: true,
      onEnter: () => {
        tween = gsap.to(o, {
          p: 1,
          duration: 3,
          ease: 'none',
          onUpdate: () => {
            line.style.setProperty('--p', String(o.p))
            lit(o.p)
          },
        })
      },
    })
    return () => {
      st.kill()
      tween?.kill()
    }
  }, [])
  return (
    <section className="section section--dark on-dark journey-sec" id="journey" ref={root} aria-labelledby="journey-title">
      <div className="wrap">
        <div className="head">
          <h2 className="h2" id="journey-title">
            طريقة الحجز في أربع خطوات
          </h2>
        </div>
        <div className="journey">
          <span className="journey__line" aria-hidden="true">
            <span className="journey__fill" />
          </span>
          <ol className="journey__list">
            {journey.map((j) => (
              <li key={j.n} className="stage-card">
                <span className="stage-card__dot" aria-hidden="true" />
                <span className="stage-card__n" aria-hidden="true">{j.n}</span>
                <h3 className="stage-card__title">{j.title}</h3>
                <p className="stage-card__text">{j.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

/* ================= Breakfast ================= */
export function Breakfast() {
  const root = useRef<HTMLElement>(null)
  const [tab, setTab] = useState(breakfast[0].id)
  const cat = breakfast.find((b) => b.id === tab)!

  useEffect(() => {
    if (prefersReduced() || !root.current) return
    gsap.fromTo(root.current.querySelectorAll('.dish'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.06, ease: 'power3.out' })
  }, [tab])


  return (
    <section className="section section--paper" id="breakfast" ref={root} aria-labelledby="breakfast-title">
      <div className="wrap breakfast">
        <div className="breakfast__media">
          <Photo
            key={tab}
            name={`breakfast-0${breakfast.findIndex((b) => b.id === tab) + 1}`}
            alt={tab === 'hot' ? 'طبق بيض بنديكت على طاولة رخامية بيضاء' : tab === 'bakery' ? 'كرواسون وخبز مخمّر على لوح تقديم فاتح' : 'كوب فلات وايت وعصير برتقال على طاولة بيضاء'}
            ratio="4 / 5"
            tone="warm"
            className="breakfast__photo"
          />
        </div>
        <div>
          <h2 className="h2" id="breakfast-title">
            إفطار يُحضّر <span className="soft">كل صباح عند الطلب.</span>
          </h2>
          <div className="tabs" role="tablist" aria-label="أقسام قائمة الإفطار">
            {breakfast.map((b) => (
              <button key={b.id} role="tab" type="button" id={`tab-${b.id}`} aria-selected={tab === b.id} aria-controls="menu-panel" className={`tab${tab === b.id ? ' is-on' : ''}`} onClick={() => setTab(b.id)}>
                {b.name}
              </button>
            ))}
          </div>
          <div id="menu-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          <ul className="menu-list">
            {cat.dishes.map((d) => {
              return (
                <li className="dish" key={d.id}>
                  <div className="dish__text">
                    <div className="dish__row">
                      <h3 className="dish__name">{d.name}</h3>
                      <span className="dish__dots" aria-hidden="true" />
                      <span className="dish__price">{sar(d.price)}</span>
                    </div>
                    <p className="dish__desc">{d.desc}</p>
                  </div>
                </li>
              )
            })}
          </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ================= Services ================= */
const SERVICE_ICON: Record<string, React.ReactNode> = {
  spa: <I.IcSpa />,
  majlis: <I.IcMajlis />,
  airport: <I.IcCar />,
  concierge: <I.IcBell />,
  kids: <I.IcKids />,
}
export function Services() {
  const root = useRef<HTMLElement>(null)
  const [open, setOpen] = useState<string | null>(services[0].id)
  return (
    <section className="section" id="services" ref={root} aria-labelledby="services-title">
      <div className="wrap">
        <div className="head">
          <h2 className="h2" id="services-title">
            خدمات تضيفها إلى إقامتك
          </h2>
        </div>
        <ul className="services">
          {services.map((s) => {
            const isOpen = open === s.id
            return (
              <li key={s.id} className={`svc${isOpen ? ' is-open' : ''}`}>
                <button type="button" className="svc__head" aria-expanded={isOpen} aria-controls={`svc-${s.id}`} onClick={() => setOpen(isOpen ? null : s.id)}>
                  <span className="svc__icon">{SERVICE_ICON[s.id]}</span>
                  <span className="svc__name">{s.name}</span>
                  <span className="svc__price">{s.price ? `${sar(s.price)} ${s.unit}` : s.unit}</span>
                  <span className="svc__toggle" aria-hidden="true">
                    <I.Plus />
                  </span>
                </button>
                <div className="svc__more" id={`svc-${s.id}`}>
                  <div className="svc__inner">
                    <div className="svc__copy">
                      <p>{s.text}</p>
                    </div>
                    <Photo name={`service-${s.id}`} alt={s.name} ratio="16 / 10" tone={s.id === 'spa' ? 'cool' : 'warm'} className="svc__photo" />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* ================= CTA ================= */
export function CallToAction() {
  return (
    <section className="cta" aria-labelledby="cta-title">
      <div className="wrap">
        <div className="cta__card on-dark">
          <div className="cta__content">
            <h2 className="cta__title" id="cta-title">
              صمّم جناحك واحجزه في دقيقتين.
            </h2>
            <div className="cta__actions">
              <a href="/book" className="btn btn--primary" onClick={(e) => (e.preventDefault(), navigate('/book'))}>
                احجز الآن
              </a>
              <a href={`tel:${CONTACT.phoneHref}`} className="btn btn--ghost-dark">
                <I.Phone /> اتصل بنا <span className="latin">{CONTACT.phone}</span>
              </a>
            </div>
          </div>
          <div className="cta__media">
            <Photo name="cta-courtyard" alt="" tone="dusk" className="cta__photo" />
          </div>
        </div>
      </div>
    </section>
  )
}

/* ================= Reviews ================= */
export function Reviews() {
  const root = useRef<HTMLElement>(null)
  const track = useRef<HTMLUListElement>(null)
  const scrollBy = (dir: 1 | -1) => {
    const t = track.current
    if (!t) return
    const card = t.querySelector<HTMLElement>('.rcard')
    t.scrollBy({ left: -dir * ((card?.offsetWidth ?? 340) + 16), behavior: prefersReduced() ? 'auto' : 'smooth' })
  }
  return (
    <section className="section section--paper" id="reviews" ref={root} aria-labelledby="reviews-title">
      <div className="wrap">
        <div className="head head--split">
          <div>
            <h2 className="h2" id="reviews-title">
              آراء ضيوفنا على Google
            </h2>
          </div>
          <div className="gcard">
            <p className="gcard__num latin">{RATING}</p>
            <div className="gcard__side">
              <p className="gcard__brand">
                <I.GoogleG /> <span className="latin">Google</span>
              </p>
              <I.Stars n={RATING} label={`${RATING} من 5`} />
              <p className="gcard__count">
                بناءً على <span className="latin">{REVIEW_COUNT}</span> مراجعة
              </p>
            </div>
          </div>
        </div>
      </div>
      <ul className="rtrack" ref={track} tabIndex={0} aria-label="مراجعات الضيوف، مرّر أفقياً">
        {reviews.map((r) => (
          <li key={r.name} className="rcard">
            <div className="rcard__head">
              <span className={`rcard__avatar rcard__avatar--${r.tone}`} aria-hidden="true">
                {r.initial}
              </span>
              <div className="rcard__who">
                <p className="rcard__name">{r.name}</p>
                <p className="rcard__meta">{r.when}</p>
              </div>
              <I.GoogleG className="rcard__g" />
            </div>
            <I.Stars n={5} />
            <p className="rcard__text">{r.text}</p>
          </li>
        ))}
        <li className="rtrack__end" aria-hidden="true" />
      </ul>
      <div className="wrap rtrack__ctl">
        <button type="button" className="round" onClick={() => scrollBy(-1)} aria-label="المراجعة السابقة">
          <I.ArrowBack />
        </button>
        <button type="button" className="round" onClick={() => scrollBy(1)} aria-label="المراجعة التالية">
          <I.ArrowFwd />
        </button>
      </div>
    </section>
  )
}

/* ================= FAQ ================= */
export function Faq() {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <section className="section faq-sec" id="faq" aria-labelledby="faq-title">
      <div className="wrap faq-grid">
        <h2 className="h2" id="faq-title">
          أسئلة شائعة
        </h2>
        <ul className="faq">
          {faq.map((f, i) => (
            <li key={f.q} className={open === i ? 'is-open' : ''}>
              <h3>
                <button type="button" aria-expanded={open === i} aria-controls={`faq-${i}`} id={`faq-q-${i}`} onClick={() => setOpen(open === i ? null : i)}>
                  {f.q}
                  <span className="faq__icon" aria-hidden="true">
                    <I.Plus />
                  </span>
                </button>
              </h3>
              <div className="faq__a" id={`faq-${i}`} role="region" aria-labelledby={`faq-q-${i}`}>
                <div>
                  <p>{f.a}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

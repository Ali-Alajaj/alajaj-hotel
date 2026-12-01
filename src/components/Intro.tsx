import { useEffect, useRef, type ReactNode } from 'react'
import Photo from './Photo'
import * as I from './Icons'
import { gsap, prefersReduced, scrollToId } from '../lib/motion'
import { Wordmark, useMenuToggle } from './Header'
import { useUI } from '../store/stay'
import { stats, tagsA, tagsB, fmt, BASE_NIGHT, RATING, REVIEW_COUNT, CONTACT, type Tag } from '../data/content'

export function Hero() {
  const root = useRef<HTMLElement>(null)
  const toggleMenu = useMenuToggle()
  const menuOpen = useUI((s) => s.menu)

  useEffect(() => {
    const el = root.current
    if (!el || prefersReduced()) return
    // The entrance itself is pure CSS (starts on first paint, see .hero keyframes in sections.css).
    const ctx = gsap.context(() => {
      // gentle parallax of the photo while leaving the hero
      gsap.to('.hero__media .photo', {
        yPercent: 8,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true },
      })
    }, el)
    return () => ctx.revert()
  }, [])

  return (
    <section className="hero" id="top" ref={root} aria-labelledby="hero-title">
      <div className="wrap">
        <div className="hero__card on-dark">
          <div className="hero__media">
            <Photo name="hero-bg" alt="مسبح فندق العجاج عند الغروب: واجهة بيضاء حديثة ونوافذ زجاجية واسعة" tone="dusk" eager className="grain" />
            <div className="hero__shade" aria-hidden="true" />
          </div>
          {/* phones and tablets: the logo and the two round buttons sit inside the card, like the reference */}
          <div className="hero__top">
            <a href="#top" className="hero__logo" aria-label="العجاج، الصفحة الرئيسية" onClick={(e) => e.preventDefault()}>
              <Wordmark />
            </a>
            <div className="hero__tools">
              <a href={`tel:${CONTACT.phoneHref}`} className="glass-btn" aria-label={`اتصل بنا ${CONTACT.phone}`}>
                <I.Phone />
              </a>
              <button type="button" className="glass-btn" aria-label="فتح القائمة" aria-expanded={menuOpen} aria-controls="menu" onClick={toggleMenu}>
                <span className="burger" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              </button>
            </div>
          </div>
          <div className="hero__content">
            <h1 className="hero__title" id="hero-title" data-in style={{ '--i': 0 } as React.CSSProperties}>
              <span className="hero__line hero__thin">أجنحة فاخرة،</span>
              <span className="hero__line hero__bold">تصمّمها بنفسك.</span>
              <span className="hero__line hero__thin">ونجهّزها قبل وصولك.</span>
            </h1>
            <p className="hero__sub" data-in style={{ '--i': 1 } as React.CSSProperties}>
              فندق أجنحة عصري، من {fmt(BASE_NIGHT)} ر.س لليلة مع الإفطار. اختر عدد الغرف والجلسة والإضافات، وشاهد جناحك ثلاثي الأبعاد قبل أن تحجز.
            </p>
            <div className="hero__actions" data-in style={{ '--i': 2 } as React.CSSProperties}>
              <a href="#design" className="btn btn--primary btn--shine" onClick={(e) => (e.preventDefault(), scrollToId('design'))}>
                صمّم جناحك الآن
              </a>
              <a href="#suites" className="btn btn--glass" onClick={(e) => (e.preventDefault(), scrollToId('suites'))}>
                شاهد الأجنحة
              </a>
            </div>
            <a
              className="rating"
              data-in
              style={{ '--i': 3 } as React.CSSProperties}
              href="#reviews"
              onClick={(e) => (e.preventDefault(), scrollToId('reviews'))}
            >
              <I.GoogleG className="rating__g" />
              <I.Stars n={RATING} label={`${RATING} من 5`} />
              <span className="rating__count">
                <b className="latin">{RATING}</b> من <span className="latin">{REVIEW_COUNT}</span> مراجعة على <span className="latin">Google</span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

const TAG_ICON: Record<Tag['icon'], ReactNode> = {
  coffee: <I.IcCoffee />,
  pool: <I.IcPool />,
  car: <I.IcCar />,
  spa: <I.IcSpa />,
  guests: <I.IcGuests />,
  clock: <I.Clock />,
  kids: <I.IcKids />,
  bell: <I.IcBell />,
  shield: <I.Shield />,
  desert: <I.IcDesert />,
  bed: <I.IcBed />,
  prayer: <I.IcPrayer />,
  city: <I.IcCity />,
  gym: <I.Dumbbell />,
  parking: <I.Parking />,
  wifi: <I.Wifi />,
  moon: <I.Moon />,
  star: <I.Star />,
  award: <I.Award />,
}

/** Each half of the track repeats the list enough times to stay wider than any screen, so the loop never shows a gap. */
const REPEAT = 2

export function Marquee() {
  const row = (items: Tag[], dir: 'l' | 'r') => (
    <div className={`marquee marquee--${dir}`}>
      <div className="marquee__track">
        {[0, 1].map((k) => (
          <ul key={k} className="marquee__group" aria-hidden={k === 1}>
            {Array.from({ length: REPEAT }, (_, r) =>
              items.map((t) => (
                <li key={`${r}-${t.label}`} className="tag" data-r={r} aria-hidden={r > 0 || undefined}>
                  <span className="tag__icon">{TAG_ICON[t.icon]}</span>
                  <span className="tag__text">
                    {t.label}
                  </span>
                </li>
              )),
            )}
          </ul>
        ))}
      </div>
    </div>
  )
  return (
    <section className="tags" aria-label="ما يميّز إقامتك">
      {row(tagsA, 'l')}
      {row(tagsB, 'r')}
    </section>
  )
}

export function Stats() {
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const nums = Array.from(el.querySelectorAll<HTMLElement>('[data-count]'))
    if (prefersReduced()) return
    const ctx = gsap.context(() => {
      nums.forEach((n) => {
        const to = Number(n.dataset.count)
        const o = { v: 0 }
        n.textContent = '0'
        gsap.to(o, {
          v: to,
          duration: 1.6,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 80%', once: true },
          onUpdate: () => (n.textContent = fmt(Math.round(o.v))),
        })
      })
    }, el)
    return () => ctx.revert()
  }, [])
  return (
    <section className="stats" ref={root} aria-label="العجاج بالأرقام">
      <div className="wrap">
        <dl className="stats__grid">
          {stats.map((s) => (
            <div key={s.label} className="stat">
              <dt className="stat__label">{s.label}</dt>
              <dd className="stat__num">
                <span className="latin" data-count={s.value}>
                  {fmt(s.value)}
                </span>
                {s.suffix && <sup className="stat__suf">{s.suffix}</sup>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

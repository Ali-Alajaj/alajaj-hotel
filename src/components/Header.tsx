import { useEffect, useRef, useState } from 'react'
import { scrollToId, lockScroll } from '../lib/motion'
import { navigate } from '../lib/router'
import { Phone } from './Icons'
import { CONTACT } from '../data/content'
import { useUI } from '../store/stay'

export const NAV = [
  { id: 'design', label: 'صمّم جناحك' },
  { id: 'suites', label: 'الأجنحة' },
  { id: 'reviews', label: 'التقييمات' },
  { id: 'projects', label: 'المشاريع' },
  { id: 'breakfast', label: 'الإفطار' },
  { id: 'services', label: 'الخدمات' },
]

export function Wordmark({ big }: { big?: boolean }) {
  return (
    <span className={`wordmark${big ? ' wordmark--big' : ''}`}>
      <span className="wordmark__ar">العجاج</span>
      <span className="wordmark__lat latin" aria-hidden="true">
        ALAJAJ HOTEL
      </span>
    </span>
  )
}

/** Opens/closes the drawer. Focus only moves into the drawer for keyboard users, so a tap never leaves a focus ring. */
export function useMenuToggle() {
  const setMenu = useUI((s) => s.setMenu)
  return (e: React.MouseEvent) => {
    const byKey = e.detail === 0
    const open = !useUI.getState().menu
    setMenu(open)
    if (open && byKey) requestAnimationFrame(() => document.querySelector<HTMLElement>('#menu a')?.focus({ preventScroll: true }))
  }
}

/** Phone-only bar: shows after the stats, hides while the guest is in the 3D designer and the sections after it, and comes back at breakfast. */
function useActionBar() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const check = () => {
      const vh = window.innerHeight
      const stats = document.querySelector('.stats')
      const design = document.getElementById('design')
      const breakfast = document.getElementById('breakfast')
      const footer = document.querySelector('.footer')
      if (!stats || !design || !breakfast) return
      // shows a moment after the whole stats block has come into view
      const passedStats = stats.getBoundingClientRect().bottom < vh * 0.9
      const inDesigner = design.getBoundingClientRect().top < vh * 0.85 && breakfast.getBoundingClientRect().top > vh * 0.6
      // tucks away again once the footer starts coming up from the bottom of the screen
      const inFooter = !!footer && footer.getBoundingClientRect().top < vh - 40
      setShow(passedStats && !inDesigner && !inFooter)
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [])
  return show
}

/** On phones and tablets the hero carries its own top bar (like a card with the logo inside), so the fixed bar waits until the hero has scrolled away. */
function useHideAtTop() {
  const [hide, setHide] = useState(() => window.matchMedia('(max-width: 1080px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1080px)')
    const check = () => {
      const card = document.querySelector('.hero__card')
      if (!mq.matches || !card) return setHide(false)
      setHide(card.getBoundingClientRect().bottom > 90)
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    mq.addEventListener('change', check)
    return () => {
      window.removeEventListener('scroll', check)
      mq.removeEventListener('change', check)
    }
  }, [])
  return hide
}

export default function Header() {
  const open = useUI((s) => s.menu)
  const setMenu = useUI((s) => s.setMenu)
  const toggleMenu = useMenuToggle()
  const toggle = useRef<HTMLButtonElement>(null)
  const bar = useActionBar()
  const hideAtTop = useHideAtTop()

  useEffect(() => {
    lockScroll(open)
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        toggle.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setMenu])

  // close the drawer if the screen grows past the phone/tablet layout
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1081px)')
    const f = () => mq.matches && setMenu(false)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [setMenu])

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    setMenu(false)
    lockScroll(false)
    scrollToId(id)
  }
  const book = (e: React.MouseEvent) => {
    e.preventDefault()
    setMenu(false)
    lockScroll(false)
    navigate('/book')
  }

  return (
    <>
      <header className={`nav${open ? ' is-open' : ''}${hideAtTop && !open ? ' is-tucked' : ''}`} role="banner">
        <a className="skip" href="#main">
          تخطَّ إلى المحتوى
        </a>
        <div className="wrap nav__in">
          <a href="#top" className="nav__logo" onClick={go('top')}>
            <Wordmark />
            <span className="sr-only">، العودة إلى الأعلى</span>
          </a>
          <nav className="nav__links" aria-label="أقسام الصفحة">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} onClick={go(n.id)}>
                {n.label}
              </a>
            ))}
          </nav>
          <div className="nav__end">
            <a href="/book" className="btn btn--primary btn--sm nav__cta" onClick={book}>
              احجز الآن
            </a>
            <a href={`tel:${CONTACT.phoneHref}`} className="nav__icon nav__phone" aria-label={`اتصل بنا ${CONTACT.phone}`}>
              <Phone />
            </a>
            <button
              ref={toggle}
              type="button"
              className="nav__icon nav__menu"
              aria-label={open ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={open}
              aria-controls="menu"
              onClick={toggleMenu}
            >
              <span className="burger" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className={`scrim${open ? ' is-open' : ''}`} aria-hidden="true" onClick={() => setMenu(false)} />
      <nav id="menu" className={`drawer${open ? ' is-open' : ''}`} aria-label="القائمة" inert={!open}>
        <ul className="drawer__links">
          {NAV.map((n, i) => (
            <li key={n.id} style={{ '--d': i } as React.CSSProperties}>
              <a href={`#${n.id}`} onClick={go(n.id)}>
                {n.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="drawer__foot">
          <a href={`tel:${CONTACT.phoneHref}`} className="latin">
            {CONTACT.phone}
          </a>
          <a href={`mailto:${CONTACT.email}`} className="latin">
            {CONTACT.email}
          </a>
        </div>
      </nav>

      <nav className={`actionbar${bar && !open ? ' is-on' : ''}`} aria-label="إجراء سريع" inert={!bar || open}>
        <a href={`tel:${CONTACT.phoneHref}`} className="actionbar__call" aria-label={`اتصل بنا ${CONTACT.phone}`}>
          <Phone />
        </a>
        <a href="/book" className="btn btn--primary actionbar__book" onClick={book}>
          احجز جناحك الآن
        </a>
      </nav>
    </>
  )
}

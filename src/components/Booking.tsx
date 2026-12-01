import { useToasts } from '../store/stay'
import { CONTACT, footerCols, RATING, REVIEW_COUNT } from '../data/content'
import { Wordmark } from './Header'
import { scrollToId } from '../lib/motion'
import { go, navigate } from '../lib/router'
import * as I from './Icons'

export const PHONE_RE = /^(?:\+?966|00966|0)?5\d{8}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Turns Arabic-Indic (٠-٩) and Persian (۰-۹) digits into 0-9. */
export const toLatinDigits = (v: string) =>
  v.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))

export function normalisePhone(v: string) {
  return toLatinDigits(v).replace(/[\s-]/g, '')
}

/** The full footer. Booking pages hide the closing call to action (cta={false}). */
export function Footer({ cta = true }: { cta?: boolean }) {
  const jump = (href: string) => (e: React.MouseEvent) => {
    if (href.startsWith('/')) {
      e.preventDefault()
      navigate(href)
      return
    }
    const id = href.slice(1)
    e.preventDefault()
    if (document.getElementById(id)) scrollToId(id)
    else navigate('/' + href)
  }
  return (
    <footer className="footer on-dark" role="contentinfo">
      <div className="wrap">
        {cta && (
          <div className="footer__cta">
            <div>
              <h2 className="footer__big">
                <span className="hero__thin">إقامتك القادمة</span> تبدأ من هنا.
              </h2>
              <p className="footer__lead">صمّم جناحك في دقيقتين، ونرد عليك خلال ساعة.</p>
            </div>
            <div className="footer__cta-actions">
              <a href="#design" className="btn btn--primary" onClick={jump('#design')}>
                صمّم جناحك الآن
              </a>
              <a href={`tel:${CONTACT.phoneHref}`} className="btn btn--ghost-dark">
                <I.Phone /> <span className="latin">{CONTACT.phone}</span>
              </a>
            </div>
          </div>
        )}

        <div className="footer__grid">
          <div className="footer__brand">
            <Wordmark />
            <p>فندق أجنحة عصري تصمّم فيه جناحك بنفسك: عدد الغرف والجلسة والإضافات، ونجهّزه قبل وصولك.</p>
            <p className="footer__rating">
              <I.GoogleG /> <b className="latin">{RATING}</b> <I.Stars n={RATING} label={`${RATING} من 5`} /> <span><span className="latin">{REVIEW_COUNT}</span> مراجعة</span>
            </p>
            <ul className="footer__social" aria-label="حساباتنا">
              <li><a href="#top" aria-label="إنستغرام"><I.Instagram /></a></li>
              <li><a href="#top" aria-label="إكس"><I.XLogo /></a></li>
              <li><a href="#top" aria-label="تيك توك"><I.TikTok /></a></li>
              <li><a href="#top" aria-label="يوتيوب"><I.YouTube /></a></li>
            </ul>
          </div>

          {footerCols.map((c) => (
            <nav key={c.title} className="footer__col" aria-label={c.title}>
              <h2 className="footer__h">{c.title}</h2>
              <ul>
                {c.links.map((l) => (
                  <li key={l.label}>
                    <a href={l.href} onClick={jump(l.href)}>
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="footer__col footer__contact" id="contact">
            <h2 className="footer__h">تواصل معنا</h2>
            <ul>
              <li><I.Phone /><a href={`tel:${CONTACT.phoneHref}`} className="latin">{CONTACT.phone}</a></li>
              <li><I.Mail /><a href={`mailto:${CONTACT.email}`} className="latin">{CONTACT.email}</a></li>
              <li><I.Pin /><span>{CONTACT.address}</span></li>
              <li><I.Clock /><span>{CONTACT.hours}</span></li>
            </ul>
          </div>
        </div>

        <FooterBottom jump={jump} />
      </div>
    </footer>
  )
}

/** Booking promises and payment marks, then the copyright and legal links underneath. */
export function FooterBottom({ jump }: { jump: (href: string) => (e: React.MouseEvent) => void }) {
  return (
    <div className="footer__bottom">
      <div className="footer__badges" aria-label="مزايا الحجز">
        <span><I.Clock /> إلغاء مجاني حتى 72 ساعة</span>
        <span><I.Award /> أفضل سعر عند الحجز المباشر</span>
        <span className="footer__pay" aria-label="طرق الدفع">
          <b>مدى</b><b className="latin">VISA</b><b className="latin">Mastercard</b><b className="latin">Apple Pay</b>
        </span>
      </div>
      <div className="footer__legal">
        <p>© {new Date().getFullYear()} العجاج. جميع الحقوق محفوظة.</p>
        <ul>
          <li><a href="/#faq" onClick={jump('#faq')}>الشروط والأحكام</a></li>
          <li><a href="/#faq" onClick={jump('#faq')}>سياسة الخصوصية</a></li>
          <li><a href="/#faq" onClick={jump('#faq')}>سياسة ملفات الارتباط</a></li>
        </ul>
      </div>
    </div>
  )
}

export function Toasts() {
  const { toasts, dismiss } = useToasts()
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <I.Check />
          <span>{t.text}</span>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="إغلاق التنبيه">
            <I.Close />
          </button>
        </div>
      ))}
    </div>
  )
}

export function NotFound() {
  return (
    <main className="nf on-dark" id="main">
      <Wordmark />
      <p className="nf__code latin">404</p>
      <h1>هذه الصفحة غير موجودة.</h1>
      <p>ربما تغيّر الرابط أو فيه خطأ في الكتابة.</p>
      <a href="/" className="btn btn--primary" onClick={go('/')}>
        العودة إلى الصفحة الرئيسية
      </a>
    </main>
  )
}

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useStay, useToasts } from '../store/stay'
import { breakfast, labels, nightsBetween, priceLines, prices, sar, services, CONTACT, COUNTRIES, ARRIVAL_TIMES } from '../data/content'
import { Interview, RoomStage, Summary, adultsLabel, kidsLabel, nightsLabel, roomsLabel } from './Configurator'
import { longDate } from './DateRange'
import { Wordmark } from './Header'
import { Footer, EMAIL_RE, toLatinDigits } from './Booking'
import { Picker } from './Picker'
import { go, navigate } from '../lib/router'
import { prefersReduced } from '../lib/motion'
import * as I from './Icons'

/* ---------------- shared pieces ---------------- */
const STEPS = ['الجناح', 'بياناتك', 'التأكيد']

function useTotals() {
  // breakfast dishes and services are no longer added from the home page, so older saved picks are not billed
  const config = useStay((s) => s.config)
  const qty: Record<string, number> = {}
  const chosen: string[] = []
  const nights = nightsBetween(config.from, config.to)
  const night = priceLines(config).night
  const room = night * Math.max(1, nights)
  const dishes = breakfast.flatMap((b) => b.dishes).filter((d) => qty[d.id])
  const bfTotal = dishes.reduce((s, d) => s + d.price * qty[d.id], 0)
  const svc = services.filter((s) => chosen.includes(s.id))
  const svcTotal = svc.reduce((s, x) => s + x.price, 0)
  const sub = room + bfTotal + svcTotal
  const vat = sub * prices.vat
  return { config, nights, night, room, dishes, qty, svc, sub, vat, total: sub + vat }
}

function BookShell({ step, back, title, children }: { step: number; back: string; title: string; children: ReactNode }) {
  return (
    <div className="bk">
      <header className="bk-top" role="banner">
        <div className="wrap bk-top__in">
          <a href={back} className="bk-top__btn" onClick={go(back)} aria-label="رجوع">
            <I.ArrowBack />
          </a>
          <a href="/" className="bk-top__logo" onClick={go('/')} aria-label="العجاج، الصفحة الرئيسية">
            <Wordmark />
          </a>
          <a href={`tel:${CONTACT.phoneHref}`} className="bk-top__btn" aria-label={`اتصل بنا ${CONTACT.phone}`}>
            <I.Phone />
          </a>
        </div>
      </header>
      <main id="main" className="bk-main" tabIndex={-1}>
        <div className="wrap">
          <ol className="bk-steps" aria-label="مراحل الحجز">
            {STEPS.map((s, i) => (
              <li key={s} className={i < step ? 'is-done' : i === step ? 'is-now' : ''} aria-current={i === step ? 'step' : undefined}>
                <span className="bk-steps__n">{i < step ? <I.Check /> : i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <h1 className="bk-title">{title}</h1>
        </div>
        {children}
      </main>
      <Footer cta={false} />
    </div>
  )
}

/** Price lines for breakfast dishes and services the guest added on the home page. */
function ExtrasBill() {
  const { dishes, qty, svc } = useTotals()
  if (!dishes.length && !svc.length) return null
  return (
    <dl className="bill bill--extras">
      {dishes.map((d) => (
        <div className="bill__row" key={d.id}>
          <dt>
            {d.name} × {qty[d.id]}
          </dt>
          <dd>{sar(d.price * qty[d.id])}</dd>
        </div>
      ))}
      {svc.map((s) => (
        <div className="bill__row" key={s.id}>
          <dt>{s.name}</dt>
          <dd>{s.price ? sar(s.price) : 'مجاناً'}</dd>
        </div>
      ))}
    </dl>
  )
}

/* ---------------- 1. the suite: 3D first, a short summary, edit / save ---------------- */
export function BookSuite() {
  const { config: c, goTo } = useStay()
  const push = useToasts((s) => s.push)
  const t = useTotals()
  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [needDates, setNeedDates] = useState(false)

  // bring the question into view (on phones the model sits above it, so it may be partly off screen)
  const showPart = (sel: string) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(sel)
        if (!el) return
        const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav')) || 64
        const y = el.getBoundingClientRect().top + window.scrollY - nav - 12
        window.scrollTo({ top: Math.max(0, y), behavior: prefersReduced() ? 'instant' : 'smooth' })
      }),
    )
  const edit = (step: number) => {
    goTo(step)
    setMode('edit')
    setNeedDates(false)
    showPart('.bk-card--edit')
  }
  const save = () => {
    setMode('view')
    push('حفظنا تعديلات جناحك.')
    showPart('#bk-stage')
  }
  const proceed = () => {
    if (!c.from || !c.to) {
      edit(4)
      setNeedDates(true)
      return
    }
    navigate('/book/details')
  }

  const rows: { label: string; value: string; step: number }[] = [
    { label: 'الجناح', value: roomsLabel(c), step: 0 },
    { label: 'الإضافات', value: c.extras.length ? c.extras.map((e) => labels.extras[e]).join('، ') : 'بدون إضافات', step: 3 },
    { label: 'التواريخ', value: c.from && c.to ? `${longDate(c.from)} إلى ${longDate(c.to)}` : 'اختر التواريخ', step: 4 },
    { label: 'الضيوف', value: `${adultsLabel(c.adults)}${c.children ? ` · ${kidsLabel(c.children)}` : ''}`, step: 4 },
  ]

  return (
    <BookShell step={0} back="/" title="جناحك">
      <div className={`wrap bk-suite bk-suite--${mode}`}>
        <div className="bk-suite__stage" id="bk-stage">
          <RoomStage className="stage--book" showDrag={false} />
        </div>

        {mode === 'view' ? (
          <section className="bk-card" aria-label="ملخّص الحجز">
            <ul className="bk-rows">
              {rows.map((r) => (
                <li key={r.label}>
                  <div className="bk-row">
                    <span className="bk-row__label">{r.label}</span>
                    <span className="bk-row__value">{r.value}</span>
                    <button type="button" className="bk-row__edit" onClick={() => edit(r.step)} aria-label={`تعديل ${r.label}`}>
                      <I.Edit /> تعديل
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="bk-price">
              <div>
                <dt>سعر الليلة</dt>
                <dd>{sar(t.night)}</dd>
              </div>
              <div className="bk-price__total">
                <dt>{t.nights ? `الإجمالي لـ ${nightsLabel(t.nights)} مع الضريبة` : 'الإجمالي لليلة واحدة مع الضريبة'}</dt>
                <dd>{sar(t.total)}</dd>
              </div>
            </dl>
            <div className="bk-actions">
              <button type="button" className="btn btn--secondary" onClick={() => edit(0)}>
                <I.Edit /> تعديل
              </button>
              <button type="button" className="btn btn--primary" onClick={proceed}>
                متابعة الحجز
              </button>
            </div>
            <p className="bk-note">
              <I.Shield /> إلغاء مجاني حتى 72 ساعة قبل الوصول.
            </p>
          </section>
        ) : (
          <section className="bk-card bk-card--edit" aria-label="تعديل الجناح">
            {needDates && (
              <p className="bk-alert" role="alert">
                اختر تاريخي الوصول والمغادرة لنكمل الحجز.
              </p>
            )}
            <Interview mode="edit" />
            <div className="bk-save">
              <button type="button" className="btn btn--primary bk-save__btn" onClick={save}>
                <I.Check /> حفظ
              </button>
            </div>
          </section>
        )}
      </div>
    </BookShell>
  )
}

/* ---------------- 2. guest details ---------------- */
type Errors = Partial<Record<'name' | 'phone' | 'email' | 'arrival' | 'terms', string>>

export function BookDetails() {
  const { config, confirm } = useStay()
  const push = useToasts((s) => s.push)
  const t = useTotals()
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const [country, setCountry] = useState('SA')
  const [phone, setPhone] = useState('')
  const [arrival, setArrival] = useState<string | null>(null)
  const dial = COUNTRIES.find((c) => c.code === country)?.dial ?? '+966'
  const clear = (k: keyof Errors) => errors[k] && setErrors((x) => ({ ...x, [k]: undefined }))

  // no dates yet: the guest has to pick them first
  useEffect(() => {
    if (!config.from || !config.to) navigate('/book', { replace: true })
  }, [config.from, config.to])

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const name = String(f.get('name') ?? '').trim()
    // Arabic-Indic digits are fine; a leading 0 before the country code is dropped
    const digits = toLatinDigits(phone).replace(/\D/g, '').replace(/^0+/, '')
    const email = toLatinDigits(String(f.get('email') ?? '').trim())
    const notes = String(f.get('notes') ?? '').trim()
    const err: Errors = {}
    if (!name) err.name = 'الاسم الكامل مطلوب. اكتب اسمك كما في الهوية.'
    else if (name.length < 3 || !name.includes(' ')) err.name = 'اكتب اسمك الأول واسم العائلة، مثل: سارة العتيبي.'
    if (!digits) err.phone = 'رقم الجوال مطلوب لنرسل لك تأكيد الحجز.'
    else if (digits.length < 7) err.phone = 'رقم الجوال قصير: اكتب الرقم كاملاً بعد رمز الدولة، 7 أرقام على الأقل.'
    else if (digits.length > 12) err.phone = 'رقم الجوال طويل: اكتب الرقم بعد رمز الدولة فقط، 12 رقماً على الأكثر.'
    if (email && !EMAIL_RE.test(email)) err.email = 'البريد الإلكتروني غير صحيح: تأكّد من وجود @ واسم النطاق، مثل name@email.com.'
    if (!arrival) err.arrival = 'اختر وقت الوصول المتوقع لنجهّز الجناح قبلك.'
    if (!f.get('terms')) err.terms = 'يجب الموافقة على شروط الحجز وسياسة الإلغاء قبل التأكيد.'
    setErrors(err)
    if (Object.keys(err).length) {
      const form = e.currentTarget
      // after the error messages render: glide to the first problem and make every wrong field glow once
      requestAnimationFrame(() => {
        const bad = Array.from(form.querySelectorAll<HTMLElement>('.has-err'))
        bad.forEach((b) => {
          b.classList.remove('is-glow')
          void b.offsetWidth
          b.classList.add('is-glow')
        })
        const first = bad[0]
        if (!first) return
        first.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'center' })
        first.querySelector<HTMLElement>('input, textarea, button')?.focus({ preventScroll: true })
      })
      return
    }
    setSending(true)
    window.setTimeout(() => {
      const ref = 'AJ-' + Math.random().toString(36).slice(2, 8).toUpperCase()
      confirm({ ref, name, phone: `${dial} ${digits}`, email, notes: [arrival && `الوصول: ${arrival}`, notes].filter(Boolean).join(' · '), createdAt: new Date().toISOString(), total: t.total })
      setSending(false)
      push('تم تأكيد حجزك.')
      navigate('/book/confirmed')
    }, 700)
  }

  return (
    <BookShell step={1} back="/book" title="بياناتك">
      <div className="wrap bk-details">
        <form
          id="bk-form"
          className="bk-card bk-form"
          noValidate
          onSubmit={onSubmit}
          onChange={(e) => {
            const n = (e.target as unknown as HTMLInputElement).name as keyof Errors
            if (errors[n]) setErrors((x) => ({ ...x, [n]: undefined }))
          }}
        >
          <div className={`field${errors.name ? ' has-err' : ''}`}>
            <label htmlFor="f-name">الاسم الكامل</label>
            <input id="f-name" name="name" autoComplete="name" aria-invalid={!!errors.name} aria-describedby={errors.name ? 'e-name' : undefined} />
            {errors.name && <p className="field__err" id="e-name">{errors.name}</p>}
          </div>
          <div className="bk-form__two">
            <div className={`field${errors.phone ? ' has-err' : ''}`}>
              <label htmlFor="f-phone">رقم الجوال</label>
              {/* the country code is fixed in front of the number; the number itself is typed left to right */}
              <div className="phone" dir="ltr">
                <Picker
                  id="f-country"
                  label="الدولة"
                  className="phone__country"
                  value={country}
                  onChange={setCountry}
                  search
                  searchPlaceholder="ابحث عن الدولة"
                  options={COUNTRIES.map((c) => ({ value: c.code, label: c.name, meta: c.dial }))}
                  renderValue={(o) => <span className="latin">{o.meta}</span>}
                />
                <input
                  id="f-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => {
                    setPhone(toLatinDigits(e.target.value).replace(/[^\d\s-]/g, ''))
                    clear('phone')
                  }}
                  placeholder={country === 'SA' ? '5X XXX XXXX' : 'رقم الجوال'}
                  aria-invalid={!!errors.phone}
                  aria-describedby={errors.phone ? 'e-phone' : 'h-phone'}
                />
              </div>
              {errors.phone ? (
                <p className="field__err" id="e-phone">{errors.phone}</p>
              ) : (
                <p className="field__hint" id="h-phone">نرسل تأكيد الحجز برسالة نصية.</p>
              )}
            </div>
            <div className={`field${errors.email ? ' has-err' : ''}`}>
              <label htmlFor="f-email">البريد الإلكتروني (اختياري)</label>
              <input id="f-email" name="email" type="email" autoComplete="email" dir="ltr" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'e-email' : undefined} />
              {errors.email && <p className="field__err" id="e-email">{errors.email}</p>}
            </div>
          </div>
          <div className={`field${errors.arrival ? ' has-err' : ''}`}>
            <label htmlFor="f-arrival">وقت الوصول المتوقع</label>
            <Picker
              id="f-arrival"
              label="وقت الوصول المتوقع"
              value={arrival}
              onChange={(v) => {
                setArrival(v)
                clear('arrival')
              }}
              placeholder="اختر وقت الوصول"
              options={ARRIVAL_TIMES.map((t) => ({ value: t, label: t }))}
              invalid={!!errors.arrival}
              describedBy={errors.arrival ? 'e-arrival' : undefined}
            />
            {errors.arrival && <p className="field__err" id="e-arrival">{errors.arrival}</p>}
          </div>
          <div className="field">
            <label htmlFor="f-notes">طلبات خاصة</label>
            <textarea id="f-notes" name="notes" rows={3} placeholder="مثلاً: سرير إضافي للطفل، أو تزيين الجناح لمناسبة" />
          </div>
          <div className={`check${errors.terms ? ' has-err' : ''}`}>
            <input id="f-terms" name="terms" type="checkbox" aria-invalid={!!errors.terms} aria-describedby={errors.terms ? 'e-terms' : undefined} />
            <label htmlFor="f-terms">أوافق على شروط الحجز وسياسة الإلغاء.</label>
            {errors.terms && <p className="field__err" id="e-terms">{errors.terms}</p>}
          </div>
        </form>

        <aside className="bk-card bk-side" aria-label="ملخّص الحجز">
          <div className="bk-side__head">
            <h2>جناحك</h2>
            <a href="/book" className="link" onClick={go('/book')}>
              تعديل
            </a>
          </div>
          <Summary c={config} compact />
          <ExtrasBill />
          <dl className="bk-price">
            <div className="bk-price__total">
              <dt>الإجمالي مع الإضافات والضريبة</dt>
              <dd>{sar(t.total)}</dd>
            </div>
          </dl>
          <button type="submit" form="bk-form" className="btn btn--primary bk-form__submit" disabled={sending}>
            {sending ? 'جارٍ تأكيد الحجز' : 'تأكيد الحجز'}
          </button>
        </aside>
      </div>
    </BookShell>
  )
}

/* ---------------- 3. confirmation ---------------- */
export function BookConfirmed() {
  const { booking, config } = useStay()

  useEffect(() => {
    if (!booking) navigate('/book', { replace: true })
  }, [booking])
  if (!booking) return null

  return (
    <BookShell step={2} back="/" title="تم تأكيد حجزك">
      <div className="wrap bk-done">
        <section className="bk-card bk-confirm" role="status">
          <span className="bk-confirm__icon" aria-hidden="true">
            <I.Check />
          </span>
          <h2 id="confirm-title">شكراً {booking.name.split(' ')[0]}، جناحك محجوز.</h2>
          <p className="bk-confirm__label">رقم الحجز</p>
          <p className="bk-confirm__ref latin">{booking.ref}</p>
          <p className="bk-confirm__text">
            أرسلنا التأكيد برسالة إلى <span className="latin">{booking.phone}</span>، وسنتواصل معك قبل وصولك لنجهّز الجناح كما اخترته.
          </p>
          <ul className="bk-rows bk-rows--static">
            <li><div className="bk-row"><span className="bk-row__label">الجناح</span><span className="bk-row__value">{roomsLabel(config)}</span></div></li>
            <li><div className="bk-row"><span className="bk-row__label">التواريخ</span><span className="bk-row__value">{config.from && config.to ? `${longDate(config.from)} إلى ${longDate(config.to)}` : 'غير محددة'}</span></div></li>
            <li><div className="bk-row"><span className="bk-row__label">الضيوف</span><span className="bk-row__value">{adultsLabel(config.adults)}{config.children ? ` · ${kidsLabel(config.children)}` : ''}</span></div></li>
            <li><div className="bk-row"><span className="bk-row__label">الإجمالي</span><span className="bk-row__value">{sar(booking.total)}</span></div></li>
          </ul>
          <div className="bk-actions">
            <a href="/" className="btn btn--secondary" onClick={go('/')}>
              العودة إلى الرئيسية
            </a>
          </div>
        </section>
      </div>
    </BookShell>
  )
}

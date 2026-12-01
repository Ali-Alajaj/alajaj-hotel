// Lightbox, booking validation/confirmation, 404 and reduced-motion checks.
import { chromium } from 'playwright-core'
const base = process.argv[2] ?? 'http://localhost:5173'
const out = 'shots/flow'
import fs from 'node:fs'
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs = []
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })
  const p = await ctx.newPage()
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  p.on('pageerror', (e) => errs.push(e.message))
  p.on('crash', () => console.log('PAGE CRASHED'))
  return p
}
const go = (p, sel) => p.evaluate((s) => { const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 80) }, sel)

// 1. lightbox
let p = await newPage()
await p.goto(base + '/', { waitUntil: 'networkidle' })
await p.evaluate(() => localStorage.clear())
await p.reload({ waitUntil: 'networkidle' })
await go(p, '#projects'); await p.waitForTimeout(1500)
await p.locator('.proj').first().click(); await p.waitForTimeout(900)
await p.screenshot({ path: `${out}/lightbox.png` })
await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(500)
const t2 = await p.locator('#lb-title').textContent()
await p.keyboard.press('Escape'); await p.waitForTimeout(400)
console.log('lightbox next ->', t2, '| closed:', !(await p.locator('.lb').count()))

// 2. preset -> booking page -> dates -> guest details validation -> confirmation
await go(p, '#suites'); await p.waitForTimeout(1200)
await p.getByRole('button', { name: 'جرّب هذا الجناح' }).nth(1).click(); await p.waitForTimeout(2500)
console.log('after preset, step title:', await p.locator('.q__title').textContent())
await p.locator('.nav__cta').click(); await p.waitForTimeout(2500)
console.log('booking page:', new URL(p.url()).pathname, '| summary rows:', await p.locator('.bk-row').count())
// no dates yet: "continue" opens the dates question with a notice
await p.getByRole('button', { name: 'متابعة الحجز' }).click(); await p.waitForTimeout(800)
console.log('dates notice:', await p.locator('.bk-alert').count(), '| question:', await p.locator('.q__title').textContent())
await p.getByRole('button', { name: 'الشهر التالي' }).click()
const days = p.locator('.cal__day:not([disabled])')
await days.nth(10).click(); await days.nth(13).click()
await p.locator('.bk-save__btn').click(); await p.waitForTimeout(800)
await p.getByRole('button', { name: 'متابعة الحجز' }).click(); await p.waitForTimeout(1200)
console.log('details page:', new URL(p.url()).pathname)
await p.locator('#f-name').fill('سا')
await p.locator('#f-phone').fill('0612')
await p.locator('.bk-form__submit').click(); await p.waitForTimeout(500)
console.log('errors shown:', await p.locator('.field__err').count(), '(name, phone, arrival, terms)')
await p.screenshot({ path: `${out}/booking-errors.png` })
await p.locator('#f-name').fill('سارة العتيبي')
await p.locator('#f-phone').fill('05 1234 5678')
await p.locator('#f-email').fill('sara@example.com')
await p.locator('#f-arrival').click(); await p.locator('.picker__opt').nth(1).click()
await p.locator('#f-terms').check()
await p.locator('.bk-form__submit').click(); await p.waitForTimeout(1500)
console.log('confirmed page:', new URL(p.url()).pathname, '| ref:', await p.locator('.bk-confirm__ref').textContent())
await p.screenshot({ path: `${out}/booking-confirm.png` })
const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('alajaj-stay-v3')).state.booking?.ref)
console.log('saved ref in localStorage:', saved)
// browser back returns to the details page
await p.goBack(); await p.waitForTimeout(600)
console.log('after back:', new URL(p.url()).pathname)

// 3. 404
const q = await newPage()
await q.goto(base + '/no-such-page', { waitUntil: 'networkidle' })
await q.screenshot({ path: `${out}/404.png` })
console.log('404 h1:', await q.locator('h1').textContent())

// 4. reduced motion: hero visible immediately, marquee static
const r = await newPage({ reducedMotion: 'reduce' })
await r.goto(base + '/', { waitUntil: 'domcontentloaded' })
await r.waitForTimeout(300)
console.log('reduced: hero title opacity =', await r.locator('.hero__title').evaluate((e) => getComputedStyle(e).opacity), ' marquee anim =', await r.locator('.marquee__track').first().evaluate((e) => getComputedStyle(e).animationName))
console.log('console errors:', errs.length, errs.slice(0, 5))
await browser.close()

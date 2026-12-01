// Clicks through the interview and captures the studio after each answer.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const url = process.argv[2] ?? 'http://localhost:5173/'
const out = process.argv[3] ?? 'shots/config'
const width = Number(process.argv[4] ?? 1440)
const height = Number(process.argv[5] ?? 900)
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500 })
const page = await ctx.newPage()
const logs = []
page.on('console', (m) => m.type() === 'error' && logs.push(m.text()))
page.on('pageerror', (e) => logs.push(e.message))
await page.goto(url, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.evaluate(() => document.getElementById('design').scrollIntoView())
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(750)
  await page.evaluate(() => document.getElementById('design').scrollIntoView())
  if (await page.evaluate(() => !!document.querySelector('.stage canvas'))) break
}
await page.waitForTimeout(3500)
const studio = page.locator('.studio')
const snap = async (name) => {
  await page.waitForTimeout(2600)
  await studio.screenshot({ path: `${out}/${name}.png` })
  console.log('shot', name)
}
const pick = async (label) => {
  await page.locator('.opt', { has: page.locator('.opt__label', { hasText: new RegExp(`^${label}$`) }) }).first().click()
}
await snap('00-start')
await pick('3'); await snap('01-bedrooms-3')
await pick('2'); await snap('02-bathrooms-2')
await pick('صالة ضيوف'); await snap('03-guest-lounge')
for (const e of ['مسبح خاص', 'جاكوزي', 'مطبخ صغير', 'مكتب عمل', 'ركن صلاة']) await pick(e)
await snap('06-extras')
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.waitForTimeout(600)
await page.getByRole('button', { name: 'الشهر التالي' }).click()
const days = page.locator('.cal__day:not([disabled]):not(.is-out)')
await days.nth(3).click()
await days.nth(7).click()
await snap('07-dates')
await page.getByRole('button', { name: 'اعرض ملخّص جناحي' }).click()
await snap('08-summary')
// jump back to step 1 and change answers live
// the summary's "تعديل" goes back to the first question; change answers live from there
await page.getByRole('button', { name: 'تعديل', exact: true }).click(); await page.waitForTimeout(700)
await pick('1'); await page.waitForTimeout(300)
const nextBtn = () => page.getByRole('button', { name: 'التالي', exact: true }).click().then(() => page.waitForTimeout(700))
await nextBtn(); await nextBtn(); await pick('بدون'); await page.waitForTimeout(300)
await snap('09-changed-1bed-no-seating')
console.log('errors:', logs.length, logs.slice(0, 5))
await browser.close()

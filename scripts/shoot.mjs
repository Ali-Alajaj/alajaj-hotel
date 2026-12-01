// Screenshot + console check at the three required sizes.
// Usage: node scripts/shoot.mjs [url] [outDir] [--full] [--scroll=<selector>] [--actions=<name>]
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const args = process.argv.slice(2)
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5173/'
const out = args.find((a) => !a.startsWith('http') && !a.startsWith('--')) ?? 'shots'
const full = args.includes('--full')
const sel = (args.find((a) => a.startsWith('--scroll=')) ?? '').slice(9)
const only = (args.find((a) => a.startsWith('--sizes=')) ?? '').slice(8)
fs.mkdirSync(out, { recursive: true })

const sizes = [
  ['1440', 1440, 900],
  ['768', 768, 1024],
  ['390', 390, 844],
].filter(([n]) => !only || only.split(',').includes(n))

const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let errors = 0
for (const [name, width, height] of sizes) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: width < 500, hasTouch: width < 500 })
  const page = await ctx.newPage()
  const logs = []
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2200)
  if (sel) {
    await page.evaluate((s) => {
      const el = document.querySelector(s)
      if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70)
    }, sel)
    await page.waitForTimeout(2500)
  }
  if (full) {
    // walk the page so scroll-triggered content runs, then capture
    const h = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < h; y += Math.round(height * 0.7)) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y)
      await page.waitForTimeout(220)
    }
    await page.waitForTimeout(800)
  }
  const file = `${out}/${name}${sel ? '-' + sel.replace(/[^a-z]/gi, '') : ''}${full ? '-full' : ''}.png`
  await page.screenshot({ path: file, fullPage: full })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  console.log(`${name}: ${file}  horizontal-overflow=${overflow}px  console=${logs.length}`)
  logs.slice(0, 12).forEach((l) => console.log('   ', l))
  errors += logs.filter((l) => !l.startsWith('[warning]')).length
  await ctx.close()
}
await browser.close()
process.exitCode = errors ? 1 : 0

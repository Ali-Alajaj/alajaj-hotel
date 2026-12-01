// Viewport screenshots of chosen sections. Usage: node scripts/views.mjs <w> <h> <outDir> <selector[@offsetPx]>...
import { chromium } from 'playwright-core'
const [w, h, out, ...sels] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, isMobile: +w < 500, hasTouch: +w < 500 })).newPage()
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForTimeout(2200)
let i = 0
for (const s of sels) {
  const [q, off = '40'] = s.split('@')
  await p.evaluate(([q, off]) => { const el = document.querySelector(q); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - Number(off)) }, [q, off])
  await p.waitForTimeout(1800)
  await p.screenshot({ path: `${out}/${w}-${i++}.png` })
}
await b.close()

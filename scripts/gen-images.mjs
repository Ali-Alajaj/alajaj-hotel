// Generates the site photos from IMAGE-PROMPTS.md with a Gemini image model, then resizes and compresses them to WebP.
// The API key is read from .env (GEMINI_API_KEY) and is never printed.
//
// Usage:
//   node scripts/gen-images.mjs                     # every missing image
//   node scripts/gen-images.mjs --only=suite-royal  # one image (comma-separated list allowed)
//   node scripts/gen-images.mjs --force             # regenerate even if the file exists
//   node scripts/gen-images.mjs --model=gemini-3.1-flash-image
//   node scripts/gen-images.mjs --compress-only     # just re-compress what is already in public/images
//   node scripts/gen-images.mjs --inbox             # take images you saved yourself in images-inbox/ and put them on the site
//   node scripts/gen-images.mjs --prompts           # write images-inbox/PROMPTS.txt, every full prompt ready to paste
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=')
    return [k, v ?? true]
  }),
)
const OUT = 'public/images'
const INBOX = 'images-inbox'
const RAW = 'shots/raw-images' // untouched model output, for comparison (git-ignored via shots/)
const QUALITY = Number(args.quality ?? 74)
// cheapest first; the script falls back to the next one if a model is not available on this key
const MODELS = args.model ? [args.model] : ['gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image', 'gemini-3.1-flash-image']

function key() {
  const env = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : ''
  const k = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? process.env.GEMINI_API_KEY ?? '').trim().replace(/^["']|["']$/g, '')
  if (!k) throw new Error('GEMINI_API_KEY is missing from .env')
  return k
}

/** Pulls the style anchor, the "do not add" list and each numbered image block out of the markdown. */
function parsePrompts() {
  const md = fs.readFileSync('IMAGE-PROMPTS.md', 'utf8')
  const style = md.match(/## STYLE ANCHOR[^\n]*\n+>\s*([^\n]+)/)?.[1]?.trim()
  const avoid = md.match(/\*\*DO NOT ADD:\*\*\s*([^\n]+)/)?.[1]?.trim()
  const items = []
  for (const block of md.split(/\n## \d+\. /).slice(1)) {
    const file = block.match(/^`([^`]+)`/)?.[1]
    const size = block.match(/\*\*Size:\*\*\s*(\d+):(\d+),\s*([\d,]+)\s*×\s*([\d,]+)/)
    const use = block.match(/\*\*Used in:\*\*\s*([^\n]+)/)?.[1]
    const prompt = block.match(/\*\*Prompt:\*\*\s*([^\n]+)/)?.[1]
    if (!file || !size || !prompt) continue
    items.push({
      name: file.replace(/\.\w+$/, ''),
      ratio: [Number(size[1]), Number(size[2])],
      w: Number(size[3].replace(',', '')),
      h: Number(size[4].replace(',', '')),
      use,
      prompt,
    })
  }
  return { style, avoid, items }
}

// the model accepts a fixed set of aspect ratios; pick the closest and crop the rest away
const ASPECTS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']
const closest = ([a, b]) => ASPECTS.reduce((best, r) => {
  const [x, y] = r.split(':').map(Number)
  const [bx, by] = best.split(':').map(Number)
  return Math.abs(x / y - a / b) < Math.abs(bx / by - a / b) ? r : best
})

async function generate(k, model, text, aspect) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': k },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspect } },
    }),
  })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) {
    const e = new Error(`${model}: ${res.status} ${j.error?.status ?? ''} ${(j.error?.message ?? '').slice(0, 220)}`)
    e.status = res.status
    throw e
  }
  const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
  if (!part) throw new Error(`${model}: no image in the response (${j.candidates?.[0]?.finishReason ?? 'unknown'})`)
  return Buffer.from(part.inlineData.data, 'base64')
}

/** Resize to the exact size the site uses, crop to the frame, and encode a small WebP (Squoosh-style settings). */
async function compress(input, item, dest) {
  const out = await sharp(input)
    .resize(item.w, item.h, { fit: 'cover', position: 'centre', withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 6, smartSubsample: true })
    .toBuffer()
  fs.writeFileSync(dest, out)
  return out.length
}

const kb = (n) => `${Math.round(n / 1024)} KB`

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A standalone page: one card per image, one button copies the complete prompt, one copies the file name. */
function promptsPage(list) {
  const cards = list
    .map(
      (it, i) => `
  <article class="card${it.have ? ' is-done' : ''}" data-id="${it.name}">
    <header>
      <span class="n">${i + 1}</span>
      <div class="t">
        <h2>${it.name}.png</h2>
        <p>${it.ratio.join(':')} · ${it.w} × ${it.h}${it.have ? ' · already on the site' : ''}</p>${it.redo ? '<p class="redo">Redo: the current photo has text on a sign</p>' : ''}
      </div>
      <label class="done"><input type="checkbox"${it.have ? ' checked' : ''}> Done</label>
    </header>
    <p class="subject">${esc(it.prompt)}</p>
    <div class="row">
      <button class="copy main" data-copy="p${i}">Copy full prompt</button>
      <button class="copy" data-copy="f${i}">Copy file name</button>
    </div>
    <details><summary>Show the full prompt</summary><pre id="p${i}">${esc(it.full)}</pre></details>
    <span hidden id="f${i}">${it.name}</span>
  </article>`,
    )
    .join('\n')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Alajaj image prompts</title>
<style>
  :root { --ink:#313131; --mint:#46f2ba; --mint-d:#0b8259; --line:rgba(49,49,49,.12); }
  * { box-sizing: border-box; }
  body { margin: 0; font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); background: #fff; }
  main { max-width: 860px; margin: 0 auto; padding: 32px 20px 80px; }
  h1 { font-size: 28px; margin: 0 0 6px; }
  .intro { color: #6b6b6b; margin: 0 0 8px; }
  ol.steps { color: #6b6b6b; margin: 0 0 24px; padding-inline-start: 20px; }
  .bar { position: sticky; top: 0; background: rgba(255,255,255,.95); padding: 12px 0; border-bottom: 1px solid var(--line); margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; gap: 12px; z-index: 2; }
  .bar b { font-size: 15px; }
  .track { flex: 1; height: 6px; border-radius: 6px; background: #eee; overflow: hidden; }
  .track span { display: block; height: 100%; background: var(--mint); width: 0; transition: width .3s; }
  .card { border: 1px solid var(--line); border-radius: 18px; padding: 20px; margin-bottom: 14px; transition: opacity .2s; }
  .card.is-done { opacity: .5; }
  header { display: flex; align-items: center; gap: 14px; }
  .n { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--ink); color: #fff; font-weight: 600; flex: none; }
  .t { flex: 1; min-width: 0; }
  h2 { font-size: 18px; margin: 0; word-break: break-all; }
  .t p { margin: 0; font-size: 13.5px; color: #6b6b6b; }
  .t p.redo { color: var(--ink); font-weight: 600; }
  .done { font-size: 14px; display: flex; gap: 6px; align-items: center; cursor: pointer; white-space: nowrap; }
  .done input { width: 18px; height: 18px; accent-color: var(--mint-d); }
  .subject { margin: 12px 0 14px; font-size: 15px; color: #444; }
  .row { display: flex; gap: 10px; flex-wrap: wrap; }
  button.copy { font: inherit; font-weight: 600; border: 1px solid var(--ink); background: #fff; color: var(--ink); border-radius: 999px; padding: 12px 20px; cursor: pointer; min-height: 48px; }
  button.copy.main { background: var(--mint); border-color: var(--mint); color: #000; flex: 1; min-width: 220px; }
  button.copy.ok { background: var(--ink); border-color: var(--ink); color: #fff; }
  details { margin-top: 12px; font-size: 14px; color: #6b6b6b; }
  summary { cursor: pointer; }
  pre { white-space: pre-wrap; background: #f6f6f6; border-radius: 12px; padding: 14px; font: 13px/1.6 ui-monospace, Consolas, monospace; color: var(--ink); }
</style></head>
<body><main>
  <h1>Image prompts</h1>
  <p class="intro">Each button copies the complete prompt, style and "do not include" list already joined in.</p>
  <ol class="steps">
    <li>Press <b>Copy full prompt</b> and paste it into Gemini.</li>
    <li>Download the image, press <b>Copy file name</b>, and save it into the <b>images-inbox</b> folder with that name.</li>
    <li>When you have some (or all), run <b>npm run images</b> in the project folder.</li>
  </ol>
  <div class="bar"><b id="count"></b><div class="track"><span id="fill"></span></div></div>
${cards}
</main>
<script>
  const KEY = 'alajaj-prompts-done-2'
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
  const cards = [...document.querySelectorAll('.card')]
  const update = () => {
    const done = cards.filter((c) => c.querySelector('input').checked).length
    document.getElementById('count').textContent = done + ' of ' + cards.length + ' done'
    document.getElementById('fill').style.width = (done / cards.length) * 100 + '%'
  }
  cards.forEach((c) => {
    const box = c.querySelector('input')
    if (saved[c.dataset.id]) box.checked = true
    c.classList.toggle('is-done', box.checked)
    box.addEventListener('change', () => {
      saved[c.dataset.id] = box.checked
      localStorage.setItem(KEY, JSON.stringify(saved))
      c.classList.toggle('is-done', box.checked)
      update()
    })
  })
  update()
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return }
    catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove() }
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button.copy')
    if (!b) return
    await copy(document.getElementById(b.dataset.copy).textContent)
    const label = b.textContent
    b.textContent = 'Copied'
    b.classList.add('ok')
    setTimeout(() => { b.textContent = label; b.classList.remove('ok') }, 1400)
  })
</script>
</body></html>
`
}

async function main() {
  const { style, avoid, items } = parsePrompts()
  if (!style || !items.length) throw new Error('Could not read IMAGE-PROMPTS.md')
  const only = typeof args.only === 'string' ? args.only.split(',') : null
  fs.mkdirSync(RAW, { recursive: true })

  if (args.prompts) {
    fs.mkdirSync(INBOX, { recursive: true })
    const redo = typeof args.redo === 'string' ? args.redo.split(',') : []
    const full = (it) =>
      [style, `Subject: ${it.prompt}`, `Aspect ratio ${it.ratio.join(':')}, photorealistic, high detail. No signs, plaques, labels, menus, screens or written words of any kind, in any language, anywhere in the image.`, `Do not include: ${avoid}, signage, text, lettering`].join('\n\n')
    const txt = items.map((it, i) => `==================== ${i + 1}. save as: ${it.name}.png  (aspect ${it.ratio.join(':')})\n\n${full(it)}\n`).join('\n')
    fs.writeFileSync(path.join(INBOX, 'PROMPTS.txt'), txt)
    fs.writeFileSync(path.join(INBOX, 'prompts.html'), promptsPage((redo.length ? items.filter((it) => redo.includes(it.name)) : items).map((it) => ({ ...it, full: full(it), have: fs.existsSync(path.join(OUT, `${it.name}.webp`)) && !redo.includes(it.name), redo: redo.includes(it.name) }))))
    console.log(`wrote ${INBOX}/PROMPTS.txt and ${INBOX}/prompts.html (${items.length} prompts)`)
    return
  }

  if (args.inbox) {
    fs.mkdirSync(path.join(INBOX, 'done'), { recursive: true })
    // look in the inbox, and also pick up originals saved straight into public/ or public/images/
    // (in public/images only non-WebP files count, since the .webp files there are the finished ones)
    const list = (dir, re) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => [dir, f]) : [])
    const files = [
      ...list(INBOX, /\.(png|jpe?g|webp|avif)$/i),
      ...list('public', /\.(png|jpe?g|webp|avif)$/i),
      ...list(OUT, /\.(png|jpe?g|avif)$/i),
    ]
    if (!files.length) console.log(`No new images found. Save each one in ${INBOX}/ (or public/images/) named like suite-royal.png`)
    for (const [dir, f] of files) {
      const name = f.replace(/\.\w+$/, '').toLowerCase()
      const it = items.find((x) => x.name === name)
      if (!it) {
        console.log(`${f}: no image with that name in IMAGE-PROMPTS.md, skipped`)
        continue
      }
      const src = path.join(dir, f)
      const before = fs.statSync(src).size
      const after = await compress(fs.readFileSync(src), it, path.join(OUT, `${it.name}.webp`))
      fs.renameSync(src, path.join(INBOX, 'done', f))
      console.log(`${it.name}: ${kb(before)} -> ${kb(after)} webp, now on the site`)
    }
    return
  }

  if (args['compress-only']) {
    for (const it of items) {
      const src = path.join(OUT, `${it.name}.webp`)
      if (!fs.existsSync(src)) continue
      if (only && !only.includes(it.name)) continue
      const before = fs.statSync(src).size
      const after = await compress(fs.readFileSync(src), it, src + '.tmp')
      fs.renameSync(src + '.tmp', src)
      console.log(`${it.name}: ${kb(before)} -> ${kb(after)}`)
    }
    return
  }

  const k = key()
  let models = [...MODELS]
  for (const it of items) {
    if (only && !only.includes(it.name)) continue
    const dest = path.join(OUT, `${it.name}.webp`)
    if (fs.existsSync(dest) && !args.force) {
      console.log(`${it.name}: exists, skipped`)
      continue
    }
    const aspect = closest(it.ratio)
    const text = [
      style,
      `Subject: ${it.prompt}`,
      `Aspect ratio ${it.ratio.join(':')}, photorealistic, high detail. No signs, plaques, labels, menus, screens or written words of any kind, in any language, anywhere in the image.`,
      `Do not include: ${avoid}, signage, text, lettering`,
    ].join('\n\n')
    let done = false
    while (!done && models.length) {
      const model = models[0]
      try {
        const t0 = Date.now()
        const raw = await generate(k, model, text, aspect)
        fs.writeFileSync(path.join(RAW, `${it.name}.png`), raw)
        const size = await compress(raw, it, dest)
        console.log(`${it.name}: ${model}, raw ${kb(raw.length)} -> ${kb(size)} webp (${it.w}x${it.h}) in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
        done = true
      } catch (e) {
        console.log(`  ${e.message}`)
        // quota / billing / unknown model: try the next model; anything else: give up on this image
        if ([400, 403, 404, 429].includes(e.status)) models.shift()
        else break
      }
    }
    if (!models.length) {
      console.log('No model on this key would generate images. Stopping.')
      process.exit(2)
    }
    await new Promise((r) => setTimeout(r, 1500)) // stay inside free-tier rate limits
  }
}

main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})

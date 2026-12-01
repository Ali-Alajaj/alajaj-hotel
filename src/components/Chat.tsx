import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useUI } from '../store/stay'
import { CONTACT } from '../data/content'
import { lockScroll } from '../lib/motion'
import '../styles/chat.css'

/* The hotel assistant: a round button at the bottom right that opens a chat window.
   Answers come from /api/chat (server/chat.mjs), which calls an NVIDIA-hosted model. */

type Msg = { role: 'user' | 'assistant'; content: string; error?: boolean }

const WELCOME = 'أهلاً بك في فندق العجاج. أنا مساعد الفندق الآلي، وأستطيع الإجابة عن أسئلتك حول الأجنحة والأسعار والحجز والخدمات.'
const QUESTIONS = [
  'أين يقع الفندق؟',
  'كم سعر الليلة؟',
  'هل الإفطار مشمول؟',
  'متى تسجيل الدخول والخروج؟',
  'ما سياسة الإلغاء؟',
  'هل يوجد استقبال من المطار؟',
  'ما مواعيد السبا؟',
  'كم سعر الجناح العائلي؟',
]
/** Two suggestions, picked at random once per page load. */
const SUGGESTIONS = [...QUESTIONS]
  .map((q) => [Math.random(), q] as const)
  .sort((a, b) => a[0] - b[0])
  .slice(0, 2)
  .map(([, q]) => q)

const BOT = '#1f5446' // calm deep green for the assistant's drawings

/** The assistant's face: a rounded head with an antenna, two eyes and a small smile. */
function BotFace({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5.6V3.9" fill="none" stroke={BOT} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="3.1" r="1.15" fill={BOT} />
      <rect x="4.6" y="5.6" width="14.8" height="12.6" rx="4.2" fill="none" stroke={BOT} strokeWidth="1.6" />
      <path d="M3 10.6v3.2M21 10.6v3.2" fill="none" stroke={BOT} strokeWidth="1.6" strokeLinecap="round" />
      <g className="bot-eyes">
        <ellipse cx="9.2" cy="11.1" rx="1.35" ry="1.55" fill={BOT} />
        <ellipse cx="14.8" cy="11.1" rx="1.35" ry="1.55" fill={BOT} />
      </g>
      <path d="M9.6 14.6c1.4 1.1 3.4 1.1 4.8 0" fill="none" stroke={BOT} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
const STORE = 'alajaj-chat'
const MAX_LEN = 600

/** Keeps answers plain: drops "thinking" blocks, markdown symbols, guillemets, dashes and emoji. */
export function cleanAnswer(raw: string) {
  return raw
    .replace(/<think>[\s\S]*?(<\/think>|$)/g, '')
    .replace(/\p{Extended_Pictographic}|\u{FE0F}|\u{200D}/gu, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\s*[—–]\s*/g, '، ')
    .replace(/[*#_`~«»|]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([،,.؛;:؟?!])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function load(): Msg[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE) || '[]')
    return Array.isArray(v) ? v.filter((m) => m && typeof m.content === 'string').slice(-30) : []
  } catch {
    return []
  }
}

export default function Chat() {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>(load)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const menu = useUI((s) => s.menu)
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const fab = useRef<HTMLButtonElement>(null)
  const ctrl = useRef<AbortController | null>(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(msgs.filter((m) => !m.error).slice(-30)))
    } catch {
      /* private mode: the chat just isn't remembered */
    }
  }, [msgs])

  // the newest message stays in view while an answer streams in
  useLayoutEffect(() => {
    const el = list.current
    if (el) el.scrollTop = el.scrollHeight
  }, [msgs, busy, open])

  // phones: the window covers the screen, so the page behind must not scroll
  useEffect(() => {
    if (!open) return
    const phone = window.matchMedia('(max-width: 640px)').matches
    if (phone) lockScroll(true)
    const t = window.setTimeout(() => input.current?.focus({ preventScroll: true }), 60)
    return () => {
      window.clearTimeout(t)
      if (phone) lockScroll(false)
    }
  }, [open])

  useEffect(() => () => ctrl.current?.abort(), [])

  const close = () => {
    setOpen(false)
    fab.current?.focus({ preventScroll: true })
  }

  const ask = async (q: string, base: Msg[] = msgs) => {
    const question = q.trim().slice(0, MAX_LEN)
    if (!question || busy) return
    const history = [...base.filter((m) => !m.error), { role: 'user' as const, content: question }]
    setMsgs([...history, { role: 'assistant', content: '' }])
    setText('')
    setBusy(true)
    const ac = new AbortController()
    ctrl.current = ac
    const fail = (content: string) =>
      setMsgs((m) => [...m.slice(0, -1), { role: 'assistant', content, error: true }])
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }),
        signal: ac.signal,
      })
      if (!res.ok || !res.body) {
        fail(
          res.status === 429
            ? 'وصلت أسئلة كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.'
            : `تعذّر الرد الآن. حاول مرة أخرى بعد قليل، أو اتصل بالاستقبال على ${CONTACT.phone}.`,
        )
        return
      }
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let raw = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        raw += dec.decode(value, { stream: true })
        const shown = cleanAnswer(raw)
        setMsgs((m) => [...m.slice(0, -1), { role: 'assistant', content: shown }])
      }
      if (!cleanAnswer(raw)) fail(`لم يصل رد. أعد إرسال سؤالك، أو اتصل بالاستقبال على ${CONTACT.phone}.`)
    } catch {
      if (!ac.signal.aborted) fail(`انقطع الاتصال. تأكّد من الإنترنت ثم أعد المحاولة.`)
    } finally {
      setBusy(false)
      ctrl.current = null
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(text)
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      ask(text)
    }
  }

  const retry = () => {
    const lastQ = [...msgs].reverse().find((m) => m.role === 'user')
    if (!lastQ) return
    const keep = msgs.filter((m) => !m.error)
    ask(lastQ.content, keep.slice(0, keep.lastIndexOf(lastQ)))
  }

  const reset = () => {
    ctrl.current?.abort()
    setMsgs([])
    setBusy(false)
    input.current?.focus()
  }

  // grow the box with the text, up to four lines
  useLayoutEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`
  }, [text, open])

  const waiting = busy && msgs[msgs.length - 1]?.content === ''

  return (
    <>
      <button
        ref={fab}
        type="button"
        className={`chat-fab${open ? ' is-open' : ''}${menu ? ' is-hidden' : ''}`}
        aria-label={open ? 'إغلاق المساعد' : 'تحدّث مع مساعد الفندق'}
        aria-expanded={open}
        aria-controls="chat"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <BotFace className="chat-fab__icon chat-fab__icon--chat" />
        <svg className="chat-fab__icon chat-fab__icon--close" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 7l10 10M17 7L7 17" fill="none" stroke={BOT} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      </button>

      <section
        id="chat"
        className={`chat${open ? ' is-open' : ''}`}
        role="dialog"
        aria-label="مساعد فندق العجاج"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(e) => e.key === 'Escape' && close()}
      >
        <header className="chat__head">
          <span className="chat__avatar" aria-hidden="true">
            <BotFace />
          </span>
          <div className="chat__who">
            <p className="chat__name">مساعد العجاج الآلي</p>
          </div>
          {msgs.length > 0 && (
            <button type="button" className="chat__tool" onClick={reset}>
              محادثة جديدة
            </button>
          )}
          <button type="button" className="chat__x" onClick={close} aria-label="إغلاق المساعد">
            <span className="chat__x-line" />
            <span className="chat__x-line" />
          </button>
        </header>

        <div className="chat__list" ref={list} aria-live="polite">
          <p className="chat__msg chat__msg--bot">{WELCOME}</p>
          {msgs.length === 0 && (
            <div className="chat__chips" role="group" aria-label="أسئلة مقترحة">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="chat__chip" onClick={() => ask(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          {msgs.map((m, i) =>
            m.role === 'assistant' && m.content === '' ? null : (
              <p key={i} className={`chat__msg chat__msg--${m.role === 'user' ? 'me' : 'bot'}${m.error ? ' is-error' : ''}`}>
                {m.content}
                {m.error && i === msgs.length - 1 && (
                  <button type="button" className="chat__retry" onClick={retry}>
                    إعادة المحاولة
                  </button>
                )}
              </p>
            ),
          )}
          {waiting && (
            <p className="chat__typing" role="status" aria-label="المساعد يكتب">
              <span />
              <span />
              <span />
            </p>
          )}
        </div>

        <form className="chat__form" onSubmit={submit}>
          <label htmlFor="chat-input" className="sr-only">
            اكتب سؤالك
          </label>
          <textarea
            id="chat-input"
            ref={input}
            rows={1}
            value={text}
            maxLength={MAX_LEN}
            placeholder="اكتب سؤالك هنا"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
          />
          <button type="submit" className="chat__send" disabled={!text.trim() || busy} aria-label="إرسال">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 4L9.5 14.5M20 4l-6.5 16-4-5.5L4 10.5z" fill="none" stroke={BOT} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" transform="matrix(-1 0 0 1 24 0)" />
            </svg>
          </button>
        </form>
      </section>
    </>
  )
}

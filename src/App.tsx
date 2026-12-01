import { useEffect } from 'react'
import Header from './components/Header'
import { Hero, Marquee, Stats } from './components/Intro'
import Configurator from './components/Configurator'
import { Breakfast, CallToAction, Faq, Journey, Projects, Reviews, Services, Suites } from './components/Sections'
import { Footer, NotFound, Toasts } from './components/Booking'
import Chat from './components/Chat'
import { BookDetails, BookConfirmed, BookSuite } from './components/BookPage'
import { scrollToId, ScrollTrigger } from './lib/motion'
import { usePath } from './lib/router'
import { useUI } from './store/stay'

function Home() {
  useEffect(() => {
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 600)
    document.fonts?.ready.then(() => ScrollTrigger.refresh())
    // arriving from another page with /#section: jump there once the page has laid out
    const hash = window.location.hash.slice(1)
    let r = 0
    if (hash) r = requestAnimationFrame(() => requestAnimationFrame(() => scrollToId(hash)))
    const onHash = (e: Event) => scrollToId((e as CustomEvent<string>).detail)
    window.addEventListener('app:hash', onHash)
    return () => {
      window.clearTimeout(t)
      cancelAnimationFrame(r)
      window.removeEventListener('app:hash', onHash)
    }
  }, [])

  return (
    <>
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Marquee />
        <Stats />
        <Suites />
        <Reviews />
        <Configurator />
        <Projects />
        <Journey />
        <Breakfast />
        <Services />
        <CallToAction />
        <Faq />
      </main>
      <Footer />
    </>
  )
}

export default function App() {
  const path = usePath()

  // every page change starts at the top (home handles its own #section jumps)
  useEffect(() => {
    useUI.getState().setMenu(false)
    document.documentElement.style.overflow = ''
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: 'instant' })
    const titles: Record<string, string> = {
      '/book': 'احجز جناحك | فندق العجاج',
      '/book/details': 'بيانات الضيف | فندق العجاج',
      '/book/confirmed': 'تم تأكيد الحجز | فندق العجاج',
    }
    document.title = titles[path] ?? 'فندق العجاج | أجنحة فاخرة تصمّمها بنفسك'
  }, [path])

  let page
  if (path === '/') page = <Home />
  else if (path === '/book') page = <BookSuite />
  else if (path === '/book/details') page = <BookDetails />
  else if (path === '/book/confirmed') page = <BookConfirmed />
  else page = <NotFound />

  return (
    <>
      {page}
      <Toasts />
      <Chat />
    </>
  )
}

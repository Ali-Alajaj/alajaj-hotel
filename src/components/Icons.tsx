import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>
const base = (p: P) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...p,
})

/** Arrow pointing "forward" in RTL (towards the left). */
export const ArrowFwd = (p: P) => (
  <svg {...base(p)} className={`arrow ${p.className ?? ''}`}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
)
/** Arrow pointing "back" in RTL (towards the right). */
export const ArrowBack = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)
export const Star = (p: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <path fill="currentColor" d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 16.8 6.3 20l1.4-6.3L2.9 9.4l6.4-.7z" />
  </svg>
)
/** Five stars; a fractional value (4.9) fills the last star partly. */
export const Stars = ({ n = 5, label }: { n?: number; label?: string }) => (
  <span className="stars" role="img" aria-label={label ?? `${n} من 5 نجوم`}>
    {Array.from({ length: 5 }, (_, i) => {
      const fill = Math.max(0, Math.min(1, n - i))
      return (
        <span key={i} className="star">
          <Star className="star__bg" />
          {fill > 0 && (
            <span className="star__fill" style={{ inlineSize: `${fill * 100}%` }}>
              <Star />
            </span>
          )}
        </span>
      )
    })}
  </span>
)
/** Google "G" mark in its four colours, drawn by hand. */
export const GoogleG = (p: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <path fill="#4285F4" d="M22.6 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.94a5.08 5.08 0 0 1-2.2 3.33v2.77h3.57c2.08-1.92 3.29-4.74 3.29-8.11z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.24 1.06-3.71 1.06-2.86 0-5.29-1.93-6.15-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M5.85 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.35-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.67-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.67 2.84C6.71 7.3 9.14 5.38 12 5.38z" />
  </svg>
)
export const Phone = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 4h3.5l1.6 4-2.2 1.4a11 11 0 0 0 4.7 4.7l1.4-2.2 4 1.6V17a2 2 0 0 1-2.2 2A15 15 0 0 1 3 6.2 2 2 0 0 1 5 4z" />
  </svg>
)
export const Mail = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M4 7l8 6 8-6" />
  </svg>
)
export const Pin = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </svg>
)
export const Clock = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
)
export const Shield = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3l7 3v5.5c0 4.3-2.9 7.7-7 9.5-4.1-1.8-7-5.2-7-9.5V6z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
)
export const Award = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="9" r="5.5" />
    <path d="M9 14l-1.5 7L12 19l4.5 2L15 14" />
  </svg>
)
export const Wifi = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.5a4 4 0 0 1 6 0" />
    <circle cx="12" cy="19.5" r="0.6" fill="currentColor" />
  </svg>
)
export const Key = (p: P) => (
  <svg {...base(p)}>
    <circle cx="8" cy="12" r="4" />
    <path d="M12 12h9M18 12v3M21 12v2" />
  </svg>
)
export const Parking = (p: P) => (
  <svg {...base(p)}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3" />
  </svg>
)
export const Dumbbell = (p: P) => (
  <svg {...base(p)}>
    <path d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11" />
  </svg>
)
export const Moon = (p: P) => (
  <svg {...base(p)}>
    <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" />
  </svg>
)
/* Brand marks as filled glyphs (Instagram, X, TikTok and YouTube logo shapes). */
const brand = (p: P) => ({ viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true, ...p })
export const Instagram = (p: P) => (
  <svg {...brand(p)}>
    <path fillRule="evenodd" d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.15 1.9A3.75 3.75 0 0 0 3.9 7.65v8.7a3.75 3.75 0 0 0 3.75 3.75h8.7a3.75 3.75 0 0 0 3.75-3.75v-8.7a3.75 3.75 0 0 0-3.75-3.75h-8.7Z" />
    <path fillRule="evenodd" d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.9a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2Z" />
    <circle cx="17.35" cy="6.65" r="1.25" />
  </svg>
)
export const XLogo = (p: P) => (
  <svg {...brand(p)}>
    <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.18h1.7L7.4 4.73H5.58l11.09 14.45Z" />
  </svg>
)
export const YouTube = (p: P) => (
  <svg {...brand(p)}>
    <path fillRule="evenodd" d="M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.82.42a2.5 2.5 0 0 0-1.76 1.77C2 8.75 2 12 2 12s0 3.25.42 4.81a2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81ZM10 15V9l5.2 3L10 15Z" />
  </svg>
)
export const TikTok = (p: P) => (
  <svg {...brand(p)}>
    <path d="M16.6 2h-3.3v13.3a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.1a6.2 6.2 0 1 0 5.3 6.2V8.6a7.9 7.9 0 0 0 4.6 1.5V6.8a4.6 4.6 0 0 1-4.6-4.6Z" />
  </svg>
)
export const Close = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)
export const Plus = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)
export const Search = (p: P) => (
  <svg {...base(p)}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </svg>
)
export const Edit = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4" />
  </svg>
)
export const Minus = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 12h14" />
  </svg>
)
export const Check = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)
export const Menu = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 8h16M4 16h16" />
  </svg>
)
export const Chevron = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 9l6 6 6-6" />
  </svg>
)
export const Drag = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18" />
  </svg>
)

/* ---------- option icons for the interview ---------- */
export const IcBed = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 18v-6.5A1.5 1.5 0 0 1 4.5 10h15a1.5 1.5 0 0 1 1.5 1.5V18M3 15h18M5 10V7a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M8 10V8.5h3V10M13 10V8.5h3V10M3 18v1.5M21 18v1.5" />
  </svg>
)
export const IcBath = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V5.5A1.5 1.5 0 0 1 8.7 4.6M7 19l-1 2M17 19l1 2" />
  </svg>
)
export const IcNone = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8" />
    <path d="M6.5 17.5l11-11" />
  </svg>
)
export const IcSofa = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v4H3zM5 17v2M19 17v2" />
  </svg>
)
export const IcMajlis = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 19h18M4 19v-4h16v4M4 15v-4a1 1 0 0 1 1-1h1M20 15v-4a1 1 0 0 0-1-1h-1M10 13.5h4M12 6l1.5 1.5L12 9l-1.5-1.5z" />
  </svg>
)
export const IcCity = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 20h18M5 20V9h5v11M10 20V4h6v16M16 20v-8h3v8M7 12h1M7 15h1M12.5 7h1M12.5 10h1M12.5 13h1" />
  </svg>
)
export const IcSea = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 15c2 0 2-1.5 4.5-1.5S9.5 15 12 15s2-1.5 4.5-1.5S18.5 15 21 15M3 19c2 0 2-1.5 4.5-1.5S9.5 19 12 19s2-1.5 4.5-1.5S18.5 19 21 19" />
    <circle cx="12" cy="8" r="3" />
  </svg>
)
export const IcDesert = (p: P) => (
  <svg {...base(p)}>
    <path d="M2 18c3-4 6-5.5 9-5.5 4 0 7 3 11 5.5M7 18c2-2 4-2.8 6-2.8" />
    <circle cx="17" cy="7" r="2.5" />
  </svg>
)
export const IcGarden = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 21v-8M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zM12 11c0-3 2-6 5-6 0 3-2 6-5 6zM4 21h16" />
  </svg>
)
export const IcBalcony = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 12h16M5 12v8M9 12v8M15 12v8M19 12v8M3 20h18M8 12V5h8v7" />
  </svg>
)
export const IcPool = (p: P) => (
  <svg {...base(p)}>
    <path d="M7 15V5a2 2 0 0 1 4 0M13 15V5a2 2 0 0 1 4 0M7 9h6M7 12h6M3 18c2 0 2-1.4 4.5-1.4S9.5 18 12 18s2-1.4 4.5-1.4S18.5 18 21 18" />
  </svg>
)
export const IcKitchen = (p: P) => (
  <svg {...base(p)}>
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <path d="M4 10h16M8 6.5h.01M11 6.5h.01M9 14v3" />
  </svg>
)
export const IcDesk = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 10h18M5 10v10M19 10v10M14 10v5h5M7 10V5h6v5" />
  </svg>
)
export const IcJacuzzi = (p: P) => (
  <svg {...base(p)}>
    <ellipse cx="12" cy="15" rx="9" ry="4" />
    <path d="M9 9c0-1 1-1.5 1-2.5S9 5 9 4M13 9c0-1 1-1.5 1-2.5S13 5 13 4M8 15h.01M12 16h.01M16 15h.01" />
  </svg>
)
export const IcPrayer = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 21V9a6 6 0 0 1 12 0v12zM9 21v-7a3 3 0 0 1 6 0v7M4 21h16" />
  </svg>
)
export const IcGuests = (p: P) => (
  <svg {...base(p)}>
    <circle cx="9" cy="8" r="3" />
    <path d="M3 20a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.5M18 14.5a6 6 0 0 1 3 5.5" />
  </svg>
)
export const IcCalendar = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
)

/* ---------- service icons ---------- */
export const IcSpa = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 20c-4.5 0-8-3-8-7 2.5 0 5 1 8 4 3-3 5.5-4 8-4 0 4-3.5 7-8 7zM12 17c-2-2.5-2.5-5-1-9 1 1 2.5 2.5 3 4.5" />
  </svg>
)
export const IcCar = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 16v-4l2-5h12l2 5v4zM4 16v2M20 16v2M4 12h16M7.5 14h.01M16.5 14h.01" />
  </svg>
)
export const IcBell = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4" />
  </svg>
)
export const IcKids = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="6" r="2.5" />
    <path d="M7 11l5 1.5 5-1.5M12 12.5V16M9 21l3-5 3 5" />
  </svg>
)
export const IcCoffee = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 4l1.5 2M14 4l-1.5 2M6 9h10l-1 8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM16 10.5h1.5a2 2 0 0 1 0 4H15.6" />
  </svg>
)

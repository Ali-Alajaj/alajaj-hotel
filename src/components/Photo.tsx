import type { CSSProperties } from 'react'
import { imageUrl } from '../lib/images'

interface Props {
  name: string
  alt: string
  ratio?: string
  tone?: 'warm' | 'cool' | 'dusk' | 'green'
  className?: string
  style?: CSSProperties
  eager?: boolean
  imgClassName?: string
}

/** A photograph from public/images, or a gradient placeholder with the same aspect ratio. */
export default function Photo({ name, alt, ratio, tone = 'warm', className = '', style, eager, imgClassName }: Props) {
  const src = imageUrl(name)
  return (
    <div className={`photo ${className}`} style={{ aspectRatio: ratio, ...style }} data-image={name}>
      {src ? (
        <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className={imgClassName} />
      ) : (
        <div className={`ph ${imgClassName ?? ''}`} data-tone={tone} role="img" aria-label={alt} />
      )}
    </div>
  )
}

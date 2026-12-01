import files from 'virtual:image-manifest'

const set = new Set(files)
/** Returns the public URL of images/<name>.<ext> if the file exists, else null. */
export function imageUrl(name: string): string | null {
  for (const ext of ['webp', 'avif', 'jpg', 'jpeg', 'png']) {
    if (set.has(`${name}.${ext}`)) return `/images/${name}.${ext}`
  }
  return null
}

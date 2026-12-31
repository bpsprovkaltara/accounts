import kinara from '@/assets/logo-kinara.webp'
import menara from '@/assets/logo-menara.webp'
import sigura from '@/assets/logo-sigura.webp'
import suaraku from '@/assets/logo-suaraku.webp'

/** By client ID. A logo chosen on the page Aplikasi comes first. */
const OURS: Partial<Record<string, string>> = { kinara, menara, sigura, suaraku }
export const logoOf = (id: string, chosen: string | null) => chosen ?? OURS[id]

const SIZE = 192

/** Any picture the browser can open, an SVG too, as a small square picture in base64. Rejects for another file. */
export async function readLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const picture = new Image()
    await new Promise((done, failed) => {
      picture.onload = done
      picture.onerror = failed
      picture.src = url
    })
    // An SVG may have no size of its own.
    const width = picture.naturalWidth || SIZE
    const height = picture.naturalHeight || SIZE
    const scale = SIZE / Math.max(width, height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    canvas.getContext('2d')!.drawImage(picture, (SIZE - width * scale) / 2, (SIZE - height * scale) / 2, width * scale, height * scale)
    // Safari cannot write WebP and gives a PNG.
    return canvas.toDataURL('image/webp', 0.9).split(',')[1]!
  } finally {
    URL.revokeObjectURL(url)
  }
}

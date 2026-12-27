import { APP_CONFIG } from '../config/env'
import type { ValidationResult } from '../types/scene'

/**
 * Ruxsat etilgan xavfsiz rasm turlari.
 * SVG va HTML kabi skript saqlashi mumkin bo'lgan formatlar QAT'IYAN bloklanadi!
 */
export const ALLOWED_IMAGE_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
])

const ALLOWED_EXTENSIONS = new Set<string>(['.jpg', '.jpeg', '.png', '.webp'])

export interface SanitizedImagePayload {
  readonly objectUrl: string
  readonly width: number
  readonly height: number
  readonly aspectRatio: number
  readonly displayName: string
  readonly exifStripped: boolean
}

/**
 * Fayl nomini xavfsiz ko'rsatish uchun tozalash (XSS va control belgilariga qarshi).
 */
export function sanitizeDisplayName(rawName: string): string {
  const withoutExtension = rawName.replace(/\.[^./\\]+$/, '')
  const cleaned = withoutExtension
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48)
  return cleaned || 'Yuklangan surat'
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.')
  return idx >= 0 ? name.slice(idx).toLowerCase() : ''
}

/**
 * Magic bytes (fayl imzosi) orqali haqiqiy rasm ekanligini tekshirish.
 * Bu soxta kengaytmali zararli fayllarni (masalan, .exe -> .jpg) to'sadi.
 */
async function matchesImageMagicBytes(file: File): Promise<boolean> {
  const headerBuffer = await file.slice(0, 12).arrayBuffer()
  const bytes = new Uint8Array(headerBuffer)
  if (bytes.length < 12) return false

  // JPEG: FF D8 FF
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a

  // WebP: RIFF....WEBP
  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50

  return isJpeg || isPng || isWebp
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi. Fayl shikastlangan bo'lishi mumkin."))
    img.src = src
  })
}

/**
 * Rasmni xavfsiz tekshirish, o'lchamini me'yoriga keltirish va EXIF/GPS metama'lumotlarini
 * Canvas qayta kodlash orqali butunlay tozalash.
 */
export async function validateAndSanitizeImage(
  file: File,
): Promise<ValidationResult<SanitizedImagePayload>> {
  if (!file || file.size === 0) {
    return { ok: false, error: "Tanlangan fayl bo'sh." }
  }

  if (file.size > APP_CONFIG.maxImageSizeBytes) {
    return {
      ok: false,
      error: `Rasm hajmi juda katta. Maksimal ruxsat etilgan hajm: ${APP_CONFIG.maxImageSizeMb} MB.`,
    }
  }

  const ext = getFileExtension(file.name)
  const mimeValid = file.type ? ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase()) : true
  if (!mimeValid || !ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: 'Faqat haqiqiy JPG, PNG yoki WebP formatidagi rasmlar qabul qilinadi.',
    }
  }

  const validSignature = await matchesImageMagicBytes(file)
  if (!validSignature) {
    return {
      ok: false,
      error: "Fayl tarkibi haqiqiy rasmga o'xshamayapti. Xavfsizlik uchun rad etildi.",
    }
  }

  const rawObjectUrl = URL.createObjectURL(file)
  let image: HTMLImageElement
  try {
    image = await loadHtmlImage(rawObjectUrl)
  } catch (err) {
    URL.revokeObjectURL(rawObjectUrl)
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Rasmni ochishda xatolik yuz berdi.",
    }
  }

  const naturalWidth = image.naturalWidth
  const naturalHeight = image.naturalHeight

  if (naturalWidth < 64 || naturalHeight < 64) {
    URL.revokeObjectURL(rawObjectUrl)
    return {
      ok: false,
      error: "Rasm o'lchami juda kichik. Iltimos, tiniqroq surat tanlang (kamida 64×64).",
    }
  }

  const maxDim = APP_CONFIG.maxImageDimension
  const needsDownscale = naturalWidth > maxDim || naturalHeight > maxDim
  const shouldReencode = APP_CONFIG.stripExifMetadata || needsDownscale

  if (!shouldReencode) {
    return {
      ok: true,
      data: {
        objectUrl: rawObjectUrl,
        width: naturalWidth,
        height: naturalHeight,
        aspectRatio: naturalWidth / naturalHeight,
        displayName: sanitizeDisplayName(file.name),
        exifStripped: false,
      },
    }
  }

  const scale = needsDownscale ? maxDim / Math.max(naturalWidth, naturalHeight) : 1
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale))
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale))

  try {
    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) {
      throw new Error('Canvas 2D konteksti mavjud emas.')
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, targetWidth, targetHeight)

    const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    const quality = outputMime === 'image/jpeg' ? 0.94 : undefined

    const cleanBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), outputMime, quality),
    )

    URL.revokeObjectURL(rawObjectUrl)

    if (!cleanBlob) {
      return { ok: false, error: "Rasmni xavfsiz qayta ishlashda xatolik yuz berdi." }
    }

    const cleanObjectUrl = URL.createObjectURL(cleanBlob)
    return {
      ok: true,
      data: {
        objectUrl: cleanObjectUrl,
        width: targetWidth,
        height: targetHeight,
        aspectRatio: targetWidth / targetHeight,
        displayName: sanitizeDisplayName(file.name),
        exifStripped: true,
      },
    }
  } catch {
    URL.revokeObjectURL(rawObjectUrl)
    return { ok: false, error: "Rasmni brauzer xotirasida tayyorlab bo'lmadi." }
  }
}

/**
 * URL xavfsizligini tekshirish (faqat lokal nisbiy yo'l yoki blob: URL).
 */
export function isSafeImageSrc(src: string): boolean {
  if (src.startsWith('blob:') || src.startsWith('/')) return true
  try {
    const parsed = new URL(src, window.location.origin)
    return parsed.origin === window.location.origin && (parsed.protocol === 'https:' || parsed.protocol === 'http:')
  } catch {
    return false
  }
}

export function safeRevokeObjectUrl(url: string | null | undefined, isObjectUrl: boolean): void {
  if (url && isObjectUrl && url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(url)
    } catch {
      // E'tiborsiz qoldirish
    }
  }
}

/**
 * Ixtiyoriy haqiqiy 3D inson modeli (.glb) faylini magic-bytes orqali xavfsiz tekshirish.
 * Haqiqiy binary GLB sarlavhasi "glTF" (0x67 0x6C 0x54 0x46) bilan boshlanadi.
 */
export async function validateGlbModelFile(
  file: File,
): Promise<ValidationResult<{ readonly objectUrl: string; readonly displayName: string }>> {
  const maxBytes = 25 * 1024 * 1024
  if (!file || file.size === 0) {
    return { ok: false, error: "Tanlangan 3D model fayli bo'sh." }
  }
  if (file.size > maxBytes) {
    return { ok: false, error: '3D model hajmi juda katta (maksimal 25 MB).' }
  }
  if (!file.name.toLowerCase().endsWith('.glb')) {
    return { ok: false, error: 'Faqat .glb formatidagi haqiqiy 3D model qabul qilinadi.' }
  }
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  const isGlb = head[0] === 0x67 && head[1] === 0x6c && head[2] === 0x54 && head[3] === 0x46
  if (!isGlb) {
    return { ok: false, error: "Fayl haqiqiy binary GLB 3D modeliga o'xshamayapti." }
  }
  return {
    ok: true,
    data: {
      objectUrl: URL.createObjectURL(file),
      displayName: sanitizeDisplayName(file.name),
    },
  }
}

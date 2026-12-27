/**
 * Muhit o'zgaruvchilarini runtime paytida xavfsiz tekshirish va normallashtirish.
 * Noto'g'ri yoki xavfli URL / qiymatlar e'tiborsiz qoldiriladi.
 */

export interface AppConfig {
  readonly appName: string
  readonly maxImageSizeBytes: number
  readonly maxImageSizeMb: number
  readonly maxImageDimension: number
  readonly depthApiEndpoint: string | null
  readonly splatApiEndpoint: string | null
  readonly apiTimeoutMs: number
  readonly stripExifMetadata: boolean
}

function parseBoundedNumber(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw) return fallback
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

function parseSafeBoolean(raw: string | undefined, fallback: boolean): boolean {
  if (!raw) return fallback
  const normalized = raw.trim().toLowerCase()
  if (normalized === 'true' || normalized === '1') return true
  if (normalized === 'false' || normalized === '0') return false
  return fallback
}

/**
 * Tashqi API manzili faqat HTTPS (yoki lokal dev uchun localhost HTTP) bo'lishi shart.
 * javascript:, data:, file:, ftp: kabi xavfli sxemalar qat'iyan rad etiladi.
 */
function parseSafeEndpoint(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null
  try {
    const parsed = new URL(raw.trim())
    const isHttps = parsed.protocol === 'https:'
    const isLocalHttp =
      import.meta.env.DEV &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')

    if (!isHttps && !isLocalHttp) {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

const maxImageSizeMb = parseBoundedNumber(import.meta.env.VITE_MAX_IMAGE_SIZE_MB, 20, 2, 50)

export const APP_CONFIG: AppConfig = Object.freeze({
  appName: (import.meta.env.VITE_APP_NAME ?? 'Uyga qaytish').trim().slice(0, 64) || 'Uyga qaytish',
  maxImageSizeMb,
  maxImageSizeBytes: Math.round(maxImageSizeMb * 1024 * 1024),
  maxImageDimension: Math.round(
    parseBoundedNumber(import.meta.env.VITE_MAX_IMAGE_DIMENSION, 4096, 1024, 8192),
  ),
  depthApiEndpoint: parseSafeEndpoint(import.meta.env.VITE_DEPTH_API_ENDPOINT),
  splatApiEndpoint: parseSafeEndpoint(import.meta.env.VITE_SPLAT_API_ENDPOINT),
  apiTimeoutMs: Math.round(
    parseBoundedNumber(import.meta.env.VITE_API_TIMEOUT_MS, 15000, 3000, 60000),
  ),
  stripExifMetadata: parseSafeBoolean(import.meta.env.VITE_STRIP_EXIF_METADATA, true),
})

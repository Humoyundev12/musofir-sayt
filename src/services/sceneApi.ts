import { APP_CONFIG } from '../config/env'
import { ALLOWED_IMAGE_MIME_TYPES } from '../utils/security'

export interface RemoteDepthResult {
  readonly depthObjectUrl: string
  readonly provider: 'remote-api'
}

export interface SplatJobStatus {
  readonly supported: boolean
  readonly message: string
}

/**
 * Kelajakda AI Depth Map (masalan, Depth Anything V2 / MiDaS) backend serveriga
 * xavfsiz ulanish uchun tayyor adapter.
 *
 * Muhim:
 * - API kalitlar frontendda SAQLANMAYDI. Autentifikatsiya backend/proxy orqali bajariladi.
 * - `VITE_DEPTH_API_ENDPOINT` bo'sh bo'lsa, hech qanday tarmoq so'rovi yuborilmaydi
 *   va ilova 100% lokal (qurilma ichidagi) chuqurlik algoritmidan foydalanadi.
 */
export async function requestRemoteDepthMap(
  imageFile: File,
  externalSignal?: AbortSignal,
): Promise<RemoteDepthResult | null> {
  const endpoint = APP_CONFIG.depthApiEndpoint
  if (!endpoint) return null

  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), APP_CONFIG.apiTimeoutMs)

  const handleAbort = () => controller.abort()
  externalSignal?.addEventListener('abort', handleAbort, { once: true })

  try {
    const formData = new FormData()
    formData.append('image', imageFile, 'photo')

    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
      credentials: 'omit',
      mode: 'cors',
      headers: {
        Accept: 'image/png, image/webp, image/jpeg',
      },
    })

    if (!response.ok) {
      return null
    }

    const contentType = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    if (!ALLOWED_IMAGE_MIME_TYPES.has(contentType)) {
      return null
    }

    const blob = await response.blob()
    if (blob.size === 0 || blob.size > APP_CONFIG.maxImageSizeBytes) {
      return null
    }

    return {
      depthObjectUrl: URL.createObjectURL(blob),
      provider: 'remote-api',
    }
  } catch {
    // Tarmoq yoki timeout xatosi bo'lsa, jimlik bilan lokal rejimga qaytadi
    return null
  } finally {
    window.clearTimeout(timeoutId)
    externalSignal?.removeEventListener('abort', handleAbort)
  }
}

/**
 * Kelajakda 3D Gaussian Splatting (masalan, .splat / .ply) API ulash uchun tayyor tekshiruv.
 */
export function getGaussianSplatStatus(): SplatJobStatus {
  if (!APP_CONFIG.splatApiEndpoint) {
    return {
      supported: false,
      message:
        "3D Gaussian Splatting serveri hali ulanmagan (.env dagi VITE_SPLAT_API_ENDPOINT bo'sh). Hozirda surat 100% qurilmangizda WebGL/GLSL fotorealistik rejimda ishlamoqda.",
    }
  }
  return {
    supported: true,
    message: '3D Gaussian Splatting API ulandi va foydalanishga tayyor.',
  }
}

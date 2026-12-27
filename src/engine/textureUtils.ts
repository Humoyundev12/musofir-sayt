import * as THREE from 'three'
import type { ViewMode } from '../types/scene'

/**
 * Rasm nisbatiga qarab eng mos rejimni tavsiya qiladi:
 * ~2:1 (1.88..2.12) nisbatli suratlar odatda 360° equirectangular panorama bo'ladi.
 */
export function detectRecommendedViewMode(width: number, height: number): ViewMode {
  if (height <= 0) return 'depth-parallax'
  const ratio = width / height
  if (ratio >= 1.88 && ratio <= 2.12) {
    return 'panorama-360'
  }
  return 'depth-parallax'
}

export function configurePhotoTexture(
  texture: THREE.Texture,
  maxAnisotropy: number,
  isColor = true,
): THREE.Texture {
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = Math.max(1, Math.min(16, maxAnisotropy))
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.needsUpdate = true
  return texture
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("Rasmni yuklab bo'lmadi."))
    img.src = src
  })
}

export function disposeTextureSafe(texture: THREE.Texture | null | undefined): void {
  if (texture) {
    try {
      texture.dispose()
    } catch {
      // E'tiborsiz qoldirish
    }
  }
}

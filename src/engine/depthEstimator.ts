/**
 * Yaxshilangan, qirralarga sezgir (edge-aware) Fotorealistik Chuqurlik Xaritasi.
 *
 * Oldingi versiyaga nisbatan farqi:
 * - Keskinroq, lekin silliq 3D ajralish (ustun, daraxt, bino, yo'l, ufq va osmon aniq farqlanadi).
 * - Haddan tashqari xiralashtirish olib tashlangan — yurish paytida haqiqiy fazo hissi beradi.
 * - Konvensiya: Oq (1.0) = kameraga yaqin, Qora (0.0) = uzoq (osmon / ufq).
 */

const DEPTH_MAX_DIM = 448

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value
}

function fastBoxBlur(
  src: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number,
): void {
  const temp = new Float32Array(width * height)

  for (let y = 0; y < height; y++) {
    const row = y * width
    let sum = 0
    let count = 0
    for (let x = 0; x <= radius && x < width; x++) {
      sum += src[row + x]
      count++
    }
    for (let x = 0; x < width; x++) {
      temp[row + x] = sum / count
      const left = x - radius
      const right = x + radius + 1
      if (left >= 0) {
        sum -= src[row + left]
        count--
      }
      if (right < width) {
        sum += src[row + right]
        count++
      }
    }
  }

  for (let x = 0; x < width; x++) {
    let sum = 0
    let count = 0
    for (let y = 0; y <= radius && y < height; y++) {
      sum += temp[y * width + x]
      count++
    }
    for (let y = 0; y < height; y++) {
      dst[y * width + x] = sum / count
      const top = y - radius
      const bottom = y + radius + 1
      if (top >= 0) {
        sum -= temp[top * width + x]
        count--
      }
      if (bottom < height) {
        sum += temp[bottom * width + x]
        count++
      }
    }
  }
}

export function estimateDepthCanvasFromImage(
  image: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  naturalWidth: number,
  naturalHeight: number,
): HTMLCanvasElement {
  const scale = Math.min(1, DEPTH_MAX_DIM / Math.max(naturalWidth, naturalHeight))
  const width = Math.max(64, Math.round(naturalWidth * scale))
  const height = Math.max(64, Math.round(naturalHeight * scale))

  const workCanvas = document.createElement('canvas')
  workCanvas.width = width
  workCanvas.height = height
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return workCanvas

  ctx.drawImage(image, 0, 0, width, height)
  const imgData = ctx.getImageData(0, 0, width, height)
  const pixels = imgData.data
  const total = width * height

  const lum = new Float32Array(total)
  const skyProb = new Float32Array(total)

  for (let i = 0; i < total; i++) {
    const p = i * 4
    const r = pixels[p] / 255
    const g = pixels[p + 1] / 255
    const b = pixels[p + 2] / 255
    const yLum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    lum[i] = yLum

    const maxC = Math.max(r, g, b)
    const minC = Math.min(r, g, b)
    const sat = maxC > 0.001 ? (maxC - minC) / maxC : 0
    // Osmon/uzoq havo aniqlash (yorqin ko'k yoki och bulutli tepa hudud)
    const isBrightBlue = b >= r * 0.94 && yLum > 0.48
    const isHazyWhite = yLum > 0.78 && sat < 0.16
    skyProb[i] = isBrightBlue ? clamp01((b - r * 0.82) * 2.4 + sat * 0.35) : isHazyWhite ? 0.65 : 0
  }

  const raw = new Float32Array(total)
  const detailMap = new Float32Array(total)

  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1) // 0 = tepa, 1 = past
    // Zamin: ko'z sathidan pastda tez yaqinlashadi
    const groundPrior = ny > 0.46 ? Math.pow((ny - 0.46) / 0.54, 1.15) * 0.98 : 0
    // Ko'cha / xona chuqurligi: ufq markazida chuqur, yon devor/binolar yaqin
    const horizonBell = Math.exp(-Math.pow((ny - 0.44) / 0.2, 2))

    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1)
      const cx = (nx - 0.5) * 2.0
      const idx = y * width + x

      const sideWalls = Math.pow(Math.abs(cx), 1.45) * (0.48 + (1.0 - Math.abs(ny - 0.5)) * 0.22)
      const skyMask = ny < 0.58 ? Math.pow(1.0 - ny / 0.58, 0.85) * skyProb[idx] : 0

      // Tepa qismdagi soyali daraxt / shiypon / bino qirralarini oldinda ushlash
      const overhang = ny < 0.4 ? (1.0 - lum[idx]) * (1.0 - skyMask) * 0.48 : 0

      // Ko'p masshtabli aniqlik (keskin detallar yaqinroq obyekt)
      let detail = 0
      if (x > 2 && x < width - 3 && y > 2 && y < height - 3) {
        const g1 =
          Math.abs(lum[idx + 1] - lum[idx - 1]) + Math.abs(lum[idx + width] - lum[idx - width])
        const g2 =
          Math.abs(lum[idx + 3] - lum[idx - 3]) +
          Math.abs(lum[idx + width * 3] - lum[idx - width * 3])
        detail = clamp01(g1 * 1.8 + g2 * 1.1)
      }
      detailMap[idx] = detail

      // Markaziy "yo'lak" (tunnel) chuqurligi: ufq tomon ketadigan yo'llarda ajoyib parallax
      const centerDepthCut = Math.exp(-Math.pow(cx / 0.48, 2)) * horizonBell * 0.34

      raw[idx] = clamp01(
        0.16 +
          groundPrior * 0.72 +
          sideWalls * 0.44 +
          overhang -
          centerDepthCut -
          skyMask * 0.55,
      )
    }
  }

  // O'rtacha silliqlash (eskidek loyqa bo'lmaydi, lekin qirralarda yirtilish ham bo'lmaydi)
  const blurBase = new Float32Array(total)
  const blurMid = new Float32Array(total)
  const blurDetail = new Float32Array(total)

  fastBoxBlur(raw, blurBase, width, height, 4)
  fastBoxBlur(blurBase, blurMid, width, height, 6)
  fastBoxBlur(detailMap, blurDetail, width, height, 3)

  // Asosiy perspektivga mahalliy detal relyefini qayta qo'shish
  const combined = new Float32Array(total)
  for (let i = 0; i < total; i++) {
    const isSky = i / total < 0.56 ? skyProb[i] : 0
    combined[i] = clamp01(blurMid[i] + blurDetail[i] * 0.24 * (1.0 - isSky))
  }

  // Yumshoq normallashtirish (2%..98%)
  const step = Math.max(1, Math.floor(total / 4096))
  const samples: number[] = []
  for (let i = 0; i < total; i += step) {
    samples.push(combined[i])
  }
  samples.sort((a, b) => a - b)
  const pLow = samples[Math.floor(samples.length * 0.02)] ?? 0
  const pHigh = samples[Math.floor(samples.length * 0.98)] ?? 1
  const span = Math.max(0.18, pHigh - pLow)

  const out = imgData.data
  for (let i = 0; i < total; i++) {
    const n = clamp01((combined[i] - pLow) / span)
    const curved = Math.pow(n, 0.92)
    const v = Math.round(curved * 255)
    const p = i * 4
    out[p] = v
    out[p + 1] = v
    out[p + 2] = v
    out[p + 3] = 255
  }

  ctx.putImageData(imgData, 0, 0)
  return workCanvas
}

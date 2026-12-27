/**
 * Qurilmaning o'zida ishlovchi, tezkor va silliq Fotorealistik Chuqurlik Xaritasi (Depth Map)
 * yaratish moduli.
 *
 * Maqsad: Oddiy 2D suratni buzib yubormasdan (warping/tearing artifactsiz),
 * tabiiy istiqbol (perspective) va mahalliy tekstura aniqligiga asoslangan
 * sokin, ishonchli chuqurlik xaritasi yaratish.
 *
 * Konvensiya: Oq (1.0) = kameraga yaqin, Qora (0.0) = uzoq (osmon / ufq).
 */

const DEPTH_MAX_DIM = 384

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value
}

function boxBlurPass(
  src: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number,
): void {
  const temp = new Float32Array(width * height)

  // Gorizontal o'tish
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width
    let sum = 0
    let count = 0
    for (let x = 0; x <= radius && x < width; x++) {
      sum += src[rowOffset + x]
      count++
    }
    for (let x = 0; x < width; x++) {
      temp[rowOffset + x] = sum / count
      const leftIdx = x - radius
      const rightIdx = x + radius + 1
      if (leftIdx >= 0) {
        sum -= src[rowOffset + leftIdx]
        count--
      }
      if (rightIdx < width) {
        sum += src[rowOffset + rightIdx]
        count++
      }
    }
  }

  // Vertikal o'tish
  for (let x = 0; x < width; x++) {
    let sum = 0
    let count = 0
    for (let y = 0; y <= radius && y < height; y++) {
      sum += temp[y * width + x]
      count++
    }
    for (let y = 0; y < height; y++) {
      dst[y * width + x] = sum / count
      const topIdx = y - radius
      const bottomIdx = y + radius + 1
      if (topIdx >= 0) {
        sum -= temp[topIdx * width + x]
        count--
      }
      if (bottomIdx < height) {
        sum += temp[bottomIdx * width + x]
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
  if (!ctx) {
    return workCanvas
  }

  ctx.drawImage(image, 0, 0, width, height)
  const imgData = ctx.getImageData(0, 0, width, height)
  const pixels = imgData.data

  const total = width * height
  const luminance = new Float32Array(total)
  const blueDominance = new Float32Array(total)

  for (let i = 0; i < total; i++) {
    const p = i * 4
    const r = pixels[p] / 255
    const g = pixels[p + 1] / 255
    const b = pixels[p + 2] / 255
    luminance[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b
    // Osmon hududlarini nozik ajratish (yorqin va ko'kish-och qism)
    const maxRgb = Math.max(r, g, b)
    const minRgb = Math.min(r, g, b)
    const saturation = maxRgb > 0.001 ? (maxRgb - minRgb) / maxRgb : 0
    blueDominance[i] =
      b >= r * 0.96 && luminance[i] > 0.52 ? clamp01((b - r * 0.85) * 2.2 + saturation * 0.4) : 0
  }

  const rawDepth = new Float32Array(total)

  // Perspektiv va mahalliy tekstura energiyasini birlashtirish
  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1) // 0 = tepa, 1 = past
    // Zamin/hovli sathi (pastda) yaqin, ufq (0.45 atrofida) chuqur, tepa biroz yaqinroq (daraxt/ayvon)
    const groundPrior = Math.pow(ny, 1.35) * 0.92
    const horizonDepth = 1.0 - Math.exp(-Math.pow((ny - 0.42) / 0.22, 2)) * 0.22

    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1)
      const cx = (nx - 0.5) * 2.0 // -1..1
      const idx = y * width + x

      // Yon devorlar va daraxtlar perspektivi (chetlari markazdan yaqinroq)
      const corridorPrior = Math.pow(Math.abs(cx), 1.6) * (0.28 + (1.0 - Math.abs(ny - 0.48)) * 0.14)

      // Mahalliy kontrast (o'tkir detallar odatda kameraga yaqinroq)
      let localDetail = 0
      if (x > 1 && x < width - 2 && y > 1 && y < height - 2) {
        const dx = Math.abs(luminance[idx + 1] - luminance[idx - 1])
        const dy = Math.abs(luminance[idx + width] - luminance[idx - width])
        const dx2 = Math.abs(luminance[idx + 2] - luminance[idx - 2])
        const dy2 = Math.abs(luminance[idx + width * 2] - luminance[idx - width * 2])
        localDetail = clamp01((dx + dy + 0.5 * (dx2 + dy2)) * 1.45)
      }

      // Osmonni uzoq fonga surish (faqat yuqori 60% da)
      const skyMask = ny < 0.62 ? (1.0 - ny / 0.62) * blueDominance[idx] : 0

      // Tepa qismdagi yorqin qismni uzoqlashtirish, lekin soyali daraxt shoxlarini yaqinda qoldirish
      const canopyLift = ny < 0.36 ? (1.0 - luminance[idx]) * (1.0 - skyMask) * 0.24 : 0

      const combined =
        groundPrior * 0.64 +
        corridorPrior * 0.38 +
        canopyLift +
        localDetail * 0.14 +
        (horizonDepth - 0.78) * 0.22 -
        skyMask * 0.42

      rawDepth[idx] = clamp01(combined)
    }
  }

  // Ko'p bosqichli silliqlash (keskin sinish va multfilm effektisiz tabiiy relyef)
  const blurA = new Float32Array(total)
  const blurB = new Float32Array(total)
  boxBlurPass(rawDepth, blurA, width, height, 6)
  boxBlurPass(blurA, blurB, width, height, 10)
  boxBlurPass(blurB, blurA, width, height, 14)

  // Dinamik diapazonni yumshoq normallashtirish (min/max 2%..98% kesish)
  const sampleStep = Math.max(1, Math.floor(total / 4096))
  const samples: number[] = []
  for (let i = 0; i < total; i += sampleStep) {
    samples.push(blurA[i])
  }
  samples.sort((a, b) => a - b)
  const pLow = samples[Math.floor(samples.length * 0.03)] ?? 0
  const pHigh = samples[Math.floor(samples.length * 0.97)] ?? 1
  const span = Math.max(0.15, pHigh - pLow)

  const out = imgData.data
  for (let i = 0; i < total; i++) {
    const normalized = clamp01((blurA[i] - pLow) / span)
    // Yumshoq S-egri chiziq — markaziy chuqurlikni tabiiy saqlash
    const smooth = normalized * normalized * (3 - 2 * normalized)
    const byteVal = Math.round(smooth * 255)
    const p = i * 4
    out[p] = byteVal
    out[p + 1] = byteVal
    out[p + 2] = byteVal
    out[p + 3] = 255
  }

  ctx.putImageData(imgData, 0, 0)
  return workCanvas
}

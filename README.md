# Uyga qaytish — Fotorealistik 3D Virtual Sayohat

Musofirlar va katta yoshdagi foydalanuvchilar uchun mo‘ljallangan, haqiqiy suratlarni multfilmga o‘xshatmasdan **fotorealistik 3D muhitga** aylantiruvchi sokin virtual sayohat platformasi.

## Asosiy imkoniyatlar

- **Fotorealistik 3D chuqurlik (WebGL / GLSL Shader):** Oddiy suratni rang va tiniqligini buzmasdan, Parallax Occlusion ray-stepping orqali tabiiy chuqurlikka aylantiradi.
- **360° Equirectangular Panorama:** `2:1` nisbatdagi panorama suratlarni avtomatik aniqlab, to‘liq 360° sfera ko‘rinishida ochadi.
- **Sokin, qulay boshqaruv:**
  - Kompyuterda: `WASD` / `Strelkalar` bilan yurish, sichqoncha bilan sudrab qarash, g‘ildirak bilan yengil yaqinlashish.
  - Telefonda: barmoq bilan surib qarash va ekrandagi yirik yurish tugmalari.
- **Sokin fon musiqasi:** Tashqi MP3 fayllarsiz, Web Audio API yordamida yaratilgan mayin shabada va iliq fon ohangi (yoqish/o‘chirish tugmasi bilan).
- **To‘liq ekran (Fullscreen)** va **Katta yoshdagi foydalanuvchilarga mos minimalist qorong‘u glassmorphism interfeys**.
- **Kelajakka tayyor API arxitekturasi:** `src/services/sceneApi.ts` orqali keyinchalik AI Depth Map (masalan, Depth Anything V2) va 3D Gaussian Splatting serverlarini ulash oson.

## Xavfsizlik va maxfiylik choralari

- **100% lokal ishlov:** Standart holatda suratlaringiz hech qanday serverga yuborilmaydi.
- **Magic-bytes tekshiruvi:** Fayl kengaytmasi emas, haqiqiy binar imzosi tekshiriladi (`JPG`, `PNG`, `WebP`). `SVG` va zararli formatlar bloklanadi.
- **EXIF / GPS tozalash:** Yuklangan suratlar Canvas orqali qayta kodlanib, joylashuv va kamera metama’lumotlari avtomatik o‘chiriladi (`VITE_STRIP_EXIF_METADATA=true`).
- **Hajm va o‘lcham chegaralari:** `.env` orqali boshqariladi (`VITE_MAX_IMAGE_SIZE_MB`, `VITE_MAX_IMAGE_DIMENSION`).
- **CSP va HTTP xavfsizlik sarlavhalari:** `index.html` va `vite.config.ts` da `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP`/`CORP` sozlangan.
- **Production himoyasi:** `sourcemap: false`, `.env` fayllar `.gitignore` da yopilgan, tashqi API URL’lari faqat `HTTPS` bo‘lishi shart qilingan.

## Ishga tushirish buyruqlari

```powershell
# 1. Bog'liqliklarni o'rnatish
npm install

# 2. Muhit faylini tayyorlash (ixtiyoriy, tayyor .env yaratilgan)
Copy-Item .env.example .env

# 3. Lokal ishga tushirish
npm run dev

# 4. TypeScript tekshiruvi va production build
npx tsc -b
npm run build
npm run preview
```

## Papkalar tuzilmasi

```text
src/
  config/env.ts                    # Muhit o'zgaruvchilarini xavfsiz tekshirish
  utils/security.ts                # Magic-bytes, EXIF tozalash, URL xavfsizligi
  engine/depthEstimator.ts         # Qurilma ichida silliq Depth Map yaratish
  engine/depthParallaxShader.ts    # Fotorealistik GLSL Depth-Parallax shader
  engine/textureUtils.ts           # Anisotropic tekstura va GPU tozalash
  services/sceneApi.ts             # Kelajakdagi AI Depth / Gaussian Splatting API adapter
  services/ambientAudio.ts         # Sokin Web Audio API fon musiqasi
  components/common/ErrorBoundary.tsx
  components/scene/                # R3F Canvas, DepthParallax, Panorama, CameraController
  components/ui/                   # TopBar, TouchControls, SettingsDrawer, UploadOverlay
```

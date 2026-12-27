import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

/**
 * Xavfsizlik HTTP sarlavhalari (dev va preview serverlar uchun).
 * Production'da (Nginx / Cloudflare / Vercel) xuddi shu sarlavhalarni
 * server darajasida ham sozlash tavsiya etiladi.
 */
const securityHeaders: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    headers: securityHeaders,
    // Faqat localhost'da tinglash (xavfsiz standart)
    host: 'localhost',
    port: 5173,
    strictPort: false,
  },
  preview: {
    headers: securityHeaders,
    host: 'localhost',
    port: 4173,
  },
  build: {
    // Production'da source map o'chiriladi (kod strukturasini yashirish uchun)
    sourcemap: false,
    // Kichik xavfsiz chunk bo'linishi
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three') || id.includes('@react-three')) {
            return 'three-vendor'
          }
          if (id.includes('node_modules/react') || id.includes('lucide-react')) {
            return 'react-vendor'
          }
          return undefined
        },
      },
    },
  },
})

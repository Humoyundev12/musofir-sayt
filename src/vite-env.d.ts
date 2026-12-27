/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string
  readonly VITE_MAX_IMAGE_SIZE_MB?: string
  readonly VITE_MAX_IMAGE_DIMENSION?: string
  readonly VITE_DEPTH_API_ENDPOINT?: string
  readonly VITE_SPLAT_API_ENDPOINT?: string
  readonly VITE_API_TIMEOUT_MS?: string
  readonly VITE_STRIP_EXIF_METADATA?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

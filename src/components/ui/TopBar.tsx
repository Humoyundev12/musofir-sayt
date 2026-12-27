import {
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { APP_CONFIG } from '../../config/env'

interface TopBarProps {
  sceneTitle: string
  sceneSubtitle: string
  isAudioOn: boolean
  isFullscreen: boolean
  isSettingsOpen: boolean
  isUploading: boolean
  onUploadClick: () => void
  onToggleAudio: () => void
  onToggleFullscreen: () => void
  onToggleSettings: () => void
  onResetView: () => void
}

export function TopBar({
  sceneTitle,
  sceneSubtitle,
  isAudioOn,
  isFullscreen,
  isSettingsOpen,
  isUploading,
  onUploadClick,
  onToggleAudio,
  onToggleFullscreen,
  onToggleSettings,
  onResetView,
}: TopBarProps) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
      {/* Brend va joriy surat nomi */}
      <div className="glass-panel pointer-events-auto flex items-center gap-3.5 rounded-2xl px-4 py-2.5 sm:px-5 sm:py-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-300/15 text-amber-300 ring-1 ring-amber-200/20">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 10.5L12 3l9 7.5" />
            <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
            <path d="M9.5 21v-6.5h5V21" />
          </svg>
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-stone-50 sm:text-lg">
            {APP_CONFIG.appName}
          </h1>
          <p className="max-w-[200px] truncate text-xs text-stone-300/90 sm:max-w-[260px] sm:text-sm">
            {sceneTitle} · {sceneSubtitle}
          </p>
        </div>
      </div>

      {/* Asosiy sodda boshqaruv tugmalari */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={onUploadClick}
          disabled={isUploading}
          className="glass-primary inline-flex min-h-[48px] items-center gap-2.5 rounded-2xl px-5 py-2.5 text-base font-semibold disabled:cursor-wait disabled:opacity-70"
          aria-label="O'zingizning rasmingizni yuklash"
        >
          <Upload className="h-5 w-5 shrink-0" />
          <span>{isUploading ? 'Tayyorlanmoqda...' : 'Rasm yuklash'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleAudio}
          className={`glass-button inline-flex h-12 min-w-[48px] items-center justify-center gap-2 rounded-2xl px-3.5 text-sm font-medium ${
            isAudioOn ? 'border-amber-300/45 text-amber-200' : 'text-stone-200'
          }`}
          title={isAudioOn ? 'Sokin musiqani o‘chirish' : 'Sokin musiqani yoqish'}
          aria-label={isAudioOn ? 'Sokin musiqani o‘chirish' : 'Sokin musiqani yoqish'}
          aria-pressed={isAudioOn}
        >
          {isAudioOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          <span className="hidden md:inline">{isAudioOn ? 'Musiqa yoniq' : 'Musiqa'}</span>
        </button>

        <button
          type="button"
          onClick={onResetView}
          className="glass-button inline-flex h-12 w-12 items-center justify-center rounded-2xl text-stone-200"
          title="Kamerani boshlang‘ich holatga qaytarish"
          aria-label="Kamerani boshlang‘ich holatga qaytarish"
        >
          <RotateCcw className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="glass-button inline-flex h-12 w-12 items-center justify-center rounded-2xl text-stone-200"
          title={isFullscreen ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran'}
          aria-label={isFullscreen ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran'}
          aria-pressed={isFullscreen}
        >
          {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={onToggleSettings}
          className={`glass-button inline-flex h-12 w-12 items-center justify-center rounded-2xl ${
            isSettingsOpen ? 'border-amber-300/50 text-amber-200' : 'text-stone-200'
          }`}
          title="Sozlamalar va rejim"
          aria-label="Sozlamalar va rejim"
          aria-expanded={isSettingsOpen}
        >
          <SlidersHorizontal className="h-5 w-5" />
        </button>
      </div>
    </header>
  )
}

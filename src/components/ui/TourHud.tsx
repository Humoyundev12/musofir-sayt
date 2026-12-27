import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Images,
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { CameraViewStyle, MoveInputState, SceneAsset, ViewMode } from '../../types/scene'
import { TouchControls } from './TouchControls'

interface TourHudProps {
  scenes: SceneAsset[]
  activeIndex: number
  mode: ViewMode
  viewStyle: CameraViewStyle
  showControls: boolean
  isAudioOn: boolean
  isFullscreen: boolean
  isSettingsOpen: boolean
  moveInputRef: React.MutableRefObject<MoveInputState>
  onOpenStudio: () => void
  onSelectScene: (index: number) => void
  onNextScene: () => void
  onPrevScene: () => void
  onToggleViewStyle: () => void
  onToggleControls: () => void
  onToggleAudio: () => void
  onToggleFullscreen: () => void
  onToggleSettings: () => void
  onResetView: () => void
}

export function TourHud({
  scenes,
  activeIndex,
  mode,
  viewStyle,
  showControls,
  isAudioOn,
  isFullscreen,
  isSettingsOpen,
  moveInputRef,
  onOpenStudio,
  onSelectScene,
  onNextScene,
  onPrevScene,
  onToggleViewStyle,
  onToggleControls,
  onToggleAudio,
  onToggleFullscreen,
  onToggleSettings,
  onResetView,
}: TourHudProps) {
  const activeScene = scenes[activeIndex]

  return (
    <>
      {/* Yuqori nafis bar (safe-area qo'llab-quvvatlanadi) */}
      <header
        className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 sm:p-5"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenStudio}
            className="glass-button inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-stone-100"
            title="Rasmlarni tahrirlash (4 tagacha)"
          >
            <Images className="h-4 w-4 text-amber-200" />
            <span className="hidden sm:inline">Joylar</span>
            <span className="text-amber-200/90">
              {activeIndex + 1}/{scenes.length}
            </span>
          </button>

          {activeScene && (
            <div className="glass-soft hidden max-w-[260px] items-center gap-2 rounded-full px-4 py-2 sm:flex">
              <span className="h-2 w-2 shrink-0 rounded-full bg-amber-300" />
              <span className="truncate text-sm font-medium text-stone-100">
                {activeScene.title}
              </span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {mode === 'depth-parallax' && (
            <button
              type="button"
              onClick={onToggleViewStyle}
              className={`glass-button inline-flex h-11 items-center gap-2 rounded-full px-3.5 text-sm font-medium ${
                viewStyle === 'third-person-glb' ? 'border-amber-300/45 text-amber-100' : 'text-stone-200'
              }`}
              title={
                viewStyle === 'third-person-glb'
                  ? "O'z ko'zingiz (1-shaxs) rejimiga o'tish"
                  : 'Haqiqiy .glb odam modeli (3-shaxs) rejimiga o‘tish'
              }
            >
              <User className="h-4 w-4" />
              <span className="hidden md:inline">
                {viewStyle === 'third-person-glb' ? '3D model' : 'O‘z ko‘zim'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleControls}
            className="glass-button inline-flex h-11 w-11 items-center justify-center rounded-full text-stone-200"
            title={showControls ? 'Tugmalarni yashirish' : 'Tugmalarni ko‘rsatish'}
            aria-label={showControls ? 'Tugmalarni yashirish' : 'Tugmalarni ko‘rsatish'}
          >
            {showControls ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            className={`glass-button inline-flex h-11 w-11 items-center justify-center rounded-full ${
              isAudioOn ? 'border-amber-300/45 text-amber-200' : 'text-stone-200'
            }`}
            title={isAudioOn ? 'Musiqani o‘chirish' : 'Sokin musiqa'}
            aria-label={isAudioOn ? 'Musiqani o‘chirish' : 'Sokin musiqa'}
          >
            {isAudioOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onResetView}
            className="glass-button inline-flex h-11 w-11 items-center justify-center rounded-full text-stone-200"
            title="Ko‘z sathiga qaytarish"
            aria-label="Ko‘z sathiga qaytarish"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="glass-button inline-flex h-11 w-11 items-center justify-center rounded-full text-stone-200"
            title={isFullscreen ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran'}
            aria-label={isFullscreen ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleSettings}
            className={`glass-button inline-flex h-11 w-11 items-center justify-center rounded-full ${
              isSettingsOpen ? 'border-amber-300/50 text-amber-200' : 'text-stone-200'
            }`}
            title="Sozlamalar"
            aria-label="Sozlamalar"
            aria-expanded={isSettingsOpen}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Pastki qism: telefonda qulay va ustma-ust tushmaydigan manzillar paneli + kompas */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 px-3.5 py-3.5 sm:p-6"
        style={{ paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom))' }}
      >
        {/* Joylar o'rtasida sayohat qilish strip'i */}
        {scenes.length > 1 ? (
          <nav
            aria-label="Yuklangan joylar"
            className="glass-panel pointer-events-auto flex max-w-[calc(100vw-9.5rem)] items-center gap-1 overflow-x-auto rounded-full p-1 sm:max-w-xl sm:gap-1.5 sm:p-1.5"
          >
            <button
              type="button"
              onClick={onPrevScene}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-300 transition hover:bg-white/10 hover:text-white"
              aria-label="Oldingi joy"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {scenes.map((item, idx) => {
              const isActive = idx === activeIndex
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectScene(idx)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full p-1 text-xs font-medium transition sm:gap-2 sm:pr-3 sm:text-sm ${
                    isActive
                      ? 'bg-amber-300/20 text-amber-100 ring-1 ring-amber-300/50'
                      : 'text-stone-300 hover:bg-white/10'
                  }`}
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-7 w-7 rounded-full object-cover ring-1 ring-white/20"
                  />
                  <span className="hidden max-w-[110px] truncate sm:inline">{item.title}</span>
                </button>
              )
            })}

            <button
              type="button"
              onClick={onNextScene}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-300 transition hover:bg-white/10 hover:text-white"
              aria-label="Keyingi joy"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </nav>
        ) : (
          <div className="glass-soft pointer-events-auto hidden rounded-full px-4 py-2 text-xs text-stone-300 sm:block">
            WASD / Strelkalar — yurish · Sichqoncha bilan sudrang — atrofga qarash
          </div>
        )}

        {/* Ixcham, nafis kompas yurish tugmalari */}
        <div className="ml-auto shrink-0">
          <TouchControls mode={mode} visible={showControls} moveInputRef={moveInputRef} />
        </div>
      </div>
    </>
  )
}

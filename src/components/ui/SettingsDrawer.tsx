import { Globe, Layers, Lock, Sparkles, Upload, X } from 'lucide-react'
import { getGaussianSplatStatus } from '../../services/sceneApi'
import type {
  ComfortSettings,
  DepthSource,
  SampleSceneDefinition,
  ViewMode,
} from '../../types/scene'

interface SettingsDrawerProps {
  isOpen: boolean
  mode: ViewMode
  settings: ComfortSettings
  depthSource: DepthSource
  samples: SampleSceneDefinition[]
  activeSceneId: string
  onClose: () => void
  onChangeMode: (mode: ViewMode) => void
  onChangeSettings: (next: ComfortSettings) => void
  onSelectSample: (sample: SampleSceneDefinition) => void
  onUploadDepthClick: () => void
  onClearCustomDepth: () => void
}

const DEPTH_SOURCE_LABELS: Record<DepthSource, string> = {
  'local-auto': 'Qurilmaning o‘zida (avtomatik)',
  'user-custom': 'Siz yuklagan Depth Map',
  'remote-api': 'AI Depth Server',
}

export function SettingsDrawer({
  isOpen,
  mode,
  settings,
  depthSource,
  samples,
  activeSceneId,
  onClose,
  onChangeMode,
  onChangeSettings,
  onSelectSample,
  onUploadDepthClick,
  onClearCustomDepth,
}: SettingsDrawerProps) {
  if (!isOpen) return null

  const splatStatus = getGaussianSplatStatus()

  return (
    <aside
      className="glass-panel calm-scroll fixed top-24 right-4 bottom-24 z-30 w-[calc(100vw-2rem)] max-w-sm overflow-y-auto rounded-3xl p-5 sm:right-6 sm:bottom-auto sm:max-h-[calc(100vh-8.5rem)]"
      aria-label="Sozlamalar"
    >
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-stone-50">Ko‘rinish sozlamalari</h2>
          <p className="text-sm text-stone-400">O‘zingizga qulay tezlik va chuqurlikni tanlang</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="glass-button flex h-10 w-10 items-center justify-center rounded-xl text-stone-200"
          aria-label="Sozlamalarni yopish"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Ko'rinish rejimi */}
      <section className="mb-6">
        <p className="mb-2.5 text-sm font-medium text-stone-200">3D ko‘rinish rejimi</p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onChangeMode('depth-parallax')}
            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition ${
              mode === 'depth-parallax'
                ? 'border-amber-300/60 bg-amber-300/15 text-amber-100'
                : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
            }`}
          >
            <Layers className="h-5 w-5" />
            <span className="text-sm font-semibold">3D Chuqurlik</span>
            <span className="text-xs opacity-80">Oddiy rasm uchun</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode('panorama-360')}
            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition ${
              mode === 'panorama-360'
                ? 'border-amber-300/60 bg-amber-300/15 text-amber-100'
                : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
            }`}
          >
            <Globe className="h-5 w-5" />
            <span className="text-sm font-semibold">360° Panorama</span>
            <span className="text-xs opacity-80">Keng 2:1 surat</span>
          </button>
        </div>
      </section>

      {/* Qulaylik slayderlari */}
      <section className="mb-6 space-y-5">
        {mode === 'depth-parallax' && (
          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <label htmlFor="depth-strength" className="font-medium text-stone-200">
                Chuqurlik kuchi
              </label>
              <span className="tabular-nums text-amber-200">
                {Math.round(settings.depthStrength * 100)}%
              </span>
            </div>
            <input
              id="depth-strength"
              type="range"
              min="0.25"
              max="1.5"
              step="0.05"
              value={settings.depthStrength}
              onChange={(e) =>
                onChangeSettings({ ...settings, depthStrength: Number(e.target.value) })
              }
              className="calm-slider"
            />
          </div>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <label htmlFor="move-speed" className="font-medium text-stone-200">
              Yurish tezligi
            </label>
            <span className="tabular-nums text-amber-200">
              {Math.round(settings.moveSpeed * 100)}%
            </span>
          </div>
          <input
            id="move-speed"
            type="range"
            min="0.35"
            max="1.4"
            step="0.05"
            value={settings.moveSpeed}
            onChange={(e) => onChangeSettings({ ...settings, moveSpeed: Number(e.target.value) })}
            className="calm-slider"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <label htmlFor="look-sens" className="font-medium text-stone-200">
              Burilish yumshoqligi
            </label>
            <span className="tabular-nums text-amber-200">
              {Math.round(settings.lookSensitivity * 100)}%
            </span>
          </div>
          <input
            id="look-sens"
            type="range"
            min="0.4"
            max="1.5"
            step="0.05"
            value={settings.lookSensitivity}
            onChange={(e) =>
              onChangeSettings({ ...settings, lookSensitivity: Number(e.target.value) })
            }
            className="calm-slider"
          />
        </div>

        {mode === 'depth-parallax' && (
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <span className="text-sm font-medium text-stone-200">Tabiiy havo yorug‘ligi</span>
            <input
              type="checkbox"
              checked={settings.subtleAtmosphere}
              onChange={(e) =>
                onChangeSettings({ ...settings, subtleAtmosphere: e.target.checked })
              }
              className="h-5 w-5 rounded accent-amber-300"
            />
          </label>
        )}
      </section>

      {/* Depth Map yuklash (ixtiyoriy, tajribali foydalanuvchilar uchun) */}
      {mode === 'depth-parallax' && (
        <section className="mb-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-stone-100">
            <Sparkles className="h-4 w-4 text-amber-300" />
            Chuqurlik xaritasi (Depth Map)
          </div>
          <p className="mb-3 text-xs leading-relaxed text-stone-400">
            Hozirgi manba: <span className="text-stone-200">{DEPTH_SOURCE_LABELS[depthSource]}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onUploadDepthClick}
              className="glass-button inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-stone-100"
            >
              <Upload className="h-4 w-4" />
              Maxsus Depth Map yuklash
            </button>
            {depthSource === 'user-custom' && (
              <button
                type="button"
                onClick={onClearCustomDepth}
                className="rounded-xl border border-white/10 px-3 py-2 text-sm text-stone-300 hover:bg-white/10"
              >
                Avtomatikga qaytish
              </button>
            )}
          </div>
        </section>
      )}

      {/* Namuna joylar */}
      {samples.length > 0 && (
        <section className="mb-6">
          <p className="mb-2.5 text-sm font-medium text-stone-200">Namuna joylar</p>
          <div className="space-y-2">
            {samples.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition ${
                  activeSceneId === sample.id
                    ? 'border-amber-300/55 bg-amber-300/12 text-amber-100'
                    : 'border-white/10 bg-white/5 text-stone-200 hover:bg-white/10'
                }`}
              >
                <img
                  src={sample.imageUrl}
                  alt={sample.title}
                  className="h-12 w-16 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{sample.title}</p>
                  <p className="truncate text-xs text-stone-400">{sample.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Maxfiylik va kelajak arxitekturasi haqida */}
      <footer className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4 text-xs leading-relaxed text-emerald-100/90">
        <div className="mb-1.5 flex items-center gap-2 font-semibold text-emerald-200">
          <Lock className="h-4 w-4" />
          Maxfiylik va xavfsizlik
        </div>
        <p>
          Suratlaringiz serverga yuborilmaydi — 100% qurilmangizda qayta ishlanadi, EXIF/GPS
          ma’lumotlari avtomatik tozalanadi.
        </p>
        <p className="mt-2 text-emerald-100/70">{splatStatus.message}</p>
      </footer>
    </aside>
  )
}

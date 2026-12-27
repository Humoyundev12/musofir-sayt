import { Globe, Layers, Lock, Sparkles, Upload, User, X } from 'lucide-react'
import { getGaussianSplatStatus } from '../../services/sceneApi'
import type { ComfortSettings, DepthSource, ViewMode } from '../../types/scene'

interface SettingsDrawerProps {
  isOpen: boolean
  mode: ViewMode
  settings: ComfortSettings
  depthSource: DepthSource
  modelStatus: 'none' | 'loaded' | 'error'
  onClose: () => void
  onChangeMode: (mode: ViewMode) => void
  onChangeSettings: (next: ComfortSettings) => void
  onUploadDepthClick: () => void
  onClearCustomDepth: () => void
  onUploadGlbClick: () => void
  onClearGlb: () => void
}

const DEPTH_SOURCE_LABELS: Record<DepthSource, string> = {
  'local-auto': 'Avtomatik (to‘g‘ri chiziqlar saqlangan)',
  'user-custom': 'Siz yuklagan Depth Map',
  'remote-api': 'AI Depth Server',
}

export function SettingsDrawer({
  isOpen,
  mode,
  settings,
  depthSource,
  modelStatus,
  onClose,
  onChangeMode,
  onChangeSettings,
  onUploadDepthClick,
  onClearCustomDepth,
  onUploadGlbClick,
  onClearGlb,
}: SettingsDrawerProps) {
  if (!isOpen) return null

  const splatStatus = getGaussianSplatStatus()

  return (
    <aside
      className="glass-panel calm-scroll fixed top-20 right-4 bottom-28 z-30 w-[calc(100vw-2rem)] max-w-sm overflow-y-auto rounded-3xl p-5 sm:right-6 sm:bottom-auto sm:max-h-[calc(100vh-8rem)]"
      aria-label="Sozlamalar"
    >
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-stone-50">Sayohat sozlamalari</h2>
          <p className="text-xs text-stone-400">O‘zingizga qulay ko‘rinishni tanlang</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="glass-button flex h-9 w-9 items-center justify-center rounded-full text-stone-200"
          aria-label="Sozlamalarni yopish"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 3D ko'rinish rejimi */}
      <section className="mb-5">
        <p className="mb-2 text-xs font-medium tracking-wider text-stone-400 uppercase">
          3D rejim
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangeMode('depth-parallax')}
            className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
              mode === 'depth-parallax'
                ? 'border-amber-300/60 bg-amber-300/15 text-amber-100'
                : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span className="text-sm font-semibold">3D Chuqurlik</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode('panorama-360')}
            className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
              mode === 'panorama-360'
                ? 'border-amber-300/60 bg-amber-300/15 text-amber-100'
                : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
            }`}
          >
            <Globe className="h-4 w-4" />
            <span className="text-sm font-semibold">360° Panorama</span>
          </button>
        </div>
      </section>

      {/* Kamera ko'rinishi */}
      {mode === 'depth-parallax' && (
        <section className="mb-5">
          <p className="mb-2 text-xs font-medium tracking-wider text-stone-400 uppercase">
            Kamera burchagi
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeSettings({ ...settings, cameraViewStyle: 'first-person' })}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-medium transition ${
                settings.cameraViewStyle === 'first-person'
                  ? 'border-amber-300/60 bg-amber-300/15 text-amber-100'
                  : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              O‘z ko‘zim
            </button>
            <button
              type="button"
              onClick={() => onChangeSettings({ ...settings, cameraViewStyle: 'third-person-glb' })}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-medium transition ${
                settings.cameraViewStyle === 'third-person-glb'
                  ? 'border-amber-300/60 bg-amber-300/15 text-amber-100'
                  : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
              }`}
            >
              <User className="h-4 w-4" />
              3D model (.glb)
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onUploadGlbClick}
              className="glass-button inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-stone-100"
            >
              <Upload className="h-3.5 w-3.5" />
              {modelStatus === 'loaded' ? 'Boshqa .glb yuklash' : 'Haqiqiy .glb odam yuklash'}
            </button>
            {modelStatus === 'loaded' && (
              <button
                type="button"
                onClick={onClearGlb}
                className="rounded-full border border-white/10 px-3 py-2 text-xs text-stone-300 hover:bg-white/10"
              >
                Olib tashlash
              </button>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-stone-400">
            Multfilm o‘yinchoq olib tashlandi. Haqiqiy GTA uslubidagi inson ko‘rinishi uchun
            rigged <code className="text-amber-200">.glb</code> model (masalan, Ready Player Me /
            Mixamo) yuklashingiz mumkin — u faqat yer polida yuradi.
          </p>
        </section>
      )}

      {/* Slayderlar */}
      <section className="mb-5 space-y-4">
        {mode === 'depth-parallax' && (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <label htmlFor="depth-strength" className="text-stone-200">
                Chuqurlik kuchi
              </label>
              <span className="tabular-nums text-amber-200">
                {Math.round(settings.depthStrength * 100)}%
              </span>
            </div>
            <input
              id="depth-strength"
              type="range"
              min="0.3"
              max="1.8"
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
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <label htmlFor="move-speed" className="text-stone-200">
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
            max="1.5"
            step="0.05"
            value={settings.moveSpeed}
            onChange={(e) => onChangeSettings({ ...settings, moveSpeed: Number(e.target.value) })}
            className="calm-slider"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <label htmlFor="look-sens" className="text-stone-200">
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
            max="1.6"
            step="0.05"
            value={settings.lookSensitivity}
            onChange={(e) =>
              onChangeSettings({ ...settings, lookSensitivity: Number(e.target.value) })
            }
            className="calm-slider"
          />
        </div>

        {mode === 'depth-parallax' && (
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <span className="text-sm text-stone-200">Yer ustidagi qadam nishoni</span>
              <input
                type="checkbox"
                checked={settings.showFloorMarker}
                onChange={(e) =>
                  onChangeSettings({ ...settings, showFloorMarker: e.target.checked })
                }
                className="h-4 w-4 rounded accent-amber-300"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <span className="text-sm text-stone-200">Quyosh nuri va zarrachalar</span>
              <input
                type="checkbox"
                checked={settings.subtleAtmosphere}
                onChange={(e) =>
                  onChangeSettings({ ...settings, subtleAtmosphere: e.target.checked })
                }
                className="h-4 w-4 rounded accent-amber-300"
              />
            </label>
          </div>
        )}
      </section>

      {/* Depth Map yuklash */}
      {mode === 'depth-parallax' && (
        <section className="mb-5 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
          <p className="mb-1 text-sm font-medium text-stone-100">Chuqurlik xaritasi (Depth Map)</p>
          <p className="mb-3 text-xs text-stone-400">
            Manba: <span className="text-stone-200">{DEPTH_SOURCE_LABELS[depthSource]}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onUploadDepthClick}
              className="glass-button inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-stone-100"
            >
              <Upload className="h-3.5 w-3.5" />
              Maxsus Depth Map
            </button>
            {depthSource === 'user-custom' && (
              <button
                type="button"
                onClick={onClearCustomDepth}
                className="rounded-full border border-white/10 px-3 py-2 text-xs text-stone-300 hover:bg-white/10"
              >
                Avtomatik
              </button>
            )}
          </div>
        </section>
      )}

      {/* Maxfiylik */}
      <footer className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3.5 text-xs leading-relaxed text-emerald-100/90">
        <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-200">
          <Lock className="h-3.5 w-3.5" />
          Maxfiylik va xavfsizlik
        </div>
        <p>
          Suratlaringiz qurilmangizdan tashqariga chiqmaydi, EXIF/GPS ma’lumotlari tozalanadi.
        </p>
        <p className="mt-1.5 text-emerald-100/70">{splatStatus.message}</p>
      </footer>
    </aside>
  )
}

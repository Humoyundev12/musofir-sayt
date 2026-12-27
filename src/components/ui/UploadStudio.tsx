import { useRef, type ChangeEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { MAX_TOUR_SCENES, type SceneAsset } from '../../types/scene'

interface UploadStudioProps {
  scenes: SceneAsset[]
  isUploading: boolean
  onBack: () => void
  onAddFile: (file: File, slotIndex: number) => void
  onRenameScene: (id: string, title: string) => void
  onRemoveScene: (id: string) => void
  onStartTour: () => void
  onTrySample: () => void
}

const SLOT_PLACEHOLDERS = [
  'Masalan: Parij — Eyfel yonida',
  'Masalan: Istanbul — Bog‘oz bo‘yi',
  'Masalan: Shveytsariya tog‘lari',
  'Masalan: Qadrdon hovlim',
]

export function UploadStudio({
  scenes,
  isUploading,
  onBack,
  onAddFile,
  onRenameScene,
  onRemoveScene,
  onStartTour,
  onTrySample,
}: UploadStudioProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  const handleFileChange = (slotIndex: number) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onAddFile(file, slotIndex)
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#07090d]">
      <img
        src={scenes[0]?.imageUrl ?? '/samples/hovli.jpg'}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full scale-105 object-cover opacity-18 blur-xl"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#07090d]/85 via-[#07090d]/80 to-[#07090d]/95"
        aria-hidden="true"
      />

      {/* Yuqori sodda navigatsiya */}
      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="glass-button inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium text-stone-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Orqaga
        </button>

        <div className="glass-soft inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-amber-200 sm:text-sm">
          <Compass className="h-4 w-4" />
          {scenes.length} / {MAX_TOUR_SCENES} ta joy tanlandi
        </div>
      </header>

      {/* Asosiy 4 talik yuklash studiyasi */}
      <main className="calm-scroll relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center overflow-y-auto px-5 pb-10 sm:px-8">
        <div className="mb-8 max-w-2xl text-center">
          <h1 className="mb-3 text-3xl font-semibold tracking-tight text-stone-50 sm:text-5xl">
            Orzudagi joylaringizni qo‘shing
          </h1>
          <p className="text-base leading-relaxed text-stone-300 sm:text-lg">
            1 tadan <strong className="text-amber-200">4 tagacha</strong> surat yuklang. Sayohatchi
            figurangiz ularning barchasiga ketma-ket kirib-chiqib yuradi.
          </p>
        </div>

        <div className="mb-8 grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
          {Array.from({ length: MAX_TOUR_SCENES }).map((_, index) => {
            const item = scenes[index]
            return (
              <div
                key={item?.id ?? `slot-${index}`}
                className={`glass-panel group relative overflow-hidden rounded-3xl p-3 transition ${
                  item ? 'border-amber-300/35' : 'border-dashed border-white/15 hover:border-amber-300/40'
                }`}
              >
                <input
                  ref={(el) => {
                    inputRefs.current[index] = el
                  }}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange(index)}
                  aria-hidden="true"
                />

                {item ? (
                  <div className="flex flex-col gap-3">
                    <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-black/40 sm:h-44">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                      <span className="absolute top-3 left-3 flex h-8 w-8 items-center justify-center rounded-full bg-amber-300 text-sm font-bold text-[#141009] shadow-lg">
                        {index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveScene(item.id)}
                        className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-stone-100 backdrop-blur-md transition hover:bg-red-500/80"
                        aria-label={`${item.title} suratini o‘chirish`}
                        title="O‘chirish"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-emerald-200 backdrop-blur-md">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Xavfsiz tekshirildi
                      </span>
                    </div>

                    <input
                      type="text"
                      value={item.title}
                      maxLength={48}
                      onChange={(e) => onRenameScene(item.id, e.target.value)}
                      placeholder={SLOT_PLACEHOLDERS[index]}
                      className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-sm font-medium text-stone-100 placeholder:text-stone-500 focus:border-amber-300/60 focus:outline-none"
                      aria-label={`${index + 1}-joy nomi`}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => inputRefs.current[index]?.click()}
                    className="flex h-[218px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-white/5 bg-white/[0.02] p-5 text-center transition hover:bg-amber-300/[0.05] disabled:opacity-60"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-amber-200 transition group-hover:scale-105 group-hover:bg-amber-300/15">
                      <ImagePlus className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-base font-semibold text-stone-100">
                        {index + 1}-joy suratini qo‘shish
                      </p>
                      <p className="mt-1 text-xs text-stone-400">{SLOT_PLACEHOLDERS[index]}</p>
                    </div>
                  </button>
                )}
              </div>
            )
          })}
        </div>

        {/* Yakuniy kirish tugmasi */}
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <button
            type="button"
            disabled={scenes.length === 0 || isUploading}
            onClick={onStartTour}
            className="glass-primary inline-flex min-h-[56px] items-center gap-3 rounded-full px-9 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-45 sm:text-lg"
          >
            <span>
              {isUploading
                ? 'Tayyorlanmoqda...'
                : scenes.length > 0
                  ? `Sayohatni boshlash (${scenes.length} ta joy)`
                  : 'Avval kamida 1 ta rasm qo‘shing'}
            </span>
            <ArrowRight className="h-5 w-5" />
          </button>

          {scenes.length === 0 && (
            <button
              type="button"
              onClick={onTrySample}
              className="glass-button inline-flex min-h-[56px] items-center gap-2 rounded-full px-7 text-base font-medium text-stone-200"
            >
              <Sparkles className="h-4 w-4 text-amber-200" />
              Namuna bilan boshlash
            </button>
          )}
        </div>
      </main>
    </div>
  )
}

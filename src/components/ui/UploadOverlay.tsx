import { AlertCircle, CheckCircle2, Info, UploadCloud, X } from 'lucide-react'
import type { SecurityNotice } from '../../types/scene'

interface UploadOverlayProps {
  isDraggingFile: boolean
  notice: SecurityNotice | null
  onDismissNotice: () => void
}

export function UploadOverlay({
  isDraggingFile,
  notice,
  onDismissNotice,
}: UploadOverlayProps) {
  return (
    <>
      {isDraggingFile && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[#0b0d10]/75 p-6 backdrop-blur-md">
          <div className="glass-panel flex max-w-md flex-col items-center rounded-3xl border-amber-300/60 p-10 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-300/20 text-amber-200">
              <UploadCloud className="h-8 w-8" />
            </div>
            <h2 className="mb-2 text-2xl font-semibold text-stone-50">
              Suratingizni shu yerga tashlang
            </h2>
            <p className="text-base text-stone-300">
              JPG, PNG yoki WebP formatidagi haqiqiy rasmingiz darhol 3D muhitga aylanadi.
            </p>
          </div>
        </div>
      )}

      {notice && (
        <div
          className="fixed bottom-6 left-1/2 z-40 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2"
          role="status"
          aria-live="polite"
        >
          <div
            className={`glass-panel flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm sm:text-base ${
              notice.tone === 'error'
                ? 'border-red-400/45 text-red-100'
                : notice.tone === 'warning'
                  ? 'border-amber-300/45 text-amber-100'
                  : 'border-emerald-300/35 text-emerald-50'
            }`}
          >
            {notice.tone === 'error' ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" />
            ) : notice.tone === 'warning' ? (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
            )}
            <p className="flex-1 leading-snug">{notice.message}</p>
            <button
              type="button"
              onClick={onDismissNotice}
              className="rounded-lg p-1 text-stone-300 transition hover:bg-white/10 hover:text-white"
              aria-label="Xabarni yopish"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  )
}

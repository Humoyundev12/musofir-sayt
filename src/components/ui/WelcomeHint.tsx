import { X } from 'lucide-react'

interface WelcomeHintProps {
  visible: boolean
  onDismiss: () => void
}

export function WelcomeHint({ visible, onDismiss }: WelcomeHintProps) {
  if (!visible) return null

  return (
    <div className="pointer-events-none fixed bottom-24 left-4 z-20 max-w-xs sm:bottom-6 sm:left-6 sm:max-w-sm lg:hidden">
      <div className="glass-panel pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3 text-sm leading-relaxed text-stone-200">
        <p>
          Barmoq bilan ekran ustida surib atrofga qarang, o‘ngdagi tugmalar bilan bemalol yuring.
        </p>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-1 text-stone-400 hover:bg-white/10 hover:text-stone-100"
          aria-label="Maslahatni yopish"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

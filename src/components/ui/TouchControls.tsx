import { useCallback, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import type { MoveInputState, ViewMode } from '../../types/scene'

interface TouchControlsProps {
  mode: ViewMode
  moveInputRef: MutableRefObject<MoveInputState>
}

interface PadButtonProps {
  direction: keyof MoveInputState
  label: string
  moveInputRef: MutableRefObject<MoveInputState>
  icon: typeof ArrowUp
}

function PadButton({ direction, label, moveInputRef, icon: Icon }: PadButtonProps) {
  const setPressed = useCallback(
    (active: boolean) => {
      moveInputRef.current[direction] = active
    },
    [direction, moveInputRef],
  )

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    setPressed(true)
  }

  const handlePointerUp = () => setPressed(false)

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onBlur={handlePointerUp}
      aria-label={label}
      title={label}
      className="glass-button flex h-14 w-14 select-none items-center justify-center rounded-2xl text-stone-100 active:scale-95 active:border-amber-300/60 active:bg-amber-300/20 active:text-amber-200 sm:h-12 sm:w-12"
    >
      <Icon className="h-6 w-6 sm:h-5 sm:w-5" />
    </button>
  )
}

/**
 * Telefon va kompyuterda katta yoshdagi foydalanuvchilar uchun qulay,
 * yirik va tushunarli yurish tugmalari.
 */
export function TouchControls({ mode, moveInputRef }: TouchControlsProps) {
  const forwardLabel = mode === 'panorama-360' ? 'Yaqinlashtirish' : 'Oldinga yurish'
  const backwardLabel = mode === 'panorama-360' ? 'Uzoqlashtirish' : 'Orqaga yurish'
  const leftLabel = mode === 'panorama-360' ? 'Chapga qarash' : 'Chapga yurish'
  const rightLabel = mode === 'panorama-360' ? 'O‘ngga qarash' : 'O‘ngga yurish'

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 sm:p-6"
      aria-label="Yurish tugmalari"
    >
      {/* Qisqa, sokin yordam matni (faqat katta ekranlarda) */}
      <div className="glass-panel pointer-events-auto hidden rounded-2xl px-4 py-3 text-sm text-stone-300 lg:block">
        <span className="font-medium text-stone-100">Boshqarish:</span>{' '}
        {mode === 'panorama-360'
          ? 'Sichqoncha bilan sudrab atrofga qarang · Strelkalar yoki tugmalar bilan aylaning'
          : 'WASD / Strelkalar bilan yuring · Sichqoncha bilan atrofga qarang'}
      </div>

      {/* Katta va oson bosiladigan yo'nalish tugmalari */}
      <div className="pointer-events-auto ml-auto flex flex-col items-center gap-2">
        <PadButton direction="forward" label={forwardLabel} moveInputRef={moveInputRef} icon={ArrowUp} />
        <div className="flex items-center gap-2">
          <PadButton direction="left" label={leftLabel} moveInputRef={moveInputRef} icon={ArrowLeft} />
          <PadButton
            direction="backward"
            label={backwardLabel}
            moveInputRef={moveInputRef}
            icon={ArrowDown}
          />
          <PadButton
            direction="right"
            label={rightLabel}
            moveInputRef={moveInputRef}
            icon={ArrowRight}
          />
        </div>
      </div>
    </div>
  )
}

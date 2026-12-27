import { useCallback, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import type { MoveInputState, ViewMode } from '../../types/scene'

interface TouchControlsProps {
  mode: ViewMode
  visible: boolean
  moveInputRef: MutableRefObject<MoveInputState>
}

interface CompassKeyProps {
  direction: keyof MoveInputState
  label: string
  moveInputRef: MutableRefObject<MoveInputState>
  icon: typeof ChevronUp
}

function CompassKey({ direction, label, moveInputRef, icon: Icon }: CompassKeyProps) {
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
      className="flex h-10 w-10 select-none items-center justify-center rounded-full border border-white/15 bg-black/35 text-stone-100/90 backdrop-blur-md transition duration-150 hover:border-amber-200/60 hover:bg-amber-200/15 hover:text-amber-100 active:scale-90 active:bg-amber-300/30"
    >
      <Icon className="h-4 w-4 stroke-[2]" />
    </button>
  )
}

/**
 * Eski katta qora kvadrat tugmalar o'rniga — nafis, yarim shaffof,
 * rasmni to'smaydigan ixcham kompas shaklidagi yurish tugmalari.
 * Faqat rasm qo'shilib sayohat boshlanganda ko'rinadi!
 */
export function TouchControls({ mode, visible, moveInputRef }: TouchControlsProps) {
  if (!visible) return null

  const forwardLabel = mode === 'panorama-360' ? 'Yaqinlashtirish' : 'Oldinga yurish'
  const backwardLabel = mode === 'panorama-360' ? 'Uzoqlashtirish' : 'Orqaga yurish'
  const leftLabel = mode === 'panorama-360' ? 'Chapga qarash' : 'Chapga yurish'
  const rightLabel = mode === 'panorama-360' ? 'O‘ngga qarash' : 'O‘ngga yurish'

  return (
    <div
      className="pointer-events-auto flex flex-col items-center gap-1 rounded-full border border-white/10 bg-[#07090d]/35 p-2 shadow-2xl backdrop-blur-xl"
      aria-label="Yurish tugmalari"
    >
      <CompassKey direction="forward" label={forwardLabel} moveInputRef={moveInputRef} icon={ChevronUp} />
      <div className="flex items-center gap-1">
        <CompassKey direction="left" label={leftLabel} moveInputRef={moveInputRef} icon={ChevronLeft} />
        <span className="h-2 w-2 rounded-full bg-amber-300/65" aria-hidden="true" />
        <CompassKey direction="right" label={rightLabel} moveInputRef={moveInputRef} icon={ChevronRight} />
      </div>
      <CompassKey direction="backward" label={backwardLabel} moveInputRef={moveInputRef} icon={ChevronDown} />
    </div>
  )
}

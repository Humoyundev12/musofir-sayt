import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RotateCcw, ShieldAlert } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "3D muhitni ishga tushirishda kutilmagan xatolik yuz berdi.",
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Production muhitida ichki stack trace foydalanuvchiga oshkor etilmaydi
  }

  handleReload = (): void => {
    window.location.reload()
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#0b0d10] p-6 text-stone-100">
          <div className="glass-panel max-w-md rounded-3xl p-8 text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-300/15 text-amber-300">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h1 className="mb-3 text-2xl font-semibold tracking-tight text-stone-50">
              3D ko‘rinishni ochib bo‘lmadi
            </h1>
            <p className="mb-6 text-base leading-relaxed text-stone-300">
              {this.state.message} Brauzeringizda WebGL yoqilganligini tekshiring yoki sahifani yangilang.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="glass-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-base font-semibold"
            >
              <RotateCcw className="h-5 w-5" />
              Sahifani yangilash
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

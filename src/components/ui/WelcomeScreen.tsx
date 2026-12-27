import { useState } from 'react'
import { ArrowRight, Compass, Globe2, Images, ShieldCheck, Sparkles, UserCheck } from 'lucide-react'

interface WelcomeScreenProps {
  onGoToUpload: () => void
  onTrySample: () => void
}

export function WelcomeScreen({ onGoToUpload, onTrySample }: WelcomeScreenProps) {
  const [step, setStep] = useState<'welcome' | 'about'>('welcome')

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#07090d]">
      {/* Sokin harakatlanuvchi fon */}
      <img
        src="/samples/hovli.jpg"
        alt=""
        aria-hidden="true"
        className="animate-ken-burns pointer-events-none fixed inset-0 h-full w-full object-cover opacity-35 blur-[2px]"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#07090d]/80 via-[#07090d]/65 to-[#07090d]/95"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,rgba(232,194,122,0.11)_0%,transparent_62%)]"
        aria-hidden="true"
      />

      {step === 'welcome' ? (
        <main className="relative z-10 mx-auto flex max-w-3xl flex-col items-center px-6 text-center">
          <div className="glass-soft animate-fade-up mb-7 inline-flex items-center gap-2.5 rounded-full px-5 py-2 text-xs font-medium tracking-[0.22em] text-amber-200/95 uppercase sm:text-sm">
            <Compass className="h-4 w-4 text-amber-300" />
            Orzu Qadam · Virtual Sayohat
          </div>

          <h1
            className="animate-fade-up-delay-1 mb-6 text-5xl font-semibold tracking-tight text-stone-50 sm:text-7xl"
            style={{ lineHeight: 1.08 }}
          >
            Xush kelibsiz
          </h1>

          <p className="animate-fade-up-delay-1 mb-10 max-w-xl text-lg leading-relaxed text-stone-200/90 sm:text-xl">
            Orzularingizni qisqa lahza bo‘lsa ham ushaltiring — chet ellar, dengiz bo‘ylari yoki
            qadrdon joylaringizda xuddi o‘zingiz yurgandek his eting.
          </p>

          <div className="animate-fade-up-delay-2 flex flex-col items-center gap-3.5 sm:flex-row">
            <button
              type="button"
              onClick={() => setStep('about')}
              className="glass-primary inline-flex min-h-[56px] items-center gap-3 rounded-full px-8 text-base font-semibold sm:text-lg"
            >
              <span>Sayt nima haqida?</span>
              <ArrowRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onGoToUpload}
              className="glass-button inline-flex min-h-[56px] items-center gap-2.5 rounded-full px-7 text-base font-medium text-stone-100"
            >
              <Images className="h-5 w-5 text-amber-200" />
              <span>Rasm qo‘shish</span>
            </button>
          </div>
        </main>
      ) : (
        <main className="calm-scroll relative z-10 mx-auto flex max-h-full w-full max-w-5xl flex-col items-center overflow-y-auto px-6 py-10 text-center sm:py-14">
          <p className="animate-fade-up mb-3 text-xs font-medium tracking-[0.24em] text-amber-300/90 uppercase sm:text-sm">
            Sayt nima haqida?
          </p>

          <h2 className="animate-fade-up-delay-1 mb-4 max-w-2xl text-3xl font-semibold tracking-tight text-stone-50 sm:text-5xl">
            Orzudagi manzillarga bir qadam
          </h2>

          <p className="animate-fade-up-delay-1 mb-10 max-w-2xl text-base leading-relaxed text-stone-300 sm:text-lg">
            Bora olmagan davlatlaringiz, sog‘ingan ko‘chalaringiz yoki yuragingizdagi eng go‘zal
            maskanlarning <strong className="font-semibold text-amber-100">4 tagacha</strong>{' '}
            haqiqiy suratini yuklang. Sayt ularni multfilmsiz, jonli 3D muhitga aylantiradi va
            sayohatchi figuraniz barcha joylarga o‘zi kirib-chiqib yuradi.
          </p>

          <div className="animate-fade-up-delay-2 mb-10 grid w-full grid-cols-1 gap-4 text-left md:grid-cols-3">
            <article className="glass-panel rounded-3xl p-6">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-300/15 text-amber-200 ring-1 ring-amber-200/25">
                <Globe2 className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-stone-50">
                1. 4 tagacha orzu surati
              </h3>
              <p className="text-sm leading-relaxed text-stone-300">
                Parij, Istanbul, Shveytsariya, dengiz bo‘yi yoki o‘z uyingiz — 1 tadan 4 tagacha
                haqiqiy rasm qo‘shib, o‘z sayohat marshrutingizni tuzing.
              </p>
            </article>

            <article className="glass-panel rounded-3xl p-6">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-300/15 text-amber-200 ring-1 ring-amber-200/25">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-stone-50">
                2. Fotorealistik 3D muhit
              </h3>
              <p className="text-sm leading-relaxed text-stone-300">
                Multfilm effekti yo‘q. Suratning asl tiniqligi saqlanib, ko‘z sathida silliq
                chuqurlik va oltin quyosh nurlari bilan jonlantiriladi.
              </p>
            </article>

            <article className="glass-panel rounded-3xl p-6">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-300/15 text-amber-200 ring-1 ring-amber-200/25">
                <UserCheck className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-stone-50">
                3. Yerda bemalol yuring
              </h3>
              <p className="text-sm leading-relaxed text-stone-300">
                GTA uslubidagi silliq 1-shaxs yurish bilan manzillarni kezib chiqing yoki o‘zingiz
                yuklagan haqiqiy <strong className="text-amber-100">.glb</strong> 3D inson modelini
                ulab portal orqali kirib-chiqing.
              </p>
            </article>
          </div>

          <div className="animate-fade-up-delay-2 flex flex-col items-center gap-3.5 sm:flex-row">
            <button
              type="button"
              onClick={onGoToUpload}
              className="glass-primary inline-flex min-h-[56px] items-center gap-3 rounded-full px-8 text-base font-semibold sm:text-lg"
            >
              <span>Rasmlarimni qo‘shish</span>
              <ArrowRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onTrySample}
              className="glass-button inline-flex min-h-[56px] items-center gap-2.5 rounded-full px-7 text-base font-medium text-stone-200"
            >
              <Sparkles className="h-4 w-4 text-amber-200" />
              <span>Namuna bilan sinash</span>
            </button>
          </div>

          <p className="mt-7 inline-flex items-center gap-2 text-xs text-stone-400 sm:text-sm">
            <ShieldCheck className="h-4 w-4 text-emerald-300" />
            Suratlaringiz serverga yuborilmaydi — 100% qurilmangizda xavfsiz qayta ishlanadi.
          </p>
        </main>
      )}
    </div>
  )
}

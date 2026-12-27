import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react'
import { ErrorBoundary } from './components/common/ErrorBoundary'
import { TourCanvas } from './components/scene/TourCanvas'
import { SettingsDrawer } from './components/ui/SettingsDrawer'
import { TourHud } from './components/ui/TourHud'
import { UploadOverlay } from './components/ui/UploadOverlay'
import { UploadStudio } from './components/ui/UploadStudio'
import { WelcomeScreen } from './components/ui/WelcomeScreen'
import { detectRecommendedViewMode } from './engine/textureUtils'
import { ambientAudio } from './services/ambientAudio'
import { requestRemoteDepthMap } from './services/sceneApi'
import {
  DEFAULT_WALK_BOUNDS,
  MAX_TOUR_SCENES,
  type ComfortSettings,
  type MoveInputState,
  type SceneAsset,
  type SecurityNotice,
  type TourStage,
  type ViewMode,
} from './types/scene'
import {
  safeRevokeObjectUrl,
  validateAndSanitizeImage,
  validateGlbModelFile,
} from './utils/security'

/**
 * Hovli namunasi uchun haqiqiy ochiq g'ishtli pol chegarasi:
 * o'ngdagi tapchan/choynak va chap devor ustiga chiqib ketmaydi!
 */
const SAMPLE_SCENE: SceneAsset = {
  id: 'sample-hovli',
  title: 'Quyoshli o‘zbek hovlisi',
  subtitle: 'Namuna surat · 3D Chuqurlik',
  imageUrl: '/samples/hovli.jpg',
  depthUrl: null,
  depthSource: 'local-auto',
  aspectRatio: 16 / 9,
  width: 1920,
  height: 1080,
  recommendedMode: 'depth-parallax',
  isObjectUrl: false,
  isDepthObjectUrl: false,
  walkBounds: {
    zMin: 0.72,
    zMax: 2.85,
    nearLeft: -1.1,
    nearRight: 0.12,
    farLeft: -0.78,
    farRight: -0.05,
  },
  portalXZ: [-0.42, 0.92],
}

const DEFAULT_COMFORT_SETTINGS: ComfortSettings = {
  depthStrength: 0.9,
  moveSpeed: 0.85,
  lookSensitivity: 0.9,
  fov: 54,
  subtleAtmosphere: true,
  cameraViewStyle: 'first-person',
  showControls: true,
  showFloorMarker: true,
}

export function App() {
  // 1) welcome -> 2) upload (1..4 ta rasm) -> 3) tour (faqat shu yerda boshqaruv tugmalari chiqadi!)
  const [stage, setStage] = useState<TourStage>('welcome')
  const [scenes, setScenes] = useState<SceneAsset[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [mode, setMode] = useState<ViewMode>('depth-parallax')
  const [settings, setSettings] = useState<ComfortSettings>(DEFAULT_COMFORT_SETTINGS)
  const [isAudioOn, setIsAudioOn] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isSceneLoading, setIsSceneLoading] = useState(false)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const [notice, setNotice] = useState<SecurityNotice | null>(null)
  const [resetSignal, setResetSignal] = useState(0)
  const [travelerModelUrl, setTravelerModelUrl] = useState<string | null>(null)
  const [modelStatus, setModelStatus] = useState<'none' | 'loaded' | 'error'>('none')

  const depthInputRef = useRef<HTMLInputElement | null>(null)
  const glbInputRef = useRef<HTMLInputElement | null>(null)
  const travelerModelUrlRef = useRef<string | null>(null)
  const dragCounterRef = useRef(0)
  const noticeTimerRef = useRef<number | null>(null)
  const transitionRef = useRef(0)
  const latestScenesRef = useRef<SceneAsset[]>([])
  const moveInputRef = useRef<MoveInputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
  })

  useEffect(() => {
    latestScenesRef.current = scenes
  }, [scenes])

  useEffect(() => {
    travelerModelUrlRef.current = travelerModelUrl
  }, [travelerModelUrl])

  const activeScene = scenes[activeIndex] ?? null
  const nextScene =
    scenes.length > 1 ? scenes[(activeIndex + 1) % scenes.length] ?? null : null

  const showNotice = useCallback((tone: SecurityNotice['tone'], message: string) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
    setNotice({ id: Date.now(), tone, message })
    noticeTimerRef.current = window.setTimeout(
      () => setNotice(null),
      tone === 'error' ? 7000 : 4200,
    )
  }, [])

  // Xotira va audio tozalash
  useEffect(() => {
    return () => {
      latestScenesRef.current.forEach((s) => {
        safeRevokeObjectUrl(s.imageUrl, s.isObjectUrl)
        safeRevokeObjectUrl(s.depthUrl, s.isDepthObjectUrl)
      })
      safeRevokeObjectUrl(travelerModelUrlRef.current, true)
      ambientAudio.dispose()
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  // Suratni xavfsiz tekshirib ro'yxatga qo'shish (maksimal 4 ta)
  const handleAddFile = useCallback(
    async (file: File, targetIndex?: number) => {
      setIsUploading(true)
      const result = await validateAndSanitizeImage(file)
      if (!result.ok) {
        setIsUploading(false)
        showNotice('error', result.error)
        return
      }

      const payload = result.data
      const recommended = detectRecommendedViewMode(payload.width, payload.height)

      let depthUrl: string | null = null
      let depthSource: SceneAsset['depthSource'] = 'local-auto'
      let isDepthObjectUrl = false

      if (recommended === 'depth-parallax') {
        const remoteDepth = await requestRemoteDepthMap(file)
        if (remoteDepth) {
          depthUrl = remoteDepth.depthObjectUrl
          depthSource = 'remote-api'
          isDepthObjectUrl = true
        }
      }

      const newAsset: SceneAsset = {
        id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: payload.displayName,
        subtitle:
          recommended === 'panorama-360'
            ? '360° Panorama'
            : `${payload.width}×${payload.height} · 3D Chuqurlik`,
        imageUrl: payload.objectUrl,
        depthUrl,
        depthSource,
        aspectRatio: payload.aspectRatio,
        width: payload.width,
        height: payload.height,
        recommendedMode: recommended,
        isObjectUrl: true,
        isDepthObjectUrl,
        walkBounds: DEFAULT_WALK_BOUNDS,
        portalXZ: [0, 0.92],
      }

      setScenes((prev) => {
        if (typeof targetIndex === 'number' && targetIndex < prev.length) {
          const old = prev[targetIndex]
          safeRevokeObjectUrl(old.imageUrl, old.isObjectUrl)
          safeRevokeObjectUrl(old.depthUrl, old.isDepthObjectUrl)
          const copy = prev.slice()
          copy[targetIndex] = newAsset
          return copy
        }
        if (prev.length >= MAX_TOUR_SCENES) {
          safeRevokeObjectUrl(newAsset.imageUrl, true)
          safeRevokeObjectUrl(newAsset.depthUrl, isDepthObjectUrl)
          showNotice('warning', `Maksimal ${MAX_TOUR_SCENES} ta surat qo‘shish mumkin.`)
          return prev
        }
        return [...prev, newAsset]
      })

      setIsUploading(false)
      showNotice(
        'info',
        payload.exifStripped
          ? 'Surat xavfsiz tekshirildi (EXIF tozalandi) va marshrutga qo‘shildi.'
          : 'Surat marshrutga qo‘shildi.',
      )
    },
    [showNotice],
  )

  const handleRenameScene = useCallback((id: string, title: string) => {
    const clean = title.slice(0, 48)
    setScenes((prev) => prev.map((item) => (item.id === id ? { ...item, title: clean } : item)))
  }, [])

  const handleRemoveScene = useCallback((id: string) => {
    setScenes((prev) => {
      const target = prev.find((item) => item.id === id)
      if (target) {
        safeRevokeObjectUrl(target.imageUrl, target.isObjectUrl)
        safeRevokeObjectUrl(target.depthUrl, target.isDepthObjectUrl)
      }
      const next = prev.filter((item) => item.id !== id)
      setActiveIndex((idx) => (next.length === 0 ? 0 : Math.min(idx, next.length - 1)))
      return next
    })
  }, [])

  const handleStartTour = useCallback(() => {
    if (scenes.length === 0) return
    const first = scenes[0]
    setActiveIndex(0)
    setMode(first.recommendedMode)
    setIsSceneLoading(true)
    setIsSettingsOpen(false)
    setResetSignal((n) => n + 1)
    setStage('tour')
  }, [scenes])

  const handleTrySample = useCallback(() => {
    setScenes([SAMPLE_SCENE])
    setActiveIndex(0)
    setMode(SAMPLE_SCENE.recommendedMode)
    setIsSceneLoading(true)
    setIsSettingsOpen(false)
    setResetSignal((n) => n + 1)
    setStage('tour')
  }, [])

  // Portal yoki tugma orqali boshqa joyga silliq kino o'tish
  const transitionToScene = useCallback(
    (targetIdx: number) => {
      if (scenes.length === 0 || targetIdx === activeIndex || isTransitioning) return
      const normalized = ((targetIdx % scenes.length) + scenes.length) % scenes.length
      setIsTransitioning(true)

      const start = performance.now()
      const durationOut = 380

      const animateOut = (now: number) => {
        const p = Math.min(1, (now - start) / durationOut)
        transitionRef.current = p * p
        if (p < 1) {
          requestAnimationFrame(animateOut)
        } else {
          const next = scenes[normalized]
          setActiveIndex(normalized)
          setMode(next.recommendedMode)
          setResetSignal((n) => n + 1)

          const inStart = performance.now()
          const durationIn = 460
          const animateIn = (inNow: number) => {
            const ip = Math.min(1, (inNow - inStart) / durationIn)
            transitionRef.current = (1 - ip) * (1 - ip)
            if (ip < 1) {
              requestAnimationFrame(animateIn)
            } else {
              transitionRef.current = 0
              setIsTransitioning(false)
            }
          }
          requestAnimationFrame(animateIn)
        }
      }
      requestAnimationFrame(animateOut)
    },
    [scenes, activeIndex, isTransitioning],
  )

  const handleCustomDepthFile = useCallback(
    async (file: File) => {
      if (!activeScene) return
      const result = await validateAndSanitizeImage(file)
      if (!result.ok) {
        showNotice('error', result.error)
        return
      }
      setScenes((prev) =>
        prev.map((item, idx) => {
          if (idx !== activeIndex) return item
          safeRevokeObjectUrl(item.depthUrl, item.isDepthObjectUrl)
          return {
            ...item,
            depthUrl: result.data.objectUrl,
            depthSource: 'user-custom',
            isDepthObjectUrl: true,
          }
        }),
      )
      showNotice('info', 'Maxsus chuqurlik xaritasi qo‘llandi.')
    },
    [activeScene, activeIndex, showNotice],
  )

  const handleClearCustomDepth = useCallback(() => {
    setScenes((prev) =>
      prev.map((item, idx) => {
        if (idx !== activeIndex) return item
        safeRevokeObjectUrl(item.depthUrl, item.isDepthObjectUrl)
        return {
          ...item,
          depthUrl: null,
          depthSource: 'local-auto',
          isDepthObjectUrl: false,
        }
      }),
    )
    showNotice('info', 'Avtomatik chuqurlik xaritasi qayta yoqildi.')
  }, [activeIndex, showNotice])

  const onDepthInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void handleCustomDepthFile(file)
  }

  const handleGlbFile = useCallback(
    async (file: File) => {
      const result = await validateGlbModelFile(file)
      if (!result.ok) {
        showNotice('error', result.error)
        return
      }
      setTravelerModelUrl((prev) => {
        safeRevokeObjectUrl(prev, true)
        return result.data.objectUrl
      })
      setSettings((prev) => ({ ...prev, cameraViewStyle: 'third-person-glb' }))
      showNotice('info', `3D model yuklandi: ${result.data.displayName}`)
    },
    [showNotice],
  )

  const handleClearGlb = useCallback(() => {
    setTravelerModelUrl((prev) => {
      safeRevokeObjectUrl(prev, true)
      return null
    })
    setModelStatus('none')
    setSettings((prev) => ({ ...prev, cameraViewStyle: 'first-person' }))
    showNotice('info', "O'z ko'zingiz (1-shaxs) rejimiga qaytildi.")
  }, [showNotice])

  const onGlbInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void handleGlbFile(file)
  }

  const handleModelStatus = useCallback(
    (status: 'none' | 'loaded' | 'error') => {
      setModelStatus(status)
      if (status === 'error') {
        showNotice('error', "Yuklangan .glb 3D modelini o'qib bo'lmadi.")
      }
    },
    [showNotice],
  )

  const handleToggleAudio = useCallback(async () => {
    const playing = await ambientAudio.toggle()
    setIsAudioOn(playing)
  }, [])

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      showNotice('warning', 'Brauzeringiz to‘liq ekran rejimini hozircha qo‘llab-quvvatlamadi.')
    }
  }, [showNotice])

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (stage === 'welcome') return
    dragCounterRef.current += 1
    if (event.dataTransfer.types.includes('Files')) setIsDraggingFile(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1)
    if (dragCounterRef.current === 0) setIsDraggingFile(false)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragCounterRef.current = 0
    setIsDraggingFile(false)
    if (stage === 'welcome') return
    const file = event.dataTransfer.files?.[0]
    if (file) void handleAddFile(file)
  }

  const handleSceneReady = useCallback(() => setIsSceneLoading(false), [])
  const handleSceneError = useCallback(
    (message: string) => {
      setIsSceneLoading(false)
      showNotice('error', message)
    },
    [showNotice],
  )

  return (
    <ErrorBoundary>
      <div
        className="relative h-full w-full overflow-hidden bg-[#07090d]"
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <input
          ref={depthInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={onDepthInputChange}
          aria-hidden="true"
        />
        <input
          ref={glbInputRef}
          type="file"
          accept=".glb"
          className="hidden"
          onChange={onGlbInputChange}
          aria-hidden="true"
        />

        {/* 1-bosqich: Xush kelibsiz va sayt nima haqida */}
        {stage === 'welcome' && (
          <WelcomeScreen
            onGoToUpload={() => setStage('upload')}
            onTrySample={handleTrySample}
          />
        )}

        {/* 2-bosqich: 1–4 tagacha surat yuklash studiyasi */}
        {stage === 'upload' && (
          <UploadStudio
            scenes={scenes}
            isUploading={isUploading}
            onBack={() => setStage('welcome')}
            onAddFile={(file, slotIdx) => void handleAddFile(file, slotIdx)}
            onRenameScene={handleRenameScene}
            onRemoveScene={handleRemoveScene}
            onStartTour={handleStartTour}
            onTrySample={handleTrySample}
          />
        )}

        {/* 3-bosqich: Fotorealistik 3D Sayohat + Sayohatchi + Portallar */}
        {stage === 'tour' && activeScene && (
          <>
            <TourCanvas
              scene={activeScene}
              nextScene={nextScene}
              mode={mode}
              settings={settings}
              travelerModelUrl={travelerModelUrl}
              moveInputRef={moveInputRef}
              resetSignal={resetSignal}
              isTransitioning={isTransitioning}
              transitionRef={transitionRef}
              onEnterPortal={() => transitionToScene(activeIndex + 1)}
              onModelStatus={handleModelStatus}
              onSceneReady={handleSceneReady}
              onSceneError={handleSceneError}
            />

            {isSceneLoading && (
              <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center bg-[#07090d]/70 backdrop-blur-sm">
                <div className="glass-panel flex items-center gap-3 rounded-full px-6 py-3.5 text-sm text-stone-100">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-300" />
                  3D muhit tayyorlanmoqda...
                </div>
              </div>
            )}

            <TourHud
              scenes={scenes}
              activeIndex={activeIndex}
              mode={mode}
              viewStyle={settings.cameraViewStyle}
              showControls={settings.showControls}
              isAudioOn={isAudioOn}
              isFullscreen={isFullscreen}
              isSettingsOpen={isSettingsOpen}
              moveInputRef={moveInputRef}
              onOpenStudio={() => {
                setIsSettingsOpen(false)
                setStage('upload')
              }}
              onSelectScene={transitionToScene}
              onNextScene={() => transitionToScene(activeIndex + 1)}
              onPrevScene={() => transitionToScene(activeIndex - 1)}
              onToggleViewStyle={() => {
                if (settings.cameraViewStyle === 'first-person' && !travelerModelUrl) {
                  setIsSettingsOpen(true)
                  showNotice(
                    'info',
                    'Multfilm o‘yinchoq olib tashlandi. 3-shaxs yurish uchun Sozlamalardan haqiqiy .glb odam modelini yuklang.',
                  )
                  return
                }
                setSettings((prev) => ({
                  ...prev,
                  cameraViewStyle:
                    prev.cameraViewStyle === 'third-person-glb'
                      ? 'first-person'
                      : 'third-person-glb',
                }))
              }}
              onToggleControls={() =>
                setSettings((prev) => ({ ...prev, showControls: !prev.showControls }))
              }
              onToggleAudio={() => void handleToggleAudio()}
              onToggleFullscreen={() => void handleToggleFullscreen()}
              onToggleSettings={() => setIsSettingsOpen((open) => !open)}
              onResetView={() => setResetSignal((n) => n + 1)}
            />

            <SettingsDrawer
              isOpen={isSettingsOpen}
              mode={mode}
              settings={settings}
              depthSource={activeScene.depthSource}
              modelStatus={modelStatus}
              onClose={() => setIsSettingsOpen(false)}
              onChangeMode={setMode}
              onChangeSettings={setSettings}
              onUploadDepthClick={() => depthInputRef.current?.click()}
              onClearCustomDepth={handleClearCustomDepth}
              onUploadGlbClick={() => glbInputRef.current?.click()}
              onClearGlb={handleClearGlb}
            />
          </>
        )}

        <UploadOverlay
          isDraggingFile={isDraggingFile}
          notice={notice}
          onDismissNotice={() => setNotice(null)}
        />
      </div>
    </ErrorBoundary>
  )
}

export default App

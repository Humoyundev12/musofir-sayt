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
import { TopBar } from './components/ui/TopBar'
import { TouchControls } from './components/ui/TouchControls'
import { UploadOverlay } from './components/ui/UploadOverlay'
import { WelcomeHint } from './components/ui/WelcomeHint'
import { detectRecommendedViewMode } from './engine/textureUtils'
import { ambientAudio } from './services/ambientAudio'
import { requestRemoteDepthMap } from './services/sceneApi'
import type {
  ComfortSettings,
  MoveInputState,
  SampleSceneDefinition,
  SceneAsset,
  SecurityNotice,
  ViewMode,
} from './types/scene'
import { safeRevokeObjectUrl, validateAndSanitizeImage } from './utils/security'

const SAMPLE_SCENES: SampleSceneDefinition[] = [
  {
    id: 'sample-hovli',
    title: 'Quyoshli o‘zbek hovlisi',
    subtitle: 'Namuna surat · 3D Chuqurlik',
    imageUrl: '/samples/hovli.jpg',
    recommendedMode: 'depth-parallax',
  },
]

const INITIAL_SCENE: SceneAsset = {
  id: SAMPLE_SCENES[0].id,
  title: SAMPLE_SCENES[0].title,
  subtitle: SAMPLE_SCENES[0].subtitle,
  imageUrl: SAMPLE_SCENES[0].imageUrl,
  depthUrl: null,
  depthSource: 'local-auto',
  aspectRatio: 16 / 9,
  width: 1920,
  height: 1080,
  recommendedMode: 'depth-parallax',
  isObjectUrl: false,
  isDepthObjectUrl: false,
}

const DEFAULT_COMFORT_SETTINGS: ComfortSettings = {
  depthStrength: 0.78,
  moveSpeed: 0.75,
  lookSensitivity: 0.85,
  fov: 54,
  subtleAtmosphere: true,
}

export function App() {
  const [scene, setScene] = useState<SceneAsset>(INITIAL_SCENE)
  const [mode, setMode] = useState<ViewMode>(INITIAL_SCENE.recommendedMode)
  const [settings, setSettings] = useState<ComfortSettings>(DEFAULT_COMFORT_SETTINGS)
  const [isAudioOn, setIsAudioOn] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isSceneLoading, setIsSceneLoading] = useState(true)
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const [showMobileHint, setShowMobileHint] = useState(true)
  const [notice, setNotice] = useState<SecurityNotice | null>(null)
  const [resetSignal, setResetSignal] = useState(0)

  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const depthInputRef = useRef<HTMLInputElement | null>(null)
  const dragCounterRef = useRef(0)
  const noticeTimerRef = useRef<number | null>(null)
  const latestSceneRef = useRef<SceneAsset>(INITIAL_SCENE)
  const moveInputRef = useRef<MoveInputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
  })

  useEffect(() => {
    latestSceneRef.current = scene
  }, [scene])

  const showNotice = useCallback((tone: SecurityNotice['tone'], message: string) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
    }
    setNotice({ id: Date.now(), tone, message })
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null)
    }, tone === 'error' ? 7000 : 4800)
  }, [])

  // Unmount bo'lganda object URL va audio resurslarini tozalash
  useEffect(() => {
    return () => {
      const current = latestSceneRef.current
      safeRevokeObjectUrl(current.imageUrl, current.isObjectUrl)
      safeRevokeObjectUrl(current.depthUrl, current.isDepthObjectUrl)
      ambientAudio.dispose()
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
    }
  }, [])

  // Fullscreen holatini kuzatish
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const applyNewScene = useCallback((next: SceneAsset) => {
    setScene((prev) => {
      if (prev.imageUrl !== next.imageUrl) {
        safeRevokeObjectUrl(prev.imageUrl, prev.isObjectUrl)
      }
      if (prev.depthUrl !== next.depthUrl) {
        safeRevokeObjectUrl(prev.depthUrl, prev.isDepthObjectUrl)
      }
      return next
    })
  }, [])

  const handlePhotoFile = useCallback(
    async (file: File) => {
      setIsUploading(true)
      const result = await validateAndSanitizeImage(file)
      if (!result.ok) {
        setIsUploading(false)
        showNotice('error', result.error)
        return
      }

      const payload = result.data
      const recommended = detectRecommendedViewMode(payload.width, payload.height)

      // Ixtiyoriy: agar .env da VITE_DEPTH_API_ENDPOINT sozlangan bo'lsa, chuqurlik xaritasini so'raydi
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

      const nextScene: SceneAsset = {
        id: `upload-${Date.now()}`,
        title: payload.displayName,
        subtitle:
          recommended === 'panorama-360'
            ? '360° Panorama surat'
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
      }

      setIsSceneLoading(true)
      applyNewScene(nextScene)
      setMode(recommended)
      setResetSignal((n) => n + 1)
      setIsUploading(false)

      showNotice(
        'info',
        payload.exifStripped
          ? 'Surat xavfsiz tekshirildi (EXIF tozalandi) va 3D muhitga tayyorlandi.'
          : 'Surat xavfsiz yuklandi va 3D muhitga tayyorlandi.',
      )
    },
    [applyNewScene, showNotice],
  )

  const handleCustomDepthFile = useCallback(
    async (file: File) => {
      const result = await validateAndSanitizeImage(file)
      if (!result.ok) {
        showNotice('error', result.error)
        return
      }
      setScene((prev) => {
        safeRevokeObjectUrl(prev.depthUrl, prev.isDepthObjectUrl)
        return {
          ...prev,
          depthUrl: result.data.objectUrl,
          depthSource: 'user-custom',
          isDepthObjectUrl: true,
        }
      })
      showNotice('info', 'Maxsus chuqurlik xaritasi (Depth Map) qo‘llandi.')
    },
    [showNotice],
  )

  const handleClearCustomDepth = useCallback(() => {
    setScene((prev) => {
      safeRevokeObjectUrl(prev.depthUrl, prev.isDepthObjectUrl)
      return {
        ...prev,
        depthUrl: null,
        depthSource: 'local-auto',
        isDepthObjectUrl: false,
      }
    })
    showNotice('info', 'Avtomatik chuqurlik xaritasi qayta yoqildi.')
  }, [showNotice])

  const handleSelectSample = useCallback(
    (sample: SampleSceneDefinition) => {
      setIsSceneLoading(true)
      applyNewScene({
        id: sample.id,
        title: sample.title,
        subtitle: sample.subtitle,
        imageUrl: sample.imageUrl,
        depthUrl: null,
        depthSource: 'local-auto',
        aspectRatio: 16 / 9,
        width: 1920,
        height: 1080,
        recommendedMode: sample.recommendedMode,
        isObjectUrl: false,
        isDepthObjectUrl: false,
      })
      setMode(sample.recommendedMode)
      setResetSignal((n) => n + 1)
      setIsSettingsOpen(false)
    },
    [applyNewScene],
  )

  const onPhotoInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) {
      void handlePhotoFile(file)
    }
  }

  const onDepthInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) {
      void handleCustomDepthFile(file)
    }
  }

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
    dragCounterRef.current += 1
    if (event.dataTransfer.types.includes('Files')) {
      setIsDraggingFile(true)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1)
    if (dragCounterRef.current === 0) {
      setIsDraggingFile(false)
    }
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragCounterRef.current = 0
    setIsDraggingFile(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      void handlePhotoFile(file)
    }
  }

  const handleSceneReady = useCallback(() => {
    setIsSceneLoading(false)
  }, [])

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
        className="relative h-full w-full overflow-hidden bg-[#0b0d10]"
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {/* Yashirin xavfsiz fayl inputlari */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={onPhotoInputChange}
          aria-hidden="true"
        />
        <input
          ref={depthInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={onDepthInputChange}
          aria-hidden="true"
        />

        {/* Fotorealistik 3D sahna */}
        <TourCanvas
          scene={scene}
          mode={mode}
          settings={settings}
          moveInputRef={moveInputRef}
          resetSignal={resetSignal}
          onSceneReady={handleSceneReady}
          onSceneError={handleSceneError}
        />

        {/* Sokin yuklanish indikatori */}
        {isSceneLoading && (
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center bg-[#0b0d10]/60 backdrop-blur-sm transition-opacity">
            <div className="glass-panel flex items-center gap-3 rounded-2xl px-6 py-4 text-base text-stone-100">
              <span className="h-3 w-3 animate-pulse rounded-full bg-amber-300" />
              Fotorealistik 3D muhit tayyorlanmoqda...
            </div>
          </div>
        )}

        {/* Yuqori minimal panel */}
        <TopBar
          sceneTitle={scene.title}
          sceneSubtitle={scene.subtitle}
          isAudioOn={isAudioOn}
          isFullscreen={isFullscreen}
          isSettingsOpen={isSettingsOpen}
          isUploading={isUploading}
          onUploadClick={() => photoInputRef.current?.click()}
          onToggleAudio={() => void handleToggleAudio()}
          onToggleFullscreen={() => void handleToggleFullscreen()}
          onToggleSettings={() => setIsSettingsOpen((open) => !open)}
          onResetView={() => setResetSignal((n) => n + 1)}
        />

        {/* Sozlamalar paneli */}
        <SettingsDrawer
          isOpen={isSettingsOpen}
          mode={mode}
          settings={settings}
          depthSource={scene.depthSource}
          samples={SAMPLE_SCENES}
          activeSceneId={scene.id}
          onClose={() => setIsSettingsOpen(false)}
          onChangeMode={setMode}
          onChangeSettings={setSettings}
          onSelectSample={handleSelectSample}
          onUploadDepthClick={() => depthInputRef.current?.click()}
          onClearCustomDepth={handleClearCustomDepth}
        />

        {/* Telefon va kompyuter uchun sodda yurish tugmalari */}
        <TouchControls mode={mode} moveInputRef={moveInputRef} />

        {/* Mobil foydalanuvchilar uchun sokin maslahat */}
        <WelcomeHint visible={showMobileHint} onDismiss={() => setShowMobileHint(false)} />

        {/* Drag-and-drop va xavfsizlik xabarlari */}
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

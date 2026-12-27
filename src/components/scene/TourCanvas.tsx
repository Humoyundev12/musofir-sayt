import { useCallback, useRef, useState, type MutableRefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { AtmosphereMotes } from './AtmosphereMotes'
import { CameraController } from './CameraController'
import { DepthParallaxScene } from './DepthParallaxScene'
import { FollowCamera } from './FollowCamera'
import { GroundWalkMarker } from './GroundWalkMarker'
import { PanoramaScene } from './PanoramaScene'
import { ScenePortal } from './ScenePortal'
import { TravelerFigure } from './TravelerFigure'
import type {
  ComfortSettings,
  MoveInputState,
  SceneAsset,
  TravelerTelemetry,
  ViewMode,
} from '../../types/scene'

interface TourCanvasProps {
  scene: SceneAsset
  nextScene: SceneAsset | null
  mode: ViewMode
  settings: ComfortSettings
  travelerModelUrl: string | null
  moveInputRef: MutableRefObject<MoveInputState>
  resetSignal: number
  isTransitioning: boolean
  transitionRef: MutableRefObject<number>
  onEnterPortal: () => void
  onModelStatus: (status: 'none' | 'loaded' | 'error') => void
  onSceneReady: () => void
  onSceneError: (message: string) => void
}

const GROUND_Y = -1.26

export function TourCanvas({
  scene,
  nextScene,
  mode,
  settings,
  travelerModelUrl,
  moveInputRef,
  resetSignal,
  isTransitioning,
  transitionRef,
  onEnterPortal,
  onModelStatus,
  onSceneReady,
  onSceneError,
}: TourCanvasProps) {
  const parallaxOffsetRef = useRef(new THREE.Vector2(0, 0))
  const zoomFactorRef = useRef(1.03)
  const travelerRef = useRef<TravelerTelemetry>({
    x: 0,
    z: scene.walkBounds.zMax - 0.35,
    facingYaw: 0,
    speed: 0,
    isMoving: false,
    depthScale: 0.95,
  })
  const [contextLost, setContextLost] = useState(false)
  const [hasLoadedModel, setHasLoadedModel] = useState(false)

  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || window.matchMedia?.('(pointer: coarse)').matches)

  const handleModelStatus = useCallback(
    (status: 'none' | 'loaded' | 'error') => {
      setHasLoadedModel(status === 'loaded')
      onModelStatus(status)
    },
    [onModelStatus],
  )

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      gl.outputColorSpace = THREE.SRGBColorSpace
      const dom = gl.domElement
      const onLost = (event: Event) => {
        event.preventDefault()
        setContextLost(true)
        onSceneError('Grafik karta (WebGL) ulanishi vaqtincha uzildi. Qayta tiklanmoqda...')
      }
      const onRestored = () => {
        setContextLost(false)
        onSceneReady()
      }
      dom.addEventListener('webglcontextlost', onLost, false)
      dom.addEventListener('webglcontextrestored', onRestored, false)
    },
    [onSceneError, onSceneReady],
  )

  const portalPos: [number, number, number] = [scene.portalXZ[0], 0, scene.portalXZ[1]]
  const isFollowCameraActive =
    mode === 'depth-parallax' &&
    settings.cameraViewStyle === 'third-person-glb' &&
    hasLoadedModel

  return (
    <div className="relative h-full w-full touch-none bg-[#07090d]">
      <Canvas
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        camera={{
          position: [0, 0, mode === 'panorama-360' ? 0.01 : 4.25],
          fov: mode === 'panorama-360' ? 68 : isMobile ? Math.max(settings.fov, 60) : settings.fov,
          near: 0.05,
          far: 120,
        }}
        gl={{
          antialias: !isMobile,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        onCreated={handleCreated}
      >
        <color attach="background" args={['#07090d']} />

        {/* Yumshoq tabiiy yorug'lik (haqiqiy .glb model uchun) */}
        <hemisphereLight args={['#fff5e2', '#1c2433', 1.25]} />
        <directionalLight position={[3, 5, 5]} intensity={1.5} color="#ffebc5" />
        <directionalLight position={[-3, 2, 2]} intensity={0.45} color="#a9c5f0" />

        <CameraController
          mode={mode}
          settings={settings}
          walkBounds={scene.walkBounds}
          moveInputRef={moveInputRef}
          travelerRef={travelerRef}
          resetSignal={resetSignal}
          parallaxOffsetRef={parallaxOffsetRef}
          zoomFactorRef={zoomFactorRef}
          hasPortal={mode === 'depth-parallax' && Boolean(nextScene)}
          portalPosition={[portalPos[0], portalPos[2]]}
          onEnterPortal={onEnterPortal}
          isTransitioning={isTransitioning}
          hasRealGlbModel={hasLoadedModel}
          followCameraActive={isFollowCameraActive}
        />

        {/* GTA uslubidagi 360° silliq ergashuvchi uchinchi shaxs kamerasi (Raycaster bilan) */}
        <FollowCamera
          targetRef={travelerRef}
          groundY={GROUND_Y}
          enabled={isFollowCameraActive}
          offset={[0, 1.35, 3.8]}
          lookAheadDistance={1.45}
          returnDelaySeconds={2.5}
          sensitivity={settings.lookSensitivity}
          minDistance={1.4}
          maxDistance={6.5}
          resetSignal={resetSignal}
          parallaxOffsetRef={parallaxOffsetRef}
        />

        {mode === 'panorama-360' ? (
          <PanoramaScene scene={scene} onReady={onSceneReady} onError={onSceneError} />
        ) : (
          <>
            <DepthParallaxScene
              scene={scene}
              settings={settings}
              parallaxOffsetRef={parallaxOffsetRef}
              zoomFactorRef={zoomFactorRef}
              transitionRef={transitionRef}
              onReady={onSceneReady}
              onError={onSceneError}
            />

            {/* Nafis yer ustidagi qadam nishoni (mebel ustiga chiqmasdan pol chizig'ida!) */}
            <GroundWalkMarker
              visible={settings.showFloorMarker}
              telemetryRef={travelerRef}
              groundY={GROUND_Y}
            />

            {/* Haqiqiy rigged .glb inson modeli (multfilm kapsula o'yinchoq YO'Q!) */}
            <TravelerFigure
              visible={settings.cameraViewStyle === 'third-person-glb'}
              modelUrl={travelerModelUrl}
              telemetryRef={travelerRef}
              groundY={GROUND_Y}
              onModelStatus={handleModelStatus}
            />

            {/* Keyingi orzudagi manzilga portal (faqat pol yo'lakchasida joylashadi) */}
            {nextScene && (
              <ScenePortal
                nextScene={nextScene}
                groundY={GROUND_Y}
                position={portalPos}
                onClickPortal={onEnterPortal}
              />
            )}

            <AtmosphereMotes visible={settings.subtleAtmosphere} />
          </>
        )}
      </Canvas>

      {contextLost && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-[#07090d]/85 backdrop-blur-md">
          <p className="glass-panel rounded-2xl px-6 py-4 text-lg text-stone-100">
            3D ko‘rinish qayta tiklanmoqda...
          </p>
        </div>
      )}
    </div>
  )
}

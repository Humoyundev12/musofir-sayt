import { useCallback, useRef, useState, type MutableRefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { AtmosphereMotes } from './AtmosphereMotes'
import { CameraController } from './CameraController'
import { DepthParallaxScene } from './DepthParallaxScene'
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
  moveInputRef: MutableRefObject<MoveInputState>
  resetSignal: number
  isTransitioning: boolean
  transitionRef: MutableRefObject<number>
  onEnterPortal: () => void
  onSceneReady: () => void
  onSceneError: (message: string) => void
}

const GROUND_Y = -1.18
const PORTAL_POS: [number, number, number] = [0, 0, 0.88]

export function TourCanvas({
  scene,
  nextScene,
  mode,
  settings,
  moveInputRef,
  resetSignal,
  isTransitioning,
  transitionRef,
  onEnterPortal,
  onSceneReady,
  onSceneError,
}: TourCanvasProps) {
  const parallaxOffsetRef = useRef(new THREE.Vector2(0, 0))
  const zoomFactorRef = useRef(1.04)
  const travelerRef = useRef<TravelerTelemetry>({
    x: 0,
    z: 2.05,
    facingYaw: 0,
    speed: 0,
    isMoving: false,
  })
  const [contextLost, setContextLost] = useState(false)
  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || window.matchMedia?.('(pointer: coarse)').matches)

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

  return (
    <div className="relative h-full w-full touch-none bg-[#07090d]">
      <Canvas
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        camera={{
          position: [0, 0.02, mode === 'panorama-360' ? 0.01 : 4.4],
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

        {/* Tabiiy yumshoq yorug'lik (sayohatchi figurasi uchun) */}
        <hemisphereLight args={['#fff3db', '#1c2433', 1.15]} />
        <directionalLight position={[3, 4, 5]} intensity={1.45} color="#ffe8be" />
        <directionalLight position={[-3, 1, 2]} intensity={0.45} color="#a9c5f0" />

        <CameraController
          mode={mode}
          settings={settings}
          moveInputRef={moveInputRef}
          travelerRef={travelerRef}
          resetSignal={resetSignal}
          parallaxOffsetRef={parallaxOffsetRef}
          zoomFactorRef={zoomFactorRef}
          hasPortal={mode === 'depth-parallax' && Boolean(nextScene)}
          portalPosition={[PORTAL_POS[0], PORTAL_POS[2]]}
          onEnterPortal={onEnterPortal}
          isTransitioning={isTransitioning}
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

            {/* Sayohatchi figurasi ("odamcha") */}
            <TravelerFigure
              visible={settings.cameraViewStyle === 'third-person'}
              telemetryRef={travelerRef}
              groundY={GROUND_Y}
            />

            {/* Keyingi orzudagi joyga olib o'tuvchi portal (2–4 ta rasm qo'shilganda) */}
            {nextScene && (
              <ScenePortal
                nextScene={nextScene}
                groundY={GROUND_Y}
                position={PORTAL_POS}
                onClickPortal={onEnterPortal}
              />
            )}

            {/* Tirik muhit uchun o'ta nozik quyosh chang zarrachalari */}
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

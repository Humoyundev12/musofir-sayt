import { useCallback, useRef, useState, type MutableRefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { CameraController } from './CameraController'
import { DepthParallaxScene } from './DepthParallaxScene'
import { PanoramaScene } from './PanoramaScene'
import type { ComfortSettings, MoveInputState, SceneAsset, ViewMode } from '../../types/scene'

interface TourCanvasProps {
  scene: SceneAsset
  mode: ViewMode
  settings: ComfortSettings
  moveInputRef: MutableRefObject<MoveInputState>
  resetSignal: number
  onSceneReady: () => void
  onSceneError: (message: string) => void
}

export function TourCanvas({
  scene,
  mode,
  settings,
  moveInputRef,
  resetSignal,
  onSceneReady,
  onSceneError,
}: TourCanvasProps) {
  const parallaxOffsetRef = useRef(new THREE.Vector2(0, 0))
  const zoomFactorRef = useRef(1.06)
  const [contextLost, setContextLost] = useState(false)

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      gl.outputColorSpace = THREE.SRGBColorSpace
      const dom = gl.domElement
      const onLost = (event: Event) => {
        event.preventDefault()
        setContextLost(true)
        onSceneError("Grafik karta (WebGL) ulanishi vaqtincha uzildi. Qayta tiklanmoqda...")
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
    <div className="relative h-full w-full bg-[#0b0d10]">
      <Canvas
        dpr={[1, 2]}
        camera={{
          position: [0, 0, mode === 'panorama-360' ? 0.01 : 4.2],
          fov: mode === 'panorama-360' ? 68 : settings.fov,
          near: 0.05,
          far: 120,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        onCreated={handleCreated}
      >
        <color attach="background" args={['#0b0d10']} />
        <CameraController
          mode={mode}
          settings={settings}
          moveInputRef={moveInputRef}
          resetSignal={resetSignal}
          parallaxOffsetRef={parallaxOffsetRef}
          zoomFactorRef={zoomFactorRef}
        />

        {mode === 'panorama-360' ? (
          <PanoramaScene scene={scene} onReady={onSceneReady} onError={onSceneError} />
        ) : (
          <DepthParallaxScene
            scene={scene}
            settings={settings}
            parallaxOffsetRef={parallaxOffsetRef}
            zoomFactorRef={zoomFactorRef}
            onReady={onSceneReady}
            onError={onSceneError}
          />
        )}
      </Canvas>

      {contextLost && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d10]/80 backdrop-blur-md">
          <p className="glass-panel rounded-2xl px-6 py-4 text-lg text-stone-100">
            3D ko‘rinish qayta tiklanmoqda...
          </p>
        </div>
      )}
    </div>
  )
}

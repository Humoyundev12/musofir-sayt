import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { estimateDepthCanvasFromImage } from '../../engine/depthEstimator'
import {
  DEPTH_PARALLAX_FRAGMENT_SHADER,
  DEPTH_PARALLAX_VERTEX_SHADER,
} from '../../engine/depthParallaxShader'
import {
  configurePhotoTexture,
  disposeTextureSafe,
  loadImageElement,
} from '../../engine/textureUtils'
import type { ComfortSettings, SceneAsset } from '../../types/scene'

interface DepthParallaxSceneProps {
  scene: SceneAsset
  settings: ComfortSettings
  parallaxOffsetRef: MutableRefObject<THREE.Vector2>
  zoomFactorRef: MutableRefObject<number>
  transitionRef: MutableRefObject<number>
  onReady?: () => void
  onError?: (message: string) => void
}

export function DepthParallaxScene({
  scene,
  settings,
  parallaxOffsetRef,
  zoomFactorRef,
  transitionRef,
  onReady,
  onError,
}: DepthParallaxSceneProps) {
  const { gl, size } = useThree()
  const materialRef = useRef<THREE.ShaderMaterial | null>(null)
  const [colorTexture, setColorTexture] = useState<THREE.Texture | null>(null)
  const [depthTexture, setDepthTexture] = useState<THREE.Texture | null>(null)
  const [aspect, setAspect] = useState(scene.aspectRatio || 16 / 9)
  const colorTexRef = useRef<THREE.Texture | null>(null)
  const depthTexRef = useRef<THREE.Texture | null>(null)

  useEffect(() => {
    let cancelled = false
    let createdColor: THREE.Texture | null = null
    let createdDepth: THREE.Texture | null = null

    async function load() {
      try {
        const maxAniso = gl.capabilities.getMaxAnisotropy()
        const img = await loadImageElement(scene.imageUrl)
        if (cancelled) return

        createdColor = configurePhotoTexture(new THREE.Texture(img), maxAniso, true)

        if (scene.depthUrl) {
          const depthImg = await loadImageElement(scene.depthUrl)
          if (cancelled) {
            disposeTextureSafe(createdColor)
            return
          }
          createdDepth = configurePhotoTexture(
            new THREE.Texture(depthImg),
            Math.min(4, maxAniso),
            false,
          )
        } else {
          const depthCanvas = estimateDepthCanvasFromImage(img, img.naturalWidth, img.naturalHeight)
          createdDepth = configurePhotoTexture(new THREE.CanvasTexture(depthCanvas), 4, false)
        }

        setAspect(img.naturalWidth / Math.max(1, img.naturalHeight))
        disposeTextureSafe(colorTexRef.current)
        disposeTextureSafe(depthTexRef.current)
        colorTexRef.current = createdColor
        depthTexRef.current = createdDepth
        setColorTexture(createdColor)
        setDepthTexture(createdDepth)
        onReady?.()
      } catch (err) {
        if (!cancelled) {
          disposeTextureSafe(createdColor)
          disposeTextureSafe(createdDepth)
          onError?.(err instanceof Error ? err.message : "Suratni 3D sahnaga yuklab bo'lmadi.")
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.imageUrl, scene.depthUrl, gl])

  useEffect(() => {
    return () => {
      disposeTextureSafe(colorTexRef.current)
      disposeTextureSafe(depthTexRef.current)
      colorTexRef.current = null
      depthTexRef.current = null
    }
  }, [])

  // Tabiiy keng kadr (oldingi 1.48x ortiqcha kesish tuzatildi!)
  // Plane z = -0.35 da joylashadi, kamera z ≈ 3.5..4.4 atrofida.
  const planeSize = useMemo(() => {
    const viewAspect = size.width / Math.max(1, size.height)
    const distance = 5.4
    const vFovRad = (settings.fov * Math.PI) / 180
    const visibleHeight = 2 * Math.tan(vFovRad / 2) * distance
    const visibleWidth = visibleHeight * viewAspect

    // Faqat juda oz xavfsiz chet (1.16x) — rasm to'liq nafas oladi!
    const overscan = 1.16
    let width = visibleWidth * overscan
    let height = width / Math.max(0.2, aspect)

    if (height < visibleHeight * overscan) {
      height = visibleHeight * overscan
      width = height * aspect
    }
    return { width, height }
  }, [size.width, size.height, aspect, settings.fov])

  const hasTrueDepthMap = scene.depthSource === 'user-custom' || scene.depthSource === 'remote-api'

  const uniforms = useMemo(
    () => ({
      uColorMap: { value: null as THREE.Texture | null },
      uDepthMap: { value: null as THREE.Texture | null },
      uParallaxOffset: { value: new THREE.Vector2(0, 0) },
      uDepthScale: { value: 0.9 },
      uMeshDisplacement: { value: 0.16 },
      uCurvature: { value: 0.28 },
      uUseHighRelief: { value: 0.0 },
      uZoom: { value: 1.03 },
      uTime: { value: 0 },
      uAtmosphere: { value: 1.0 },
      uTransition: { value: 0 },
    }),
    [],
  )

  useEffect(() => {
    if (!materialRef.current) return
    materialRef.current.uniforms.uColorMap.value = colorTexture
    materialRef.current.uniforms.uDepthMap.value = depthTexture
    materialRef.current.needsUpdate = true
  }, [colorTexture, depthTexture])

  useFrame((state) => {
    const mat = materialRef.current
    if (!mat) return
    mat.uniforms.uParallaxOffset.value.copy(parallaxOffsetRef.current)
    mat.uniforms.uDepthScale.value = THREE.MathUtils.lerp(
      mat.uniforms.uDepthScale.value,
      settings.depthStrength,
      0.08,
    )
    mat.uniforms.uUseHighRelief.value = hasTrueDepthMap ? 1.0 : 0.0
    mat.uniforms.uMeshDisplacement.value = hasTrueDepthMap ? 0.42 : 0.14
    mat.uniforms.uZoom.value = zoomFactorRef.current
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uAtmosphere.value = THREE.MathUtils.lerp(
      mat.uniforms.uAtmosphere.value,
      settings.subtleAtmosphere ? 1.0 : 0.0,
      0.05,
    )
    mat.uniforms.uTransition.value = transitionRef.current
  })

  const isMobile = size.width < 768

  if (!colorTexture || !depthTexture) return null

  return (
    <mesh position={[0, 0, -0.35]} frustumCulled={false} userData={{ cameraCollider: true }}>
      <planeGeometry args={[planeSize.width, planeSize.height, isMobile ? 72 : 112, isMobile ? 48 : 72]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={DEPTH_PARALLAX_VERTEX_SHADER}
        fragmentShader={DEPTH_PARALLAX_FRAGMENT_SHADER}
        uniforms={uniforms}
        toneMapped
      />
    </mesh>
  )
}

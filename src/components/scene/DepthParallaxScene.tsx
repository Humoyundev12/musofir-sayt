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
  onReady?: () => void
  onError?: (message: string) => void
}

export function DepthParallaxScene({
  scene,
  settings,
  parallaxOffsetRef,
  zoomFactorRef,
  onReady,
  onError,
}: DepthParallaxSceneProps) {
  const { gl, viewport } = useThree()
  const materialRef = useRef<THREE.ShaderMaterial | null>(null)
  const [colorTexture, setColorTexture] = useState<THREE.Texture | null>(null)
  const [depthTexture, setDepthTexture] = useState<THREE.Texture | null>(null)
  const [aspect, setAspect] = useState(scene.aspectRatio || 16 / 9)

  const colorTexRef = useRef<THREE.Texture | null>(null)
  const depthTexRef = useRef<THREE.Texture | null>(null)

  // Rasm va chuqurlik xaritasini xavfsiz yuklash (memory-leak'siz disposal bilan)
  useEffect(() => {
    let cancelled = false
    let createdColor: THREE.Texture | null = null
    let createdDepth: THREE.Texture | null = null

    async function load() {
      try {
        const maxAniso = gl.capabilities.getMaxAnisotropy()
        const img = await loadImageElement(scene.imageUrl)
        if (cancelled) return

        const tex = new THREE.Texture(img)
        createdColor = configurePhotoTexture(tex, maxAniso, true)

        let depthTex: THREE.Texture
        if (scene.depthUrl) {
          const depthImg = await loadImageElement(scene.depthUrl)
          if (cancelled) {
            disposeTextureSafe(createdColor)
            return
          }
          depthTex = configurePhotoTexture(new THREE.Texture(depthImg), Math.min(4, maxAniso), false)
        } else {
          // Qurilmaning o'zida tezkor va silliq chuqurlik xaritasi yaratish
          const depthCanvas = estimateDepthCanvasFromImage(img, img.naturalWidth, img.naturalHeight)
          depthTex = configurePhotoTexture(new THREE.CanvasTexture(depthCanvas), 4, false)
        }
        createdDepth = depthTex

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

  // Unmount bo'lganda GPU xotirasini tozalash
  useEffect(() => {
    return () => {
      disposeTextureSafe(colorTexRef.current)
      disposeTextureSafe(depthTexRef.current)
      colorTexRef.current = null
      depthTexRef.current = null
    }
  }, [])

  // Ekran o'lchamiga qarab suratni kesmasdan va chetlari ko'rinmaydigan darajada keng ko'rsatish
  const planeSize = useMemo(() => {
    const viewAspect = viewport.width / Math.max(0.01, viewport.height)
    const overscan = 1.48
    const baseHeight = Math.max(viewport.height * overscan, 6.2)
    let width = baseHeight * aspect
    let height = baseHeight

    if (viewAspect < aspect) {
      height = Math.max(baseHeight, (viewport.width * overscan) / Math.max(0.2, aspect))
      width = height * aspect
    } else {
      width = Math.max(width, viewport.width * overscan)
      height = width / Math.max(0.2, aspect)
    }
    return { width, height }
  }, [viewport.width, viewport.height, aspect])

  const uniforms = useMemo(
    () => ({
      uColorMap: { value: null as THREE.Texture | null },
      uDepthMap: { value: null as THREE.Texture | null },
      uParallaxOffset: { value: new THREE.Vector2(0, 0) },
      uDepthScale: { value: 0.78 },
      uMeshDisplacement: { value: 0.42 },
      uCurvature: { value: 0.24 },
      uZoom: { value: 1.06 },
      uTime: { value: 0 },
      uAtmosphere: { value: 1.0 },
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
    mat.uniforms.uZoom.value = zoomFactorRef.current
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uAtmosphere.value = THREE.MathUtils.lerp(
      mat.uniforms.uAtmosphere.value,
      settings.subtleAtmosphere ? 1.0 : 0.0,
      0.05,
    )
  })

  if (!colorTexture || !depthTexture) {
    return null
  }

  return (
    <mesh position={[0, 0, 0]} frustumCulled={false}>
      <planeGeometry args={[planeSize.width, planeSize.height, 96, 64]} />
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

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { TravelerTelemetry } from '../../types/scene'

interface TravelerFigureProps {
  visible: boolean
  modelUrl: string | null
  telemetryRef: MutableRefObject<TravelerTelemetry>
  groundY: number
  onModelStatus?: (status: 'none' | 'loaded' | 'error') => void
}

/**
 * Multfilm kapsula / kubiklardan MUTLAQO voz kechildi!
 *
 * - Agar foydalanuvchi haqiqiy rigged 3D inson modelini (.glb) yuklasa
 *   (yoki public/models/traveler.glb qo'ysa), u silliq animatsiya, yerdagi
 *   kontakt soya va chuqurlik bo'yicha real masshtab (uzoqlashganda kichrayish)
 *   bilan yuradi.
 * - Agar .glb model berilmagan bo'lsa, hech qanday multfilm o'yinchoq chizilmaydi —
 *   faqat GTA / Matterport uslubidagi nafis yer ustidagi qadam halqasi ko'rinadi.
 */
export function TravelerFigure({
  visible,
  modelUrl,
  telemetryRef,
  groundY,
  onModelStatus,
}: TravelerFigureProps) {
  const rootRef = useRef<THREE.Group | null>(null)
  const [gltf, setGltf] = useState<GLTF | null>(null)
  const mixerRef = useRef<THREE.AnimationMixer | null>(null)
  const walkActionRef = useRef<THREE.AnimationAction | null>(null)
  const idleActionRef = useRef<THREE.AnimationAction | null>(null)
  const currentWeightRef = useRef(0)

  // Yumshoq kontakt soya teksturasi
  const shadowTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60)
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)')
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)')
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 128, 128)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.needsUpdate = true
    return tex
  }, [])

  useEffect(() => {
    return () => {
      shadowTexture.dispose()
    }
  }, [shadowTexture])

  // Haqiqiy GLB inson modelini yuklash
  useEffect(() => {
    if (!modelUrl) {
      setGltf(null)
      onModelStatus?.('none')
      return
    }

    let cancelled = false
    const loader = new GLTFLoader()

    loader.load(
      modelUrl,
      (loaded) => {
        if (cancelled) return

        // Modelni oyoq tagi y=0 da turadigan va bo'yi ~1.55 birlik qilib normallashtirish
        const box = new THREE.Box3().setFromObject(loaded.scene)
        const size = new THREE.Vector3()
        const center = new THREE.Vector3()
        box.getSize(size)
        box.getCenter(center)

        const targetHeight = 1.55
        const scale = size.y > 0.001 ? targetHeight / size.y : 1
        loaded.scene.scale.setScalar(scale)
        loaded.scene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)

        loaded.scene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true
            child.receiveShadow = true
          }
        })

        // Walk va Idle animatsiyalarini avtomatik topish
        const mixer = new THREE.AnimationMixer(loaded.scene)
        mixerRef.current = mixer

        const clips = loaded.animations
        const walkClip =
          clips.find((c) => /walk|run|jog/i.test(c.name)) ?? clips[0] ?? null
        const idleClip =
          clips.find((c) => /idle|stand|breath/i.test(c.name)) ?? null

        if (walkClip) {
          const action = mixer.clipAction(walkClip)
          action.enabled = true
          action.setEffectiveWeight(0)
          action.play()
          walkActionRef.current = action
        } else {
          walkActionRef.current = null
        }

        if (idleClip && idleClip !== walkClip) {
          const action = mixer.clipAction(idleClip)
          action.enabled = true
          action.setEffectiveWeight(1)
          action.play()
          idleActionRef.current = action
        } else {
          idleActionRef.current = null
        }

        setGltf(loaded)
        onModelStatus?.('loaded')
      },
      undefined,
      () => {
        if (!cancelled) {
          setGltf(null)
          onModelStatus?.('error')
        }
      },
    )

    return () => {
      cancelled = true
      if (mixerRef.current) {
        mixerRef.current.stopAllAction()
        mixerRef.current = null
      }
      walkActionRef.current = null
      idleActionRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelUrl])

  useFrame((_state, rawDelta) => {
    const root = rootRef.current
    if (!root || !visible || !gltf) return

    const delta = Math.min(rawDelta, 0.05)
    const tel = telemetryRef.current

    // Oyoqlari har doim yer sathida (groundY) va chuqurlikka qarab real masshtabda
    const perspScale = tel.depthScale
    const perspectiveGroundY = groundY + (1 - perspScale) * 0.42
    root.position.set(tel.x, perspectiveGroundY, tel.z)
    root.scale.setScalar(perspScale)

    // Harakat yo'nalishiga silliq burilish
    let angleDiff = tel.facingYaw - root.rotation.y
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
    root.rotation.y += angleDiff * (1 - Math.exp(-delta * 10))

    // Walk / Idle animatsiyalarni silliq aralashtirish
    const targetWeight = tel.isMoving ? 1 : 0
    currentWeightRef.current = THREE.MathUtils.lerp(
      currentWeightRef.current,
      targetWeight,
      1 - Math.exp(-delta * 8),
    )
    if (walkActionRef.current) {
      walkActionRef.current.setEffectiveWeight(currentWeightRef.current)
    }
    if (idleActionRef.current) {
      idleActionRef.current.setEffectiveWeight(1 - currentWeightRef.current)
    }
    if (mixerRef.current) {
      mixerRef.current.update(delta * (0.85 + tel.speed * 0.45))
    }
  })

  if (!visible || !gltf) return null

  return (
    <group ref={rootRef} position={[0, groundY, 2.0]}>
      {/* Yerdagi yumshoq soya (oyoq tagiga yopishgan) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[0.92, 0.92]} />
        <meshBasicMaterial map={shadowTexture} transparent depthWrite={false} />
      </mesh>

      <primitive object={gltf.scene} />
    </group>
  )
}

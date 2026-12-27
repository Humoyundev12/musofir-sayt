import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneAsset } from '../../types/scene'

interface ScenePortalProps {
  nextScene: SceneAsset | null
  groundY: number
  onClickPortal: () => void
  position?: [number, number, number]
}

/**
 * Bir nechta rasm (2–4 ta) qo'shilganda, hozirgi joyning ichida
 * keyingi orzudagi manzilga olib o'tuvchi nozik oltin ark / portal.
 * Sayohatchi uning ichiga yurib kirishi yoki foydalanuvchi ustiga bosishi mumkin.
 */
export function ScenePortal({
  nextScene,
  groundY,
  onClickPortal,
  position = [0, 0, 0.6],
}: ScenePortalProps) {
  const glowRingRef = useRef<THREE.Mesh | null>(null)
  const previewMatRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const textureRef = useRef<THREE.Texture | null>(null)

  const loader = useMemo(() => new THREE.TextureLoader(), [])

  useEffect(() => {
    if (!nextScene) return
    let active = true
    loader.load(nextScene.imageUrl, (tex) => {
      if (!active) {
        tex.dispose()
        return
      }
      tex.colorSpace = THREE.SRGBColorSpace
      if (textureRef.current) textureRef.current.dispose()
      textureRef.current = tex
      if (previewMatRef.current) {
        previewMatRef.current.map = tex
        previewMatRef.current.needsUpdate = true
      }
    })
    return () => {
      active = false
    }
  }, [nextScene, loader])

  useEffect(() => {
    return () => {
      if (textureRef.current) {
        textureRef.current.dispose()
        textureRef.current = null
      }
    }
  }, [])

  useFrame((state) => {
    if (glowRingRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.1) * 0.035
      glowRingRef.current.scale.set(pulse, pulse, 1)
    }
  })

  if (!nextScene) return null

  return (
    <group
      position={[position[0], groundY, position[2]]}
      onClick={(e) => {
        e.stopPropagation()
        onClickPortal()
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'default'
      }}
    >
      {/* Yerdagi kirish halqasi */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.52, 0.62, 48]} />
        <meshBasicMaterial color="#ecc67a" transparent opacity={0.48} depthWrite={false} />
      </mesh>

      {/* Nozik oltin portal romi */}
      <mesh ref={glowRingRef} position={[0, 0.92, 0]}>
        <ringGeometry args={[0.46, 0.52, 48]} />
        <meshBasicMaterial color="#f2d291" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>

      {/* Portal ichidagi keyingi manzil ko'rinishi */}
      <mesh position={[0, 0.92, -0.01]}>
        <circleGeometry args={[0.455, 48]} />
        <meshBasicMaterial ref={previewMatRef} color="#f5e6c8" transparent opacity={0.88} />
      </mesh>
    </group>
  )
}

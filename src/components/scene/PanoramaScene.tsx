import { useEffect, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  configurePhotoTexture,
  disposeTextureSafe,
  loadImageElement,
} from '../../engine/textureUtils'
import type { SceneAsset } from '../../types/scene'

interface PanoramaSceneProps {
  scene: SceneAsset
  onReady?: () => void
  onError?: (message: string) => void
}

/**
 * 360° Equirectangular fotorealistik sfera proyeksiyasi.
 * Kelajakda 360° kamera suratlari va panorama eksportlari bilan to'g'ridan-to'g'ri ishlaydi.
 */
export function PanoramaScene({ scene, onReady, onError }: PanoramaSceneProps) {
  const { gl } = useThree()
  const [texture, setTexture] = useState<THREE.Texture | null>(null)
  const texRef = useRef<THREE.Texture | null>(null)

  useEffect(() => {
    let cancelled = false
    let created: THREE.Texture | null = null

    async function load() {
      try {
        const img = await loadImageElement(scene.imageUrl)
        if (cancelled) return

        const maxAniso = gl.capabilities.getMaxAnisotropy()
        const tex = configurePhotoTexture(new THREE.Texture(img), maxAniso, true)
        tex.mapping = THREE.EquirectangularReflectionMapping
        tex.wrapS = THREE.RepeatWrapping
        tex.wrapT = THREE.ClampToEdgeWrapping
        tex.needsUpdate = true
        created = tex

        disposeTextureSafe(texRef.current)
        texRef.current = created
        setTexture(created)
        onReady?.()
      } catch (err) {
        if (!cancelled) {
          disposeTextureSafe(created)
          onError?.(err instanceof Error ? err.message : "360° panoramani yuklab bo'lmadi.")
        }
      }
    }

    void load()

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.imageUrl, gl])

  useEffect(() => {
    return () => {
      disposeTextureSafe(texRef.current)
      texRef.current = null
    }
  }, [])

  if (!texture) return null

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[40, 72, 48]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  )
}

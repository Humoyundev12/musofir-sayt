import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface AtmosphereMotesProps {
  visible: boolean
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Quyosh nurida sokin suzib yuruvchi o'ta nozik chang zarrachalari.
 * Suratni multfilmga o'xshatmaydi — faqat tirik havo va chuqurlik hissini beradi.
 */
export function AtmosphereMotes({ visible }: AtmosphereMotesProps) {
  const pointsRef = useRef<THREE.Points | null>(null)

  const { geometry, basePositions } = useMemo(() => {
    const count = 80
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (seededUnit(i * 3 + 1) - 0.5) * 9.5
      positions[i * 3 + 1] = (seededUnit(i * 3 + 2) - 0.35) * 4.2
      positions[i * 3 + 2] = 0.2 + seededUnit(i * 3 + 3) * 4.0
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return { geometry: geo, basePositions: positions.slice() }
  }, [])

  useEffect(() => {
    return () => {
      geometry.dispose()
    }
  }, [geometry])

  useFrame((state) => {
    const pts = pointsRef.current
    if (!pts || !visible) return
    const t = state.clock.elapsedTime
    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < arr.length; i += 3) {
      const phase = i * 0.19
      arr[i] = basePositions[i] + Math.sin(t * 0.22 + phase) * 0.18
      arr[i + 1] = basePositions[i + 1] + Math.cos(t * 0.16 + phase * 1.3) * 0.14
    }
    attr.needsUpdate = true
  })

  if (!visible) return null

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color="#f5dfb0"
        size={0.04}
        transparent
        opacity={0.42}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  )
}

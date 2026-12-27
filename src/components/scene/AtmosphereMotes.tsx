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
 * Yumshoq dumaloq quyosh chang zarrachalari (Bokeh).
 * Eski kvadrat piksellar muammosi yumshoq radial-gradient tekstura bilan to'liq tuzatildi!
 */
export function AtmosphereMotes({ visible }: AtmosphereMotesProps) {
  const pointsRef = useRef<THREE.Points | null>(null)

  const spriteTexture = useMemo(() => {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2)
      grad.addColorStop(0, 'rgba(255, 240, 200, 1.0)')
      grad.addColorStop(0.35, 'rgba(245, 218, 160, 0.55)')
      grad.addColorStop(1, 'rgba(245, 218, 160, 0.0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, size, size)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.needsUpdate = true
    return tex
  }, [])

  const { geometry, basePositions } = useMemo(() => {
    const count = 48
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (seededUnit(i * 3 + 1) - 0.5) * 9.0
      positions[i * 3 + 1] = (seededUnit(i * 3 + 2) - 0.35) * 3.8
      positions[i * 3 + 2] = 0.6 + seededUnit(i * 3 + 3) * 3.4
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return { geometry: geo, basePositions: positions.slice() }
  }, [])

  useEffect(() => {
    return () => {
      geometry.dispose()
      spriteTexture.dispose()
    }
  }, [geometry, spriteTexture])

  useFrame((state) => {
    const pts = pointsRef.current
    if (!pts || !visible) return
    const t = state.clock.elapsedTime
    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < arr.length; i += 3) {
      const phase = i * 0.23
      arr[i] = basePositions[i] + Math.sin(t * 0.22 + phase) * 0.16
      arr[i + 1] = basePositions[i + 1] + Math.cos(t * 0.15 + phase * 1.2) * 0.12
    }
    attr.needsUpdate = true
  })

  if (!visible) return null

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        map={spriteTexture}
        color="#ffe8b8"
        size={0.075}
        transparent
        opacity={0.34}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  )
}

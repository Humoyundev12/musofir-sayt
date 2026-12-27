import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { TravelerTelemetry } from '../../types/scene'

interface TravelerFigureProps {
  visible: boolean
  telemetryRef: MutableRefObject<TravelerTelemetry>
  groundY: number
}

/**
 * Jiddiy, nafis, me'moriy-vizualizatsiya uslubidagi 3D sayohatchi figurasi ("odamcha").
 * Multfilm yuz/ko'zlarisiz — silliq iliq marvarid-oltin sirt, tabiiy yurish animatsiyasi,
 * yerdagi yumshoq soya va qadam halqasi bilan.
 */
export function TravelerFigure({ visible, telemetryRef, groundY }: TravelerFigureProps) {
  const rootRef = useRef<THREE.Group | null>(null)
  const bodyRef = useRef<THREE.Group | null>(null)
  const leftLegRef = useRef<THREE.Group | null>(null)
  const rightLegRef = useRef<THREE.Group | null>(null)
  const leftArmRef = useRef<THREE.Group | null>(null)
  const rightArmRef = useRef<THREE.Group | null>(null)
  const ringRef = useRef<THREE.Mesh | null>(null)
  const walkPhase = useRef(0)

  // Yumshoq kontakt soya teksturasi (Canvas orqali — tashqi fayl talab qilmaydi)
  const shadowTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60)
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)')
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)')
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 128, 128)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.needsUpdate = true
    return tex
  }, [])

  // Tabiiy, jiddiy materiallar
  const coatMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#232833',
        roughness: 0.42,
        metalness: 0.18,
      }),
    [],
  )

  const accentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#e5c17d',
        roughness: 0.3,
        metalness: 0.55,
        emissive: '#6e4e18',
        emissiveIntensity: 0.22,
      }),
    [],
  )

  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#eadfcb',
        roughness: 0.5,
        metalness: 0.08,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      shadowTexture.dispose()
      coatMat.dispose()
      accentMat.dispose()
      skinMat.dispose()
    }
  }, [shadowTexture, coatMat, accentMat, skinMat])

  useFrame((state, rawDelta) => {
    const root = rootRef.current
    if (!root || !visible) return

    const delta = Math.min(rawDelta, 0.05)
    const tel = telemetryRef.current

    root.position.set(tel.x, groundY, tel.z)

    // Sayohatchi yurayotgan yo'nalishga silliq buriladi
    let angleDiff = tel.facingYaw - root.rotation.y
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
    root.rotation.y += angleDiff * (1 - Math.exp(-delta * 10))

    // Yurish sikli
    const moveFactor = Math.min(1, tel.speed * 1.4)
    if (tel.isMoving) {
      walkPhase.current += delta * (4.8 + tel.speed * 4.5)
    } else {
      // To'xtaganda oyoq-qo'llarni tabiiy tinch holatga qaytarish
      walkPhase.current += delta * 1.6
    }

    const stride = Math.sin(walkPhase.current) * 0.52 * moveFactor
    const bounce = Math.abs(Math.sin(walkPhase.current)) * 0.045 * moveFactor
    const breathe = Math.sin(state.clock.elapsedTime * 1.8) * 0.012 * (1 - moveFactor)

    if (bodyRef.current) {
      bodyRef.current.position.y = bounce + breathe
      bodyRef.current.rotation.x = moveFactor * 0.06
    }
    if (leftLegRef.current) leftLegRef.current.rotation.x = stride
    if (rightLegRef.current) rightLegRef.current.rotation.x = -stride
    if (leftArmRef.current) leftArmRef.current.rotation.x = -stride * 0.72
    if (rightArmRef.current) rightArmRef.current.rotation.x = stride * 0.72

    // Yerdagi nafis oltin qadam halqasi
    if (ringRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.4) * 0.06 + moveFactor * 0.14
      ringRef.current.scale.set(pulse, pulse, 1)
      const mat = ringRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = 0.24 + moveFactor * 0.22
    }
  })

  if (!visible) return null

  const isMobile =
    typeof window !== 'undefined' && window.innerWidth < 768
  const figureScale = isMobile ? 0.88 : 0.78

  return (
    <group ref={rootRef} position={[0, groundY, 2.0]}>
      {/* Yerdagi yumshoq soya */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[0.92, 0.92]} />
        <meshBasicMaterial map={shadowTexture} transparent depthWrite={false} />
      </mesh>

      {/* Nozik oltin orientir halqasi */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.3, 0.34, 48]} />
        <meshBasicMaterial color="#e8c27a" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      {/* Sayohatchi tanasi (telefonda aniqroq ko'rinishi uchun biroz yirikroq) */}
      <group ref={bodyRef} scale={figureScale}>
        {/* Chap oyoq */}
        <group ref={leftLegRef} position={[-0.1, 0.72, 0]}>
          <mesh position={[0, -0.34, 0]} material={coatMat}>
            <capsuleGeometry args={[0.072, 0.5, 8, 16]} />
          </mesh>
          <mesh position={[0, -0.66, -0.04]} material={accentMat}>
            <boxGeometry args={[0.13, 0.07, 0.22]} />
          </mesh>
        </group>

        {/* O'ng oyoq */}
        <group ref={rightLegRef} position={[0.1, 0.72, 0]}>
          <mesh position={[0, -0.34, 0]} material={coatMat}>
            <capsuleGeometry args={[0.072, 0.5, 8, 16]} />
          </mesh>
          <mesh position={[0, -0.66, -0.04]} material={accentMat}>
            <boxGeometry args={[0.13, 0.07, 0.22]} />
          </mesh>
        </group>

        {/* Ko'krak / palto */}
        <mesh position={[0, 1.04, 0]} material={coatMat}>
          <capsuleGeometry args={[0.19, 0.42, 10, 20]} />
        </mesh>

        {/* Yelkada nozik sharf / yoqa urg'usi */}
        <mesh position={[0, 1.32, 0]} material={accentMat} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.155, 0.036, 12, 28]} />
        </mesh>

        {/* Sayohatchi ryukzaki (orqada ko'rinib turadi, chunki u manzillarga qarab yuradi!) */}
        <mesh position={[0, 1.08, 0.19]} material={accentMat}>
          <boxGeometry args={[0.25, 0.34, 0.14]} />
        </mesh>
        <mesh position={[0, 1.18, 0.265]} material={coatMat}>
          <boxGeometry args={[0.18, 0.05, 0.025]} />
        </mesh>

        {/* Chap qo'l */}
        <group ref={leftArmRef} position={[-0.25, 1.24, 0]}>
          <mesh position={[0, -0.25, 0]} material={coatMat}>
            <capsuleGeometry args={[0.052, 0.38, 8, 14]} />
          </mesh>
          <mesh position={[0, -0.49, 0]} material={skinMat}>
            <sphereGeometry args={[0.052, 12, 12]} />
          </mesh>
        </group>

        {/* O'ng qo'l */}
        <group ref={rightArmRef} position={[0.25, 1.24, 0]}>
          <mesh position={[0, -0.25, 0]} material={coatMat}>
            <capsuleGeometry args={[0.052, 0.38, 8, 14]} />
          </mesh>
          <mesh position={[0, -0.49, 0]} material={skinMat}>
            <sphereGeometry args={[0.052, 12, 12]} />
          </mesh>
        </group>

        {/* Bo'yin va bosh (multfilm detallarisiz, silliq va jiddiy) */}
        <mesh position={[0, 1.4, 0]} material={skinMat}>
          <cylinderGeometry args={[0.055, 0.065, 0.1, 14]} />
        </mesh>
        <mesh position={[0, 1.56, 0]} material={skinMat}>
          <sphereGeometry args={[0.135, 24, 24]} />
        </mesh>
        {/* Nafis soch/bosh qismi (orqadan juda tabiiy ko'rinadi) */}
        <mesh position={[0, 1.6, 0.025]} material={coatMat}>
          <sphereGeometry args={[0.138, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        </mesh>
      </group>
    </group>
  )
}

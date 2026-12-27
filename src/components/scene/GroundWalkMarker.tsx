import { useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { TravelerTelemetry } from '../../types/scene'

interface GroundWalkMarkerProps {
  visible: boolean
  telemetryRef: MutableRefObject<TravelerTelemetry>
  groundY: number
}

/**
 * Matterport / Google Street View / luxury me'moriy sayohat uslubidagi
 * pol ustidagi nafis yarim shaffof qadam nishoni.
 * Foydalanuvchi qayerda yurayotganini aniq ko'rsatadi va narsalar ustiga
 * chiqmasdan faqat pol chizig'ida qoladi!
 */
export function GroundWalkMarker({ visible, telemetryRef, groundY }: GroundWalkMarkerProps) {
  const groupRef = useRef<THREE.Group | null>(null)
  const outerRingRef = useRef<THREE.Mesh | null>(null)

  useFrame((state) => {
    const grp = groupRef.current
    if (!grp || !visible) return

    const tel = telemetryRef.current
    const s = tel.depthScale
    // Perspektivaga mos pol chizig'ida yurish (chuqurroqda biroz yuqoriga va kichikroq)
    const perspectiveY = groundY + (1 - s) * 0.42

    grp.position.set(tel.x, perspectiveY + 0.012, tel.z)
    grp.scale.setScalar(s)

    if (outerRingRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.2) * 0.08 + tel.speed * 0.12
      outerRingRef.current.scale.set(pulse, pulse, 1)
    }
  })

  if (!visible) return null

  return (
    <group ref={groupRef} rotation={[-Math.PI / 2, 0, 0]}>
      {/* Tashqi yumshoq halqa */}
      <mesh ref={outerRingRef}>
        <ringGeometry args={[0.26, 0.3, 48]} />
        <meshBasicMaterial color="#f2d291" transparent opacity={0.42} depthWrite={false} />
      </mesh>
      {/* Markaziy nozik nuqta */}
      <mesh>
        <circleGeometry args={[0.075, 32]} />
        <meshBasicMaterial color="#f7e2b5" transparent opacity={0.62} depthWrite={false} />
      </mesh>
    </group>
  )
}

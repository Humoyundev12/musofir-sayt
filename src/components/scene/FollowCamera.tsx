import { useEffect, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { TravelerTelemetry } from '../../types/scene'

export interface FollowCameraProps {
  /** Qahramon/obyektning joriy holati (x, z, facingYaw, speed) */
  targetRef: MutableRefObject<TravelerTelemetry>
  /** Qahramon turgan yer sathi balandligi */
  groundY?: number
  /** Kamera faolligi (masalan, faqat 3-shaxs GTA rejimida true) */
  enabled?: boolean
  /** Qahramondan kameragacha bo'lgan standart ofset: [X, Y, Z] */
  offset?: readonly [number, number, number]
  /** Qahramondan biroz oldindagi lookAt masofasi */
  lookAheadDistance?: number
  /** Sichqoncha/barmoq qo'yib yuborilgach avto-ergashishga qaytish vaqti (soniyada, 2-3s) */
  returnDelaySeconds?: number
  /** Sichqoncha / touch burilish sezgirligi */
  sensitivity?: number
  /** Raycaster bilan tekshiriladigan to'siq obyektlari (ixtiyoriy; bo'sh bo'lsa userData.cameraCollider=true olinadi) */
  collidersRef?: MutableRefObject<THREE.Object3D[]>
  /** To'siqdan kameragacha saqlanadigan xavfsiz masofa */
  wallPadding?: number
  /** Kameraning qahramonga maksimal yaqinlashish chegarasi */
  minDistance?: number
  /** Kameraning maksimal uzoqlashish chegarasi */
  maxDistance?: number
  /** Qayta tiklash signali */
  resetSignal?: number
  /** GLSL parallax effekti uchun ixtiyoriy offset ref */
  parallaxOffsetRef?: MutableRefObject<THREE.Vector2>
}

/**
 * Eng qisqa yo'l bo'ylab ikki burchak (radian) orasida silliq interpolyatsiya.
 * Kamera 350° noto'g'ri tomonga aylanib ketmasligini ta'minlaydi.
 */
function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * alpha
}

/**
 * GTA uslubidagi silliq, 360° erkin aylantiriladigan va Raycaster to'siqdan
 * himoyalangan "Follow Camera" (uchinchi shaxs kamerasi).
 *
 * Barcha Vector3 / Raycaster obyektlari bir marta yaratiladi (GC-free),
 * shuning uchun telefonlarda ham qotmasdan 60 FPS ishlaydi.
 */
export function FollowCamera({
  targetRef,
  groundY = -1.26,
  enabled = true,
  offset = [0, 3.2, 7.5],
  lookAheadDistance = 1.65,
  returnDelaySeconds = 2.5,
  sensitivity = 1.0,
  collidersRef,
  wallPadding = 0.35,
  minDistance = 1.6,
  maxDistance = 11.5,
  resetSignal = 0,
  parallaxOffsetRef,
}: FollowCameraProps) {
  const { camera, gl, scene } = useThree()

  // Standart masofa va vertikal burchak ofsetdan hisoblanadi
  const baseDistance = Math.max(minDistance, Math.hypot(offset[0], offset[1], offset[2]))
  const basePitch = Math.atan2(offset[1], Math.max(0.001, Math.hypot(offset[0], offset[2])))

  // Holat ref'lari (re-render chaqirmaydi)
  const orbitYawRef = useRef(0)
  const orbitPitchRef = useRef(basePitch)
  const zoomDistanceRef = useRef(baseDistance)
  const isUserOrbitingRef = useRef(false)
  const timeSinceInteractionRef = useRef(returnDelaySeconds)
  const lastPointerRef = useRef({ x: 0, y: 0 })
  const activePointerIdRef = useRef<number | null>(null)
  const currentLookAtRef = useRef(new THREE.Vector3(0, groundY + 1.0, 0))
  const smoothedCamPosRef = useRef(new THREE.Vector3())
  const initializedRef = useRef(false)
  const cachedCollidersRef = useRef<THREE.Object3D[]>([])
  const colliderScanTimerRef = useRef(0)

  // Qayta ishlatiladigan vaqtinchalik obyektlar (xotira sarflamaydi)
  const scratchRef = useRef({
    raycaster: new THREE.Raycaster(),
    pivotPos: new THREE.Vector3(),
    idealCamPos: new THREE.Vector3(),
    finalCamPos: new THREE.Vector3(),
    desiredLookAt: new THREE.Vector3(),
    rayDir: new THREE.Vector3(),
    forwardVec: new THREE.Vector3(),
    hits: [] as THREE.Intersection[],
  })

  // Reset signal kelganda kamerani qahramon orqasiga qaytarish
  useEffect(() => {
    orbitYawRef.current = targetRef.current.facingYaw
    orbitPitchRef.current = basePitch
    zoomDistanceRef.current = baseDistance
    isUserOrbitingRef.current = false
    timeSinceInteractionRef.current = returnDelaySeconds
    initializedRef.current = false
  }, [resetSignal, basePitch, baseDistance, returnDelaySeconds, targetRef])

  // Mouse va Touch bilan 360° erkin aylantirish boshqaruvi
  useEffect(() => {
    if (!enabled) return
    const dom = gl.domElement

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      // Bir vaqtning o'zida bitta asosiy barmoq/sichqoncha boshqaradi
      if (activePointerIdRef.current !== null) return
      activePointerIdRef.current = event.pointerId
      isUserOrbitingRef.current = true
      timeSinceInteractionRef.current = 0
      lastPointerRef.current.x = event.clientX
      lastPointerRef.current.y = event.clientY
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!isUserOrbitingRef.current || activePointerIdRef.current !== event.pointerId) return
      const dx = event.clientX - lastPointerRef.current.x
      const dy = event.clientY - lastPointerRef.current.y
      lastPointerRef.current.x = event.clientX
      lastPointerRef.current.y = event.clientY

      const speed = 0.0052 * sensitivity
      // 360° erkin gorizontal burilish
      orbitYawRef.current -= dx * speed
      // Vertikal burilish: yerga kirib ketmaydi va tepadan ag'darilmaydi
      orbitPitchRef.current = THREE.MathUtils.clamp(
        orbitPitchRef.current + dy * speed * 0.72,
        0.06,
        Math.PI * 0.42,
      )
      timeSinceInteractionRef.current = 0
    }

    const onPointerUp = (event: PointerEvent) => {
      if (activePointerIdRef.current !== event.pointerId) return
      activePointerIdRef.current = null
      isUserOrbitingRef.current = false
      // Foydalanuvchi qo'lini oldi — returnDelaySeconds (2–3s) sanash boshlanadi
      timeSinceInteractionRef.current = 0
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomDistanceRef.current = THREE.MathUtils.clamp(
        zoomDistanceRef.current + event.deltaY * 0.004,
        minDistance,
        maxDistance,
      )
      timeSinceInteractionRef.current = 0
    }

    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    dom.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      dom.removeEventListener('wheel', onWheel)
    }
  }, [enabled, gl.domElement, sensitivity, minDistance, maxDistance])

  useFrame((_state, rawDelta) => {
    if (!enabled) return

    // Kadrlar cheklovi — tab almashganda yoki qotganda kamera keskin sakramaydi
    const delta = Math.min(rawDelta, 0.05)
    const tel = targetRef.current
    const s = scratchRef.current

    // 1. To'siqlar ro'yxatini har 0.5 soniyada bir marta yangilash (mobilda tezlik uchun)
    colliderScanTimerRef.current -= delta
    if (!collidersRef && colliderScanTimerRef.current <= 0) {
      colliderScanTimerRef.current = 0.5
      const found: THREE.Object3D[] = []
      scene.traverse((obj) => {
        if (obj.userData?.cameraCollider === true && obj.visible) {
          found.push(obj)
        }
      })
      cachedCollidersRef.current = found
    }
    const activeColliders = collidersRef ? collidersRef.current : cachedCollidersRef.current

    // 2. Avto-ergashish: foydalanuvchi qo'lini olgandan 2-3 soniya o'tib sekin orqaga qaytish
    if (!isUserOrbitingRef.current) {
      timeSinceInteractionRef.current += delta
      if (timeSinceInteractionRef.current >= returnDelaySeconds) {
        const returnAlpha = 1 - Math.exp(-delta * 2.2)
        orbitYawRef.current = lerpAngle(orbitYawRef.current, tel.facingYaw, returnAlpha)
        orbitPitchRef.current = THREE.MathUtils.lerp(orbitPitchRef.current, basePitch, returnAlpha)
      }
    }

    // 3. Qahramonning yelka/bosh atrofidagi tayanch nuqta (pivot)
    const perspScale = tel.depthScale || 1
    const characterGroundY = groundY + (1 - perspScale) * 0.42
    s.pivotPos.set(tel.x, characterGroundY + 1.15 * perspScale, tel.z)

    // 4. Ideal kamera pozitsiyasi (sferik koordinata: yaw, pitch, distance)
    const horizDist = Math.cos(orbitPitchRef.current) * zoomDistanceRef.current
    const vertDist = Math.sin(orbitPitchRef.current) * zoomDistanceRef.current
    s.idealCamPos.set(
      s.pivotPos.x + Math.sin(orbitYawRef.current) * horizDist + offset[0],
      Math.max(groundY + 0.55, s.pivotPos.y + vertDist),
      s.pivotPos.z + Math.cos(orbitYawRef.current) * horizDist,
    )

    // 5. To'siqdan himoya (Raycaster Collision)
    s.finalCamPos.copy(s.idealCamPos)
    if (activeColliders.length > 0) {
      s.rayDir.subVectors(s.idealCamPos, s.pivotPos)
      const desiredDist = s.rayDir.length()
      if (desiredDist > 0.001) {
        s.rayDir.divideScalar(desiredDist)
        s.raycaster.set(s.pivotPos, s.rayDir)
        s.raycaster.near = 0.2
        s.raycaster.far = desiredDist
        s.hits.length = 0
        s.raycaster.intersectObjects(activeColliders, true, s.hits)
        if (s.hits.length > 0) {
          const hitDist = s.hits[0].distance
          const safeDist = Math.max(minDistance * 0.65, hitDist - wallPadding)
          s.finalCamPos.copy(s.pivotPos).addScaledVector(s.rayDir, safeDist)
        }
      }
    }

    // 6. Silliq pozitsiya interpolyatsiyasi (frame-rate independent lerp)
    if (!initializedRef.current) {
      smoothedCamPosRef.current.copy(s.finalCamPos)
      currentLookAtRef.current.copy(s.pivotPos)
      initializedRef.current = true
    } else {
      const followAlpha = 1 - Math.exp(-delta * 6.5)
      smoothedCamPosRef.current.lerp(s.finalCamPos, followAlpha)
    }

    // 7. Qahramonning biroz oldinroqdagi nuqtasiga qarash (lookAt)
    s.forwardVec.set(-Math.sin(tel.facingYaw), 0, -Math.cos(tel.facingYaw))
    const activeLookAhead = lookAheadDistance * (0.45 + tel.speed * 0.55)
    s.desiredLookAt.copy(s.pivotPos).addScaledVector(s.forwardVec, activeLookAhead)
    s.desiredLookAt.y = characterGroundY + 1.05 * perspScale

    const lookAlpha = 1 - Math.exp(-delta * 7.5)
    currentLookAtRef.current.lerp(s.desiredLookAt, lookAlpha)

    camera.position.copy(smoothedCamPosRef.current)
    camera.lookAt(currentLookAtRef.current)
    // Boshni aylantirmaslik uchun qat'iy gorizont
    camera.rotation.z = 0

    // 8. Orqadagi fotorealistik 3D fon bilan yengil parallax sinxronizatsiya
    if (parallaxOffsetRef) {
      const pAlpha = 1 - Math.exp(-delta * 5.0)
      parallaxOffsetRef.current.x = THREE.MathUtils.lerp(
        parallaxOffsetRef.current.x,
        tel.x * 0.45 + Math.sin(orbitYawRef.current) * 0.35,
        pAlpha,
      )
      parallaxOffsetRef.current.y = THREE.MathUtils.lerp(
        parallaxOffsetRef.current.y,
        (orbitPitchRef.current - basePitch) * 0.55,
        pAlpha,
      )
    }
  })

  return null
}

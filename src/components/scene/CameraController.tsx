import { useEffect, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type {
  ComfortSettings,
  MoveInputState,
  TravelerTelemetry,
  ViewMode,
} from '../../types/scene'

interface CameraControllerProps {
  mode: ViewMode
  settings: ComfortSettings
  moveInputRef: MutableRefObject<MoveInputState>
  travelerRef: MutableRefObject<TravelerTelemetry>
  resetSignal: number
  parallaxOffsetRef: MutableRefObject<THREE.Vector2>
  zoomFactorRef: MutableRefObject<number>
  hasPortal: boolean
  portalPosition: [number, number]
  onEnterPortal: () => void
  isTransitioning: boolean
}

const KEY_CODE_MAP: Record<string, keyof MoveInputState> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'backward',
  ArrowDown: 'backward',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
}

/**
 * Ko'z sathidan (eye-level) boshlanuvchi sokin kamera va sayohatchi boshqaruvi.
 *
 * Muhim tuzatish:
 * - Endi rasm tepasidan EMAS, odamning ko'z sathidan tabiiy keng kadrda boshlanadi.
 * - 3-shaxs (sayohatchi) va 1-shaxs (o'z ko'zim bilan) rejimlari o'rtasida silliq almashadi.
 * - Sayohatchi portal ichiga kirganda keyingi orzudagi joyga avtomatik o'tadi.
 */
export function CameraController({
  mode,
  settings,
  moveInputRef,
  travelerRef,
  resetSignal,
  parallaxOffsetRef,
  zoomFactorRef,
  hasPortal,
  portalPosition,
  onEnterPortal,
  isTransitioning,
}: CameraControllerProps) {
  const { camera, gl } = useThree()

  const targetYaw = useRef(0)
  const targetPitch = useRef(0)
  const currentYaw = useRef(0)
  const currentPitch = useRef(0)

  const targetFov = useRef(settings.fov)
  const isDragging = useRef(false)
  const lastPointer = useRef({ x: 0, y: 0 })
  const portalCooldown = useRef(0)
  const keysHeld = useRef<MoveInputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
  })

  // Sahna o'zgarganda yoki Reset bosilganda qat'iy ko'z sathidan boshlash
  useEffect(() => {
    targetYaw.current = 0
    targetPitch.current = 0
    currentYaw.current = 0
    currentPitch.current = 0
    targetFov.current = mode === 'panorama-360' ? 68 : settings.fov

    travelerRef.current.x = 0
    travelerRef.current.z = 2.05
    travelerRef.current.facingYaw = 0
    travelerRef.current.speed = 0
    travelerRef.current.isMoving = false
    portalCooldown.current = 1.6

    parallaxOffsetRef.current.set(0, 0)
    zoomFactorRef.current = 1.04
  }, [mode, resetSignal, settings.fov, travelerRef, parallaxOffsetRef, zoomFactorRef])

  useEffect(() => {
    targetFov.current =
      mode === 'panorama-360' ? Math.max(46, Math.min(82, settings.fov + 12)) : settings.fov
  }, [settings.fov, mode])

  useEffect(() => {
    const dom = gl.domElement

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      const mapped = KEY_CODE_MAP[event.code]
      if (mapped) {
        event.preventDefault()
        keysHeld.current[mapped] = true
      }
    }

    const onKeyUp = (event: KeyboardEvent) => {
      const mapped = KEY_CODE_MAP[event.code]
      if (mapped) keysHeld.current[mapped] = false
    }

    const onBlur = () => {
      keysHeld.current.forward = false
      keysHeld.current.backward = false
      keysHeld.current.left = false
      keysHeld.current.right = false
      isDragging.current = false
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return
      isDragging.current = true
      lastPointer.current = { x: event.clientX, y: event.clientY }
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!isDragging.current) return
      const dx = event.clientX - lastPointer.current.x
      const dy = event.clientY - lastPointer.current.y
      lastPointer.current = { x: event.clientX, y: event.clientY }

      const sens = 0.0025 * settings.lookSensitivity
      if (mode === 'panorama-360') {
        targetYaw.current -= dx * sens
        targetPitch.current = THREE.MathUtils.clamp(
          targetPitch.current - dy * sens,
          -Math.PI * 0.34,
          Math.PI * 0.34,
        )
      } else {
        targetYaw.current = THREE.MathUtils.clamp(targetYaw.current - dx * sens * 0.78, -0.36, 0.36)
        targetPitch.current = THREE.MathUtils.clamp(
          targetPitch.current - dy * sens * 0.58,
          -0.16,
          0.18,
        )
      }
    }

    const onPointerUp = () => {
      isDragging.current = false
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const delta = event.deltaY * 0.0014
      if (mode === 'panorama-360') {
        targetFov.current = THREE.MathUtils.clamp(targetFov.current + delta * 14, 38, 86)
      } else {
        travelerRef.current.z = THREE.MathUtils.clamp(travelerRef.current.z + delta * 1.4, 0.85, 3.0)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    dom.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      dom.removeEventListener('wheel', onWheel)
    }
  }, [gl.domElement, mode, settings.lookSensitivity, travelerRef])

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    if (portalCooldown.current > 0) portalCooldown.current -= delta

    const forward = keysHeld.current.forward || moveInputRef.current.forward
    const backward = keysHeld.current.backward || moveInputRef.current.backward
    const left = keysHeld.current.left || moveInputRef.current.left
    const right = keysHeld.current.right || moveInputRef.current.right

    const damp = 1 - Math.exp(-delta * 6.0)
    const tel = travelerRef.current

    if (mode === 'panorama-360') {
      if (forward) {
        targetFov.current = THREE.MathUtils.clamp(
          targetFov.current - delta * 18 * settings.moveSpeed,
          38,
          86,
        )
      }
      if (backward) {
        targetFov.current = THREE.MathUtils.clamp(
          targetFov.current + delta * 18 * settings.moveSpeed,
          38,
          86,
        )
      }
      if (left) targetYaw.current += delta * 0.72 * settings.moveSpeed
      if (right) targetYaw.current -= delta * 0.72 * settings.moveSpeed

      currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, targetYaw.current, damp)
      currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, targetPitch.current, damp)

      camera.position.set(0, 0, 0.01)
      camera.rotation.order = 'YXZ'
      camera.rotation.y = currentYaw.current
      camera.rotation.x = currentPitch.current
      camera.rotation.z = 0
    } else {
      const moveX = (right ? 1 : 0) - (left ? 1 : 0)
      const moveZ = (backward ? 1 : 0) - (forward ? 1 : 0)
      const len = Math.hypot(moveX, moveZ)

      if (len > 0 && !isTransitioning) {
        const nx = moveX / len
        const nz = moveZ / len
        const walkSpeed = 1.65 * settings.moveSpeed
        tel.x = THREE.MathUtils.clamp(tel.x + nx * delta * walkSpeed, -1.65, 1.65)
        tel.z = THREE.MathUtils.clamp(tel.z + nz * delta * walkSpeed, 0.78, 2.95)
        // Forward = -Z, shunga mos ravishda sayohatchi yuzini burish
        tel.facingYaw = Math.atan2(-nx, -nz)
        tel.speed = THREE.MathUtils.lerp(tel.speed, 1.0, damp)
        tel.isMoving = true
      } else {
        tel.speed = THREE.MathUtils.lerp(tel.speed, 0, damp)
        tel.isMoving = tel.speed > 0.08
      }

      // Portal ichiga kirganda keyingi orzudagi joyga o'tish!
      if (hasPortal && !isTransitioning && portalCooldown.current <= 0) {
        const dist = Math.hypot(tel.x - portalPosition[0], tel.z - portalPosition[1])
        if (dist < 0.56) {
          portalCooldown.current = 2.0
          onEnterPortal()
        }
      }

      currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, targetYaw.current, damp)
      currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, targetPitch.current, damp)

      const t = state.clock.elapsedTime
      const breatheX = Math.sin(t * 0.42) * 0.015
      const breatheY = Math.cos(t * 0.36) * 0.01

      const isThirdPerson = settings.cameraViewStyle === 'third-person'
      // Ko'z sathida turuvchi kamera — tepadan qaramaydi!
      const desiredCamX = tel.x * (isThirdPerson ? 0.55 : 0.72) + breatheX
      const desiredCamY = (isThirdPerson ? 0.02 : -0.14) + breatheY
      const desiredCamZ = isThirdPerson ? tel.z + 2.35 : tel.z + 1.45

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, damp)
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, damp)
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, damp)

      // To'g'ri oldinga, ufqqa qaragan ko'z sathi burchagi
      camera.rotation.order = 'YXZ'
      camera.rotation.y = currentYaw.current * 0.52 - tel.x * 0.085
      camera.rotation.x = currentPitch.current * 0.48
      camera.rotation.z = 0

      // Silliq, suratni qiyshaytirmaydigan parallax offset
      const px = tel.x * 0.55 - currentYaw.current * 1.15 + breatheX * 1.5
      const py = currentPitch.current * 0.85 + breatheY * 1.5
      parallaxOffsetRef.current.x = THREE.MathUtils.lerp(parallaxOffsetRef.current.x, px, damp)
      parallaxOffsetRef.current.y = THREE.MathUtils.lerp(parallaxOffsetRef.current.y, py, damp)

      // Oldinga yurgan sari tabiiy, tiniqligini buzmaydigan yaqinlashish
      const depthProgress = THREE.MathUtils.clamp((2.85 - tel.z) / 2.05, 0, 1)
      zoomFactorRef.current = THREE.MathUtils.lerp(
        zoomFactorRef.current,
        1.03 + depthProgress * 0.14,
        damp,
      )
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const nextFov = THREE.MathUtils.lerp(camera.fov, targetFov.current, damp)
      if (Math.abs(nextFov - camera.fov) > 0.01) {
        camera.fov = nextFov
        camera.updateProjectionMatrix()
      }
    }
  })

  return null
}

import { useEffect, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  clampToWalkableFloor,
  type ComfortSettings,
  type MoveInputState,
  type TravelerTelemetry,
  type ViewMode,
  type WalkableBounds,
} from '../../types/scene'

interface CameraControllerProps {
  mode: ViewMode
  settings: ComfortSettings
  walkBounds: WalkableBounds
  moveInputRef: MutableRefObject<MoveInputState>
  travelerRef: MutableRefObject<TravelerTelemetry>
  resetSignal: number
  parallaxOffsetRef: MutableRefObject<THREE.Vector2>
  zoomFactorRef: MutableRefObject<number>
  hasPortal: boolean
  portalPosition: [number, number]
  onEnterPortal: () => void
  isTransitioning: boolean
  hasRealGlbModel: boolean
  /** true bo'lsa, kamera boshqaruvi FollowCamera komponentiga topshiriladi */
  followCameraActive?: boolean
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
 * GTA / Matterport uslubidagi, qat'iy YERDA (pol hududida) yuruvchi kamera boshqaruvi.
 *
 * - Default: 1-shaxs (o'z ko'zingiz bilan) — yumshoq qadam tebranishi bilan!
 * - Agar haqiqiy rigged .glb inson modeli yuklangan bo'lsa: 3-shaxs rejimida
 *   sayohatchi faqat ruxsat etilgan pol hududida yuradi va chuqurlikka qarab
 *   real masshtabda kichrayadi/kattalashadi.
 * - Mebel/devor/tapchan ustiga chiqib ketish clampToWalkableFloor bilan bloklanadi!
 */
export function CameraController({
  mode,
  settings,
  walkBounds,
  moveInputRef,
  travelerRef,
  resetSignal,
  parallaxOffsetRef,
  zoomFactorRef,
  hasPortal,
  portalPosition,
  onEnterPortal,
  isTransitioning,
  hasRealGlbModel,
  followCameraActive = false,
}: CameraControllerProps) {
  const { camera, gl } = useThree()

  const targetYaw = useRef(0)
  const targetPitch = useRef(0)
  const currentYaw = useRef(0)
  const currentPitch = useRef(0)
  const stepPhase = useRef(0)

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

  useEffect(() => {
    targetYaw.current = 0
    targetPitch.current = 0
    currentYaw.current = 0
    currentPitch.current = 0
    stepPhase.current = 0
    targetFov.current = mode === 'panorama-360' ? 68 : settings.fov

    // Boshlanish nuqtasi: yurish mumkin bo'lgan polning markaziy old qismi
    const startX = (walkBounds.nearLeft + walkBounds.nearRight) * 0.5
    const startZ = walkBounds.zMax - 0.35
    const clamped = clampToWalkableFloor(startX, startZ, walkBounds)

    travelerRef.current.x = clamped.x
    travelerRef.current.z = clamped.z
    travelerRef.current.facingYaw = 0
    travelerRef.current.speed = 0
    travelerRef.current.isMoving = false
    travelerRef.current.depthScale = 0.62 + clamped.depthFactor * 0.42
    portalCooldown.current = 1.6

    parallaxOffsetRef.current.set(0, 0)
    zoomFactorRef.current = 1.03
  }, [mode, resetSignal, settings.fov, walkBounds, travelerRef, parallaxOffsetRef, zoomFactorRef])

  useEffect(() => {
    targetFov.current =
      mode === 'panorama-360' ? Math.max(46, Math.min(82, settings.fov + 12)) : settings.fov
  }, [settings.fov, mode])

  useEffect(() => {
    // FollowCamera faol bo'lganda sichqoncha/barmoq/g'ildirakni FollowCamera boshqaradi
    if (followCameraActive) return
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

      const sens = 0.0024 * settings.lookSensitivity
      if (mode === 'panorama-360') {
        targetYaw.current -= dx * sens
        targetPitch.current = THREE.MathUtils.clamp(
          targetPitch.current - dy * sens,
          -Math.PI * 0.34,
          Math.PI * 0.34,
        )
      } else {
        targetYaw.current = THREE.MathUtils.clamp(targetYaw.current - dx * sens * 0.72, -0.32, 0.32)
        targetPitch.current = THREE.MathUtils.clamp(
          targetPitch.current - dy * sens * 0.5,
          -0.14,
          0.16,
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
        const next = clampToWalkableFloor(
          travelerRef.current.x,
          travelerRef.current.z + delta * 1.35,
          walkBounds,
        )
        travelerRef.current.x = next.x
        travelerRef.current.z = next.z
        travelerRef.current.depthScale = 0.62 + next.depthFactor * 0.42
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
  }, [gl.domElement, mode, settings.lookSensitivity, walkBounds, travelerRef, followCameraActive])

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
        const walkSpeed = 1.55 * settings.moveSpeed
        const clamped = clampToWalkableFloor(
          tel.x + nx * delta * walkSpeed,
          tel.z + nz * delta * walkSpeed,
          walkBounds,
        )
        tel.x = clamped.x
        tel.z = clamped.z
        tel.depthScale = 0.62 + clamped.depthFactor * 0.42
        tel.facingYaw = Math.atan2(-nx, -nz)
        tel.speed = THREE.MathUtils.lerp(tel.speed, 1.0, damp)
        tel.isMoving = true
        stepPhase.current += delta * (6.2 + settings.moveSpeed * 2.2)
      } else {
        tel.speed = THREE.MathUtils.lerp(tel.speed, 0, damp)
        tel.isMoving = tel.speed > 0.08
      }

      // Portal ichiga yurib kirganda keyingi joyga o'tish
      if (hasPortal && !isTransitioning && portalCooldown.current <= 0) {
        const dist = Math.hypot(tel.x - portalPosition[0], tel.z - portalPosition[1])
        if (dist < 0.52) {
          portalCooldown.current = 2.0
          onEnterPortal()
        }
      }

      // Agar GTA FollowCamera faol bo'lsa, kamera joyi va burilishini FollowCamera boshqaradi
      if (followCameraActive) {
        return
      }

      currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, targetYaw.current, damp)
      currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, targetPitch.current, damp)

      // GTA uslubidagi haqiqiy odam qadami tebranishi (faqat yurganda seziladi!)
      const bobStrength = tel.speed * 0.032
      const stepBobY = Math.abs(Math.sin(stepPhase.current)) * bobStrength
      const stepSwayX = Math.cos(stepPhase.current) * bobStrength * 0.45

      const t = state.clock.elapsedTime
      const breatheY = Math.cos(t * 0.36) * 0.009 * (1 - tel.speed * 0.7)

      const useThirdPerson = settings.cameraViewStyle === 'third-person-glb' && hasRealGlbModel

      const desiredCamX = tel.x * (useThirdPerson ? 0.58 : 0.42) + stepSwayX
      const desiredCamY = (useThirdPerson ? 0.08 : -0.02) + stepBobY + breatheY
      const desiredCamZ = useThirdPerson ? tel.z + 2.3 : 4.25 - (1 - tel.depthScale) * 0.15

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, damp)
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, damp)
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, damp)

      camera.rotation.order = 'YXZ'
      camera.rotation.y = currentYaw.current * 0.5 - tel.x * 0.065
      camera.rotation.x = currentPitch.current * 0.45
      camera.rotation.z = stepSwayX * -0.18

      // Silliq, suratni qiyshaytirmaydigan parallax siljishi
      const px = tel.x * 0.52 - currentYaw.current * 1.15
      const py = currentPitch.current * 0.75 + stepBobY * 1.5
      parallaxOffsetRef.current.x = THREE.MathUtils.lerp(parallaxOffsetRef.current.x, px, damp)
      parallaxOffsetRef.current.y = THREE.MathUtils.lerp(parallaxOffsetRef.current.y, py, damp)

      // Oldinga yurgan sari surat ichiga tabiiy va tiniq kirib borish
      const depthProgress = THREE.MathUtils.clamp(
        (walkBounds.zMax - tel.z) / Math.max(0.1, walkBounds.zMax - walkBounds.zMin),
        0,
        1,
      )
      zoomFactorRef.current = THREE.MathUtils.lerp(
        zoomFactorRef.current,
        1.03 + depthProgress * 0.22,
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

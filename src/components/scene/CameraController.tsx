import { useEffect, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { ComfortSettings, MoveInputState, ViewMode } from '../../types/scene'

interface CameraControllerProps {
  mode: ViewMode
  settings: ComfortSettings
  moveInputRef: MutableRefObject<MoveInputState>
  resetSignal: number
  parallaxOffsetRef: MutableRefObject<THREE.Vector2>
  zoomFactorRef: MutableRefObject<number>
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
 * Katta yoshdagi foydalanuvchilar uchun sokin, boshni aylantirmaydigan
 * First-Person kamera boshqaruvi.
 *
 * - Kompyuterda: WASD / Strelkalar + sichqoncha bilan sudrab qarash + g'ildirak bilan yengil yaqinlashish
 * - Telefonda: 1 barmoq bilan surib qarash + ekrandagi katta yurish tugmalari
 */
export function CameraController({
  mode,
  settings,
  moveInputRef,
  resetSignal,
  parallaxOffsetRef,
  zoomFactorRef,
}: CameraControllerProps) {
  const { camera, gl } = useThree()

  const targetYaw = useRef(0)
  const targetPitch = useRef(0)
  const currentYaw = useRef(0)
  const currentPitch = useRef(0)

  const targetPos = useRef(new THREE.Vector3(0, 0, mode === 'panorama-360' ? 0.01 : 4.2))
  const currentPos = useRef(new THREE.Vector3(0, 0, mode === 'panorama-360' ? 0.01 : 4.2))

  const targetFov = useRef(settings.fov)
  const isDragging = useRef(false)
  const lastPointer = useRef({ x: 0, y: 0 })
  const keysHeld = useRef<MoveInputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
  })

  // Rejim o'zgarganda yoki Reset bosilganda kamerani silliq boshlang'ich nuqtaga qaytarish
  useEffect(() => {
    targetYaw.current = 0
    targetPitch.current = 0
    targetFov.current = mode === 'panorama-360' ? 68 : settings.fov
    if (mode === 'panorama-360') {
      targetPos.current.set(0, 0, 0.01)
    } else {
      targetPos.current.set(0, 0, 4.2)
    }
    zoomFactorRef.current = 1.06
  }, [mode, resetSignal, settings.fov, zoomFactorRef])

  useEffect(() => {
    targetFov.current = mode === 'panorama-360' ? Math.max(46, Math.min(82, settings.fov + 12)) : settings.fov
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
      if (mapped) {
        keysHeld.current[mapped] = false
      }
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
      dom.style.cursor = 'grabbing'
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
          -Math.PI * 0.36,
          Math.PI * 0.36,
        )
      } else {
        // Chuqurlik rejimida boshni aylantirmaydigan sokin burilish burchagi
        targetYaw.current = THREE.MathUtils.clamp(targetYaw.current - dx * sens * 0.72, -0.34, 0.34)
        targetPitch.current = THREE.MathUtils.clamp(targetPitch.current - dy * sens * 0.65, -0.22, 0.22)
      }
    }

    const onPointerUp = () => {
      isDragging.current = false
      dom.style.cursor = 'grab'
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const delta = event.deltaY * 0.0016
      if (mode === 'panorama-360') {
        targetFov.current = THREE.MathUtils.clamp(targetFov.current + delta * 14, 38, 86)
      } else {
        targetPos.current.z = THREE.MathUtils.clamp(targetPos.current.z + delta * 1.9, 2.75, 5.2)
      }
    }

    dom.style.cursor = 'grab'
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
  }, [gl.domElement, mode, settings.lookSensitivity])

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const speed = settings.moveSpeed * 1.35

    const forward = keysHeld.current.forward || moveInputRef.current.forward
    const backward = keysHeld.current.backward || moveInputRef.current.backward
    const left = keysHeld.current.left || moveInputRef.current.left
    const right = keysHeld.current.right || moveInputRef.current.right

    if (mode === 'panorama-360') {
      // 360° panoramada tugmalar sekin burilish va yumshoq yaqinlashish vazifasini bajaradi
      if (forward) {
        targetFov.current = THREE.MathUtils.clamp(targetFov.current - delta * 18 * settings.moveSpeed, 38, 86)
      }
      if (backward) {
        targetFov.current = THREE.MathUtils.clamp(targetFov.current + delta * 18 * settings.moveSpeed, 38, 86)
      }
      if (left) {
        targetYaw.current += delta * 0.72 * settings.moveSpeed
      }
      if (right) {
        targetYaw.current -= delta * 0.72 * settings.moveSpeed
      }

      // Sokin inertial silliqlash
      const damp = 1 - Math.exp(-delta * 6.0)
      currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, targetYaw.current, damp)
      currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, targetPitch.current, damp)
      currentPos.current.lerp(targetPos.current, damp)

      camera.position.copy(currentPos.current)
      camera.rotation.order = 'YXZ'
      camera.rotation.y = currentYaw.current
      camera.rotation.x = currentPitch.current
      camera.rotation.z = 0
    } else {
      // 3D Chuqurlik (Rasm ichida yurish) rejimi
      const moveX = (right ? 1 : 0) - (left ? 1 : 0)
      const moveZ = (backward ? 1 : 0) - (forward ? 1 : 0)

      if (moveX !== 0) {
        targetPos.current.x = THREE.MathUtils.clamp(targetPos.current.x + moveX * delta * speed, -0.85, 0.85)
      }
      if (moveZ !== 0) {
        targetPos.current.z = THREE.MathUtils.clamp(targetPos.current.z + moveZ * delta * speed * 1.15, 2.75, 5.2)
      }

      // Sokin tabiiy nafas (juda oz, boshni charchatmaydi)
      const t = state.clock.elapsedTime
      const breatheX = Math.sin(t * 0.35) * 0.018
      const breatheY = Math.cos(t * 0.28) * 0.012

      const damp = 1 - Math.exp(-delta * 5.2)
      currentPos.current.lerp(targetPos.current, damp)
      currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, targetYaw.current, damp)
      currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, targetPitch.current, damp)

      camera.position.set(currentPos.current.x + breatheX, currentPos.current.y + breatheY, currentPos.current.z)
      camera.rotation.order = 'YXZ'
      camera.rotation.y = currentYaw.current * 0.55 - currentPos.current.x * 0.1
      camera.rotation.x = currentPitch.current * 0.55 + currentPos.current.y * 0.05
      camera.rotation.z = 0

      // GLSL shader uchun silliq parallax vektori
      const targetParallaxX = currentPos.current.x * 0.85 - currentYaw.current * 1.45 + breatheX * 2.2
      const targetParallaxY = currentPos.current.y * 0.85 + currentPitch.current * 1.25 + breatheY * 2.2
      parallaxOffsetRef.current.x = THREE.MathUtils.lerp(parallaxOffsetRef.current.x, targetParallaxX, damp)
      parallaxOffsetRef.current.y = THREE.MathUtils.lerp(parallaxOffsetRef.current.y, targetParallaxY, damp)

      // Oldinga yurganda rasm sifatini buzmasdan silliq yaqinlashish
      const walkProgress = THREE.MathUtils.clamp((4.6 - currentPos.current.z) / 1.85, 0, 1)
      zoomFactorRef.current = THREE.MathUtils.lerp(zoomFactorRef.current, 1.055 + walkProgress * 0.16, damp)
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const nextFov = THREE.MathUtils.lerp(camera.fov, targetFov.current, 1 - Math.exp(-delta * 5.0))
      if (Math.abs(nextFov - camera.fov) > 0.01) {
        camera.fov = nextFov
        camera.updateProjectionMatrix()
      }
    }
  })

  return null
}

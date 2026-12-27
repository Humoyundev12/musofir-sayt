export type ViewMode = 'depth-parallax' | 'panorama-360'

export type TourStage = 'welcome' | 'upload' | 'tour'

export type CameraViewStyle = 'first-person' | 'third-person-glb'

export type DepthSource = 'local-auto' | 'user-custom' | 'remote-api'

export const MAX_TOUR_SCENES = 4

export interface WalkableBounds {
  /** Yaqin (old) chegara (+Z) */
  readonly zMax: number
  /** Uzoq (ichkari) chegara (-Z) */
  readonly zMin: number
  /** Yaqin qismdagi chap/o'ng X chegarasi */
  readonly nearLeft: number
  readonly nearRight: number
  /** Uzoq qismdagi chap/o'ng X chegarasi (perspektivaga mos torayadi) */
  readonly farLeft: number
  readonly farRight: number
}

export interface SceneAsset {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly imageUrl: string
  readonly depthUrl: string | null
  readonly depthSource: DepthSource
  readonly aspectRatio: number
  readonly width: number
  readonly height: number
  readonly recommendedMode: ViewMode
  readonly isObjectUrl: boolean
  readonly isDepthObjectUrl: boolean
  /** Yerdagi ruxsat etilgan yurish hududi (mebel/devor ustiga chiqmasligi uchun) */
  readonly walkBounds: WalkableBounds
  /** Agar bir nechta rasm bo'lsa, yerdagi portal joylashuvi [x, z] */
  readonly portalXZ: readonly [number, number]
}

export interface ComfortSettings {
  depthStrength: number
  moveSpeed: number
  lookSensitivity: number
  fov: number
  subtleAtmosphere: boolean
  cameraViewStyle: CameraViewStyle
  showControls: boolean
  showFloorMarker: boolean
}

export interface MoveInputState {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
}

export interface TravelerTelemetry {
  x: number
  z: number
  facingYaw: number
  speed: number
  isMoving: boolean
  /** Perspektiv masshtab (uzoqlashganda kichrayadi, yaqinlashganda kattalashadi) */
  depthScale: number
}

export interface SecurityNotice {
  readonly id: number
  readonly tone: 'info' | 'warning' | 'error'
  readonly message: string
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string }

/**
 * Standart fotorealistik yurish hududi (perspektiv trapetsiya).
 * Foydalanuvchi rasmi yuklaganda odam devorga yoki narsalar ustiga chiqib ketmaydi.
 */
export const DEFAULT_WALK_BOUNDS: WalkableBounds = Object.freeze({
  zMin: 0.72,
  zMax: 2.85,
  nearLeft: -1.15,
  nearRight: 1.15,
  farLeft: -0.58,
  farRight: 0.58,
})

/**
 * Berilgan (x, z) nuqtani yurish mumkin bo'lgan pol hududi ichida qat'iy ushlab qoladi.
 */
export function clampToWalkableFloor(
  x: number,
  z: number,
  bounds: WalkableBounds,
): { x: number; z: number; depthFactor: number } {
  const clampedZ = Math.max(bounds.zMin, Math.min(bounds.zMax, z))
  const t = (clampedZ - bounds.zMin) / Math.max(0.01, bounds.zMax - bounds.zMin) // 0 = uzoq, 1 = yaqin
  const minX = bounds.farLeft + (bounds.nearLeft - bounds.farLeft) * t
  const maxX = bounds.farRight + (bounds.nearRight - bounds.farRight) * t
  const clampedX = Math.max(minX, Math.min(maxX, x))
  return { x: clampedX, z: clampedZ, depthFactor: t }
}

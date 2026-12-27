export type ViewMode = 'depth-parallax' | 'panorama-360'

export type TourStage = 'welcome' | 'upload' | 'tour'

export type CameraViewStyle = 'third-person' | 'first-person'

export type DepthSource = 'local-auto' | 'user-custom' | 'remote-api'

export const MAX_TOUR_SCENES = 4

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
}

export interface SampleSceneDefinition {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly imageUrl: string
  readonly recommendedMode: ViewMode
}

export interface ComfortSettings {
  depthStrength: number
  moveSpeed: number
  lookSensitivity: number
  fov: number
  subtleAtmosphere: boolean
  cameraViewStyle: CameraViewStyle
  showControls: boolean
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
}

export interface SecurityNotice {
  readonly id: number
  readonly tone: 'info' | 'warning' | 'error'
  readonly message: string
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string }

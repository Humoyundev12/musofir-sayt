export type ViewMode = 'depth-parallax' | 'panorama-360'

export type DepthSource = 'local-auto' | 'user-custom' | 'remote-api'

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
}

export interface MoveInputState {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
}

export interface SecurityNotice {
  readonly id: number
  readonly tone: 'info' | 'warning' | 'error'
  readonly message: string
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string }

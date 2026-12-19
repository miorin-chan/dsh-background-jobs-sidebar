export const ACTIVITY_HUB_SERVICE = 'sidebarActivityHub' as const

export interface ReadableSource<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

export interface ActivityItem {
  readonly id: string
  readonly title: string
  readonly kindLabel: string
  readonly subtitle?: string
  readonly meta?: string
  readonly urgency: 'attention' | 'warning' | 'active' | 'info'
  readonly tone?: 'warn' | 'business' | 'success' | 'error' | 'neutral'
  readonly timestamp: number
  readonly interactive?: boolean
  readonly tooltip?: string
}

export interface ActivitySourceStatus {
  readonly phase: 'ready' | 'loading' | 'unavailable'
  readonly message?: string
}

export interface ActivitySurfaceState {
  readonly wide: boolean
  readonly popoverOpen: boolean
  readonly listVisible: boolean
}

export interface ActivityActivateContext {
  readonly closePopover: () => void
}

export interface ActivitySource {
  readonly id: string
  readonly order?: number
  readonly subscribeWhen?: 'always' | 'surface-visible'
  readonly items: ReadableSource<readonly ActivityItem[]>
  readonly status?: ReadableSource<ActivitySourceStatus>
  readonly onActivate?: (itemId: string, context: ActivityActivateContext) => void
}

export interface SidebarActivityHubV1 {
  readonly version: 1
  readonly surface: ReadableSource<ActivitySurfaceState>
  registerSource(source: ActivitySource): () => void
}

export function isActivityHubV1(value: unknown): value is SidebarActivityHubV1 {
  return typeof value === 'object' && value !== null
    && 'version' in value && value.version === 1
    && 'registerSource' in value && typeof value.registerSource === 'function'
    && 'surface' in value && typeof value.surface === 'object' && value.surface !== null
    && 'getSnapshot' in value.surface && typeof value.surface.getSnapshot === 'function'
    && 'subscribe' in value.surface && typeof value.surface.subscribe === 'function'
}

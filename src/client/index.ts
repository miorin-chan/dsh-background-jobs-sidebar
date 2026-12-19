import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { JOBS_PATH, parseActiveJobs, type ActiveJob } from '../lib/jobs.js'
import {
  ACTIVITY_HUB_SERVICE,
  isActivityHubV1,
  type ActivityItem,
  type ActivitySourceStatus,
  type ReadableSource,
  type SidebarActivityHubV1,
} from './hub-client.js'
import { LABELS, NS } from './locale.js'
import { registerSettings } from './settings.js'

export const inject = ['locale', 'slots', 'sessions', 'workspaces', 'uiWorkspace']

function createStateSource<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    set(next: T) {
      if (Object.is(value, next)) return
      value = next
      for (const listener of listeners) listener()
    },
    dispose() {
      listeners.clear()
    },
  }
}

function createJobsBridge(ctx: Context, hub: SidebarActivityHubV1) {
  const items = createStateSource<readonly ActivityItem[]>([])
  const status = createStateSource<ActivitySourceStatus>({ phase: 'ready' })
  let jobs: readonly ActiveJob[] = []
  let source: EventSource | undefined
  let phase: ActivitySourceStatus['phase'] = 'ready'

  const project = (): void => {
    const t = ctx.locale.bind(NS)
    const sessions = ctx.sessions.list.getSnapshot()
    const workspaces = ctx.workspaces.list.getSnapshot()

    // Report a loss of freshness before clearing rows. Only confirm readiness after publishing the snapshot.
    if (phase !== 'ready') status.set({ phase, message: t(phase) })
    items.set(jobs.map((job): ActivityItem => {
      const owner = job.owner
      const sessionTitle = owner === undefined ? undefined : sessions.byId[owner]?.displayTitle
      const archived = owner !== undefined && workspaces.archivedSessionIds.includes(owner)
      const title = job.label.trim() || job.id
      const subtitle = owner === undefined ? t('unowned') : sessionTitle ?? owner
      const interactive = owner !== undefined && Boolean(sessionTitle) && !archived
      const stopping = job.status === 'stopping'
      return {
        id: job.id,
        title,
        kindLabel: t('kindTag'),
        subtitle,
        meta: t(job.status),
        urgency: stopping ? 'warning' : 'active',
        tone: stopping ? 'warn' : 'business',
        timestamp: job.startedAt,
        interactive,
        tooltip: `${title}\n${subtitle}`,
      }
    }))

    if (phase === 'ready' && status.getSnapshot().phase !== phase) status.set({ phase })
  }

  const closeStream = (): void => {
    if (source !== undefined) {
      source.close()
      source = undefined
    }
    jobs = []
    phase = 'ready'
    project()
  }

  const openStream = (): void => {
    if (source) return
    let stream: EventSource
    try {
      stream = new EventSource(JOBS_PATH)
    } catch {
      phase = 'unavailable'
      project()
      return
    }
    source = stream
    phase = 'loading'
    project()
    stream.onmessage = (event: MessageEvent<string>) => {
      if (source !== stream) return
      const parsed = parseActiveJobs(event.data)
      jobs = parsed ?? []
      phase = parsed ? 'ready' : 'unavailable'
      project()
    }
    stream.onerror = () => {
      if (source !== stream) return
      jobs = []
      phase = 'unavailable'
      project()
    }
  }

  const syncSurface = (): void => {
    if (hub.surface.getSnapshot().listVisible) openStream()
    else closeStream()
  }

  const unsubSurface = hub.surface.subscribe(syncSurface)
  const unsubSessions = ctx.sessions.list.subscribe(project)
  const unsubWorkspaces = ctx.workspaces.list.subscribe(project)
  const unsubLocale = ctx.locale.subscribe(project)
  syncSurface()

  return {
    items: items as ReadableSource<readonly ActivityItem[]>,
    status: status as ReadableSource<ActivitySourceStatus>,
    activate(itemId: string, closePopover: () => void) {
      const job = jobs.find(entry => entry.id === itemId)
      const owner = job?.owner
      if (!owner) return
      const sessionTitle = ctx.sessions.list.getSnapshot().byId[owner]?.displayTitle
      const archived = ctx.workspaces.list.getSnapshot().archivedSessionIds.includes(owner)
      if (!sessionTitle || archived) return
      closePopover()
      ctx.uiWorkspace.openSession(owner)
    },
    dispose() {
      closeStream()
      unsubSurface()
      unsubSessions()
      unsubWorkspaces()
      unsubLocale()
      items.dispose()
      status.dispose()
    },
  }
}

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, LABELS), `${NS}: locale`)

  const hubAvailable = createStateSource(false)
  ctx.effect(() => () => hubAvailable.dispose(), `${NS}: hub availability`)
  registerSettings(ctx, hubAvailable)

  ctx.inject([ACTIVITY_HUB_SERVICE] as never, (scope: Context) => {
    const candidate: unknown = scope.get(ACTIVITY_HUB_SERVICE as never)
    if (!isActivityHubV1(candidate)) return

    scope.effect(() => {
      hubAvailable.set(true)
      const bridge = createJobsBridge(ctx, candidate)
      const unregister = candidate.registerSource({
        id: NS,
        order: 20,
        subscribeWhen: 'surface-visible',
        items: bridge.items,
        status: bridge.status,
        onActivate(itemId, { closePopover }) {
          bridge.activate(itemId, closePopover)
        },
      })
      return () => {
        unregister()
        bridge.dispose()
        hubAvailable.set(false)
      }
    }, `${NS}: activity hub bridge`)
  })
}

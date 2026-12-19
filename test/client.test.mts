import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'

const require = createRequire(import.meta.url)

let registration: { id: string, factory: (req: (id: string) => unknown) => Record<string, unknown> } | undefined
;(globalThis as Record<string, unknown>).window = {
  __ModuleLoader__: {
    load(entry: { id: string, factory: (req: (id: string) => unknown) => Record<string, unknown> }) {
      registration = entry
    },
  },
}
await import('../client.js')
assert.ok(registration)
assert.equal(registration.id, '@miorin/dsh-background-jobs-sidebar')

const plugin = registration.factory(id => id === '@deepseek-ai/dsh-client-ui-primitives'
  ? { StateDot: () => null }
  : require(id)) as {
  inject: string[]
  apply: (ctx: unknown) => void
}

class FakeEventSource {
  static instances: FakeEventSource[] = []
  readonly url: string
  closed = false
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }
  emit(data: string) {
    this.onmessage?.({ data })
  }
  fail() {
    this.onerror?.()
  }
  close() {
    this.closed = true
  }
}

test('connects lazily to Activity hub, opens SSE only when surface is visible, and jumps to owned live sessions', () => {
  FakeEventSource.instances = []
  ;(globalThis as Record<string, unknown>).EventSource = FakeEventSource

  const effects: (() => void)[] = []
  const hubEffects: (() => void)[] = []
  const locales = new Map<string, Record<string, Record<string, string>>>()
  const slots = new Map<string, { opts: Record<string, unknown>, render: unknown }>()
  const opened: string[] = []
  const surfaceListeners = new Set<() => void>()
  let surface = { wide: false, popoverOpen: false, listVisible: false }
  const setSurface = (next: typeof surface) => {
    surface = next
    for (const fn of surfaceListeners) fn()
  }

  let injectCb: ((scope: unknown) => void) | undefined
  assert.deepEqual(plugin.inject, ['locale', 'slots', 'sessions', 'workspaces', 'uiWorkspace'])

  plugin.apply({
    effect(install: () => () => void) { effects.push(install()) },
    inject(names: string[], cb: (scope: unknown) => void) {
      assert.deepEqual(names, ['sidebarActivityHub'])
      injectCb = cb
    },
    locale: {
      register(ns: string, labels: Record<string, Record<string, string>>) {
        locales.set(ns, labels)
        return () => { locales.delete(ns) }
      },
      bind(ns: string) {
        return (key: string) => locales.get(ns)?.zh?.[key] ?? key
      },
      subscribe: () => () => {},
    },
    slots: {
      inject: (_name: string, install: () => () => void) => install(),
      register(opts: Record<string, unknown>, render: unknown) {
        slots.set(String(opts.name), { opts, render })
        return () => { slots.delete(String(opts.name)) }
      },
    },
    sessions: {
      list: {
        getSnapshot: () => ({
          byId: {
            'sess-1': { displayTitle: 'Build session' },
            'sess-arch': { displayTitle: 'Archived session' },
          },
        }),
        subscribe: () => () => {},
      },
    },
    workspaces: {
      list: {
        getSnapshot: () => ({ archivedSessionIds: ['sess-arch'] }),
        subscribe: () => () => {},
      },
    },
    uiWorkspace: {
      openSession(id: string) { opened.push(id) },
    },
  })

  const labels = locales.get('dsh-background-jobs-sidebar')
  assert.ok(labels)
  assert.equal(Object.keys(labels).length, 8)
  for (const dict of Object.values(labels)) {
    assert.deepEqual(Object.keys(dict).sort(), Object.keys(labels.en).sort())
  }
  assert.equal(slots.has('sidebar.footer.action'), false)
  assert.equal(slots.get('plugins.bundle.config')?.opts.key, '@miorin/dsh-background-jobs-sidebar')
  assert.equal(FakeEventSource.instances.length, 0)

  const registered = new Map<string, Record<string, unknown>>()
  const hubApi = {
    version: 1,
    surface: {
      getSnapshot: () => surface,
      subscribe(fn: () => void) { surfaceListeners.add(fn); return () => { surfaceListeners.delete(fn) } },
    },
    registerSource(src: Record<string, unknown>) {
      registered.set(String(src.id), src)
      return () => { registered.delete(String(src.id)) }
    },
  }
  assert.ok(injectCb)
  injectCb({
    get: (name: string) => name === 'sidebarActivityHub' ? hubApi : undefined,
    effect(install: () => () => void) { hubEffects.push(install()) },
  })

  const src = registered.get('dsh-background-jobs-sidebar') as {
    order: number
    subscribeWhen: string
    items: { getSnapshot: () => Record<string, unknown>[], subscribe: (listener: () => void) => () => void }
    status: { getSnapshot: () => { phase: string, message?: string } }
    onActivate: (id: string, ctx: { closePopover: () => void }) => void
  }
  assert.ok(src)
  assert.equal(slots.has('plugins.bundle.config'), false)
  assert.equal(src.order, 20)
  assert.equal(src.subscribeWhen, 'surface-visible')
  // Collapsed sidebar: no SSE opened yet.
  assert.equal(FakeEventSource.instances.length, 0)

  // Opening wide sidebar opens SSE and projects jobs into flat hub items.
  setSurface({ wide: true, popoverOpen: false, listVisible: true })
  assert.equal(FakeEventSource.instances.length, 1)
  const stream = FakeEventSource.instances[0]
  assert.equal(stream.url, '/api/dsh-background-jobs.watch')
  assert.deepEqual(src.status.getSnapshot(), { phase: 'loading', message: '正在获取后台任务…' })

  stream.emit(JSON.stringify([
    { id: 'job-1', label: 'npm test', owner: 'sess-1', startedAt: 100, status: 'running' },
    { id: 'job-2', label: 'cleanup', owner: 'sess-arch', startedAt: 90, status: 'stopping' },
    { id: 'job-3', label: 'shared', startedAt: 80, status: 'running' },
  ]))
  const items = src.items.getSnapshot()
  assert.equal(src.status.getSnapshot().phase, 'ready')
  assert.equal(items.length, 3)
  assert.equal(items[0].kindLabel, '后台')
  assert.equal(items[0].subtitle, 'Build session')
  assert.equal(items[0].urgency, 'active')
  assert.equal(items[0].interactive, true)
  assert.equal(items[1].urgency, 'warning')
  assert.equal(items[1].interactive, false)
  assert.equal(items[2].subtitle, '共享任务')
  assert.equal(items[2].interactive, false)

  let popoverClosed = 0
  src.onActivate('job-1', { closePopover: () => { popoverClosed += 1 } })
  src.onActivate('job-2', { closePopover: () => { popoverClosed += 1 } })
  src.onActivate('job-3', { closePopover: () => { popoverClosed += 1 } })
  assert.deepEqual(opened, ['sess-1'])
  assert.equal(popoverClosed, 1)

  // Close while jobs are active, then reopen on the rail after they have finished.
  setSurface({ wide: false, popoverOpen: false, listVisible: false })
  assert.equal(stream.closed, true)
  assert.equal(src.items.getSnapshot().length, 0)
  assert.equal(src.status.getSnapshot().phase, 'ready')
  setSurface({ wide: false, popoverOpen: true, listVisible: true })
  assert.equal(FakeEventSource.instances.length, 2)
  const reopened = FakeEventSource.instances[1]
  stream.emit(JSON.stringify([{ id: 'stale', label: 'Old', startedAt: 80, status: 'running' }]))
  stream.fail()
  assert.equal(src.status.getSnapshot().phase, 'loading')
  assert.equal(src.items.getSnapshot().length, 0)
  reopened.emit(JSON.stringify([{ id: 'current', label: 'Build', startedAt: 90, status: 'running' }]))
  const phases: string[] = []
  const stop = src.items.subscribe(() => phases.push(src.status.getSnapshot().phase))
  reopened.fail()
  stop()
  assert.deepEqual(phases, ['unavailable'])
  assert.equal(src.items.getSnapshot().length, 0)
  assert.equal(src.status.getSnapshot().phase, 'unavailable')
  reopened.emit('[]')
  assert.equal(src.status.getSnapshot().phase, 'ready')
  assert.equal(src.items.getSnapshot().length, 0)
  setSurface({ wide: false, popoverOpen: false, listVisible: false })
  assert.equal(reopened.closed, true)

  for (const dispose of hubEffects.reverse()) dispose()
  assert.equal(registered.size, 0)
  assert.equal(slots.has('plugins.bundle.config'), true)
  assert.equal(surfaceListeners.size, 0)

  for (const dispose of effects.reverse()) dispose()
  assert.equal(locales.size, 0)
  assert.equal(slots.size, 0)
})

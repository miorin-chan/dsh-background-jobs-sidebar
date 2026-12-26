import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertEightLocaleParity,
  createObservableSource,
  createTestContext,
  loadClientBundle,
} from '@miorin/dsh-plugin-test-kit'

const { plugin } = loadClientBundle(new URL('../client.js', import.meta.url), {
  expectedId: '@miorin/dsh-background-jobs-sidebar',
})

const encoder = new TextEncoder()

interface FakeSseStream {
  readonly url: string
  readonly init: RequestInit | undefined
  readonly response: Response
  closed: boolean
  emit(data: string): void
  fail(error?: unknown): void
}

function createFakeSseStream(url: string, init?: RequestInit): FakeSseStream {
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({
    start(ctrl) {
      controller = ctrl
    },
    cancel() {
      stream.closed = true
    },
  })
  const stream: FakeSseStream = {
    url,
    init,
    closed: false,
    response: new Response(body, {
      status: 200,
      headers: { 'content-type': 'text/event-stream; charset=utf-8' },
    }),
    emit(data: string) {
      try {
        controller.enqueue(encoder.encode(`data: ${data}\n\n`))
      } catch {
        // Closed stream ignores stale test emissions.
      }
    },
    fail(error = new Error('stream disconnected')) {
      stream.closed = true
      try {
        controller.error(error)
      } catch {
        // Closed stream ignores stale test errors.
      }
    },
  }
  init?.signal?.addEventListener('abort', () => {
    stream.closed = true
    try {
      controller.close()
    } catch {
      // Already closed or errored.
    }
  }, { once: true })
  return stream
}

async function waitFor(predicate: () => boolean, timeoutMs = 1500): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for condition')
    await new Promise(resolve => setTimeout(resolve, 10))
  }
}

test('connects lazily to Activity hub, opens SSE via __DSH_TRANSPORT__.fetch only when surface is visible, and jumps to owned live sessions', async t => {
  const streams: FakeSseStream[] = []
  const globals = globalThis as {
    fetch?: typeof fetch
    __DSH_TRANSPORT__?: { fetch?: (input: string, init?: RequestInit) => Promise<Response> }
  }
  const prevFetch = globals.fetch
  const prevTransport = globals.__DSH_TRANSPORT__
  globals.fetch = async () => {
    throw new Error('globalThis.fetch should not be called when __DSH_TRANSPORT__.fetch is available')
  }
  globals.__DSH_TRANSPORT__ = {
    async fetch(url: string, init?: RequestInit) {
      const stream = createFakeSseStream(url, init)
      streams.push(stream)
      return stream.response
    },
  }
  t.after(() => {
    if (prevFetch === undefined) delete globals.fetch
    else globals.fetch = prevFetch
    if (prevTransport === undefined) delete globals.__DSH_TRANSPORT__
    else globals.__DSH_TRANSPORT__ = prevTransport
  })

  const opened: string[] = []
  const sessionsList = createObservableSource({
    byId: {
      'sess-1': { displayTitle: 'Build session' },
      'sess-arch': { displayTitle: 'Archived session' },
    },
  })
  const workspacesList = createObservableSource({ archivedSessionIds: ['sess-arch'] })
  const surface = createObservableSource({ wide: false, popoverOpen: false, listVisible: false })

  assert.deepEqual(plugin.inject, ['locale', 'slots', 'sessions', 'workspaces', 'uiWorkspace'])

  const ctx = createTestContext({
    activeLocale: 'zh',
    services: {
      sessions: { list: sessionsList },
      workspaces: { list: workspacesList },
      uiWorkspace: {
        openSession(id: string) { opened.push(id) },
      },
    },
  })
  plugin.apply(ctx)

  const labels = ctx.locale.getNamespace('dsh-background-jobs-sidebar')
  assert.ok(labels)
  assertEightLocaleParity(labels)
  assert.equal(ctx.slots.has('sidebar.footer.action'), false)
  assert.equal(ctx.slots.get('plugins.bundle.config')?.options.key, '@miorin/dsh-background-jobs-sidebar')
  assert.equal(streams.length, 0)

  const registered = new Map<string, Record<string, unknown>>()
  const hubApi = {
    version: 1,
    surface,
    registerSource(src: Record<string, unknown>) {
      registered.set(String(src.id), src)
      return () => { registered.delete(String(src.id)) }
    },
  }
  ctx.setService('sidebarActivityHub', hubApi)

  const src = registered.get('dsh-background-jobs-sidebar') as {
    order: number
    subscribeWhen: string
    items: { getSnapshot: () => Record<string, unknown>[], subscribe: (listener: () => void) => () => void }
    status: { getSnapshot: () => { phase: string, message?: string } }
    onActivate: (id: string, ctx: { closePopover: () => void }) => void
  }
  assert.ok(src)
  assert.equal(ctx.slots.has('plugins.bundle.config'), false)
  assert.equal(src.order, 20)
  assert.equal(src.subscribeWhen, 'surface-visible')
  // Collapsed sidebar: no SSE opened yet.
  assert.equal(streams.length, 0)

  // Opening wide sidebar opens SSE and projects jobs into flat hub items.
  surface.set({ wide: true, popoverOpen: false, listVisible: true })
  assert.deepEqual(src.status.getSnapshot(), { phase: 'loading', message: '正在获取后台任务…' })
  await waitFor(() => streams.length === 1)
  const stream = streams[0]
  assert.equal(stream.url, '/api/dsh-background-jobs.watch')

  stream.emit(JSON.stringify([
    { id: 'job-1', label: 'npm test', owner: 'sess-1', startedAt: 100, status: 'running' },
    { id: 'job-2', label: 'cleanup', owner: 'sess-arch', startedAt: 90, status: 'stopping' },
    { id: 'job-3', label: 'shared', startedAt: 80, status: 'running' },
  ]))
  await waitFor(() => src.status.getSnapshot().phase === 'ready')
  const items = src.items.getSnapshot()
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
  surface.set({ wide: false, popoverOpen: false, listVisible: false })
  assert.equal(stream.closed, true)
  assert.equal(src.items.getSnapshot().length, 0)
  assert.equal(src.status.getSnapshot().phase, 'ready')
  surface.set({ wide: false, popoverOpen: true, listVisible: true })
  await waitFor(() => streams.length === 2)
  const reopened = streams[1]
  stream.emit(JSON.stringify([{ id: 'stale', label: 'Old', startedAt: 80, status: 'running' }]))
  stream.fail()
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(src.status.getSnapshot().phase, 'loading')
  assert.equal(src.items.getSnapshot().length, 0)
  reopened.emit(JSON.stringify([{ id: 'current', label: 'Build', startedAt: 90, status: 'running' }]))
  await waitFor(() => src.status.getSnapshot().phase === 'ready' && src.items.getSnapshot().length === 1)
  const phases: string[] = []
  const stop = src.items.subscribe(() => phases.push(src.status.getSnapshot().phase))
  reopened.fail()
  await waitFor(() => src.status.getSnapshot().phase === 'unavailable')
  stop()
  assert.deepEqual(phases, ['unavailable'])
  assert.equal(src.items.getSnapshot().length, 0)
  assert.equal(src.status.getSnapshot().phase, 'unavailable')

  // subscribeSse reconnects automatically after a transient stream error.
  await waitFor(() => streams.length === 3)
  const recovered = streams[2]
  recovered.emit('[]')
  await waitFor(() => src.status.getSnapshot().phase === 'ready')
  assert.equal(src.items.getSnapshot().length, 0)
  surface.set({ wide: false, popoverOpen: false, listVisible: false })
  assert.equal(recovered.closed, true)

  ctx.removeService('sidebarActivityHub')
  assert.equal(registered.size, 0)
  assert.equal(ctx.slots.has('plugins.bundle.config'), true)
  assert.equal(surface.listenerCount, 0)

  ctx.disposeSync()
  ctx.assertClean([sessionsList, workspacesList, surface])
})

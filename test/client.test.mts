import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'

const require = createRequire(import.meta.url)
let registration
globalThis.window = { __ModuleLoader__: { load(entry) { registration = entry } } }
await import('../client.js')

assert.equal(registration.id, '@miorin/dsh-background-jobs-sidebar')
// The shell supplies the runtime modules, including the native controls.
const seeded = new Set(['react', 'react/jsx-runtime', '@deepseek-ai/dsh-client-ui-primitives'])
const slot = 'sidebar.footer.action'
const config = 'plugins.bundle.config'
const preference = 'dsh.background-jobs-sidebar.default-expanded.v1'
const Switch = () => null

function install(runtime = createRuntime()) {
  const disposers = []
  const dictionaries = new Map()
  const components = new Map()
  runtime.plugin.apply({
    effect(install) { disposers.push(install()) },
    locale: {
      register(namespace, labels) {
        dictionaries.set(namespace, labels)
        return () => { dictionaries.delete(namespace) }
      },
    },
    slots: {
      inject(name, register) {
        assert.ok(name === slot || name === config)
        return register()
      },
      register(spec, component) {
        assert.equal(spec.locale, 'dsh-background-jobs-sidebar')
        if (spec.name === slot) {
          assert.equal(spec.id, spec.locale)
          assert.equal(spec.order, 100)
        } else {
          assert.equal(spec.name, config)
          assert.equal(spec.key, registration.id)
        }
        components.set(spec.name, component)
        return () => { components.delete(spec.name) }
      },
    },
    uiWorkspace: { openSession() {} },
  })

  const labels = dictionaries.get('dsh-background-jobs-sidebar')
  const settings = components.get(config)
  return {
    labels,
    footer: components.get(slot),
    settings,
    row(locale = 'en') {
      const panel = runtime.render(settings({ view: 'page', t: (key: string) => labels[locale][key] }))
      assert.equal(panel.props.scope, registration.id)
      return panel.props.children.props
    },
    dispose() {
      runtime.unmount()
      for (const dispose of disposers.reverse()) dispose()
      assert.equal(components.size, 0)
      assert.equal(dictionaries.size, 0)
    },
  }
}

test('registers only the localized footer and package settings and removes both on unload', () => {
  const { labels, footer, settings, dispose } = install()
  assert.equal(labels.zh.heading, '后台任务')
  assert.equal(labels.zh.expandByDefault, '默认展开')
  assert.equal(labels.zh.expandByDefaultHint, '下次打开或刷新页面时生效。')
  assert.equal(labels.en.expandByDefault, 'Expand by default')
  assert.equal(labels.en.expandByDefaultHint, 'Takes effect the next time you open or reload the page.')
  for (const locale of ['en', 'zh', 'ja', 'de', 'es', 'fr', 'pt', 'ru']) {
    for (const key of ['expandByDefault', 'expandByDefaultHint', 'saveFailed']) assert.ok(labels[locale][key])
  }

  const open = footer({ wide: true })
  assert.equal(open.type.name, 'JobsSection')
  assert.equal(footer({ wide: false }), null)
  assert.equal(settings({ view: 'summary' }), null)
  dispose()
})

type ElementNode = { type?: unknown, props?: Record<string, unknown> }

function findElement(node: unknown, match: (element: ElementNode) => boolean): ElementNode | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, match)
      if (found !== undefined) return found
    }
    return undefined
  }
  if (node === null || typeof node !== 'object') return undefined
  const element = node as ElementNode
  if (match(element)) return element
  return findElement(element.props?.children, match)
}

function createRuntime() {
  const states: unknown[] = []
  const cleanups: (() => void)[] = []
  let hookIndex = 0
  let pendingEffects: (() => void)[] = []

  const registerEffect = (defer: boolean) => (install: () => void | (() => void), deps?: readonly unknown[]) => {
    const index = hookIndex++
    const prev = states[index] as { deps?: readonly unknown[], cleanup?: () => void } | undefined
    if (prev && deps !== undefined && prev.deps !== undefined && !deps.some((dep, i) => !Object.is(dep, prev.deps?.[i]))) return
    states[index] = { deps }
    const run = () => {
      prev?.cleanup?.()
      const cleanup = install()
      if (typeof cleanup === 'function') {
        (states[index] as { cleanup?: () => void }).cleanup = cleanup
        cleanups.push(cleanup)
      }
    }
    if (defer) pendingEffects.push(run)
    else run()
  }

  const react = {
    ...require('react'),
    useCallback: <T>(fn: T) => fn,
    useId: () => {
      const index = hookIndex++
      if (!(index in states)) states[index] = `:r${index}:`
      return states[index]
    },
    useRef: <T>(initial: T) => {
      const index = hookIndex++
      if (!(index in states)) states[index] = { current: initial }
      return states[index]
    },
    useState: <T>(initial: T | (() => T)) => {
      const index = hookIndex++
      if (!(index in states)) {
        states[index] = typeof initial === 'function' ? (initial as () => T)() : initial
      }
      return [
        states[index] as T,
        (next: T | ((prev: T) => T)) => {
          states[index] = typeof next === 'function'
            ? (next as (prev: T) => T)(states[index] as T)
            : next
        },
      ] as const
    },
    useEffect: registerEffect(true),
    useLayoutEffect: registerEffect(false),
  }

  const fakePlugin = registration.factory((id: string) => {
    assert.ok(seeded.has(id), `unexpected client import ${id}`)
    if (id === 'react') return react
    if (id === '@deepseek-ai/dsh-client-ui-primitives') {
      return {
        Switch,
        IconPanelLeftOutlineMedium: () => null,
        IconTriangleRightFillRegular: () => null,
        Tooltip: ({ children }: { children?: unknown }) => children,
      }
    }
    return require(id)
  })

  return {
    plugin: fakePlugin,
    render(element) {
      hookIndex = 0
      pendingEffects = []
      const tree = element.type(element.props)
      for (const runEffect of pendingEffects) runEffect()
      return tree
    },
    unmount() {
      for (const cleanup of cleanups.splice(0)) cleanup()
      states.length = 0
    },
  }
}

function localPreferences(t: TestContext) {
  const values = new Map<string, string>()
  const storage = {
    getItem(key: string) { return values.get(key) ?? null },
    setItem(key: string, value: string) { values.set(key, value) },
  }
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage })
  t.after(() => { Reflect.deleteProperty(window, 'localStorage') })
  return { values, storage }
}

test('saves an independent default for the next page through the title or the native switch', t => {
  const { values } = localPreferences(t)
  const otherKey = 'dsh.other-sidebar.default-expanded.v1'
  values.set(otherKey, 'true')
  const runtime = createRuntime()
  const page = install(runtime)
  const initial = page.row()
  assert.equal(initial['data-dsh-default-view'], '')
  assert.equal(initial.control.type, Switch)
  assert.equal(initial.control.props.label, `Background jobs · ${initial.title}`)
  assert.equal(initial.control.props.describedBy, initial.descriptionId)
  assert.equal(initial.description, page.labels.en.expandByDefaultHint)
  assert.equal(initial.control.props.checked, false)
  initial.onTitleClick()
  assert.equal(page.row().control.props.checked, true)
  assert.equal(values.get(preference), 'true')
  // Opening a previously narrow sidebar still uses the value captured in apply.
  assert.equal(page.footer({ wide: true }).props.initialExpanded, false)
  page.dispose()

  const next = install(runtime)
  assert.equal(next.row().control.props.checked, true)
  assert.equal(next.footer({ wide: true }).props.initialExpanded, true)
  next.row().control.props.onChange(false)
  assert.equal(next.row().control.props.checked, false)
  assert.equal(values.get(preference), 'false')
  assert.equal(values.get(otherKey), 'true')
  assert.equal(next.footer({ wide: true }).props.initialExpanded, true)
  next.dispose()
})

test('invalid or inaccessible storage falls back to collapsed without overwriting the value', t => {
  const { values } = localPreferences(t)
  const runtime = createRuntime()
  for (const value of ['false', '1', 'TRUE', ' true ', '"true"', '']) {
    values.set(preference, value)
    const page = install(runtime)
    assert.equal(page.footer({ wide: true }).props.initialExpanded, false)
    assert.equal(page.row().control.props.checked, false)
    assert.equal(values.get(preference), value)
    page.dispose()
  }
  Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('blocked') } })
  const page = install(runtime)
  assert.equal(page.footer({ wide: true }).props.initialExpanded, false)
  page.row('zh').onTitleClick()
  assert.equal(page.row('zh').control.props.checked, false)
  assert.deepEqual(page.row('zh').feedback, { tone: 'alert', text: '未能保存设置。' })
  page.dispose()
})

test('failed writes leave a saved true value visible and a successful retry clears the alert', t => {
  const { values, storage } = localPreferences(t)
  values.set(preference, 'true')
  const { labels, row, dispose } = install()
  const write = storage.setItem
  storage.setItem = () => { throw new Error('quota exceeded') }
  row().control.props.onChange(false)
  assert.equal(values.get(preference), 'true')
  assert.equal(row().control.props.checked, true)
  assert.deepEqual(row().feedback, { tone: 'alert', text: labels.en.saveFailed })
  storage.setItem = write
  row().onTitleClick()
  assert.equal(values.get(preference), 'false')
  assert.equal(row().control.props.checked, false)
  assert.equal(row().feedback, undefined)
  dispose()
})

test('keeps manual expansion across sidebar remounts and highlights active jobs without saving', t => {
  const { values } = localPreferences(t)
  const runtime = createRuntime()
  const { footer, dispose } = install(runtime)
  const props = {
    wide: true,
    t: (key: string) => key,
    useSessions: () => undefined,
    useWorkspaces: () => false,
  }

  const sources: { url: string, onmessage: ((event: MessageEvent<string>) => void) | null, onerror: (() => void) | null, closed: boolean, close: () => void }[] = []
  const previousEventSource = globalThis.EventSource
  const previousMatchMedia = globalThis.window.matchMedia
  globalThis.EventSource = class {
    url: string
    onmessage: ((event: MessageEvent<string>) => void) | null = null
    onerror: (() => void) | null = null
    closed = false
    constructor(url: string) {
      this.url = url
      sources.push(this)
    }
    close() { this.closed = true }
  } as unknown as typeof EventSource
  globalThis.window.matchMedia = ((query: string) => ({ media: query, matches: false })) as unknown as typeof window.matchMedia

  try {
    const render = () => runtime.render(footer(props))
    const countPropsOf = (tree: unknown) => {
      const node = findElement(tree, element => element.props?.className === 'dsh-background-jobs-count')
      assert.ok(node?.props)
      return node.props
    }

    const headingPropsOf = (tree: unknown) => {
      const node = findElement(tree, element => element.props?.className === 'dsh-background-jobs-heading')
      assert.ok(node?.props)
      return node.props
    }

    // Initial loading render.
    const loadingTree = render()
    assert.equal(headingPropsOf(loadingTree)['aria-expanded'], false)
    const styleNode = findElement(loadingTree, element => element.type === 'style')
    assert.equal(typeof styleNode?.props?.children, 'string')
    assert.match(styleNode!.props!.children as string, /\.dsh-background-jobs-count\[data-active\]\s*\{\s*color:\s*var\(--dsw-alias-state-business-primary\);?\s*\}/)
    assert.equal(countPropsOf(loadingTree).children, undefined)
    assert.equal(countPropsOf(loadingTree)['data-active'], undefined)
    assert.equal(sources.length, 1)

    // Ready with 0 jobs.
    sources[0].onmessage?.({ data: '[]' } as MessageEvent<string>)
    const emptyTree = render()
    assert.equal(countPropsOf(emptyTree).children, 0)
    assert.equal(countPropsOf(emptyTree)['data-active'], undefined)

    // Ready with 1 active job.
    sources[0].onmessage?.({
      data: JSON.stringify([{ id: 'job-1', label: 'Build', startedAt: 1, status: 'running' }]),
    } as MessageEvent<string>)
    const activeTree = render()
    assert.equal(countPropsOf(activeTree).children, 1)
    assert.equal(countPropsOf(activeTree)['data-active'], '')
    assert.equal(headingPropsOf(activeTree)['aria-expanded'], false)

    const toggle = headingPropsOf(activeTree).onClick as () => void
    toggle()
    assert.equal(headingPropsOf(render())['aria-expanded'], true)

    // Returns to 0 jobs immediately even while the exiting row stays mounted for its transition.
    sources[0].onmessage?.({ data: '[]' } as MessageEvent<string>)
    const exitingTree = render()
    assert.equal(countPropsOf(exitingTree).children, 0)
    assert.equal(countPropsOf(exitingTree)['data-active'], undefined)
    assert.ok(findElement(exitingTree, element => (element.props?.entry as { motion?: string } | undefined)?.motion === 'exit'))

    // Unavailable state clears both count and active attribute even from an active count.
    sources[0].onmessage?.({
      data: JSON.stringify([{ id: 'job-2', label: 'Test', startedAt: 2, status: 'running' }]),
    } as MessageEvent<string>)
    render()
    sources[0].onerror?.()
    const unavailableTree = render()
    assert.equal(countPropsOf(unavailableTree).children, undefined)
    assert.equal(countPropsOf(unavailableTree)['data-active'], undefined)

    assert.equal(footer({ wide: false }), null)
    runtime.unmount()
    assert.equal(sources[0].closed, true)
    assert.equal(headingPropsOf(render())['aria-expanded'], true)
    assert.equal(sources.length, 2)
    assert.equal(values.has(preference), false)

    // An updated default must not undo a manual collapse in this page.
    values.set(preference, 'true')
    const collapse = headingPropsOf(render()).onClick as () => void
    collapse()
    runtime.unmount()
    assert.equal(headingPropsOf(render())['aria-expanded'], false)
    assert.equal(values.get(preference), 'true')
  } finally {
    dispose()
    if (previousEventSource === undefined) {
      delete (globalThis as Record<string, unknown>).EventSource
    } else {
      globalThis.EventSource = previousEventSource
    }
    if (previousMatchMedia === undefined) {
      delete (globalThis.window as Record<string, unknown>).matchMedia
    } else {
      globalThis.window.matchMedia = previousMatchMedia
    }
  }
})

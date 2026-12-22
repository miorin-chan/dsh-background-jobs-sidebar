import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { addSiblingPlugin, click, completeSession, fixtureText, moveAway, newSessionButton, q as query, renameSession, sessionRow, type Page, type Pilot, type SceneContext } from '@miorin/dsh-plugin-shots'

const section = query('.dah')
const heading = query('.dah-heading')
const count = query('.dah-heading .dah-count')
const rows = `[...document.querySelectorAll('.dah-list .dah-row')].filter(row => row.getClientRects().length > 0)`
const jobsFor = ({ locale, pick }: SceneContext) => [
  { prompt: pick('请开始演示索引检查。', 'Start the demo index check.'), label: pick('检查演示索引', 'Check demo index'),
    owner: pick('更新演示索引', 'Update demo index') },
  { prompt: pick('请开始截图预览检查。', 'Start the screenshot preview check.'), label: pick('检查截图预览', 'Check screenshot previews'),
    owner: fixtureText(locale).title },
] as const

async function prepareJobs(page: Page, context: SceneContext) {
  const { locale, pick } = context
  const jobs = jobsFor(context)
  const text = fixtureText(locale)
  await page.waitFor(`(${count})?.innerText === '0' || (${count})?.innerText === '2'`, 30_000)
  if (await page.eval(`(${count}).innerText === '2'`)) return
  await completeSession(page, jobs[0].prompt, locale)
  await page.waitFor(`(${count})?.innerText === '1'`, 30_000)
  await renameSession(page, jobs[0].owner, locale)
  await click(page, newSessionButton(locale))
  await page.waitFor(`(${sessionRow(text.newSession)})?.getAttribute('aria-selected') === 'true'
    && document.querySelector('[data-composer-input][aria-label^="${pick('描述你想要构建的内容', 'Describe what you want to build')}"]')?.getClientRects().length`)
  await completeSession(page, jobs[1].prompt, locale)
  await page.waitFor(`(${count})?.innerText === '2'`, 30_000)
}

async function ensureExpanded(page: Page, expanded: boolean) {
  await page.waitFor(`Boolean(${heading})`)
  if (await page.eval(`(${heading}).getAttribute('aria-expanded') === '${expanded}'`)) return
  await click(page, heading)
  await page.waitFor(`(${heading})?.getAttribute('aria-expanded') === '${expanded}'`)
}

const pilot: Pilot = {
  locales: ['zh', 'en'],
  async seed(fixture, context) {
    const { home } = fixture
    await addSiblingPlugin(fixture, 'dsh-activity-hub')
    // A second Host-only bundle supplies bounded demo work to the real Jobs registry.
    // It has no Client, transport, or UI and lives entirely inside the disposable home.
    const name = 'dsh-replay-jobs-fixture'
    const directory = join(home, name)
    await mkdir(directory)
    await Promise.all([
      writeFile(join(directory, 'package.json'), JSON.stringify({ name, version: '1.0.0', type: 'module',
        exports: { '.': './index.js' }, dsh: { bundle: { patch: './cordis.patch.yml' } } })),
      writeFile(join(directory, 'cordis.patch.yml'), `- insert:\n    - id: ${name}\n      name: ${name}\n`),
      writeFile(join(directory, 'index.js'), `
export const inject = ['jobs']
const labels = new Map(${JSON.stringify(jobsFor(context).map(job => [job.prompt, job.label]))})
export function apply(ctx) {
  const started = new Set()
  ctx.on('agent/inbox/inserted', ({ agent, message }) => {
    if (message.source?.kind !== 'user' || started.has(agent.id)) return
    const label = labels.get(message.content.filter(block => block.type === 'text').map(block => block.text).join(''))
    if (label === undefined) return
    ctx.jobs.start({ kind: 'shot-fixture', label, owner: agent.id, run() {
      let stop
      const done = new Promise(resolve => {
        const timer = setTimeout(() => resolve({ status: 'completed' }), 300000)
        stop = () => { clearTimeout(timer); resolve({ status: 'killed' }) }
      })
      return { done, cancel: () => stop() }
    } })
    started.add(agent.id)
  })
}
`),
    ])
    await promisify(execFile)('dsh', ['plugin', '--profile', 'web', 'add', `link:${directory}`], {
      env: { ...process.env, DSH_HOME: home }, timeout: 30_000,
    })
  },
  scenes: [
    {
      id: 'entry',
      async capture(page, context) {
        await prepareJobs(page, context)
        await ensureExpanded(page, false)
        await moveAway(page)
        const witness = await page.waitFor(`(() => {
          const button = ${heading}
          const count = (${count})?.innerText
          if (count !== '2' || button?.getAttribute('aria-expanded') !== 'false'
            || button.getAttribute('aria-disabled') === 'true') return false
          return { title: button.querySelector('.dah-title').innerText, count, expanded: false }
        })()`)
        return { finder: heading, padding: 6, witness }
      },
    },
    {
      id: 'main',
      async capture(page, context) {
        await prepareJobs(page, context)
        await ensureExpanded(page, true)
        await page.waitFor(`(${heading})?.getAttribute('aria-expanded') === 'true'`)
        await moveAway(page)
        const expected = jobsFor(context).map(job => ({
          title: job.label, kind: context.pick('后台', 'Job'), source: job.owner, meta: context.pick('运行中', 'Running'),
        }))
        const witness = await page.waitFor(`(() => {
          const box = ${section}
          const button = ${heading}
          if (!box || button?.getAttribute('aria-expanded') !== 'true') return false
          const items = ${rows}
          if (items.length !== ${expected.length}) return false
          const actual = items.map(row => ({
            title: row.querySelector('.dah-row-title')?.innerText.trim(),
            kind: row.querySelector('.dah-kind')?.innerText.trim(),
            source: row.querySelector('.dah-source')?.innerText.trim(),
            meta: row.querySelector('.dah-meta')?.innerText.trim(),
          }))
          const wanted = ${JSON.stringify(expected)}
          if (wanted.some(item => !actual.some(row => row.title === item.title && row.kind === item.kind
            && row.source === item.source && row.meta === item.meta))) return false
          return { title: button.querySelector('.dah-title').innerText, count: Number((${count}).innerText), rows: actual }
        })()`, 30_000)
        return { finder: section, padding: 10, witness }
      },
    },
  ],
} satisfies Pilot

export default pilot

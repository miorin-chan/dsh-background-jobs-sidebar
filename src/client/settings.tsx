import { useSyncExternalStore } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import { StateDot } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { KnobRow, KnobsPanel } from '@miorin/dsh-plugin-knobs-ui'
import type { ReadableSource } from './hub-client.js'
import { NS } from './locale.js'

const CONFIG_SLOT = 'plugins.bundle.config'
const PACKAGE_NAME = `@miorin/${NS}`

function HubNotice({ t, hubAvailable }: PropsLocale<typeof NS> & { hubAvailable: ReadableSource<boolean> }) {
  const connected = useSyncExternalStore(hubAvailable.subscribe, hubAvailable.getSnapshot)
  if (connected) return null
  return <KnobsPanel scope={PACKAGE_NAME} heading={t('heading')}>
    <KnobRow
      data-dsh-jobs-hub-notice=""
      title={t('hubRequiredTitle')}
      indicator={<StateDot state="warning" size={10} />}
      description={t('hubRequiredHint')}
      control={null}
    />
  </KnobsPanel>
}

export function registerSettings(ctx: Context, hubAvailable: ReadableSource<boolean>): void {
  // Mount the setup notice only while Activity hub is absent, avoiding an empty
  // disclosure chevron on this member row inside List Atlas when connected.
  let stopNotice: (() => void) | undefined
  const syncNotice = (): void => {
    const connected = hubAvailable.getSnapshot()
    if (!connected && stopNotice === undefined) {
      stopNotice = ctx.slots.inject(CONFIG_SLOT, () => ctx.slots.register({
        name: CONFIG_SLOT,
        key: PACKAGE_NAME,
        locale: NS,
      }, ({ view, t }) => view === 'page' ? <HubNotice t={t} hubAvailable={hubAvailable} /> : null))
    } else if (connected && stopNotice !== undefined) {
      const dispose = stopNotice
      stopNotice = undefined
      dispose()
    }
  }
  ctx.effect(() => {
    const unsub = hubAvailable.subscribe(syncNotice)
    syncNotice()
    return () => {
      unsub()
      stopNotice?.()
      stopNotice = undefined
    }
  })
}

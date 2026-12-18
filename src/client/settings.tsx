import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import { IconPanelLeftOutlineMedium, Switch } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { KnobRow, KnobsPanel } from '@miorin/dsh-plugin-knobs-ui'
import { useId, useState } from 'react'
import { NS } from './locale.js'

const CONFIG = 'plugins.bundle.config'
const PACKAGE_NAME = `@miorin/${NS}`
const DEFAULT_EXPANDED = 'dsh.background-jobs-sidebar.default-expanded.v1'

export function readDefaultExpanded(): boolean {
  try {
    return window.localStorage.getItem(DEFAULT_EXPANDED) === 'true'
  } catch {
    return false
  }
}

function DefaultViewSetting({ t }: PropsLocale<typeof NS>) {
  const [checked, setChecked] = useState(readDefaultExpanded)
  const [failed, setFailed] = useState(false)
  const id = useId()
  const label = t('expandByDefault')

  function save(next: boolean) {
    try {
      window.localStorage.setItem(DEFAULT_EXPANDED, String(next))
    } catch {
      setFailed(true)
      return
    }
    setChecked(next)
    setFailed(false)
  }

  return <KnobsPanel scope={PACKAGE_NAME} heading={t('heading')}>
    <KnobRow
      data-dsh-default-view=""
      icon={<IconPanelLeftOutlineMedium size={16} />}
      title={label}
      onTitleClick={() => save(!checked)}
      description={t('expandByDefaultHint')}
      descriptionId={id}
      feedback={failed ? { text: t('saveFailed'), tone: 'alert' } : undefined}
      control={<Switch label={`${t('heading')} · ${label}`} checked={checked} onChange={save} describedBy={id} />}
    />
  </KnobsPanel>
}

export function registerSettings(ctx: Context): void {
  ctx.effect(() => ctx.slots.inject(CONFIG, () => ctx.slots.register({
    name: CONFIG, key: PACKAGE_NAME, locale: NS,
  }, ({ view, t }) => view === 'page' ? <DefaultViewSetting t={t} /> : null)))
}

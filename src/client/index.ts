import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { createElement } from 'react'
import { JobsSection } from './jobs-section.js'
import { LABELS, NS } from './locale.js'
import { readDefaultExpanded, registerSettings } from './settings.js'

export const inject = ['locale', 'slots', 'uiWorkspace']

const SLOT = 'sidebar.footer.action'

export function apply(ctx: Context): void {
  const openSession = ctx.uiWorkspace.openSession.bind(ctx.uiWorkspace)
  // A narrow sidebar unmounts the section and its connection, but keeps this page's choice.
  let pageExpanded = readDefaultExpanded()
  const onExpandedChange = (next: boolean) => { pageExpanded = next }
  ctx.effect(() => ctx.locale.register(NS, LABELS))
  registerSettings(ctx)
  ctx.effect(() => ctx.slots.inject(SLOT, () => ctx.slots.register({
    name: SLOT, id: NS, order: 100, locale: NS,
  }, ({ wide, t, useSessions, useWorkspaces }) => wide
    ? createElement(JobsSection, {
        t, useSessions, useWorkspaces, openSession, initialExpanded: pageExpanded, onExpandedChange,
      })
    : null)))
}

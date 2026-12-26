import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import type { JobId, JobView } from '@deepseek-ai/dsh-jobs'
import type { SessionStore } from '@deepseek-ai/dsh-session'
import { createLatestSseResponse, registerFetchRoute } from '@miorin/dsh-http-bridge/host'
import { JOBS_PATH } from '../lib/jobs.js'
import type { ActiveJob } from '../lib/jobs.js'

export const inject = ['connection', 'jobs', 'sessions']

function toActiveJob({ id, label, owner, startedAt, status }: JobView): ActiveJob | undefined {
  if (status === 'running' || status === 'stopping') return { id, label, owner, startedAt, status }
}

// Client and Host both declare `sessions` on Cordis Context.
type HostContext = Omit<Context, 'sessions'> & { sessions: SessionStore }

export function apply(ctx: HostContext): void {
  const jobs = ctx.jobs
  const active = new Map<JobId, ActiveJob>()
  // The registry lists unowned jobs alone or in union with one live Session's jobs.
  const existing = [
    ...jobs.list(),
    ...ctx.sessions.list().flatMap(({ id }) => jobs.list(id).filter(job => job.owner === id)),
  ]
  for (const job of existing.map(toActiveJob)) {
    if (job) active.set(job.id, job)
  }

  const encoder = new TextEncoder()
  const subscribers = new Set<() => void>()
  let frame: Uint8Array | undefined
  const roster = {
    getFrame() {
      if (frame === undefined) {
        const rows = [...active.values()].sort((left, right) => right.startedAt - left.startedAt)
        frame = encoder.encode(`data: ${JSON.stringify(rows)}\n\n`)
      }
      return frame
    },
    subscribe(send: () => void) {
      subscribers.add(send)
      return () => { subscribers.delete(send) }
    },
  }

  ctx.effect(() => jobs.events.subscribe({ owners: 'all' }, event => {
    if (event.type === 'output' || event.type === 'progress') return
    const job = event.type === 'removed' ? undefined : toActiveJob(event.job)
    if (job) active.set(job.id, job)
    else if (!active.delete(event.job.id)) return

    frame = undefined
    for (const send of subscribers) send()
  }))

  // Connection admits only authenticated owner peers to an exact Fetch route.
  registerFetchRoute(ctx, {
    path: JOBS_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    description: 'dsh-background-jobs-sidebar: watch route',
    handle: (_request, { signal }) => createLatestSseResponse(roster, { signal }),
  })
}

import type { PropertyStatus } from '@/shared'

const PROPERTY_PATH = /^\/imoveis\/([^/]+)\/?$/

/** The slug of a `/imoveis/:slug` page, or null for any other path. */
export function propertySlugFromPath(pathname: string): string | null {
  const match = PROPERTY_PATH.exec(pathname)
  if (!match?.[1]) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

type Visibility = { status: PropertyStatus; ownerId: string } | null

export type PropertyGateDeps = {
  /**
   * Status + owner by slug as `viewerId` sees it (RLS: published for everyone,
   * drafts/paused only for their owner); null when missing or invisible. May throw.
   */
  lookup: (slug: string, viewerId: string | null) => Promise<Visibility>
  /** Signed-in user id, read only when the anonymous lookup finds nothing visible. */
  viewerId: () => Promise<string | null>
  timeoutMs?: number
}

/** Budget for the lookup: past it the page renders as before. */
export const PROPERTY_GATE_TIMEOUT_MS = 1500

/**
 * Whether `/imoveis/:slug` must answer 404 before the page starts streaming.
 * With Cache Components the shell goes out with a 200, so a `notFound()` in the
 * page cannot change the status: the check has to happen in the proxy.
 *
 * Only a missing slug, or an unpublished one seen by anyone but its owner, is a
 * 404. A failing or slow lookup returns false: the page keeps its own checks
 * and its "backend unavailable" state. The session is read only when the
 * anonymous lookup finds nothing published.
 */
export async function isPropertyNotFound(slug: string, deps: PropertyGateDeps): Promise<boolean> {
  const { timeoutMs = PROPERTY_GATE_TIMEOUT_MS } = deps
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), timeoutMs)
  })
  try {
    const visible = await Promise.race([isVisible(slug, deps), timeout])
    return visible === 'timeout' ? false : !visible
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

async function isVisible(slug: string, deps: PropertyGateDeps): Promise<boolean> {
  const anonymous = await deps.lookup(slug, null)
  if (anonymous?.status === 'published') return true
  const viewer = await deps.viewerId()
  if (viewer === null) return false
  const own = await deps.lookup(slug, viewer)
  return own !== null && (own.status === 'published' || own.ownerId === viewer)
}

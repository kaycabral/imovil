import type { Property } from '@/shared'
import type { BackendRead } from '@cbrl/next/server'

/**
 * The property a viewer may see at `/imoveis/[slug]`. The anonymous read only
 * returns published listings (RLS); when it finds nothing and someone is
 * signed in, the listing is read again as that user, so owners still reach
 * their drafts and paused listings. Nobody else does.
 */
export async function resolveViewerProperty(
  anonymous: BackendRead<Property | null>,
  viewerId: string | null,
  readAsViewer: (viewerId: string) => Promise<BackendRead<Property | null>>,
): Promise<BackendRead<Property | null>> {
  if (!anonymous.ok || anonymous.data !== null || viewerId === null) return anonymous
  return readAsViewer(viewerId)
}

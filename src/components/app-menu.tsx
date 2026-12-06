import { getFeatures } from '@/lib/features'
import type { Route } from 'next'
import { Suspense } from 'react'
import { AppMenuClient } from './_app-menu-client'

type Props = {
  primaryCta?: { label: string; href: Route }
}

// Server wrapper. Reads the feature flags so every page can render the same
// fully-populated menu without plumbing `features` through layouts/pages.
export function AppMenu({ primaryCta }: Props = {}) {
  const features = getFeatures()
  return (
    <Suspense fallback={null}>
      <AppMenuClient features={features} primaryCta={primaryCta} />
    </Suspense>
  )
}

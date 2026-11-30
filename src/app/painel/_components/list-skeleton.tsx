'use client'

import { List } from '@cbrl/design'

const none = () => ({ title: '' })

/** Loading placeholder of a painel list: the DS list's own skeleton rows. */
export function ListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <List<never>
      items={[]}
      getKey={(_, index) => index}
      renderItem={none}
      loading
      loadingCount={count}
    />
  )
}

import { ListSkeleton, Main, PageHeaderSkeleton } from '@cbrl/design'

// Leads: header + DS list rows.
export default function LeadsLoading() {
  return (
    <Main>
      <PageHeaderSkeleton title="Leads" />
      <ListSkeleton rows={5} leading />
    </Main>
  )
}

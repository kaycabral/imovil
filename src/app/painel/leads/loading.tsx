import { ListSkeleton, Main, PageHeaderSkeleton } from '@cbrl/design'

// Leads: header + DS list rows.
export default function LeadsLoading() {
  return (
    <Main>
      <PageHeaderSkeleton titleWidth="w-24" descriptionWidth="w-80" />
      <ListSkeleton rows={5} leading />
    </Main>
  )
}

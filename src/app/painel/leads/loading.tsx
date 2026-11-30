import { Main, PageHeaderSkeleton } from '@cbrl/design'
import { ListSkeleton } from '../_components/list-skeleton'

// Leads: header + DS list rows.
export default function LeadsLoading() {
  return (
    <Main>
      <PageHeaderSkeleton titleWidth="w-24" descriptionWidth="w-80" />
      <ListSkeleton />
    </Main>
  )
}

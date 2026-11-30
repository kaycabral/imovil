import { Main, PageHeaderSkeleton } from '@cbrl/design'
import { ListSkeleton } from '../_components/list-skeleton'

// Meus imóveis: header + DS list rows.
export default function PropertiesListLoading() {
  return (
    <Main>
      <PageHeaderSkeleton titleWidth="w-36" descriptionWidth="w-52" />
      <ListSkeleton count={6} />
    </Main>
  )
}

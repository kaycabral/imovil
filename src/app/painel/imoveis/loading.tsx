import { ListSkeleton, Main, PageHeaderSkeleton } from '@cbrl/design'

// Meus imóveis: header + DS list rows.
export default function PropertiesListLoading() {
  return (
    <Main>
      <PageHeaderSkeleton title="Meus imóveis" action />
      <ListSkeleton rows={6} leading />
    </Main>
  )
}

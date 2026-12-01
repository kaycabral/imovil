import { ListSkeleton, Main, PageHeaderSkeleton } from '@cbrl/design'

// Meus imóveis: header + DS list rows.
export default function PropertiesListLoading() {
  return (
    <Main>
      <PageHeaderSkeleton titleWidth="w-36" descriptionWidth="w-52" />
      <ListSkeleton rows={6} leading />
    </Main>
  )
}

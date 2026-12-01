import { Card, CardContent, ListSkeleton, Main, PageHeaderSkeleton, Skeleton } from '@cbrl/design'

// Painel: 4 métricas + últimos imóveis + leads recentes (DS list rows).
export default function DashboardOverviewLoading() {
  return (
    <Main>
      <PageHeaderSkeleton titleWidth="w-48" descriptionWidth="w-72" />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <MetricCardSkeleton key={i} />
        ))}
      </section>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section>
          <Skeleton className="mb-4 h-5 w-40" />
          <ListSkeleton rows={4} leading />
        </section>
        <section>
          <Skeleton className="mb-4 h-5 w-32" />
          <ListSkeleton rows={5} leading />
        </section>
      </div>
    </Main>
  )
}

function MetricCardSkeleton() {
  // Placeholder of a StatCard: label, value, trend/hint.
  return (
    <Card>
      <CardContent>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-2 h-8 w-16" />
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-16" />
        </div>
      </CardContent>
    </Card>
  )
}

import { PropertiesScreen } from './_components/properties-screen'

type SearchParams = Promise<{ status?: string }>

export default async function PropertiesPage({ searchParams }: { searchParams: SearchParams }) {
  const { status } = await searchParams
  return <PropertiesScreen status={status} />
}

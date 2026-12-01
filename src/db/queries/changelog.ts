import type { ImovilClient } from '../client'

export type Release = {
  tagName: string
  name: string
  body: string
  publishedAt: string | null
}

export async function listReleases(db: ImovilClient, limit: number): Promise<Release[]> {
  const { data, error } = await db
    .from('changelog')
    .select('tag_name, name, body, published_at')
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(limit)
  if (error) throw error
  return data.map((r) => ({
    tagName: r.tag_name,
    name: r.name,
    body: r.body,
    publishedAt: r.published_at,
  }))
}

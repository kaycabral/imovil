import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

/**
 * Data API client typed with the generated schema (`database.types.ts`, from
 * `supabase gen types`). Every query runs as `anon` or as the session user
 * (`authenticated`), and RLS decides the rows (migration `*_data_api.sql`).
 */
export type ImovilClient = SupabaseClient<Database>

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

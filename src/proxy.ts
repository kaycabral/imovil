import { getPropertyVisibility, type Database, type ImovilClient } from '@/db'
import { isPropertyNotFound, propertySlugFromPath } from '@/lib/proxy/property-gate'
import { logger } from '@cbrl/log'
import { safeNext } from '@cbrl/next'
import { supabasePublicConfig } from '@cbrl/supabase'
import { updateSession } from '@cbrl/supabase/proxy'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-pathname', request.nextUrl.pathname + request.nextUrl.search)
  const response = await updateSession(request, {
    requestHeaders,
    onError: (error) => logger.warn('session refresh failed', { err: error }),
  })

  const login = signedInLoginDestination(request)
  if (login !== null) {
    const redirect = NextResponse.redirect(new URL(login, request.url))
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
    return redirect
  }

  const slug = propertySlugFromPath(request.nextUrl.pathname)
  if (slug === null) return response
  const clients = dataClients(request)
  const notFound = await isPropertyNotFound(slug, {
    lookup: async (key, viewer) => {
      const db = viewer === null ? clients?.anonymous : clients?.session
      return db ? getPropertyVisibility(db, key) : null
    },
    viewerId: async () => {
      if (!clients) return null
      const { data } = await clients.session.auth.getClaims()
      return data?.claims.sub ?? null
    },
  })
  if (!notFound) return response
  // Real 404 before the page streams (Cache Components sends the shell with a
  // 200). Keep any cookie the session refresh just rotated.
  const notFoundResponse = NextResponse.rewrite(new URL('/_not-found', request.url), {
    status: 404,
  })
  for (const cookie of response.cookies.getAll()) notFoundResponse.cookies.set(cookie)
  return notFoundResponse
}

/**
 * Data API clients for the 404 gate: an anonymous one, and one bound to the
 * request cookies (`updateSession` already refreshed them) that reads as the
 * signed-in user, so the owner keeps seeing drafts and paused listings. Null
 * when Supabase is not configured: the page then keeps its own checks.
 */
function dataClients(
  request: NextRequest,
): { anonymous: ImovilClient; session: ImovilClient } | null {
  const config = supabasePublicConfig()
  if (!config) return null
  return {
    anonymous: createClient<Database>(config.url, config.key, {
      // No auth module at all: requests carry only the publishable key, and
      // concurrent reads never wait on the session lock of a shared client.
      accessToken: () => Promise.resolve(null),
    }),
    session: createServerClient<Database>(config.url, config.key, {
      cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} },
    }),
  }
}

function signedInLoginDestination(request: NextRequest): string | null {
  if (request.method !== 'GET' || request.nextUrl.pathname !== '/login') return null
  const signedIn = request.cookies
    .getAll()
    .some(
      ({ name, value }) => name.startsWith('sb-') && name.includes('-auth-token') && value !== '',
    )
  return signedIn ? safeNext(request.nextUrl.searchParams.get('next'), '/painel') : null
}

export const config = {
  // Every page and route handler (session refresh), skipping static assets and
  // the CSP report endpoint (browsers post reports without credentials).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/csp-report|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|webmanifest)$).*)',
  ],
}

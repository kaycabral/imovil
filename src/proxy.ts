import { getPropertyVisibility, type Database, type ImovilClient } from '@/db'
import { isPropertyNotFound, propertySlugFromPath } from '@/lib/proxy/property-gate'
import { logger } from '@cbrl/log'
import { safeNext } from '@cbrl/next'
import { supabasePublicConfig } from '@cbrl/supabase'
import { refreshSession } from '@cbrl/supabase/proxy'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-pathname', request.nextUrl.pathname + request.nextUrl.search)
  let refreshFailed = false
  const { response, claims } = await refreshSession(request, {
    requestHeaders,
    onError: (error) => {
      refreshFailed = true
      logger.warn('session refresh failed', { err: error })
    },
  })

  if (isLoginVisit(request)) {
    if (claims !== null) {
      const redirect = NextResponse.redirect(new URL(appDestination(request), request.url))
      for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
      return redirect
    }
    // A cookie that did not verify (other project, expired, failed sign-in) is
    // dead weight: drop it so the next sign-in starts clean. Not on a refresh
    // failure, where it may still be a good session.
    if (!refreshFailed) clearAuthCookies(request, response)
    return response
  }

  const slug = propertySlugFromPath(request.nextUrl.pathname)
  if (slug === null) return response
  const clients = dataClients(request)
  const notFound = await isPropertyNotFound(slug, {
    lookup: async (key, viewer) => {
      const db = viewer === null ? clients?.anonymous : clients?.session
      return db ? getPropertyVisibility(db, key) : null
    },
    viewerId: () => Promise.resolve(claims?.sub ?? null),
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
 * request cookies (`refreshSession` already refreshed them) that reads as the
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

function isLoginVisit(request: NextRequest): boolean {
  return request.method === 'GET' && request.nextUrl.pathname === '/login'
}

/**
 * Where a verified session goes instead of the login: `next` when it is an app
 * page, else the painel. "Entrar" on a public page carries that page as `next`,
 * and sending a signed-in user back there would make the button do nothing.
 */
function appDestination(request: NextRequest): string {
  const next = safeNext(request.nextUrl.searchParams.get('next'), '/painel')
  return next === '/painel' || next.startsWith('/painel/') || next.startsWith('/painel?')
    ? next
    : '/painel'
}

// Session cookies, chunked or not; the PKCE code verifier is left alone.
const AUTH_COOKIE = /^sb-.+-auth-token(\.\d+)?$/

function clearAuthCookies(request: NextRequest, response: NextResponse): void {
  for (const { name } of request.cookies.getAll()) {
    if (AUTH_COOKIE.test(name)) response.cookies.delete(name)
  }
}

export const config = {
  // Every page and route handler (session refresh), skipping static assets and
  // the CSP report endpoint (browsers post reports without credentials).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/csp-report|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|webmanifest)$).*)',
  ],
}

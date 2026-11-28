import { NextResponse } from 'next/server'

// Dev/test-only stub for Nominatim. Keeps E2E hermetic (no OSM rate limit,
// no network flake). Same gate as the toolkit `testSignInRoute`: 404 unless
// ENABLE_TEST_AUTH=true, and always 404 on Vercel production.
export function GET() {
  if (process.env.ENABLE_TEST_AUTH !== 'true' || process.env.VERCEL_ENV === 'production') {
    return Promise.resolve(new NextResponse('Not Found', { status: 404 }))
  }
  return Promise.resolve(NextResponse.json([{ lat: '-3.10', lon: '-60.02' }]))
}

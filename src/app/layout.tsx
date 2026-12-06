import { splashStartupImages } from '@/lib/pwa/splash-screens'
import { siteUrl } from '@/lib/site-url'
import { ThemeProvider, Toaster } from '@cbrl/design'
import { WebAnalytics } from '@cbrl/next/analytics'
import type { Metadata, Viewport } from 'next'
import './globals.css'

// Private ids are replaced by the placeholder before a page view leaves the browser.
// First match wins: static siblings before the dynamic rule.
const ANALYTICS_REDACTED_ROUTES = ['/painel/imoveis/novo', '/painel/imoveis/[id]']

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: 'Imovil — alugue seu próximo lugar',
  description:
    'Aluguel de imóveis com tudo o que importa no topo: preço total, bairro, distância e pet.',
  applicationName: 'Imovil',
  appleWebApp: {
    capable: true,
    title: 'Imovil',
    statusBarStyle: 'default',
    startupImage: splashStartupImages(),
  },
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Imovil',
    title: 'Imovil — alugue seu próximo lugar',
    description:
      'Aluguel de imóveis com tudo o que importa no topo: preço total, bairro, distância e pet.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Imovil — alugue seu próximo lugar',
    description:
      'Aluguel de imóveis com tudo o que importa no topo: preço total, bairro, distância e pet.',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
          <Toaster />
        </ThemeProvider>
        {/* Only production deployments on Vercel serve the analytics endpoint. */}
        {process.env.VERCEL_ENV === 'production' ? (
          <WebAnalytics redactRoutes={ANALYTICS_REDACTED_ROUTES} />
        ) : null}
      </body>
    </html>
  )
}

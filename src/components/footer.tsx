import { Container } from '@cbrl/design'
import Link from 'next/link'
import { Suspense } from 'react'
import { BrandMark } from './brand-mark'
import { CurrentYear } from './current-year'

export function Footer() {
  return (
    <footer className="mt-12 border-t">
      <Container
        size="xl"
        gutter="md"
        className="text-muted-foreground flex flex-col gap-4 py-8 text-xs md:flex-row md:items-center md:justify-between"
      >
        <p className="text-foreground flex items-center gap-2 text-sm font-semibold">
          <BrandMark className="size-5" />
          Imovil
        </p>
        <nav className="flex items-center gap-4">
          <Link href={'/novidades'} className="hover:text-foreground transition-colors">
            Novidades
          </Link>
          <Link href={'/privacidade'} className="hover:text-foreground transition-colors">
            Privacidade
          </Link>
          <Link href={'/termos'} className="hover:text-foreground transition-colors">
            Termos
          </Link>
        </nav>
        <p className="tabular-nums">
          ©{' '}
          <Suspense>
            <CurrentYear />
          </Suspense>{' '}
          · Imovil
        </p>
      </Container>
    </footer>
  )
}

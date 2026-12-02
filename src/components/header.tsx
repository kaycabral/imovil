import { Container } from '@cbrl/design'

export function Header({ children }: { children: React.ReactNode }) {
  return (
    <header className="bg-background border-b">
      <Container size="xl" gutter="md" className="flex h-14 items-center justify-between gap-4">
        {children}
      </Container>
    </header>
  )
}

import { EmptyState, Main } from '@cbrl/design'
import { SearchX } from 'lucide-react'

/** `notFound()` inside the painel (a property that is not yours, leads off): keeps the shell. */
export default function PainelNotFound() {
  return (
    <Main>
      <EmptyState
        icon={<SearchX />}
        title="Página não encontrada"
        description="O imóvel ou a página pode ter sido removido, ou não pertence à sua conta."
        action={{ label: 'Ver meus imóveis', href: '/painel/imoveis' }}
        actionPlacement="inline"
      />
    </Main>
  )
}

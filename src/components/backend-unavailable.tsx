'use client'

import { EmptyState } from '@cbrl/design'
import { CloudOff } from 'lucide-react'
import { useRouter } from 'next/navigation'

type Props = {
  title?: string
}

export function BackendUnavailable({ title = 'Não conseguimos carregar os imóveis agora' }: Props) {
  const router = useRouter()

  return (
    <EmptyState
      role="status"
      className="mt-10"
      icon={<CloudOff />}
      title={title}
      description="Nosso servidor está fora do ar ou lento. Tente de novo em alguns instantes."
      action={{ label: 'Tentar de novo', onClick: () => router.refresh() }}
    />
  )
}

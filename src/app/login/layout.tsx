import { BrandMark } from '@/components/brand-mark'
import { ImovilBrand } from '@/components/imovil-brand'
import { AuthLayout } from '@cbrl/design'

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthLayout brand={<ImovilBrand />} visual={<BrandMark className="size-40" />}>
      {children}
    </AuthLayout>
  )
}

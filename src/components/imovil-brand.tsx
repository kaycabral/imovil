import { SiteBrand } from '@cbrl/design'

import { BrandMark } from './brand-mark'

export function ImovilBrand() {
  return (
    <SiteBrand href="/imoveis" mark={<BrandMark />}>
      Imovil
    </SiteBrand>
  )
}

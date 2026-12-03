import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing/landing-page';

export const metadata: Metadata = {
  title: { absolute: 'Lojist — Gestão completa para lojas e concessionárias de veículos' },
  description:
    'Avaliação de veículos por placa e FIPE com a política de compra da sua loja, estoque, vendas com troca, financeiro e comissões em uma única plataforma.',
  openGraph: {
    title: 'Lojist — Gestão completa para lojas de veículos',
    description: 'Compre melhor, venda mais e saiba quanto cada carro dá de lucro.',
    type: 'website',
    locale: 'pt_BR',
  },
};

/** Apresentação comercial exibida antes do login. */
export default function Home() {
  return <LandingPage />;
}

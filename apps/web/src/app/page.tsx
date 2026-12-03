import type { Metadata } from 'next';
import { LojistLanding } from '@/components/landing/lojist-landing';

export const metadata: Metadata = {
  title: { absolute: 'Lojist — gestão completa para lojas de veículos' },
  description:
    'Funil de clientes, avaliação pela placa com FIPE e política de compra, estoque, vendas, financeiro e comissões para lojas de veículos, num sistema só.',
  openGraph: {
    title: 'Lojist — Gestão completa para lojas de veículos',
    description: 'Compre melhor, venda mais e saiba quanto cada carro dá de lucro.',
    type: 'website',
    locale: 'pt_BR',
  },
};

/** Apresentação comercial exibida antes do login. */
export default function Home() {
  return <LojistLanding />;
}

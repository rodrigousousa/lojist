/**
 * Conteúdo da página de apresentação comercial (/).
 *
 * REGRA DO PROJETO: sempre que uma funcionalidade relevante for entregue,
 * atualize este arquivo — inclua o recurso em FEATURES/HIGHLIGHTS e retire-o
 * de COMING_SOON. Mostre apenas o que de fato está implementado.
 */
import type { LucideIcon } from 'lucide-react';
import {
  BadgeDollarSign,
  BarChart3,
  Building2,
  Camera,
  Car,
  ClipboardCheck,
  Coins,
  Contact,
  FileText,
  Handshake,
  History,
  Kanban,
  KeyRound,
  Landmark,
  MessageCircle,
  Moon,
  Percent,
  Repeat,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
  points?: string[];
}

/** Diferenciais em destaque logo abaixo do topo. */
export const HIGHLIGHTS: Feature[] = [
  { icon: Camera, title: 'Placa pela câmera', description: 'Aponte o celular para a placa e ela é lida em segundos. Ou digite, se preferir.' },
  { icon: Percent, title: 'FIPE + política da loja', description: 'Veja na hora se o preço atende ao desconto mínimo que você definiu.' },
  { icon: Kanban, title: 'Funil de vendas', description: 'Leads, visitas e retornos organizados, do primeiro contato à venda concluída.' },
  { icon: Repeat, title: 'Venda com troca', description: 'O carro de troca é avaliado pelo mesmo critério e entra no estoque sozinho.' },
  { icon: Coins, title: 'Comissão automática', description: 'Calculada ao concluir a venda, conforme a regra da loja ou do vendedor.' },
];

/** Etapas da avaliação inteligente. */
export const EVALUATION_STEPS = [
  { title: 'Fotografe a placa', description: 'A câmera do celular reconhece placas no padrão antigo e Mercosul. Você confirma antes de usar.' },
  { title: 'Confira a FIPE', description: 'Selecione a versão correta na tabela FIPE e veja o valor de referência e o mês da tabela.' },
  { title: 'Informe o preço', description: 'Digite o valor pedido pelo vendedor e, durante a conversa, o valor negociado.' },
  { title: 'Decida com segurança', description: 'Dentro ou fora da política, preço máximo permitido e quanto ainda falta negociar.' },
];

/** Ciclo completo da operação. */
export const CYCLE = [
  { icon: Kanban, title: 'Atendimento', description: 'Leads, visitas e funil de vendas' },
  { icon: ClipboardCheck, title: 'Avaliação', description: 'Placa, FIPE e política de compra' },
  { icon: Car, title: 'Compra e estoque', description: 'Entrada sem redigitar, conta a pagar e despesas no custo' },
  { icon: Handshake, title: 'Venda', description: 'Proposta, troca, financiamento e PIX' },
  { icon: Landmark, title: 'Financeiro', description: 'Recebíveis, pagamentos e fluxo de caixa' },
  { icon: Coins, title: 'Comissão', description: 'Gerada e paga pelo financeiro' },
];

/** Grade completa de recursos. */
export const FEATURES: Feature[] = [
  {
    icon: ClipboardCheck,
    title: 'Avaliação inteligente',
    description: 'Avalie oportunidades de compra em minutos, diante do veículo.',
    points: ['Leitura de placa pela câmera ou digitação', 'Consulta à tabela FIPE com escolha da versão', 'Resultado ao vivo: dentro ou fora da política', 'Histórico de todas as avaliações'],
  },
  {
    icon: Percent,
    title: 'Política de compra',
    description: 'O proprietário define quanto abaixo da FIPE a loja aceita comprar.',
    points: ['Desconto mínimo em reais ou em percentual', 'Cada alteração gera uma nova versão', 'Avaliações antigas mantêm a regra da época', 'Exceções só com autorização do Administrador'],
  },
  {
    icon: Car,
    title: 'Gestão de estoque',
    description: 'Todos os veículos, da negociação à venda, em um só lugar.',
    points: ['Fotos tiradas direto do celular', 'Status, filtros e busca por placa', 'Custo total e margem esperada por carro', 'Transferência entre filiais'],
  },
  {
    icon: Handshake,
    title: 'Vendas',
    description: 'Da proposta à venda concluída, sem planilhas paralelas.',
    points: ['Várias formas de pagamento na mesma venda', 'Veículo na troca avaliado pela política', 'Conclusão baixa o estoque automaticamente', 'Lucro bruto calculado em cada venda'],
  },
  {
    icon: Landmark,
    title: 'Financeiro',
    description: 'Contas geradas automaticamente pela operação.',
    points: ['Contas a pagar e a receber com parcelas', 'Baixa, estorno e categorias', 'Despesas de preparação por veículo', 'Fluxo de caixa realizado e previsto'],
  },
  {
    icon: Coins,
    title: 'Comissões',
    description: 'Regra clara, cálculo automático, zero discussão.',
    points: ['% do preço, % do lucro ou valor fixo', 'Regra específica por vendedor', 'Cada vendedor acompanha as suas', 'Pagamento integrado ao financeiro'],
  },
  {
    icon: BarChart3,
    title: 'Painel do proprietário',
    description: 'Os números que importam, atualizados a cada operação.',
    points: ['Vendas e lucro do mês', 'Faturamento mensal e ranking de vendedores', 'Funil, leads do mês e taxa de conversão', 'Contas em aberto e vencidas', 'Estoque por status e resultado das avaliações'],
  },
  {
    icon: Kanban,
    title: 'CRM e funil de vendas',
    description: 'Nenhum interessado esquecido: cada atendimento acompanhado até a venda.',
    points: ['Funil visual: arraste o lead de etapa', 'Ligação, WhatsApp, visitas e retornos agendados', 'Agenda com compromissos atrasados em destaque', 'Proposta gerada a partir do lead; venda concluída marca o ganho', 'Origem dos leads, motivos de perda e taxa de conversão'],
  },
  {
    icon: Contact,
    title: 'Clientes',
    description: 'Cadastro rápido de compradores, inclusive durante o atendimento e a venda.',
    points: ['Busca por nome, telefone ou CPF', 'Histórico de compras e oportunidades'],
  },
  {
    icon: KeyRound,
    title: 'Equipe e permissões',
    description: 'Cada pessoa vê e faz apenas o que precisa.',
    points: ['Administrador, Gerente, Vendedor e Financeiro', 'Funções personalizadas', 'Custo de aquisição oculto para quem não deve ver', 'Acesso por filial'],
  },
  {
    icon: Building2,
    title: 'Filiais',
    description: 'Preparada para uma loja ou para uma rede.',
    points: ['Estoque e equipe por unidade', 'Transferência de veículos entre filiais'],
  },
  {
    icon: History,
    title: 'Auditoria',
    description: 'Quem fez o quê e quando, nas operações importantes.',
    points: ['Mudanças de política, preço e permissões', 'Compras, vendas e lançamentos financeiros'],
  },
  {
    icon: Smartphone,
    title: 'Feita para o celular',
    description: 'Use no computador da loja ou no celular, no pátio.',
    points: ['Telas adaptadas ao celular', 'Resultado da avaliação sempre visível', 'Tema claro e escuro'],
  },
];

export const AUDIENCES = [
  { icon: Car, title: 'Lojas de seminovos', description: 'Mais agilidade para comprar bem e controlar cada carro do pátio.' },
  { icon: Building2, title: 'Concessionárias multimarcas', description: 'Política de compra padronizada, equipe organizada e margem visível.' },
  { icon: Users, title: 'Redes com filiais', description: 'Estoque, vendas e indicadores por unidade, com gestão centralizada.' },
];

export const TRUST: Feature[] = [
  { icon: ShieldCheck, title: 'Dados isolados por empresa', description: 'Cada loja acessa somente os próprios dados, com isolamento aplicado em todas as consultas.' },
  { icon: KeyRound, title: 'Acesso controlado', description: 'Permissões por função, bloqueio após tentativas de senha e sessões protegidas.' },
  { icon: History, title: 'Histórico preservado', description: 'Políticas versionadas e trilha de auditoria das operações sensíveis.' },
  { icon: Moon, title: 'Sem instalação', description: 'Funciona no navegador do computador e do celular.' },
];

/** Itens do roadmap divulgados como "em breve". Retire daqui quando entregar. */
export const COMING_SOON: Feature[] = [
  { icon: Car, title: 'Dados do veículo pela placa', description: 'Marca, modelo e versão preenchidos automaticamente a partir da placa.' },
  { icon: FileText, title: 'Contratos e documentos', description: 'Geração de contratos e documentos da venda.' },
  { icon: MessageCircle, title: 'Integração com WhatsApp', description: 'Atendimento e envio de propostas pelo WhatsApp.' },
  { icon: BadgeDollarSign, title: 'Conciliação e DRE', description: 'Conciliação bancária e demonstrativo de resultados.' },
  { icon: Smartphone, title: 'Aplicativo para celular', description: 'App instalável para iOS e Android.' },
];

export const FAQ = [
  { q: 'Preciso instalar alguma coisa?', a: 'Não. A Lojist funciona no navegador, no computador e no celular.' },
  { q: 'Como funciona a leitura da placa?', a: 'Pelo celular, você aponta a câmera para a placa e o sistema reconhece os caracteres no próprio aparelho, sem enviar a foto a terceiros. Você sempre confirma ou corrige antes de usar. Também é possível digitar ou escolher uma foto.' },
  { q: 'A avaliação diz se devo comprar o carro?', a: 'Ela mostra se o preço atende à política de compra definida pela sua loja em relação à FIPE. É uma referência objetiva para a negociação, não uma garantia de lucro nem recomendação de investimento.' },
  { q: 'De onde vem o valor FIPE?', a: 'A plataforma consulta a tabela FIPE por meio de um fornecedor de dados. Se a consulta estiver indisponível, você pode informar o valor manualmente e a avaliação registra essa origem.' },
  { q: 'Como funciona o funil de vendas?', a: 'Cada interessado vira um lead com origem, vendedor responsável e veículo de interesse. Ligações, mensagens, visitas e retornos ficam no histórico, a agenda mostra os compromissos do dia e o lead avança de etapa até a proposta e a venda — que, ao ser concluída, marca o lead como ganho automaticamente.' },
  { q: 'Meus vendedores veem o custo dos carros?', a: 'Só se você permitir. O custo de aquisição, o lucro e o financeiro ficam ocultos para quem não tem permissão.' },
  { q: 'Funciona para lojas com mais de uma unidade?', a: 'Sim. Você cadastra filiais, define quem acessa cada uma e transfere veículos entre elas.' },
];

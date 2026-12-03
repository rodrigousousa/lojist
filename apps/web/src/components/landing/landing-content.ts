/**
 * Conteúdo da página de apresentação comercial (/).
 *
 * REGRA DO PROJETO: sempre que uma funcionalidade relevante for entregue,
 * atualize este arquivo (etapas, recursos, "Em breve"). Mostre apenas o que
 * de fato está implementado. Exemplos aparecem como ilustrativos.
 *
 * Itens com `aPreencher: true` dependem de informação comercial da Ralyze Tech.
 */

/** Contato comercial. Enquanto nulo, a página mostra "a preencher". */
export const CONTACT = {
  whatsapp: null as string | null, // ex.: '5511999999999'
  email: null as string | null,
  cnpj: null as string | null,
};

export const NAV = [
  { href: '#plataforma', label: 'Plataforma' },
  { href: '#avaliacao', label: 'Avaliação' },
  { href: '#funil', label: 'Funil' },
  { href: '#planos', label: 'Planos' },
];

export const HERO = {
  title: ['Cada veículo,', 'da entrada à venda.'],
  text: 'Avaliação pela placa, estoque, vendas, funil de clientes, financeiro e comissões num sistema só.',
};

/** Etapas do painel: os mesmos status do estoque do sistema. */
export const BOARD_STAGES = ['AVALIAÇÃO', 'DOCUMENTOS', 'PREPARAÇÃO', 'DISPONÍVEL', 'RESERVADO', 'VENDIDO'] as const;
export const BOARD_STORES = ['MATRIZ', 'CENTRO', 'SUL'] as const;

export const FLOW = {
  title: ['Um sistema só,', 'do contato à comissão.'],
  text: 'O cliente entra pelo funil, o veículo entra pela avaliação, e a venda sai com a comissão calculada. Cada etapa alimenta a seguinte, sem planilha no meio.',
  steps: [
    { name: 'Atendimento', text: 'Leads, visitas e funil de vendas.' },
    { name: 'Avaliação', text: 'Placa pela câmera, FIPE e política da loja.' },
    { name: 'Compra', text: 'Entrada no estoque e conta a pagar ao vendedor.' },
    { name: 'Estoque', text: 'Fotos, despesas e margem de cada veículo.' },
    { name: 'Venda', text: 'Proposta, troca, financiamento e PIX.' },
    { name: 'Financeiro', text: 'Recebíveis, pagamentos e fluxo de caixa.' },
    { name: 'Comissão', text: 'Calculada na conclusão da venda.' },
  ],
};

export const EVALUATION = {
  title: ['Comece', 'pela placa.'],
  text: 'Fotografe ou digite a placa, confira a FIPE e informe o preço. O Lojist mostra na hora se a compra cabe na política que você definiu.',
  /** Política de exemplo: desconto mínimo fixo sobre a FIPE, em centavos. */
  examplePolicyCents: 500_000,
  steps: [
    { key: 'fipe', name: 'FIPE', suffix: 'FIPE' },
    { key: 'politica', name: 'Política da loja', suffix: 'política' },
    { key: 'maximo', name: 'Preço máximo', suffix: 'máximo' },
    { key: 'resultado', name: 'Resultado', suffix: 'resultado' },
  ],
  note: 'A avaliação indica se o preço atende à política da sua loja. Não é garantia de lucro.',
};

export const FUNNEL = {
  title: ['Nenhum cliente', 'esquecido.'],
  text: 'Cada interessado vira um lead com origem e vendedor. Ligações, visitas e retornos ficam no histórico, e o funil anda sozinho até a venda.',
  stages: ['Novo lead', 'Em atendimento', 'Visita agendada', 'Proposta', 'Negociação'],
  /** Leads ilustrativos já distribuídos no funil. */
  leads: [
    { name: 'Marina', source: 'Instagram', stage: 0 },
    { name: 'Diego', source: 'Portal', stage: 0 },
    { name: 'Luana', source: 'WhatsApp', stage: 1 },
    { name: 'Otávio', source: 'Indicação', stage: 2 },
    { name: 'Bianca', source: 'Site', stage: 3 },
    { name: 'Renato', source: 'Visita à loja', stage: 4 },
  ],
  /** Lead que percorre o funil na animação, com os eventos reais do sistema. */
  walker: { name: 'Paula', source: 'Instagram', events: ['Ligação registrada', 'Visita sábado 10h', 'Proposta nº 1', 'Venda concluída'] },
  footnote: 'Taxa de conversão, origem dos leads e motivos de perda no painel do dono.',
};

export const BRANCHES = {
  title: ['Uma loja ou', 'uma rede.'],
  text: 'Cada filial com seu estoque e sua equipe; a matriz vê tudo. Precisou do veículo em outra loja? Transfira com um toque, e o histórico registra.',
  moving: { plate: 'RST4G56', price: 'R$ 61.500', from: 2, to: 1 },
  stores: [
    { name: 'Matriz', count: 12, rows: [['QRT4E21', 'R$ 84.900'], ['MNK2B87', 'R$ 112.400'], ['FGH6J34', 'R$ 47.800'], ['PLA9C10', 'R$ 73.200']] },
    { name: 'Centro', count: 12, rows: [['BXT3F45', 'R$ 58.900'], ['KDR7A22', 'R$ 95.300'], ['TWE1H68', 'R$ 66.700']] },
    { name: 'Sul', count: 12, rows: [['JHL8D19', 'R$ 39.900'], ['ZAP5K73', 'R$ 128.600'], ['CVB2M04', 'R$ 52.100']] },
  ],
};

/**
 * Planos: limites reais controlados pelo sistema (filiais, usuários e
 * avaliações por mês). PREÇOS E DESCONTO ANUAL A PREENCHER pela Ralyze Tech.
 */
export const PLANS = {
  title: ['Escolha', 'o tamanho.'],
  aPreencher: true,
  annualDiscountLabel: '−20%',
  defaultIndex: 1,
  items: [
    { name: 'Essencial', spec: '1 loja · até 3 usuários · 100 avaliações/mês', monthly: 299, annual: 239 },
    { name: 'Profissional', spec: 'até 2 lojas · até 10 usuários · 500 avaliações/mês', monthly: 599, annual: 479 },
    { name: 'Rede', spec: 'até 10 lojas · até 50 usuários · avaliações ilimitadas', monthly: 1299, annual: 1039 },
  ],
  footnote: 'Todos os planos com todos os módulos: CRM, avaliação, estoque, vendas, financeiro e comissões.',
};

/** Só números verdadeiros. */
export const NUMBERS = [
  { value: '1 foto', caption: ['para identificar a placa.', 'A leitura acontece no próprio celular.'] },
  { value: '0 planilha', caption: ['da compra à comissão.', 'Contas e comissões saem da própria operação.'] },
];

export const SECURITY = {
  title: ['Cada loja vê', 'só o que é dela.'],
  text: 'Dados isolados por empresa, permissões por função e histórico das operações sensíveis. O vendedor não vê o custo; o dono vê tudo.',
  points: ['Política de compra com versões', 'Exceções só com o Administrador', 'Auditoria de preço, compra, venda e permissões'],
};

export const INTEREST = {
  title: ['Quer ver o Lojist', 'na sua loja?'],
};

/** Itens do roadmap. Retire daqui quando entregar. */
export const COMING_SOON = ['Dados do veículo pela placa', 'Contratos e documentos', 'WhatsApp integrado', 'Conciliação e DRE', 'Aplicativo instalável'];

export const FOOTER = [
  { title: 'Plataforma', links: [['Avaliação pela placa', '#avaliacao'], ['Estoque', '#plataforma'], ['Vendas e troca', '#plataforma']] },
  { title: 'Gestão', links: [['Funil de vendas', '#funil'], ['Financeiro', '#plataforma'], ['Comissões', '#plataforma']] },
  { title: 'Lojist', links: [['Planos', '#planos'], ['Filiais', '#filiais'], ['Segurança', '#seguranca']] },
  { title: 'Acesso', links: [['Entrar', '/login'], ['Falar com vendas', '#interesse']] },
] as const;

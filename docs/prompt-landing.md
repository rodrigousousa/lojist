# Lojist — página de apresentação com o painel de pátio ao vivo (versão ajustada à plataforma)

> Prompt adaptado do original para refletir o que a plataforma Lojist já faz.
> Regra do projeto (CLAUDE.md): **a página só anuncia o que existe**. O que ainda não existe fica em "Em breve" ou fora.
> Itens marcados com **[PREENCHER]** dependem de informação da Ralyze Tech; itens com **[ILUSTRATIVO]** são exemplos e aparecem sinalizados na página.

## Decisões já tomadas

1. **"Entrar"** aponta para a rota de login que já existe no próprio sistema: `/login` (mesmo domínio). Se já houver sessão aberta, o botão vira **"Acessar painel"** e leva a `/painel` (ou `/plataforma` para o Super Admin). A landing **não tem formulário de login**.
2. **Onde a página vive**: dentro do app web atual (`apps/web`, Next.js), na rota `/`, substituindo a apresentação de hoje. Um deploy só, mesmo domínio do login. Nada de projeto Vite separado.
3. **Conteúdo num arquivo só** (`apps/web/src/components/landing/landing-content.ts`, que já existe): etapas, recursos, planos, consultas e textos. A cada funcionalidade nova, atualiza-se esse arquivo (regra do projeto).

## O que falta a Ralyze Tech mandar

- **[PREENCHER] Planos e preços reais** (hoje os valores abaixo são inventados).
- **[PREENCHER] Contato comercial**: WhatsApp, e-mail e/ou telefone — é para onde vão "Falar com vendas" e o formulário de interesse.
- **[PREENCHER] CNPJ** da Ralyze Tech Ltda.
- **[PREENCHER] Logo**, se houver (sem logo, a marca é a palavra "Lojist" em Archivo).
- **Paleta**: a página usa a paleta da marca (preto `#020003`, branco `#FEFCFF`, azul `#272D77`) e a fonte Archivo. O sistema por dentro hoje usa outro azul e a fonte Inter — **pergunta: aplicar a mesma identidade ao sistema numa próxima etapa?**

---

## O site

Construa a página de apresentação do **Lojist**, plataforma de gestão para **lojas e concessionárias de veículos usados e seminovos**: atendimento e funil de vendas (CRM), avaliação de compra pela placa com FIPE e a política de compra da loja, estoque, vendas com troca e financiamento, financeiro, comissões e filiais. **Fale sempre em "veículos"**: nenhum texto especifica carros, motos, caminhões ou outro tipo.

A ideia da página: **o painel de partidas de um pátio.** No topo, um painel de letras que viram (como os de aeroporto) mostra, ao vivo, cada veículo andando pelas etapas do estoque, da avaliação até "VENDIDO", que acende no acento. O resto da página desdobra essa ideia: o fluxo, a avaliação pela placa, o funil de clientes, as filiais, os planos. Nenhuma imagem de veículo, nenhum 3D: a figura da página é o painel.

**A página é inteira e solta, do topo ao rodapé, com a roda do mouse suavizada pelo Lenis (o toque continua o nativo). Nada de GSAP, nada de pin, nada de trava de rolagem, nada de seção presa ao scroll.** O movimento vem de CSS (transições e `animation-timeline: view()` com `@supports`), de `IntersectionObserver` (texto que entra uma vez, por tempo) e de um `requestAnimationFrame` só, que roda o Lenis e lê a rolagem (para a linha do fluxo, a nav e a barra).

Nível de acabamento: site de premiação. Menos é mais: pouco texto, muito ar, uma ideia por seção, nenhuma grade de cards genérica, nenhum enfeite de interface (HUD, "role para baixo", rótulos com traço).

---

## Parte 1 — O site

### Marca e tom
- Público: donos de lojas e revendas de veículos, de uma loja só a redes com filiais, que querem comprar melhor, vender mais e enxergar o lucro de cada veículo sem planilha.
- Tom calmo e concreto, de quem conhece pátio. **Números só quando forem verdadeiros** (ver seção 07). Nada de "solução robusta", "gestão inteligente de ponta", "revolucione sua loja", e nenhuma métrica de resultado inventada.
- **Cores em papéis** (`landing/tokens.css`, escopo da landing; nenhuma cor solta nas seções, transparência com `color-mix`). Paleta da marca: preto `#020003`, branco `#FEFCFF`, azul `#272D77`.
  - `--preto-topo` `#0A0A1C`, `--preto` e `--preto-fim` `#020003`; o fundo da página é um degradê com esses três; nenhuma seção tem fundo de outra cor;
  - `--fantasma` `#11122E` (o "Lojist" gigante do rodapé, o placeholder da placa);
  - texto `--tinta` `#FEFCFF`, secundário `--tinta-2` `#A3A1A8`, terciário `--tinta-3` `#6B6970`; fios `--fio` e `--fio-forte` (a tinta a 14% e 32%);
  - `--azul` `#272D77`: fundo do painel (misturado ao preto), halos difusos, brilho dentro dos botões, seleção de texto, o "−20%" sobre o fundo claro do alternador;
  - a luz usa um tom claro do mesmo azul: `--acento` `#9EA3E2` (etapa "VENDIDO", pontos acesos, linha do fluxo, cursor da placa, fio do campo em foco, erro, anel de foco), miolo das luzes em `--acento-claro` `#E4E5F7`. Nunca em fundo de bloco.
  - **Resultado da avaliação** ("Dentro da política" / "Fora da política") usa o acento para "dentro" e um vermelho suave `--alerta` `#E8A0A8` para "fora", sempre com ícone e texto — nunca só cor.
- **Tipo: Archivo variável, uma família só, com o eixo de largura** (`@fontsource-variable/archivo`, arquivo `wdth.css`; família `'Archivo Variable'`, `font-stretch` de 62% a 125%), carregada só na landing:
  - marca, nomes de plano, preços, números grandes, nomes das etapas e o campo da placa: `font-stretch: 125%`, peso 400–500 (a marca, 700);
  - título do hero: `font-stretch: 118%`, peso 450, `clamp(44px, 6.2vw, 108px)`, entrelinha .98, tracking −0,03em;
  - títulos H2: `font-stretch: 118%`, peso 450, `clamp(34px, 3.9vw, 64px)`, entrelinha 1,02, tracking −0,022em, **no máximo 2 linhas**, cada linha num `<span class="linha"><span>…</span></span>` com `white-space: nowrap`;
  - corpo: 100%, 15–17 px, entrelinha 1,5, `max-width: 34ch`; interface: 104%, 13–15 px, peso 450–500.
- Grade: 12 colunas, margem `clamp(20px, 3.9vw, 72px)`, gap `clamp(14px, 1.65vw, 24px)`.
- Curvas: `--ease-out: cubic-bezier(.22,1,.36,1)` (entradas, 0,9 s), `--ease-io: cubic-bezier(.65,0,.35,1)` (nav, trocas), `--ease-snap: cubic-bezier(.3,.9,.2,1)` (microinterações, 0,45 s).

### Regras de movimento (valem para a página inteira)
1. **O scroll dirige só a linha do fluxo** (e o parallax leve da seção 06). O resto entra **por tempo** quando chega na tela.
2. **Texto entra uma vez, pela máscara**: cada `.linha > span` começa em `translateY(112%)` e vai a zero em 0,9 s `--ease-out`, 70 ms entre linhas; máscara com folga de 0,14em em cima e 0,22em embaixo (acentos e as pernas do "g" e do "ç" nunca são comidos). Parágrafos e botões sobem 14 px com fade, 180 ms depois. Rolando rápido, tudo assenta no estado final.
3. Títulos com no máximo 2 linhas, quebradas à mão.
4. Nenhum corte seco: ilustrações entram e saem esfumadas no preto por `mask-image`.
5. `prefers-reduced-motion`: textos sem deslocamento, letras do painel trocam sem virar (e mais devagar), linha do fluxo já cheia, números sem desfoque, sem parallax, sem piscar, sem Lenis; `scroll-behavior` volta a `auto`.

### 01 — Hero: o painel do pátio
- Altura mínima `100svh`, em coluna: nav, título, painel.
- **Nav fixa** de 96 px: "Plataforma · Avaliação · Funil · Planos" (âncoras) à esquerda, **"Lojist"** no centro (Archivo 125%, peso 700, `clamp(30px, 2.95vw, 46px)`), **"Entrar"** (→ `/login`; "Acessar painel" se houver sessão) **· "Falar com vendas"** **[PREENCHER: destino]** à direita, 15 px.
- Topo em grade: **"Cada veículo, / da entrada à venda."** (h1) nas colunas 1–8; nas 9–12, alinhado ao pé do título: "Avaliação pela placa, estoque, vendas, funil de clientes, financeiro e comissões num sistema só." e os botões **"Falar com vendas"** (pílula off-white, 46 px) + seta redonda. *(Não existe cadastro automático de loja: as contas são criadas pela Ralyze. Por isso não há "Testar grátis" até que isso exista.)*
- **O painel** (`role="img"` com `aria-label` descrevendo o que mostra; o conteúdo animado é `aria-hidden`), largura toda dentro das margens, cantos de 18 px, fundo em degradê do azul misturado ao preto (22% → 8%), contorno de 1 px do acento a 18% e uma sombra azul difusa embaixo. Entra com fade e 24 px de subida em 1,2 s, 0,5 s depois do título.
  - Cabeçalho em 12 px terciário: **Placa · Loja · Etapa · Dias · Margem**.
  - **Seis linhas**, cada valor escrito em **placas de letra** (uma por caractere): `width .86em`, `height 1.42em`, cantos de 4 px, metade de cima `#14163A` e de baixo `#0E1030`, um fio preto de 1 px cortando no meio, letra em Archivo 112% peso 520, `font-size: clamp(15px, 1.45vw, 26px)`. Larguras fixas: placa 7, loja 6, etapa 10, dias 3, margem 8 caracteres.
  - Etapas, **iguais aos status reais do estoque do Lojist**: **AVALIAÇÃO · DOCUMENTOS · PREPARAÇÃO · DISPONÍVEL · RESERVADO · VENDIDO**. Antes da etapa, um ponto: contorno quando está andando; **aceso no acento, com brilho, em "VENDIDO"**, e as letras dessa etapa ficam no acento com brilho.
  - Lojas (filiais): MATRIZ, CENTRO, SUL. Margem (a "margem esperada" que o sistema calcula: preço anunciado − custo total) de "R$ 1.800" a "R$ 8.700".
  - **Ao vivo**: a cada 1,7 s um veículo (numa ordem alternada entre as linhas) avança uma etapa e ganha 1 a 5 dias. Quando um "VENDIDO" avança, entra no lugar uma placa nova (formato Mercosul, aleatória), na AVALIAÇÃO, com 0 dias, outra loja e outra margem. Começa 2,2 s depois da entrada e pausa quando o painel sai da tela ou a aba fica escondida.
  - **A letra vira**: cada placa que muda gira em `rotateX` até 88° e volta (0,26 s `--ease-io`, escurecendo no meio), trocando o caractere na metade; 30 ms entre uma placa e a seguinte da mesma palavra. Placas que não mudam ficam paradas.
  - Rodapé do painel, 12 px terciário: um ponto que respira + "Pátio ao vivo · exemplo ilustrativo".
- **Celular**: nav de 64 px com "Lojist" e o botão "Menu" (pílula com contorno); título a `clamp(30px, 8.4vw, 48px)` (as duas linhas cabem sem cortar em 390 px); texto e botões embaixo; o painel mostra só **Placa** e **Etapa**, com letras de `clamp(12px, 3.6vw, 16px)`.

### 02 — Plataforma: o fluxo
- `padding: 26vh margem 18vh`. Topo em grade: **"Um sistema só, / do contato à comissão."** nas colunas 1–6 e, nas 9–12, "O cliente entra pelo funil, o veículo entra pela avaliação, e a venda sai com a comissão calculada. Cada etapa alimenta a seguinte, sem planilha no meio."
- 14vh abaixo, **sete etapas numa linha** (`<ol>`), sobre um fio de 1 px `--fio-forte` de ponta a ponta, cada uma com um ponto em cima do fio, o nome em Archivo 125% 18–28 px e uma linha de 14 px:
  - **Atendimento** — Leads, visitas e funil de vendas.
  - **Avaliação** — Placa pela câmera, FIPE e política da loja.
  - **Compra** — Entrada no estoque e conta a pagar ao vendedor.
  - **Estoque** — Fotos, despesas e margem de cada veículo.
  - **Venda** — Proposta, troca, financiamento e PIX.
  - **Financeiro** — Recebíveis, pagamentos e fluxo de caixa.
  - **Comissão** — Calculada na conclusão da venda.
- **Com a rolagem, um fio de luz no acento (com brilho) corre da esquerda para a direita** por cima do fio cinza (`--p` de 0 a 1, enquanto a lista sobe de 78% a 23% da tela); cada etapa alcançada acende: ponto aceso com brilho, nome em `--tinta`, texto em `--tinta-2`. Voltando, apaga. É o único elemento dirigido pela rolagem.
- **Celular**: a linha fica na vertical, à esquerda, e a luz desce por ela.

### 03 — Avaliação pela placa (o diferencial)
- `padding: 30vh margem 16vh`. Topo em grade: **"Comece / pela placa."** nas colunas 1–6 e, nas 9–12, "Fotografe ou digite a placa, confira a FIPE e informe o preço. O Lojist mostra na hora se a compra cabe na política que você definiu."
- A **linha de campo**, 10vh abaixo: rótulo "Placa do veículo" (13 px, terciário), o campo em Archivo 125% peso 400, `clamp(40px, 7.2vw, 122px)`, em maiúsculas (o hífen é aceito e tirado), placeholder **"BRA2E19" em `--fantasma`** e o sufixo **"·FIPE"** em cinza colado ao texto (o ponto num `span.busca__ponto` com uma `span.busca__luz` dentro); à direita o botão redondo da seta (até 60 px) e, no celular, um ícone de câmera com a legenda "No sistema, a placa é lida pela câmera do celular".
- Fio de 1 px `--fio-forte` embaixo; no foco, um fio no acento corre por cima da esquerda para a direita (0,8 s).
- **Quando a linha entra na tela, uma luz cai e pousa no ponto do "·FIPE"** (a `busca__luz`, redonda, 0,115em, miolo `--acento-claro`, brilho do acento, desce 3em em 0,9 s; o glifo do ponto fica transparente). O sufixo muda conforme a etapa em foco ("·FIPE", "·política", "·máximo", "·resultado"); o ponto aceso fica.
- **O cursor é um ponto no acento de 9–13 px com brilho** (`caret-color: transparent`), só com o campo em foco. Vazio: logo antes do texto, piscando. Com texto: segue a posição do cursor, e o sufixo abre 0,24em de espaço.
- Embaixo, **quatro passos numa linha**, os mesmos da avaliação real do sistema, sem caixa, separados por um fio no alto: ponto, nome em Archivo 125% 20–28 px, estado e valor:
  - **FIPE** — "Digite uma placa" / "Consultando…" / "Tabela de referência" — **[ILUSTRATIVO]** "R$ 84.300".
  - **Política da loja** — "R$ 5.000 abaixo da FIPE" (exemplo de regra que o dono da loja define).
  - **Preço máximo** — "R$ 79.300" (FIPE − desconto mínimo).
  - **Resultado** — um campo pequeno "Preço pedido" (valor inicial sugerido igual à FIPE − R$ 2.000, editável): **"● Dentro da política"** no acento ou **"✕ Fora da política · faltam R$ X"** em `--alerta`; abaixo, "Diferença para a FIPE: R$ Y (Z%)".
  - Os valores são **[ILUSTRATIVOS] e determinísticos** (a mesma placa dá sempre a mesma FIPE de exemplo, entre R$ 35.000 e R$ 180.000), e a linha diz "Simulação · valores de exemplo". O cálculo é o mesmo do sistema (`evaluatePurchase`, do pacote compartilhado).
  - Enquanto "consulta", um fio no acento corre no alto de cada passo, em sequência. Clicar no nome de um passo troca o sufixo do campo.
- Erros: o fio fica no acento e aparece a mensagem; ao enviar com erro, a linha treme 0,42 s. "A placa tem 7 caracteres." / "Use só letras e números." / "Placa não reconhecida: use o formato BRA2E19 ou ABC1234." (Mercosul `LLLNLNN` e antiga `LLLNNNN`, mesma validação do sistema). Vazia ao enviar: "Digite a placa do veículo.". Com 7 caracteres válidos, simula sozinha depois de 450 ms.
- Nota de 12 px: "A avaliação indica se o preço atende à política da sua loja. Não é garantia de lucro."
- **Celular**: o campo a 7,6vw com `font-stretch: 104%` e os passos em duas colunas.

### 04 — Funil de vendas (CRM)
- `padding: 14vh margem 16vh`. Topo em grade: **"Nenhum cliente / esquecido."** e "Cada interessado vira um lead com origem e vendedor. Ligações, visitas e retornos ficam no histórico, e o funil anda sozinho até a venda."
- 10vh abaixo, **um funil em cinco colunas** (Novo lead · Em atendimento · Visita agendada · Proposta · Negociação), cada coluna um painel de cantos de 14 px com o azul a 12% e contorno de 1 px; nome da etapa em Archivo 125% e o contador à direita. Cartões de lead minimalistas: primeiro nome **[ILUSTRATIVO]**, origem ("Instagram", "WhatsApp", "Portal") e um ponto de próxima ação.
- Quando entra na tela (uma vez), uma pequena sequência mostra as automações reais:
  1. aos 0,6 s um cartão em "Novo lead" recebe "Ligação registrada" e **desliza para "Em atendimento"**;
  2. aos 1,6 s ganha "Visita sábado 10h" e **desliza para "Visita agendada"**;
  3. aos 2,6 s vira "Proposta nº 1" e **desliza para "Proposta"**;
  4. aos 3,6 s acende no acento com "Venda concluída" e sai do funil; contadores se atualizam.
- Abaixo, em 13 px: "Taxa de conversão, origem dos leads e motivos de perda no painel do dono."
- **Celular**: as colunas viram uma lista vertical das etapas com os contadores, e a sequência acontece na lista.

### 05 — Filiais
- `padding: 12vh margem 16vh`. Topo em grade: **"Uma loja ou / uma rede."** e "Cada filial com seu estoque e sua equipe; a matriz vê tudo. Precisou do veículo em outra loja? Transfira com um toque, e o histórico registra."
- 10vh abaixo, **três colunas, uma por loja** (Matriz, Centro, Sul), cada uma num painel de cantos de 14 px com o azul a 12% e contorno de 1 px: nome em Archivo 125% e "12 no estoque" à direita; quatro linhas com placa e preço **[ILUSTRATIVO]** (ex.: QRT4E21 R$ 84.900).
- Quando entra na tela (uma vez): aos 0,7 s **a linha do RST4G56 (R$ 61.500) acende no acento na loja Sul e desliza para a loja Centro** (0,8 s), com "Transferido para Centro" embaixo; os contadores passam a "11" (Sul) e "13" (Centro). Aos 1,8 s, na Centro, a linha recebe "Vendido aqui" com ponto aceso e o contador vai a "12".
- *(Removido do original: "sai dos anúncios" — não há integração com portais ainda.)*
- **Celular**: as três lojas empilhadas; a linha sobe de uma para a outra.

### 06 — Planos **[PREENCHER: preços e nomes reais]**
- `padding: 14vh margem 12vh`. **"Escolha / o tamanho."** à esquerda e, à direita, o alternador "Mensal | Anual −20%" **[PREENCHER: existe desconto anual?]** (pílula de contorno; o fundo off-white desliza até a opção escolhida; "−20%" no acento, e em `--azul` sobre o fundo claro).
- **Três linhas em tipografia larga, sem cards**, separadas por fios: ponto · nome · especificação · preço. Nome e valor em Archivo 125% peso 450, `clamp(40px, 5.4vw, 92px)`, tracking −0,03em; "R$" pequeno no alto e "/mês" pequeno na base; especificação a 16 px alinhada à linha de base. As especificações seguem os **limites reais que o sistema controla** (filiais, usuários, avaliações por mês):
  - **Essencial** — 1 loja · até 3 usuários · 100 avaliações/mês — **[PREENCHER]** R$ 299 (anual 239)
  - **Profissional** — até 2 lojas · até 10 usuários · 500 avaliações/mês — **[PREENCHER]** R$ 599 (anual 479) — **escolhido no começo**
  - **Rede** — até 10 lojas · até 50 usuários · avaliações ilimitadas — **[PREENCHER]** R$ 1.299 (anual 1.039)
- A linha escolhida fica em `--tinta` com o ponto aceso; as outras em `--tinta-2`. Hover/foco: o nome anda 14 px, o ponto aparece em contorno. Trocar mensal/anual **rola os algarismos para cima** (0,7 s, 60 ms entre linhas). Linhas entram uma a uma (80 ms). É um `radiogroup`: setas do teclado escolhem.
- Embaixo: "**BRA2E19** avaliado no plano **Profissional**, **R$ 599 por mês**." (a placa digitada na seção 03, ou o exemplo, e o plano escolhido) + botão "Falar com vendas"; e "Todos os planos com todos os módulos: CRM, avaliação, estoque, vendas, financeiro e comissões. 14 dias de teste." (13 px). **[PREENCHER: confirmar período de teste e política de cancelamento.]**
- **Celular**: nome e preço na mesma linha (30–40 px, `font-stretch: 112%`), especificação embaixo, "/mês" escondido.

### 07 — Números (só os verdadeiros)
- Dois números em off-white, Archivo 125% peso 400, `clamp(76px, 14.6vw, 250px)`, entrelinha .86, tracking −0,045em, em diagonal:
  - **"1 foto"** nas colunas 1–8 com "para identificar a placa. / A leitura acontece no próprio celular." nas 9–12;
  - **"0 planilha"** à direita (colunas 5–12) com "da compra à comissão. / Contas e comissões saem da própria operação." nas 1–4.
- *(Removidos do original: "−21% de veículo parado" e "38 s da placa à oferta" — não temos esses dados. Quando houver medição real com lojas, entram aqui.)*
- Entrada (uma vez): **desfoque só na horizontal**, de 70 a 0 em 1,15 s (filtro SVG `feGaussianBlur` por número), deslocamento de 5% que zera e opacidade que sobe no primeiro terço. Legendas sobem depois de 0,55 s.
- **Celular**: um embaixo do outro, `clamp(64px, 21vw, 96px)`, o segundo alinhado à direita.

### 08 — Segurança e controle
*(Substitui a seção "Suporte" do original: os compromissos de atendimento — sete dias, resposta em 2 minutos — não foram definidos. Se a Ralyze quiser anunciar suporte, mande os horários e canais e a seção volta.)*
- Seção de 100vh. À direita (64% da largura), **um cadeado desenhado só em contorno** (SVG, traço de 2 px em `--acento-claro`, brilho do acento, sobre um halo azul) que **acende uma vez** quando aparece, tremendo como lâmpada ligando (1,4 s).
- À esquerda: **"Cada loja vê / só o que é dela."** e "Dados isolados por empresa, permissões por função e histórico das operações sensíveis. O vendedor não vê o custo; o dono vê tudo." Embaixo, três linhas curtas com ponto aceso: "Política de compra com versões" · "Exceções só com o Administrador" · "Auditoria de preço, compra, venda e permissões".
- **Celular**: o cadeado em cima, o texto embaixo.

### 09 — Interesse, fecho e rodapé
- **Formulário de interesse** (no lugar de "Migração" do original, que não é um serviço oferecido hoje): **"Quer ver o Lojist / na sua loja?"** e a linha de formulário "Nome da loja" (placeholder "Silva Veículos") | "WhatsApp" (placeholder "(11) 99999-9999") | botão "Quero conhecer". Campo sem caixa: rótulo de 12,5 px, valor de 17 px, fio de 1 px; no foco um fio no acento corre por cima. Erros por campo ("Diga o nome da sua loja." / "Precisamos do seu WhatsApp." / "Esse número parece incompleto."), com tremida. **[PREENCHER: destino do pedido.]** Proposta: enquanto não houver um serviço para receber, o botão abre o WhatsApp comercial da Ralyze com a mensagem preenchida ("Olá! Sou da Silva Veículos e quero conhecer o Lojist."). A confirmação "● Abrimos o WhatsApp para você falar com a gente." aparece no lugar dos campos.
- **Fecho**: **"BRA2E19"** em off-white, Archivo 125% peso 450, ajustado em JS à largura útil (teto de 20% da altura da tela; 64 px no celular) — a placa digitada na seção 03, ou o exemplo. Antes dela, um ponto no acento que respira (no celular, em cima). Embaixo: "da avaliação à venda, no plano **Profissional**." e os botões "Entrar" (contorno) + "Falar com vendas".
- **Rodapé**: fio no alto; quatro colunas de links — Plataforma (Avaliação pela placa, Estoque, Vendas e troca), Gestão (Funil de vendas, Financeiro, Comissões), Lojist (Planos, Filiais, Segurança), Acesso (Entrar, Falar com vendas). **"Em breve"** em 13 px terciário, na mesma linha do rodapé: os itens de `COMING_SOON` (hoje: dados do veículo pela placa, contratos, WhatsApp integrado, conciliação e DRE, aplicativo instalável). Embaixo: "© 2026 Ralyze Tech Ltda. · CNPJ **[PREENCHER]** · Placas, valores de FIPE, preços e nomes desta página são ilustrativos." e "Termos **[PREENCHER]** · Privacidade **[PREENCHER]** · Voltar ao topo"; e **"Lojist" gigante** em `--fantasma`, ajustado em JS à largura, centrado (`text-indent: -0.045em`) e cortado pela borda de baixo (`margin-bottom: -0.24em` com `overflow: hidden`).
- *(Removido do original: "● Tudo funcionando agora" — não existe página de status.)*

### Nav, barra e microinterações
- **Nav fixa**: some ao descer (depois de 12 px na mesma direção), volta ao subir (24 px); depois de 60% da primeira tela ganha fundo de `--preto` a 74% com `backdrop-filter: blur(18px)`. `:focus-within` a traz de volta.
- **Menu do celular**: tela cheia no preto, links em Archivo 125% peso 450 a 34–46 px subindo um a um (55 ms), "Entrar" e "Falar com vendas" no pé; o botão vira "Fechar"; Esc fecha.
- **Links**: fio de 1 px que cresce da esquerda no hover e sai pela direita, 0,45 s `--ease-snap`.
- **Botão pílula**: o rótulo rola (sobe e a cópia entra por baixo), uma luz azul sobe por dentro e uma sombra difusa aparece; `:active` 0,97. **Botão da seta**: a seta sai pela direita e a cópia entra pela esquerda; `:active` 0,94.
- **Foco** de teclado em tudo: anel de 2 px no acento, deslocado 4–6 px.
- **Hover desligado enquanto a página rola** (`.is-scrolling` no `<html>`, retirada no primeiro movimento real do mouse). **Toque**: `.is-toque` 70 ms depois do toque, some 260 ms depois de soltar (cancelada se arrastar mais de 8 px). No celular, todo alvo de toque com pelo menos 44 px.
- **Barra de rolagem própria** só na landing (as telas do sistema mantêm a nativa): polegar de 3 px `--fio-forte` à direita, aparece ao rolar (some 0,9 s depois), engrossa para 6 px no hover, arrastável, clique no trilho rola até o ponto. Escondida em telas de toque.
- **Título e meta**: `Lojist — gestão completa para lojas de veículos`; description "Funil de clientes, avaliação pela placa com FIPE e política de compra, estoque, vendas, financeiro e comissões para lojas de veículos, num sistema só."; `lang="pt-BR"`.

---

## Parte 2 — Como construir (adaptado ao projeto)

- **Dentro do app Next.js existente** (`apps/web`), rota `/`. Sem Vite, sem GSAP, sem Three.js, sem imagens: tipografia, CSS e SVG gerado em código.
- Dependências novas no `apps/web`, versão travada: `lenis` e `@fontsource-variable/archivo` (fonte carregada só na landing).
- **Estrutura**:
  - `apps/web/src/app/page.tsx` monta a landing (componente servidor com o HTML das seções, para indexação) e um único componente cliente que liga o movimento;
  - `apps/web/src/components/landing/` — `landing-content.ts` (todos os textos, etapas, planos, "Em breve": **a fonte única para as atualizações futuras**), seções em componentes pequenos;
  - `apps/web/src/components/landing/motion/` — um módulo por peça: `painel.ts`, `fluxo.ts`, `avaliacao.ts`, `funil.ts`, `filiais.ts`, `planos.ts`, `numeros.ts`, `revelar.ts`, `rolagem.ts` (Lenis e o laço único de `requestAnimationFrame`), `nav.ts`, `barra.ts`, `toque.ts`, `estado.ts` (placa e plano escolhidos);
  - `apps/web/src/components/landing/styles/` — `tokens.css` e uma folha por seção, **todas com escopo `.lj`** (a raiz da landing), para não afetar as telas do sistema.
- O cálculo da simulação usa `evaluatePurchase` e a validação de placa usa `isValidPlate`/`normalizePlate` do `@lojist/shared` — **o mesmo código do sistema**.
- O hero aparece quando as fontes chegam (`document.fonts.ready`, teto de 1,2 s); os textos gigantes são ajustados depois disso e a cada redimensionamento.
- Lenis e todos os observadores são criados ao montar e **destruídos ao sair da página** (navegar para `/login` não pode deixar Lenis rodando nas telas do sistema).

### Conferência ao final
- `pnpm -r typecheck` e `pnpm --filter @lojist/web build` sem erro.
- Abrir `/`: o primeiro quadro já é o preto da página; o título sobe, o painel entra e, depois de uns 2 s, as letras viram e os veículos avançam; um "VENDIDO" acende e é trocado por uma placa nova; console limpo.
- Rolando devagar, depressa e de volta: a luz do fluxo corre pelas sete etapas e apaga na volta; digitar uma placa mostra o cursor de luz, os quatro passos "consultam" e respondem, dentro/fora muda ao editar o preço pedido, os erros aparecem certos, e a placa aparece nos planos e no fecho; o funil anda sozinho até "Venda concluída"; a transferência entre filiais acontece; mensal/anual rolam os algarismos; o formulário mostra os erros; os números chegam desfocados e assentam; o cadeado acende.
- Nenhum texto cita carro, moto, caminhão ou outro tipo; "Entrar" (nav, menu, fecho e rodapé) leva a `/login`; nenhum formulário de login na landing; nenhuma métrica de resultado inventada; tudo que é exemplo aparece como ilustrativo.
- Tab passa por tudo com o anel de foco visível; `prefers-reduced-motion` respeitado.
- Celular (390 × 844): nada rola para o lado (`scrollWidth` igual à largura); título cabe; painel com duas colunas; fluxo na vertical; funil em lista; filiais empilhadas; passos da avaliação em duas colunas.
- Depois de clicar em "Entrar", as telas do sistema funcionam normalmente (sem Lenis, sem barra própria, sem a fonte da landing).
- Capturas de tela no celular e no computador enviadas para conferência.

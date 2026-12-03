# Roadmap

Sequência definida no documento de produto. ✅ entregue · 🟡 parcial · ⏳ pendente.

1. ✅ **Fundação**: monorepo, autenticação, multiempresa, auditoria, documentação da API.
2. ✅ **Empresas, usuários e permissões**: funções padrão e personalizadas, filiais, escopo por filial; área do Super Admin com planos, empresas, limites e situação da assinatura.
3. 🟡 **Avaliação por placa e FIPE**: leitura da placa por foto no celular (OCR no aparelho) ou digitação, FIPE (adaptador pronto) e política. Pendente: contratar fornecedor de dados veiculares por placa; validar o uso comercial da fonte FIPE.
4. ✅ **Política de compra configurável**: margem fixa ou percentual, versionamento, histórico, fotografia da regra em cada avaliação, exceções autorizadas pelo Administrador.
5. ✅ **Estoque**: cadastro, conversão de avaliação, filtros, fotos, linha do tempo, transferência entre filiais.
6. ✅ **Clientes e CRM**: cadastro de clientes, leads com origem e responsável, funil visual com arrastar e soltar, interações, visitas e retornos agendados, agenda, motivos de perda, proposta a partir do lead e ganho automático na venda, conversão no painel.
7. ✅ **Vendas**: propostas, várias formas de pagamento, veículo na troca (avaliado pela política e lançado no estoque), conclusão transacional, cancelamento com reversão, lucro bruto. Pendente: geração de contrato/documentos.
8. ✅ **Financeiro**: contas a pagar e receber, parcelas, baixa e estorno, categorias, centro de custo, despesas por veículo, fluxo de caixa realizado/previsto. Pendente: conciliação bancária e DRE.
   ✅ **Comissões**: regra da loja (% do preço, % do lucro, fixo) e por vendedor; geradas na conclusão da venda e pagas pelo financeiro.
9. 🟡 **Dashboard e relatórios**: vendas, lucro, contas, ranking, estoque e avaliações. Pendente: relatórios exportáveis.
10. ⏳ **Preparação, documentos e integrações complementares**: ordens de serviço, documentos do veículo, WhatsApp, assinatura digital, portais de anúncios.

## Transversais

- ⏳ App mobile (React Native/Expo) com leitura de placa pela câmera. A API já suporta clientes mobile (refresh token no corpo).
- ⏳ Cobrança recorrente integrada a gateway de pagamento e bloqueio/reativação automáticos.
- ⏳ Armazenamento S3/Supabase para fotos em produção.
- ⏳ Row-Level Security no PostgreSQL como segunda camada de isolamento.
- ⏳ Monitoramento de erros, backups e pipelines de deploy por ambiente.

# Roadmap

Sequência definida no documento de produto. ✅ entregue · 🟡 parcial · ⏳ pendente.

1. ✅ **Fundação**: monorepo, autenticação, multiempresa, auditoria, documentação da API.
2. ✅ **Empresas, usuários e permissões**: funções padrão e personalizadas, filiais, escopo por filial; área do Super Admin com planos, empresas, limites e situação da assinatura.
3. 🟡 **Avaliação por placa e FIPE**: fluxo completo com dados manuais e FIPE (adaptador pronto). Pendente: contratar e integrar fornecedor de consulta por placa; validar o uso comercial da fonte FIPE; OCR pela câmera (mobile).
4. ✅ **Política de compra configurável**: margem fixa ou percentual, versionamento, histórico, fotografia da regra em cada avaliação, exceções autorizadas pelo Administrador.
5. ✅ **Estoque**: cadastro, conversão de avaliação, filtros, fotos, linha do tempo, transferência entre filiais.
6. ⏳ **Clientes e CRM**: cadastro, interações, agendamentos, funil visual.
7. ⏳ **Vendas**: propostas, formas de pagamento, troca (veículo como parte do pagamento), comissão, documentos; venda concluída atualiza o estoque automaticamente.
8. ⏳ **Financeiro**: contas a pagar e receber, fluxo de caixa, categorias, centros de custo, comissões, conciliação.
9. 🟡 **Dashboard e relatórios**: indicadores de estoque e avaliações já disponíveis; faltam vendas, leads, faturamento, desempenho por vendedor e gráficos mensais.
10. ⏳ **Preparação, documentos e integrações complementares**: ordens de serviço, documentos do veículo, WhatsApp, assinatura digital, portais de anúncios.

## Transversais

- ⏳ App mobile (React Native/Expo) com leitura de placa pela câmera. A API já suporta clientes mobile (refresh token no corpo).
- ⏳ Cobrança recorrente integrada a gateway de pagamento e bloqueio/reativação automáticos.
- ⏳ Armazenamento S3/Supabase para fotos em produção.
- ⏳ Row-Level Security no PostgreSQL como segunda camada de isolamento.
- ⏳ Monitoramento de erros, backups e pipelines de deploy por ambiente.

# Segurança e LGPD

## Controles implementados

- Isolamento por empresa em toda consulta de dados de concessionária (ver `ARQUITETURA.md`).
- Autorização por permissão em todas as rotas, verificada no backend; a interface apenas esconde o que o usuário não pode usar.
- Custo de aquisição oculto para quem não tem `inventory.view_costs`, inclusive nas respostas da API.
- Validação de todas as entradas com Zod (schemas compartilhados).
- Senhas com bcrypt; bloqueio após tentativas; rate limit; tempo de resposta uniforme para e-mail inexistente.
- Sessões com rotação de refresh token e detecção de reuso; encerramento de sessões ao trocar senha ou desativar usuário.
- Cabeçalhos de segurança (Helmet na API; `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` na web).
- Upload de fotos validado pelos bytes do arquivo (JPG, PNG, WEBP), limite de 10 MB, chaves de armazenamento prefixadas pela empresa e acesso apenas autenticado.
- Erros padronizados, sem expor detalhes internos.

## Auditoria

`AuditLog` registra usuário, data/hora, IP, operação, entidade e valores antes/depois para: alteração da política de compra, permissões e funções, usuários, filiais, dados da empresa, preços e custos de veículos, mudanças de status, compras (incluindo exceções à política), transferências, exclusão de fotos, eventos de segurança e ações da plataforma. Registros críticos são gravados na mesma transação da operação.

## LGPD — pontos de atenção para as próximas etapas

- Clientes (CRM) trarão dados pessoais: definir base legal, consentimento para contato (WhatsApp), retenção e exclusão/anonimização a pedido do titular.
- Dados de consulta por placa podem conter dados pessoais conforme o fornecedor: contratar apenas fornecedores que garantam origem lícita.
- Criptografia em repouso: usar banco e armazenamento gerenciados com criptografia; avaliar criptografia de campos sensíveis (CPF) na aplicação.
- Registrar o encarregado (DPO) e publicar política de privacidade e termos de uso antes da comercialização.

## Antes de produção

- Segredos fortes (`JWT_ACCESS_SECRET` com 32+ caracteres; o servidor recusa iniciar sem isso em produção) e `COOKIE_SECURE=true` com HTTPS.
- Swagger desabilitado por padrão em produção (`ENABLE_API_DOCS=true` para habilitar).
- Monitoramento de erros e alertas de segurança (bloqueios, reuso de sessão).
- Teste de intrusão independente.

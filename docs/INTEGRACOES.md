# Integrações externas

Todas as integrações seguem o mesmo padrão: uma **interface** por tipo de serviço, implementações substituíveis escolhidas por variável de ambiente, e erro explícito (`INTEGRATION_UNAVAILABLE`, `manualFallback: true`) quando o serviço está indisponível, para a interface orientar o usuário a **continuar manualmente**. Nenhuma integração simula dados.

| Integração | Interface | Implementações | Situação |
|---|---|---|---|
| Tabela FIPE | `FipeProvider` | `parallelum`, `none` | Implementada, **validação comercial pendente** |
| Consulta por placa | `PlateProvider` | `none` | Aguardando contratação de fornecedor |
| OCR de placa | `lib/plate-ocr.ts` (web) | tesseract.js no aparelho | Implementado |
| Armazenamento | `StorageService` | local | S3/Supabase Storage pendente |
| WhatsApp, assinatura digital, portais, financeiras | — | — | Roadmap |

## Tabela FIPE

Implementação `ParallelumFipeProvider` sobre a **FIPE API v2** (documentação: https://deividfortuna.github.io/fipe/v2/), que replica os dados publicados pela Fundação Instituto de Pesquisas Econômicas.

- Endpoints usados: marcas, modelos, anos e preço por marca/modelo/ano; anos e preço por código FIPE.
- Cache em memória: listas por 24 h, preços por 6 h.
- Token opcional (`FIPE_API_TOKEN`, header `X-Subscription-Token`) amplia o limite diário.

**Antes de produção, validar:** termos de uso para fins comerciais, SLA, limites e custo do plano pago, e frequência de atualização. Avaliar também fornecedores com contrato formal. O contrato de resposta foi implementado conforme a documentação pública e coberto por testes com respostas simuladas; o acesso real não pôde ser testado no ambiente de desenvolvimento, onde o host não estava liberado na rede.

Quando a consulta falha, o usuário pode informar o valor FIPE manualmente; a avaliação registra a origem (`fipeSource = MANUAL`) e a interface mostra o selo "Informado manualmente".

## Consulta veicular por placa

Nenhum fornecedor foi contratado ainda, então a implementação padrão (`none`) informa que a consulta não está habilitada. Toda tentativa é registrada em `PlateLookup` (rastreabilidade e controle de custo por empresa).

Para adicionar um fornecedor:

1. Validar documentação, autorização de uso dos dados (LGPD e origem dos dados), custos e limites.
2. Implementar `PlateProvider.lookup(plate)` retornando apenas os campos efetivamente recebidos (os demais nulos — a placa sozinha nem sempre traz todos os dados).
3. Registrar no `IntegrationsModule` e selecionar via `PLATE_PROVIDER`.

## OCR de placa

Implementado na web com **tesseract.js rodando no próprio aparelho**: a imagem não sai do celular e não há custo por leitura. Os arquivos do reconhecedor são copiados para `apps/web/public/ocr` no build (`scripts/copy-ocr-assets.mjs`), sem dependência de CDN.

- Câmera ao vivo com moldura guia; leitura contínua, aceita quando a mesma placa é lida duas vezes seguidas; captura manual; foto da galeria; digitação.
- Normalização de escala (placas próximas ou distantes) e várias tentativas em fotos.
- Correção do texto pela posição dos caracteres na placa (`coercePlate`/`extractPlateCandidates` em `packages/shared/src/plate.ts`), ignorando "BRASIL"/"MERCOSUL", com testes.
- O usuário sempre confirma ou corrige a placa antes de usá-la.
- Validado com placas sintéticas (Mercosul e antiga, câmera simulada e fotos). Em condições reais (reflexo, sujeira, ângulo, pouca luz) a taxa de acerto será menor: se for insuficiente, a evolução é um serviço especializado em placas brasileiras (ALPR) atrás da mesma interface, com custo por leitura.
- A câmera ao vivo exige HTTPS (ou localhost).

# Como colocar o Lojist no ar (de graça)

Três serviços gratuitos, todos com login pelo GitHub (a mesma conta onde está o repositório `rodrigousousa/lojist`):

| Parte | Serviço | Endereço que você vai ganhar |
|---|---|---|
| Banco de dados | **Neon** (neon.tech) | uma "connection string" (texto secreto) |
| API | **Render** (render.com) | `https://lojist-api.onrender.com` (ou parecido) |
| Site | **Vercel** (vercel.com) | `https://lojist-xxxx.vercel.app` |

Nenhum deles cobra pelo plano gratuito; algum pode pedir confirmação de e-mail ou de cartão só para verificação.

Faça **nesta ordem**. Leva uns 20 minutos. Funciona pelo celular, mas é mais confortável no computador.

> O código está na branch `claude/lojist-project-continue-79aijt`. Os passos abaixo usam essa branch.

---

## 1. Banco de dados — Neon

1. Entre em **neon.tech** → **Sign up** → **Continue with GitHub**.
2. Crie um projeto:
   - Nome: `lojist`
   - Postgres: 16 ou 17
   - Região: **AWS São Paulo (sa-east-1)** se aparecer; senão, **US East**.
3. Na tela do projeto, clique em **Connect** (ou **Connection string**).
4. Copie **as duas** versões (cada uma começa com `postgresql://` e termina com `?sslmode=require`):
   - **com pooling** (o endereço tem `-pooler` no meio) → será a `DATABASE_URL`;
   - **sem pooling / direct** (sem `-pooler`) → será a `DATABASE_URL_UNPOOLED`, usada nas migrações.
5. **Guarde — são a senha do banco. Não compartilhe nem cole em chats.**

## 2. API — Render

1. Entre em **render.com** → **Get Started** → **GitHub**. Autorize o acesso ao repositório `lojist`.
2. Clique em **New +** → **Blueprint**.
3. Escolha o repositório **rodrigousousa/lojist**. O Render lê o arquivo `render.yaml` e mostra o serviço **lojist-api** (plano **Free**).
   - Se pedir a branch, escolha `claude/lojist-project-continue-79aijt`.
4. Ele vai pedir alguns valores:
   - `DATABASE_URL` → a connection string **com pooling** (com `-pooler`).
   - `DATABASE_URL_UNPOOLED` → a connection string **direta** (sem `-pooler`).
   - `WEB_ORIGIN` → por enquanto escreva `https://exemplo.vercel.app` (você troca no passo 4).
   - `SEED_SUPERADMIN_EMAIL` → o seu e-mail (vai ser o login do **Super Admin** da Ralyze).
   - `SEED_SUPERADMIN_PASSWORD` → uma senha forte (mínimo 10 caracteres, com letras e números). **Anote.**
5. Clique em **Apply**. A primeira publicação leva de 5 a 10 minutos.
6. Quando ficar **Live**, copie o endereço do serviço (ex.: `https://lojist-api.onrender.com`).
7. Teste: abra `https://SEU-ENDERECO.onrender.com/api/health` → deve aparecer `{"status":"ok"}`.

## 3. Site — Vercel

1. Entre em **vercel.com** → **Sign Up** → **Continue with GitHub**. Escolha o plano **Hobby**.
2. **Add New…** → **Project** → importe **rodrigousousa/lojist**.
3. Em **Root Directory**, clique em **Edit** e escolha **`apps/web`**.
4. Abra **Environment Variables** e adicione:
   - Nome: `API_URL` — Valor: o endereço do Render (passo 2.6), **sem barra no final**.
5. Clique em **Deploy**. Leva 2 a 4 minutos.
6. Depois do primeiro deploy, vá em **Settings → Git → Production Branch**, escreva `claude/lojist-project-continue-79aijt` e salve. Em **Deployments**, clique nos três pontinhos do último deploy → **Redeploy**.
   (Sem isso, o Vercel publica a branch `main`, que ainda não tem o código.)
7. Copie o endereço do site (ex.: `https://lojist-xxxx.vercel.app`).

> Importante: o `API_URL` é gravado no site **na hora do build**. Se um dia mudar o endereço da API, troque a variável e faça **Redeploy**.

## 4. Ligar o site à API

1. Volte ao **Render** → serviço **lojist-api** → **Environment**.
2. Troque `WEB_ORIGIN` pelo endereço do Vercel (passo 3.7), sem barra no final → **Save Changes** (ele republica sozinho).

## 5. Testar

1. Abra o endereço do Vercel: aparece a página de apresentação.
2. Clique em **Entrar** e use:
   - **Super Admin (Ralyze)**: o e-mail e a senha do passo 2.4 → área da plataforma (empresas e planos).
   - **Loja de demonstração**: `admin@demo.lojist.app`, `gerente@demo.lojist.app`, `vendedor@demo.lojist.app` ou `financeiro@demo.lojist.app`, senha `Demo@12345`.
3. No celular, abra o mesmo endereço e teste **Avaliações → Nova avaliação → Fotografar placa**: como o site tem HTTPS, a câmera funciona.

> A primeira abertura depois de um tempo parado pode demorar **até 1 minuto** (veja "Limitações"). Se o login falhar na primeira tentativa, espere alguns segundos e tente de novo.

## 6. (Opcional) Manter a API acordada

O Render gratuito "dorme" depois de 15 minutos sem uso. Para evitar a espera:

1. Entre em **cron-job.org** (gratuito) e crie uma conta.
2. **Create cronjob** → URL: `https://SEU-ENDERECO.onrender.com/api/health` → a cada **10 minutos** → salvar.

---

## Limitações do plano gratuito (leia antes de mostrar para clientes)

- **API dorme** sem uso (Render Free): primeira resposta em até ~1 minuto. O passo 6 resolve na maior parte do tempo.
- **Fotos dos veículos não são permanentes**: o Render Free não tem disco fixo, e as fotos enviadas somem quando a API reinicia ou é republicada. Antes de uso real, é preciso ligar um armazenamento de arquivos (ex.: Supabase Storage ou Cloudflare R2, ambos com faixa gratuita) — dá para implementar.
- **Loja de demonstração é pública**: qualquer pessoa com a senha `Demo@12345` entra nela. Para não criar a demo, mude `SEED_DEMO` para `false` no Render antes do primeiro deploy.
- **Uso comercial**: o plano **Hobby do Vercel é para uso pessoal/não comercial**. Para testes e demonstrações está ok; quando a Lojist for vendida a lojistas, o site precisa do plano **Pro do Vercel** (ou de outra hospedagem). O plano gratuito do Render também não é indicado para produção.
- **Banco Neon Free**: 0,5 GB — sobra para testes e para as primeiras lojas.
- **Endereço**: `*.vercel.app`. Um domínio próprio (ex.: `lojist.com.br`, cerca de R$ 40/ano no registro.br) pode ser ligado depois, no Vercel.
- **Consulta FIPE**: no Render a internet é liberada, então a consulta FIPE automática deve funcionar (com limite diário do fornecedor gratuito). Se não funcionar, o valor pode ser informado manualmente.

## Atualizações

Cada vez que um novo código for enviado para a branch, **Render e Vercel republicam sozinhos**. As migrações do banco rodam automaticamente na inicialização da API.

## Desenvolvimento com o Neon (opcional)

O projeto já está vinculado ao Neon (`neon.ts` e `.neon`). Com o CLI autenticado, `neon env pull` grava `DATABASE_URL` e `DATABASE_URL_UNPOOLED` em `.env.local` na raiz; a API e o seed leem esse arquivo automaticamente em desenvolvimento (sem sobrescrever variáveis já definidas). O `.env.local` nunca vai para o Git.

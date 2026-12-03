# Guia: colocar o Lojist no ar (gratuito)

Tempo: **20 a 30 minutos**. Dá para fazer pelo celular, mas no computador é mais confortável (as telas são largas).

Você vai usar 3 serviços gratuitos. Em todos, entre com a **mesma conta do GitHub** onde está o repositório `rodrigousousa/lojist`:

| # | Serviço | Para quê | Link |
|---|---|---|---|
| 1 | **Neon** | Banco de dados | https://console.neon.tech |
| 2 | **Render** | API (o "motor" do sistema) | https://dashboard.render.com |
| 3 | **Vercel** | Site (apresentação + telas) | https://vercel.com |

Faça **na ordem**. Cada etapa termina com um **✅ Confira**: só passe para a próxima quando ele der certo.

> **Regra de ouro:** connection strings, chaves e senhas **nunca** vão para chat, e-mail ou WhatsApp. Só são coladas nos campos indicados aqui.

> Os nomes dos botões podem mudar um pouco com o tempo. Se não achar algo, me mande um print da tela.

---

## Etapa 1 — Neon: copiar as duas connection strings

Seu projeto na Neon **já existe** (`crimson-math-33465059`, branch `production`). Só precisamos copiar os endereços de conexão.

1. Abra o projeto: https://console.neon.tech/app/projects/crimson-math-33465059
   (se o link não abrir, entre em https://console.neon.tech/app/projects e clique no projeto do Lojist).
2. Na página inicial do projeto (**Project dashboard**), clique no botão **Connect**, no canto superior direito.
3. Na janela que abre, confira no alto:
   - **Branch:** `production`
   - **Database:** `neondb` (ou o banco que aparecer)
   - **Role:** o usuário padrão (ex.: `neondb_owner`)
4. Procure a chave **Connection pooling**:
   - **Ligada** → copie o texto (começa com `postgresql://` e tem `-pooler` no meio). Este é o endereço **COM pooling**.
   - **Desligue** → o texto muda (o `-pooler` some). Copie de novo. Este é o endereço **DIRETO**.
5. Guarde os dois num lugar seguro (app de notas protegido ou gerenciador de senhas), identificando qual é qual:
   - `DATABASE_URL` = **com** `-pooler`
   - `DATABASE_URL_UNPOOLED` = **sem** `-pooler`

> Em cada texto há uma senha entre `:` e `@`. Se aparecer `****`, clique no ícone de olho (**Show password**) antes de copiar.

✅ **Confira:** você tem dois textos parecidos começando com `postgresql://`; só um deles tem `-pooler`.

---

## Etapa 2 — Render: publicar a API

### 2.1 Criar a conta
1. Abra https://dashboard.render.com/register
2. Clique em **GitHub** e autorize.
3. Se o Render perguntar quais repositórios ele pode ver, escolha **Only select repositories** → `rodrigousousa/lojist` → **Install**.
   (Para mudar depois: https://github.com/settings/installations → **Render** → **Configure**.)

### 2.2 Criar a API pelo Blueprint (o arquivo `render.yaml` já está pronto no projeto)
1. Abra https://dashboard.render.com/blueprints
2. Clique em **New Blueprint Instance**.
3. Em **Connect a repository**, clique em **Connect** ao lado de `rodrigousousa/lojist`.
4. Na tela seguinte:
   - **Blueprint Name:** `lojist`
   - **Branch:** `claude/lojist-project-continue-79aijt`
5. O Render mostra o serviço **lojist-api** (plano **Free**) e as variáveis para preencher:

| Variável | O que colocar |
|---|---|
| `DATABASE_URL` | o endereço **com** `-pooler` (Etapa 1) |
| `DATABASE_URL_UNPOOLED` | o endereço **sem** `-pooler` (Etapa 1) |
| `WEB_ORIGIN` | por enquanto: `https://exemplo.vercel.app` (troca na Etapa 4) |
| `SEED_SUPERADMIN_EMAIL` | o **seu e-mail** (login de Super Admin da Ralyze) |
| `SEED_SUPERADMIN_PASSWORD` | uma **senha forte**: 10+ caracteres, letras e números. **Anote.** |

   As outras (`JWT_ACCESS_SECRET`, `COOKIE_SECURE` etc.) já vêm preenchidas — não mexa.

6. Clique em **Apply** (ou **Deploy Blueprint**).
7. Clique no serviço **lojist-api** para acompanhar. Na aba **Logs** você vê o progresso. A primeira vez leva **5 a 10 minutos**. No fim aparece **Live** (verde) e, nos logs, `Lojist API ouvindo em …`.
8. No topo da página do serviço aparece o endereço público, parecido com `https://lojist-api.onrender.com` (pode ter letras a mais). **Copie.**

✅ **Confira:** abra `https://SEU-ENDERECO.onrender.com/api/health` (troque pelo seu). Deve aparecer:
```
{"status":"ok"}
```

> Se o build falhar, abra **Logs**, tire um print das últimas linhas vermelhas e me mande.

---

## Etapa 3 — Vercel: publicar o site

### 3.1 Criar a conta
1. Abra https://vercel.com/signup
2. Escolha **Hobby** (gratuito), digite seu nome e clique em **Continue with GitHub**.
3. Autorize o acesso ao repositório `rodrigousousa/lojist` (pode escolher só ele).

### 3.2 Importar o projeto
1. Abra https://vercel.com/new
2. Em **Import Git Repository**, clique em **Import** ao lado de `lojist`.
3. Na tela **Configure Project**:
   - **Project Name:** `lojist`
   - **Framework Preset:** Next.js (detecta sozinho)
   - **Root Directory:** clique em **Edit** → escolha a pasta **`apps/web`** → **Continue**
   - Abra **Environment Variables** e adicione:
     - **Key:** `API_URL`
     - **Value:** o endereço do Render (Etapa 2.2, passo 8), **sem barra no final**
     - Clique em **Add**
4. Clique em **Deploy** (2 a 4 minutos).

### 3.3 Usar a branch certa
O Vercel publica a branch `main` por padrão, mas o código está em `claude/lojist-project-continue-79aijt`.

1. No projeto, clique em **Settings** (menu superior).
2. Procure **Environments → Production → Branch Tracking** (em versões antigas: **Git → Production Branch**).
3. Escreva `claude/lojist-project-continue-79aijt` e clique em **Save**.
4. Vá em **Deployments** (menu superior), clique nos **⋯** do deploy mais recente → **Redeploy** → **Redeploy**.
5. Quando terminar, clique em **Visit** e **copie o endereço** do site (ex.: `https://lojist-xxxx.vercel.app`).

✅ **Confira:** o endereço abre a página de apresentação do Lojist (fundo escuro, painel de placas que viram).

> Mudou o `API_URL` algum dia? Ele é gravado **na hora do build**: troque em **Settings → Environment Variables** e faça **Redeploy**.

---

## Etapa 4 — Ligar a API ao site

1. Volte ao Render: https://dashboard.render.com → clique em **lojist-api**.
2. No menu da esquerda, clique em **Environment**.
3. Na linha `WEB_ORIGIN`, clique no lápis (**Edit**) e troque pelo endereço do Vercel, **sem barra no final**.
4. Clique em **Save Changes** (o Render republica sozinho, ~2 minutos).

✅ **Confira:** faça o login da próxima etapa.

---

## Etapa 5 — Testar

1. Abra o endereço do Vercel.
2. Clique em **Entrar** (canto superior direito) e teste:
   - **Super Admin (Ralyze):** e-mail e senha da Etapa 2 → abre a área **Plataforma** (empresas e planos).
   - **Loja de demonstração** — senha `Demo@12345`: `admin@demo.lojist.app` (dono), `gerente@demo.lojist.app`, `vendedor@demo.lojist.app`, `financeiro@demo.lojist.app`.
3. No **celular**: abra o mesmo endereço → entre como gerente → **Avaliações** → **Nova avaliação** → **Fotografar placa** → permita a câmera quando o navegador pedir.

> A **primeira** abertura depois de um tempo parado pode demorar **até 1 minuto** (a API gratuita "dorme"). Se o login falhar, espere 30 segundos e tente de novo. A Etapa 6 resolve.

---

## Etapa 6 — Manter a API acordada (recomendado, gratuito)

1. Crie uma conta em https://console.cron-job.org/signup e confirme o e-mail.
2. Em https://console.cron-job.org/jobs clique em **Create cronjob**.
3. Preencha:
   - **Title:** `Lojist API`
   - **URL:** `https://SEU-ENDERECO.onrender.com/api/health`
   - **Execution schedule:** **Every 10 minutes**
4. Clique em **Create**.

✅ **Confira:** em alguns minutos o job mostra execuções **Successful**.

---

## Extra — Liberar o `neon deploy` aqui no Claude (opcional)

Só serve para eu gravar as connection strings pelo CLI da Neon. **Para publicar, não precisa.**

1. Crie uma chave: https://console.neon.tech/app/settings/api-keys → **Create new API key** → nome `claude` → **Create** → copie a chave (começa com `napi_`; ela só aparece uma vez).
2. No Claude (https://claude.ai/code), abra esta sessão e, na **barra de título**, toque no nome do **ambiente** (`lojist`) → **Edit**.
3. Em **Network secrets** (em versões antigas: **API credentials**), confira o segredo de `console.neon.tech` (ou crie um):
   - **Host:** `console.neon.tech`
   - **Header:** `Authorization`
   - **Prefixo:** `Bearer`. Se não houver campo de prefixo, o valor deve ser `Bearer napi_...` (a palavra *Bearer*, um espaço e a chave).
   - Salve.
4. **Abra uma sessão nova** no ambiente `lojist` (a chave só vale em sessões novas) e peça: *"roda o neon deploy do Lojist"*.

---

## Se algo der errado

| Sintoma | O que fazer |
|---|---|
| Render: build falhou | **lojist-api → Logs**, print das últimas linhas e me mande |
| `/api/health` não abre | Espere 1 minuto (API acordando) e recarregue |
| Site abre, mas login dá erro | Confira `API_URL` no Vercel e `WEB_ORIGIN` no Render (sem barra no final) e faça **Redeploy** no Vercel |
| Login entra e depois "cai" | `WEB_ORIGIN` tem que ser exatamente o endereço do site, com `https://` |
| Câmera não abre no celular | Use o endereço `https://…vercel.app` e permita a câmera nas configurações do navegador |
| Vercel mostra versão antiga | **Settings → Branch Tracking** com a branch certa e **Redeploy** |

---

## Limitações do plano gratuito

- **API dorme** depois de 15 minutos sem uso (a Etapa 6 ajuda).
- **Fotos dos veículos não ficam salvas**: o Render gratuito apaga arquivos a cada reinício. Para uso real, é preciso ligar um armazenamento de fotos (há opções gratuitas — posso implementar).
- **Loja de demonstração é pública** (senha `Demo@12345`). Para não criá-la, coloque `SEED_DEMO` = `false` no Render **antes** do primeiro deploy.
- **Uso comercial:** o Vercel Hobby é para uso pessoal e testes. Para vender a lojistas, será preciso o plano **Pro** (ou outra hospedagem). O Render gratuito também não é indicado para produção.
- **Neon gratuito:** 0,5 GB — suficiente para testes e primeiras lojas.
- **Domínio próprio** (ex.: `lojist.com.br`, ~R$ 40/ano em https://registro.br) pode ser ligado depois no Vercel: **Settings → Domains**.

## Atualizações futuras

Toda vez que eu enviar código novo para a branch, **Render e Vercel publicam sozinhos**. As atualizações do banco (migrações) rodam automaticamente quando a API inicia.

## Desenvolvimento com o Neon (técnico)

O projeto já está vinculado ao Neon (`neon.ts` e `.neon`). Com o CLI autenticado, `neon env pull` grava `DATABASE_URL` e `DATABASE_URL_UNPOOLED` em `.env.local` na raiz; a API e o seed leem esse arquivo automaticamente em desenvolvimento (sem sobrescrever variáveis já definidas). O `.env.local` nunca vai para o Git.

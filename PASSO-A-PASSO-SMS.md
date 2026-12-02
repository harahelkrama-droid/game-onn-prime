# Guia Passo a Passo: Ativando Envio REAL de SMS e E-mail de 6 Dígitos (Supabase + Twilio)

O código do site **já está 100% pronto para enviar SMS de verdade** usando `supabase.auth.signInWithOtp({ phone, options: { channel: 'sms' } })` e `supabase.auth.verifyOtp({ phone, token, type: 'sms' })`.

Para que o SMS chegue de verdade no celular das pessoas (no Brasil `+55` e em qualquer país), basta ligar sua conta do **Supabase** ao provedor de SMS (**Twilio**, que oferece saldo inicial gratuito de teste).

---

## Parte 1 — Criar o projeto no Supabase e rodar o banco de dados

1. Acesse **[https://supabase.com](https://supabase.com)** e clique em **New project**.
2. No menu lateral esquerdo do Supabase, clique em **SQL Editor → New query**.
3. Copie todo o conteúdo do arquivo [`supabase/schema.sql`](./supabase/schema.sql), cole no editor e clique em **Run**.
   - Isso cria todas as tabelas (`profiles` com `birth_date`, `age` e bloqueio de e-mail temporário, `animes`, `ratings`, `comments`, `watched_animes`, `video_requests`) e libera automaticamente o perfil de admin para `harahellima@gmail.com`.
4. No menu lateral do Supabase, vá em **Project Settings (ícone de engrenagem) → API** e copie:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon / public key** (`eyJhbGci...`)

---

## Parte 2 — Configurar o envio REAL de SMS (Twilio + Supabase)

1. Crie uma conta gratuita em **[https://www.twilio.com/try-twilio](https://www.twilio.com/try-twilio)** (você ganha créditos grátis para testar SMS reais).
2. Dentro do **Twilio Console**:
   - Clique em **Get a Trial Phone Number** (ou vá em **Phone Numbers → Manage → Buy a number**) para gerar o número remetente de SMS (formato `+1...`).
   - *(Importante na conta Trial do Twilio)*: enquanto sua conta Twilio for *Trial*, vá em **Phone Numbers → Manage → Verified Caller IDs** e adicione seu celular `+55...` para receber os testes grátis; quando fizer upgrade no Twilio, qualquer celular de qualquer usuário recebe SMS sem precisar verificar antes.
   - Na tela inicial do **Twilio Console**, copie estes 3 dados em **Account Info**:
     1. **Account SID** (começa com `AC...`)
     2. **Auth Token**
     3. **My Twilio phone number** (ex.: `+12565550199` — ou um **Messaging Service SID** `MG...`)
3. Agora volte ao painel do **Supabase**:
   - Vá em **Authentication → Providers → Phone**.
   - Ative a chave **Enable Phone Provider**.
   - Em **SMS Provider**, selecione **Twilio**.
   - Cole:
     - **Twilio Account SID**
     - **Twilio Auth Token**
     - **Twilio Message Service SID** (ou cole o próprio número `+1...` do Twilio nesse campo, que o Supabase aceita diretamente!).
   - Em **SMS Message** (opcional), personalize em português mantendo `{{ .Code }}`:
     ```text
     Meu Diario de Animes: seu codigo de confirmacao e {{ .Code }}
     ```
   - Clique em **Save**.

Pronto! Agora toda vez que alguém escolher **"Código por SMS"** no cadastro ou no login e digitar `(DDD) 9xxxx-xxxx`, o Supabase envia o SMS real de 6 dígitos na hora.

---

## Parte 3 — Configurar o código de 6 dígitos por E-mail no Supabase

Por padrão o Supabase manda um link mágico; para ele mandar o **código de 6 dígitos** no e-mail:

1. No Supabase, vá em **Authentication → Email Templates**.
2. Abra a aba **Magic Link** e também **Confirm signup**.
3. Coloque no corpo do e-mail a variável `{{ .Token }}`:
   ```html
   <h2>Confirme sua conta — Meu Diário de Animes</h2>
   <p>Seu código de confirmação de 6 dígitos é:</p>
   <h1 style="letter-spacing: 6px; font-family: monospace;">{{ .Token }}</h1>
   <p>Esse código vale por 10 minutos.</p>
   ```
4. Clique em **Save**.

---

## Parte 4 — Colocar as chaves no projeto / GitHub Pages

### Para rodar no seu computador:
1. Copie `.env.example` para `.env`:
   ```env
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_ANON_KEY=SUA_CHAVE_ANON_PUBLICA
   ```
2. Rode `npm run build` (ele já compila e atualiza os arquivos da raiz para o GitHub Pages) ou `npm run dev` para testar localmente.

### Para publicar automático via GitHub Actions (opcional):
1. No GitHub do repositório, vá em **Settings → Secrets and variables → Actions → New repository secret** e adicione:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
2. Assim que essas variáveis estão preenchidas, o aviso de "Modo demonstração" some automaticamente e todo o site opera em produção real (SMS real + E-mail real + Banco PostgreSQL).

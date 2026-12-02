# Meu Diário de Animes

Site completo de avaliação e diário de animes com **React + Tailwind CSS + Supabase** e **API Jikan** (gratuita, sem chave de API).

## Funcionalidades

- **Puxar anime pelo nome (sem upload manual de imagem):** no painel `/admin`, basta digitar o nome (ex.: `Frieren`) e o site puxa capa oficial, título completo, sinopse, episódios, ano/temporada e nota do MyAnimeList.
- **Escolha quando há mais de 1 resultado + sugestões quando digitado errado.**
- **Animes da Temporada Atual (`/seasons/now`):** na página inicial com capa, nome, nota do MyAnimeList e botão **"Adicionar na minha lista"**.
- **Perfil do Administrador liberado automaticamente para `harahellima@gmail.com`** (aceitando também `harahellima@gmail`):
  - Entra **sem pedir senha**, escolhendo receber o **código de 6 dígitos por E-mail ou Telefone (SMS)**.
  - Logo após digitar o código de 6 dígitos, o site pede para **criar uma senha nova**, liberando também o acesso direto por e-mail/senha nas próximas vezes.
- **Login com E-mail/Senha, Código de 6 dígitos (OTP) e Google via Supabase.** Sem login só visualiza; com login vota, comenta e monta sua lista.
- **Avaliação 0 a 10 editável**, exibindo **Minha nota** (do dono), **Nota da galera** (média) e total de votantes.
- **Comentários nos animes:** qualquer pessoa lê; usuários logados comentam e podem apagar o próprio comentário (o admin também modera).
- **Lista pessoal compartilhável ("Animes que já vi" — `/ja-vi` e `/lista/:userId`):** qualquer usuário monta sua lista pelo nome (puxando capas da Jikan) e compartilha com colegas e redes sociais (**WhatsApp, X, Telegram, compartilhamento nativo do celular e copiar link**).
- **Ranking Top 10 da galera** e botão **"Quero vídeo sobre esse"**.

## Rodando o projeto

```bash
npm install
npm run dev
```

## Configurando o Supabase

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Em **SQL Editor → New query**, cole todo o arquivo [`supabase/schema.sql`](./supabase/schema.sql) e clique em **Run** (já libera `harahellima@gmail.com` como `is_admin = true` automaticamente e cria `profiles`, `animes`, `ratings`, `video_requests`, `comments`, `watched_animes` e as políticas RLS).
3. Para enviar o **código de 6 dígitos por e-mail**, em **Authentication → Email Templates → Magic Link** garanta que o template inclua `{{ .Token }}`. Para **SMS**, ative **Authentication → Providers → Phone**. Para **Google**, ative **Providers → Google** e adicione `<seu-dominio>/auth/callback` em **Redirect URLs**.
4. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

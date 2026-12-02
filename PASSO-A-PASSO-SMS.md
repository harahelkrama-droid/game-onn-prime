# Passo a Passo: Ativando SMS REAL com Firebase Authentication (Google — Sem Twilio!)

O projeto já está integrado oficialmente com o **Firebase Authentication (`firebase/auth`)** usando o **reCAPTCHA invisível automático do Google** (`signInWithPhoneNumber`).

Você **não precisa de Twilio** e **não precisa comprar número de telefone** — tudo é feito direto com a sua conta Google!

---

## Passo 1 — Criar o projeto no Firebase (1 minuto)

1. Acesse **[https://console.firebase.google.com/](https://console.firebase.google.com/)** com sua conta Google (`harahellima@gmail.com`).
2. Clique em **Criar um projeto** (*Create a project*).
3. Digite um nome (por exemplo: `meu-diario-animes`), pode desmarcar o Google Analytics se quiser ir mais rápido, e clique em **Criar projeto**.

---

## Passo 2 — Ativar o envio de SMS (Telefone) + Login

1. No menu lateral esquerdo do Firebase, clique em **Criação (Build) → Authentication** e clique em **Vamos começar (Get started)**.
2. Na aba **Sign-in method (Método de login)**:
   - Clique em **Telefone (Phone)** → marque a chave **Ativar (Enable)** → clique em **Salvar**.
   - Clique também em **E-mail/senha** → marque **Ativar** → **Salvar**.
   - *(Opcional)* Clique em **Google** → marque **Ativar**, escolha seu e-mail de suporte e clique em **Salvar**.

> **Dica de ouro do Firebase sobre SMS gratuito:**
> - **Para testar de graça sem cartão nenhum (Plano Spark):** ali mesmo dentro de **Sign-in method → Telefone**, abra **"Números de telefone para teste"** e adicione seu número (ex.: `+55 41 99999-9999` com um código como `123456`) para testar quantas vezes quiser sem gastar cota!
> - **Para enviar SMS real da operadora para qualquer celular de qualquer visitante:** o Google oferece **franquia diária gratuita de SMS reais** ao ativar o plano *Blaze* (você pode colocar um alerta de orçamento de R$ 1,00 só para liberar a cota grátis diária do Google, sem precisar de Twilio!).

---

## Passo 3 — Liberar o domínio do seu GitHub Pages

1. Ainda dentro de **Authentication**, clique na aba **Settings (Configurações)** → **Authorized domains (Domínios autorizados)**.
2. Clique em **Adicionar domínio (Add domain)** e digite:
   ```text
   harahelkrama-droid.github.io
   ```
3. Clique em **Adicionar**. (`localhost` já vem liberado por padrão).

---

## Passo 4 — Pegar o `firebaseConfig` e ativar no site!

1. Lá no topo esquerdo do Firebase, clique no **ícone de engrenagem ⚙️ → Configurações do projeto (Project settings)**.
2. Role até o fim da página em **Seus apps (Your apps)** e clique no botão **Web (`</>`)**.
3. Dê um apelido (ex.: `site-animes`) e clique em **Registrar app**.
4. O Firebase vai mostrar um bloco igual a este:
   ```js
   const firebaseConfig = {
     apiKey: "AIzaSy...",
     authDomain: "meu-diario-animes.firebaseapp.com",
     projectId: "meu-diario-animes",
     storageBucket: "meu-diario-animes.firebasestorage.app",
     messagingSenderId: "123456789",
     appId: "1:123456789:web:abcdef"
   };
   ```

### Duas formas de conectar esse bloco (escolha a mais fácil para você!):

#### Jeito A — Direto na tela do site (sem abrir terminal!)
1. Abra o seu site e clique em **"Ativar Firebase / SMS real"** na barra do topo.
2. **Cole o bloco `firebaseConfig` inteiro** na caixa e clique em **"Salvar e ativar SMS Real"**.
3. Na mesma hora o site recarrega já conectado ao seu Firebase e dispara SMS real!

#### Jeito B — Deixar fixo para todos os visitantes do GitHub Pages
Crie um arquivo `.env` na pasta do projeto (ou adicione nos *Secrets* do GitHub) com os valores do seu `firebaseConfig`:
```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=meu-diario-animes.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=meu-diario-animes
VITE_FIREBASE_STORAGE_BUCKET=meu-diario-animes.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abcdef
```
Depois rode `npm run build` e suba para o GitHub — pronto, qualquer pessoa que abrir `https://harahelkrama-droid.github.io/my-List-Animes/cadastro` já vai usar o seu Firebase automaticamente!

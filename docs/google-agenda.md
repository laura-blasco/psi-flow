# Configurar o Google Agenda (passo a passo)

Leva uns 15 minutos e é feito uma vez só. **Nenhum segredo vai para o chat nem para o código:** os valores vão
direto nas variáveis de ambiente da Vercel.

Endereço de produção usado abaixo: `https://sincro-pink.vercel.app` (troque se mudar o domínio).

## 1. Criar o projeto no Google Cloud

1. Abra <https://console.cloud.google.com/projectcreate>, entre com sua conta Google e crie o projeto **Sincro**.
2. Com o projeto Sincro selecionado no topo, abra <https://console.cloud.google.com/apis/library/calendar-json.googleapis.com>
   e clique em **Ativar** (Google Calendar API).

## 2. Tela de consentimento (o que a psicóloga vê ao conectar)

Abra <https://console.cloud.google.com/auth/overview> e clique em **Começar**:

1. **Informações do app:** nome `Sincro`, e-mail de suporte = o seu.
2. **Público:** `Externo`.
3. **Dados de contato:** o seu e-mail. Aceite a política e **Criar**.
4. Menu **Acesso a dados** → **Adicionar ou remover escopos** → no campo "Adicionar escopos manualmente", cole as duas
   linhas abaixo, clique em **Adicionar à tabela**, marque-as e **Atualizar** → **Salvar**:

   ```
   https://www.googleapis.com/auth/calendar.app.created
   https://www.googleapis.com/auth/calendar.freebusy
   ```

5. Menu **Público** → em **Usuários de teste**, clique em **Adicionar usuários** e coloque o seu Gmail (e o da
   psicóloga que vai testar). **Não clique em "Publicar app"** nem peça verificação: o app fica em modo **Teste**,
   que basta para até 100 contas convidadas e não passa por análise do Google.

   No modo Teste, o Google pede para reconectar a cada 7 dias (o Sincro avisa em Ajustes → Google Agenda com um botão
   "Reconectar"). Publicar e verificar o app fica para quando o Sincro abrir para mais gente.

## 3. Criar as credenciais

1. Abra <https://console.cloud.google.com/auth/clients> → **Criar cliente**.
2. Tipo: **Aplicativo da Web**. Nome: `Sincro produção`.
3. **Origens JavaScript autorizadas:** `https://sincro-pink.vercel.app`
4. **URIs de redirecionamento autorizados:** `https://sincro-pink.vercel.app/api/integracoes/google/retorno`
5. **Criar.** Deixe a janela com o **ID do cliente** e a **Chave secreta do cliente** aberta (ou baixe o JSON): a chave
   secreta só aparece agora.

## 4. Chave secreta do Supabase

1. Abra <https://supabase.com/dashboard/project/drguftsroazxryisepxw/settings/api-keys>.
2. Em **Secret keys**, clique em **Add new secret key**, nome `vercel`, e copie a chave (`sb_secret_...`).

## 5. Variáveis na Vercel

Abra <https://vercel.com/lauras-projects-06a7b104/sincro/settings/environment-variables> (projeto **sincro** → Settings →
Environment Variables). Para cada linha: **Key**, **Value**, ambiente **Production**, marque **Sensitive**, **Save**.

| Key                    | Value                                                    |
| ---------------------- | -------------------------------------------------------- |
| `GOOGLE_CLIENT_ID`     | ID do cliente (termina em `.apps.googleusercontent.com`) |
| `GOOGLE_CLIENT_SECRET` | Chave secreta do cliente (começa com `GOCSPX-`)          |
| `SUPABASE_SECRET_KEY`  | A chave `sb_secret_...` do passo 4                       |
| `CALENDAR_TOKEN_KEY`   | 32 bytes aleatórios em base64 (ver abaixo)               |

`CALENDAR_TOKEN_KEY` cifra os tokens do Google no banco. Gere num terminal com
`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`, ou peça ao Claude para criá-la direto na
Vercel (o valor não aparece no chat). Se um dia ela for trocada, todas precisam reconectar o Google.

Depois, em **Deployments**, abra o último de produção → **⋯ → Redeploy**, para as variáveis valerem.

## 6. Conectar

No Sincro: **Ajustes → Google Agenda → Conectar Google Agenda**. Deixe as caixas de permissão marcadas. Uma agenda
chamada **Sincro** aparece no seu Google Agenda com os atendimentos.

## Se algo der errado

- `redirect_uri_mismatch`: o endereço do passo 3.4 precisa ser idêntico, com `https` e sem barra no fim.
- "Integração ainda não configurada": falta alguma das 4 variáveis, ou faltou o Redeploy.
- Para remover o acesso a qualquer momento: **Desconectar** no Sincro, ou <https://myaccount.google.com/connections>.

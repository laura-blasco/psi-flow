# E-mail próprio do Sincro (Resend + Supabase)

Sem SMTP próprio, o Supabase envia só **2 e-mails por hora** para o projeto inteiro (confirmação de
conta, recuperação de senha etc.). Com três psicólogas se cadastrando na mesma hora, a terceira não
recebe nada. Este guia troca o envio pelo **Resend** (plano gratuito: 3.000 e-mails por mês, 100 por
dia) e deixa os e-mails com a cara do Sincro.

Tempo estimado: 30 a 40 minutos, mais a espera da verificação do domínio (de minutos a algumas horas).

> **Nunca** cole chaves, senhas ou tokens no chat. Elas vão direto do Resend para o painel do Supabase.

## Passo 0 — Ter um domínio (pré-requisito)

Nenhum provedor sério envia e-mail em nome de um endereço que você não controla: sem domínio
próprio, o Resend só deixa mandar e-mail **para você mesma**, e um remetente `@gmail.com` cai no
spam. Por isso o mínimo viável é um domínio.

| Opção                                   | Custo               | Quando escolher                                         |
| --------------------------------------- | ------------------- | ------------------------------------------------------- |
| **Comprar um `.com.br` no Registro.br** | cerca de R$ 40/ano  | Recomendado. Precisa de CPF. Ex.: `sincroapp.com.br`.   |
| Usar um domínio que você já tem         | R$ 0                | Se já tem algum (Registro.br, Hostinger, GoDaddy etc.). |
| Comprar pela Vercel                     | a partir de ~US$ 10 | Se preferir tudo na Vercel; DNS já fica lá.             |

Para comprar no Registro.br: entre em <https://registro.br>, pesquise o nome, clique em
**Registrar**, faça login (ou crie conta com CPF) e pague. O domínio fica ativo em poucos minutos.

O mesmo domínio poderá ser usado depois para o endereço do app (ex.: `app.sincroapp.com.br`) no
lugar de `sincro-pink.vercel.app`.

## Passo 1 — Criar a conta no Resend

1. Acesse <https://resend.com/signup> e crie a conta (pode usar **Continue with GitHub**).
2. No menu lateral, abra **Domains** e clique em **Add domain**.
3. Em **Name**, digite o seu domínio (ex.: `sincroapp.com.br`).
4. Em **Region**, escolha **São Paulo (sa-east-1)**, a mesma região do banco.
5. Clique em **Add**. O Resend mostra uma lista de registros DNS (3 ou 4 linhas, tipos `MX` e `TXT`).
   Deixe essa aba aberta.

## Passo 2 — Colar os registros DNS

Os registros provam ao Gmail, Outlook etc. que o Resend pode enviar pelo seu domínio.

**No Registro.br:**

1. Em <https://registro.br>, entre e clique no domínio.
2. Na seção **DNS**, clique em **Editar zona**. Se aparecer, aceite usar o **modo avançado**.
3. Para cada linha mostrada pelo Resend, clique em **Nova entrada** e copie os campos:
   - **Tipo**: igual ao Resend (`MX` ou `TXT`).
   - **Nome**: só a parte antes do seu domínio. Ex.: se o Resend mostra `send.sincroapp.com.br`,
     digite `send`; se mostra `resend._domainkey`, digite `resend._domainkey`.
   - **Dados / Valor**: copie e cole exatamente como está no Resend.
   - **Prioridade** (só no `MX`): `10`.
4. Acrescente também uma linha de proteção contra falsificação (DMARC):
   - Tipo `TXT`, Nome `_dmarc`, Valor `v=DMARC1; p=none;`
5. Clique em **Salvar alterações**.

Em outro provedor (Hostinger, Vercel...), o caminho é parecido: procure **DNS** ou **Zona DNS** e
adicione as mesmas linhas.

Volte ao Resend e clique em **Verify DNS Records**. Quando todas as linhas ficarem **Verified**
(verde), siga em frente. Se demorar, espere uma hora e clique de novo.

## Passo 3 — Criar a chave de envio

1. No Resend, abra **API Keys** e clique em **Create API Key**.
2. **Name**: `supabase-auth`. **Permission**: **Sending access**. **Domain**: o seu domínio.
3. Clique em **Add**. A chave (começa com `re_`) aparece **uma única vez**. Copie e deixe na área de
   transferência para o próximo passo. Se perder, é só apagar e criar outra.

## Passo 4 — Ligar o SMTP no Supabase

1. Abra
   <https://supabase.com/dashboard/project/drguftsroazxryisepxw/auth/smtp>
   (Authentication → Emails → SMTP Settings).
2. Ative **Enable custom SMTP** e preencha:

   | Campo                     | Valor                                                             |
   | ------------------------- | ----------------------------------------------------------------- |
   | Sender email address      | `nao-responda@SEU-DOMINIO` (ex.: `nao-responda@sincroapp.com.br`) |
   | Sender name               | `Sincro`                                                          |
   | Host                      | `smtp.resend.com`                                                 |
   | Port number               | `465`                                                             |
   | Minimum interval per user | deixe como está (60 segundos)                                     |
   | Username                  | `resend`                                                          |
   | Password                  | cole a chave `re_...` do passo 3                                  |

3. Clique em **Save changes**.

Depois de salvar, o Supabase passa a permitir 30 e-mails por hora, o que dá para dezenas de
cadastros. Se um dia precisar de mais, o ajuste fica em
<https://supabase.com/dashboard/project/drguftsroazxryisepxw/auth/rate-limits>
(**Rate limit for sending emails**). Não passe de 100 por hora enquanto estiver no plano grátis do
Resend, que tem teto de 100 por dia.

## Passo 5 — Colar os modelos de e-mail do Sincro

Os modelos estão em `supabase/templates/`. Além do visual, eles usam um formato de link que funciona
mesmo quando a psicóloga abre o e-mail no celular e o link abre em outro navegador (o padrão do
Supabase só funciona no mesmo navegador em que o pedido foi feito).

1. Abra
   <https://supabase.com/dashboard/project/drguftsroazxryisepxw/auth/templates>
   (Authentication → Emails → Templates).
2. Para cada linha da tabela, clique no modelo, troque o **Subject**, apague todo o conteúdo do
   campo **Message body** (aba **Source**), cole o arquivo inteiro e clique em **Save changes**:

   | Modelo no painel     | Assunto                                | Arquivo                                  |
   | -------------------- | -------------------------------------- | ---------------------------------------- |
   | Confirm sign up      | `Confirme seu e-mail no Sincro`        | `supabase/templates/confirmacao.html`    |
   | Reset password       | `Crie uma nova senha no Sincro`        | `supabase/templates/recuperacao.html`    |
   | Change email address | `Confirme a troca de e-mail no Sincro` | `supabase/templates/troca-de-email.html` |

3. Ainda em Emails, na parte **Security notifications** (avisos de segurança), abra
   **Password changed**, ative, use o assunto `Sua senha do Sincro foi alterada` e cole
   `supabase/templates/senha-alterada.html`.

Para copiar um arquivo: no GitHub, abra o arquivo, clique no ícone **Copy raw file** (dois
quadradinhos, no canto direito acima do código) e cole no painel.

## Passo 6 — Testar

1. Em uma janela anônima, abra o Sincro e crie uma conta com um e-mail seu usando um apelido, por
   exemplo `seuemail+teste1@gmail.com` (chega na sua caixa normal).
2. Confira se o e-mail chegou **na caixa de entrada** (não no spam), com remetente **Sincro** e o
   visual pêssego e bordô. Toque em **Confirmar meu e-mail**: deve abrir o painel.
3. Na tela de entrada, use **Esqueci a senha** com o mesmo e-mail e confirme que o link leva para a
   tela de nova senha. Teste abrindo o link no celular, mesmo tendo pedido no computador.
4. No Resend, em **Emails**, os envios aparecem com status **Delivered**.

Se algo não chegar: veja o status no Resend (**Bounced** ou **Failed** mostram o motivo) e os logs em
Supabase → Logs → Auth.

## Custos e privacidade

- Resend grátis: 3.000 e-mails/mês e 100/dia. O plano pago começa em US$ 20/mês para 50.000 e-mails.
- Os e-mails de acesso levam só o e-mail e o link da própria psicóloga, nunca dados de pacientes.
- O Resend passa a ser um operador de dados pessoais (LGPD): ele precisa constar na política de
  privacidade, na lista de serviços usados pelo Sincro.

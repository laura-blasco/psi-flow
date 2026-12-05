# Segurança e privacidade

O Sincro trata dados de saúde de pacientes (dado pessoal sensível, LGPD art. 11). A psicóloga é a controladora;
o Sincro atua como operador.

## Controles atuais

Verificados na auditoria de 2026-12-05 ([relatório](docs/audits/auditoria-2026-12-05.md)).

- Isolamento por espaço de trabalho com Row Level Security no Postgres, testado automaticamente (pgTAP) em todo PR.
- Papel anônimo sem acesso a tabelas; papel autenticado com privilégios mínimos por coluna
  (ninguém altera `workspace_id` nem se inclui em outro espaço).
- Funções `security definer` só no schema `private`, com `search_path` vazio.
- Auditoria de alterações (quem, quando, quais campos), sem copiar valores sensíveis.
- Dados hospedados no Brasil (Supabase sa-east-1, Vercel gru1). HTTPS obrigatório (HSTS).
- Content-Security-Policy com nonce por requisição, `frame-ancestors 'none'`, cabeçalhos de segurança.
- Validação com Zod no servidor em toda Server Action; senha do cadastro e da redefinição validada no app
  (mínimo de 10 caracteres, maiúscula, minúscula e número).
- Mensagens de login e cadastro que não revelam se um e-mail existe; redirecionamentos só para caminhos internos.
- Tokens de integrações (Google) cifrados com AES-256-GCM; chave secreta do Supabase só no servidor.
- Logs só com códigos de erro, nunca dados de pacientes.
- Dependabot e `npm audit` no CI.

## Configuração do Supabase: local x produção

`supabase/config.jsonc` vale só para o banco local e o CI. O projeto de produção é configurado à mão no painel,
então a tabela abaixo diz o que está de fato ativo lá.

| Configuração                             | Local (`config.jsonc`) | Produção (painel)                |
| ---------------------------------------- | ---------------------- | -------------------------------- |
| Senha mínima 10 + maiúscula/minúscula/nº | sim                    | pendente (o app já exige)        |
| Proteção contra senhas vazadas           | não se aplica          | pendente (advisor alerta)        |
| Confirmação de e-mail                    | sim                    | sim                              |
| 2FA (TOTP)                               | habilitado no Auth     | sem tela no app ainda            |
| CAPTCHA no cadastro                      | não                    | pendente                         |
| SMTP próprio                             | Mailpit                | pendente (docs/email-proprio.md) |
| Backup automático                        | não se aplica          | não (plano Free)                 |

Ao ligar algo no painel, atualize esta tabela no mesmo dia.

## Pendências antes da primeira usuária real

- Backup: plano com backup diário (Supabase Pro) e um teste de restauração documentado.
- Ativar no painel: senha mínima e requisitos, proteção contra senhas vazadas, CAPTCHA e SMTP próprio.
- Proteção da branch `main` exigindo os checks do CI.
- Direitos da titular (LGPD art. 18): exportar dados e excluir a conta pelo app.
- Termos de uso, política de privacidade (dados do responsável ainda "a preencher") e acordo de tratamento
  de dados, com revisão jurídica.
- Definir retenção das notas clínicas (CFP exige guarda de prontuário; confirmar prazo com orientação jurídica).
- Rastreio de erros em produção sem dados pessoais.

## Reportar uma vulnerabilidade

Escreva para a responsável pelo projeto pelo GitHub (issue privada / security advisory). Não abra issue pública.

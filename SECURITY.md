# Segurança e privacidade

O Sincro trata dados de saúde de pacientes (dado pessoal sensível, LGPD art. 11). A psicóloga é a controladora;
o Sincro atua como operador.

## Controles atuais

- Isolamento por espaço de trabalho com Row Level Security no Postgres, testado automaticamente (pgTAP).
- Papel anônimo sem acesso a tabelas; papel autenticado com privilégios mínimos por coluna.
- Auditoria de alterações (quem, quando, quais campos), sem copiar valores sensíveis.
- Dados hospedados no Brasil (Supabase, região sa-east-1). HTTPS obrigatório (HSTS).
- Content-Security-Policy com nonce por requisição, `frame-ancestors 'none'`, cabeçalhos de segurança.
- Senhas com mínimo de 10 caracteres, maiúscula, minúscula e número; confirmação de e-mail obrigatória;
  2FA (TOTP) habilitado no Auth.
- Mensagens de login e cadastro que não revelam se um e-mail existe; redirecionamentos só para caminhos internos.
- Dependabot e `npm audit` no CI.

## Pendências antes da primeira usuária real

- Termos de uso, política de privacidade e acordo de tratamento de dados (revisão jurídica).
- Definir retenção das notas clínicas (CFP exige guarda de prontuário; confirmar prazo com orientação jurídica).
- Ativar proteção contra senhas vazadas, CAPTCHA no cadastro e SMTP próprio no projeto Supabase de produção.
- Teste de restauração de backup.

## Reportar uma vulnerabilidade

Escreva para a responsável pelo projeto pelo GitHub (issue privada / security advisory). Não abra issue pública.

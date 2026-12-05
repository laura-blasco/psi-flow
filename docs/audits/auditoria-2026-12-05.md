# Auditoria de estrutura, documentação e segurança — Sincro

**Marco:** depois do PR 31 (perfil profissional e planejador de investimento)
**Data:** 2026-12-05
**Auditor:** Claude (auditoria só de leitura)
**Escopo:** repositório, CI, migrações e RLS, autenticação, cabeçalhos, entradas, dependências, dinheiro,
LGPD, observabilidade, backups e configurações conferíveis do Supabase, da Vercel e do GitHub.

## Resumo

Nenhum achado crítico. O isolamento entre contas, o CI e a documentação estão acima da média para um projeto
deste tamanho. Os riscos estão na operação em volta do código: backup, proteção da `main`, configurações do Auth
de produção e direitos LGPD ainda sem tela. Os quatro itens altos precisam estar resolvidos antes da primeira
paciente real.

| Eixo                        | Nota | Tendência |
| --------------------------- | ---- | --------- |
| Processo e documentação     | A-   | — (base)  |
| Segurança do app e do banco | B+   | — (base)  |
| Estrutura de dados          | A-   | — (base)  |
| Operação e continuidade     | C    | — (base)  |

## Itens OK

- 31 PRs pequenos com template e checklist; os 9 últimos mesclados tiveram app, banco e prévia verdes.
- CI: tipos, lint sem avisos, Prettier, testes com cobertura, build, `npm audit`, pgTAP e tipos gerados conferidos.
- 18 tabelas com RLS por `private.is_workspace_member`; `with check` em toda política de alteração; anônimo sem
  acesso; privilégios por coluna (sem mudar `workspace_id`, sem inserir em `workspace_members`); FKs compostas.
- 14 funções `security definer` no schema `private` com `search_path = ''`.
- `requireUser()` com `getClaims()`; Zod e `requireUser`/`requireWorkspace` em todas as 35 Server Actions logadas.
- Nenhum segredo real no histórico do Git; chave secreta só em `server-only`; tokens do Google em AES-256-GCM.
- Produção: CSP com nonce e `strict-dynamic` sem `unsafe-*`, HSTS preload, `nosniff`, `X-Frame-Options DENY`,
  Permissions-Policy, COOP; rotas logadas e API redirecionam ao login.
- Links de paciente só http(s); sem `dangerouslySetInnerHTML`; sem SQL montado à mão.
- Dinheiro em `Cents` inteiros; `timestamptz` e fuso America/Sao_Paulo.
- Auditoria grava só nomes de campos; logs só com códigos de erro.
- `npm audit`: 0 vulnerabilidades em 531 pacotes; Dependabot ativo. Prévias da Vercel exigem login.

## Riscos

| #   | Gravidade | Risco                                   | Evidência                                                                                 |
| --- | --------- | --------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | Alto      | Sem backup automático                   | Plano Free do Supabase: sem backups e pausa após 7 dias de pouca atividade                |
| 2   | Alto      | `main` sem proteção                     | GitHub: "Branch not protected", nenhum ruleset                                            |
| 3   | Alto      | Auth de produção frouxo                 | Advisor: senha vazada desligada; senha mínima, CAPTCHA e SMTP próprio pendentes no painel |
| 4   | Alto      | Direitos LGPD sem tela                  | Sem excluir conta/exportar dados; responsável "a preencher"; sem DPA; guarda indefinida   |
| 5   | Médio     | Redirecionamento aberto no login        | `/entrar?voltar=/%09/site.com` passava no filtro (corrigido no PR 32)                     |
| 6   | Médio     | Histórico de migrações divergente       | Versões remotas diferem dos arquivos; `agenda_google` fora da produção por decisão        |
| 7   | Médio     | Prévias usam o banco de produção        | Variáveis do Supabase em todas as targets da Vercel                                       |
| 8   | Médio     | Sem rastreio de erros                   | Só `console.error` nos logs da Vercel                                                     |
| 9   | Médio     | SECURITY.md prometia mais do que existe | Senha 10 e 2FA descritos como ativos em produção                                          |
| 10  | Baixo     | Sem limite de taxa e sem CAPTCHA        | Nenhum controle nas Server Actions                                                        |
| 11  | Baixo     | 7 FKs sem índice                        | Advisor: appointments (3), packages (3), services (1)                                     |
| 12  | Baixo     | Node diferente entre CI e produção      | `.nvmrc` 22; Vercel 26.x                                                                  |
| 13  | Baixo     | Notas clínicas sem decisão de cifragem  | Texto puro protegido por RLS e criptografia em repouso; sem ADR                           |
| 14  | Baixo     | Sem E2E no CI e sem cobertura mínima    | Playwright só manual                                                                      |
| 15  | Baixo     | Sair da conta por GET                   | `/auth/sair` encerra a sessão com um link                                                 |

## Plano de ação

| Fase | Ação                                                                 | Riscos        |
| ---- | -------------------------------------------------------------------- | ------------- |
| 1    | Corrigir o redirecionamento aberto (PR 32)                           | 5             |
| 1    | SECURITY.md fiel, este relatório, quadro de migrações no README      | 9, 6          |
| 1    | Índices das FKs e Node 22 na Vercel                                  | 11, 12        |
| 1    | Painel: senha vazada, senha mínima; ruleset na `main`                | 3, 2          |
| 2    | Supabase Pro e teste de restauração                                  | 1             |
| 2    | SMTP próprio e CAPTCHA                                               | 3, 10         |
| 2    | Exportar dados e excluir conta; textos legais e DPA                  | 4             |
| 2    | Rastreio de erros sem dados pessoais                                 | 8             |
| 2    | `supabase migration repair` e passar a usar `db push`                | 6             |
| 3    | Supabase de staging para prévias; E2E no CI; rate limit; logout POST | 7, 10, 14, 15 |
| 3    | ADR sobre cifragem das notas clínicas                                | 13            |

## Limites

Não foram conferidas as configurações de Auth no painel (o conector não as lê; usados o advisor e as anotações
do projeto), o redirecionamento aberto ponta a ponta com login real, nem teste de intrusão automatizado.

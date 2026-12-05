# Sincro

Gestão de atendimentos e finanças para psicólogas: pacientes, agenda, consultórios, fluxo de caixa e precificação.
Plano do MVP: [documento de planejamento](https://claude.ai/artifact/UR64wp1aR6Vf53oW2NJ7Rh).

## Stack

| Camada       | Escolha                                                          |
| ------------ | ---------------------------------------------------------------- |
| App          | Next.js 16 (App Router), React 19, TypeScript estrito            |
| Estilo       | Tailwind CSS 4, componentes próprios em `src/ui`                 |
| Banco e auth | Supabase (Postgres + Auth), região São Paulo, RLS em toda tabela |
| Validação    | Zod                                                              |
| Testes       | Vitest (regras), pgTAP (isolamento no banco)                     |
| Hospedagem   | Vercel                                                           |

## Rodando localmente

Pré-requisitos: Node 22 (`nvm use`) e Docker (para o Supabase local).

```bash
npm install
npm run db:start            # sobe Postgres + Auth locais e mostra as chaves
cp .env.example .env.local  # preencha com a URL e a chave publicável exibidas
npm run dev                 # http://localhost:3000
```

E-mails de confirmação locais aparecem no Mailpit (endereço exibido pelo `db:start`).

## Comandos

| Comando            | O que faz                                                   |
| ------------------ | ----------------------------------------------------------- |
| `npm run check`    | tipos + lint + formatação + testes (rode antes de abrir PR) |
| `npm run test`     | testes unitários                                            |
| `npm run db:test`  | testes de RLS no banco local                                |
| `npm run db:reset` | recria o banco local aplicando todas as migrações           |
| `npm run db:types` | regenera `src/lib/supabase/database.types.ts`               |

Sem Docker: `DATABASE_URL=postgres://.../banco_descartavel scripts/db/test-plain.sh` roda migrações e testes num Postgres comum (com pgTAP instalado).

## Estrutura

```
src/
  app/          rotas: (publico) sem login, (app) com login
  modules/      regras de negócio por domínio (auth, pacientes, agenda, financeiro…)
  lib/          infraestrutura: env, supabase, segurança, formatação de dinheiro
  ui/           componentes visuais e layout responsivo
  proxy.ts      sessão, proteção de rotas e Content-Security-Policy
supabase/
  migrations/   esquema versionado (nunca altere o banco pelo painel)
  tests/        testes pgTAP de isolamento
docs/adr/       decisões de arquitetura
docs/audits/    relatórios de auditoria de segurança e processo
```

## Migrações em produção

As migrações são aplicadas no Supabase de produção uma a uma, com o ok da responsável, depois do merge do PR
que as traz. A versão registrada lá é a hora em que foi aplicada, por isso difere do nome do arquivo:
não use `supabase db push` enquanto o histórico não for alinhado com `supabase migration repair`.

| Arquivo                                          | Em produção          | Versão registrada |
| ------------------------------------------------ | -------------------- | ----------------- |
| `20261204000000_fundacao.sql`                    | sim                  | 20261204164336    |
| `20261204120000_cadastros.sql`                   | sim                  | 20261204173040    |
| `20261204140000_atendimentos.sql`                | sim                  | 20261204220901    |
| `20261204160000_agenda_google.sql`               | não (Google pausado) | —                 |
| `20261205090000_series_consultas.sql`            | sim                  | 20261205113406    |
| `20261205120000_servicos_pacotes.sql`            | sim                  | 20261205114706    |
| `20261205180000_lancamentos_avulsos.sql`         | sim                  | 20261205180209    |
| `20261205200000_perfil_profissional.sql`         | sim                  | 20261205193701    |
| `20261205210000_indices_chaves_estrangeiras.sql` | sim                  | 20261205200534    |
| `20261205220000_contas_bancarias.sql`            | sim                  | 20261205195758    |
| `20261205230000_indice_canal_conta.sql`          | não (aguarda ok)     | —                 |

Ao aplicar uma migração, acrescente a linha aqui no mesmo PR ou logo depois.

## Regras do projeto

Leia [CLAUDE.md](CLAUDE.md) e [SECURITY.md](SECURITY.md) antes de contribuir.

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
```

## Regras do projeto

Leia [CLAUDE.md](CLAUDE.md) e [SECURITY.md](SECURITY.md) antes de contribuir.

# Instruções para agentes e desenvolvedores

Leia também AGENTS.md (regras do Next.js 16: consulte `node_modules/next/dist/docs/` antes de usar APIs).

## Produto

Sincro é um SaaS para psicólogas autônomas. Dados de pacientes são **dados de saúde (sensíveis, LGPD)**.
Idioma da interface e do domínio: português do Brasil. Mobile-first: toda tela precisa funcionar em 390px.

## Regras inegociáveis

1. **Multi-inquilino:** toda tabela de negócio tem `workspace_id uuid not null` e RLS usando
   `private.is_workspace_member(workspace_id)`. Toda tabela nova ganha teste em `supabase/tests/database`.
2. **Esquema só por migração** em `supabase/migrations`. Depois de mudar, rode `npm run db:types`.
3. **Dinheiro em centavos inteiros** (`src/lib/format/money.ts`). Nunca `float` para valores.
4. **Datas** em `timestamptz`; exibir no fuso do espaço de trabalho (padrão America/Sao_Paulo).
5. **Validação com Zod no servidor** em toda Server Action, mesmo que o formulário valide no cliente.
6. **Identidade só via `requireUser()`** (`src/lib/auth/current-user.ts`), que verifica o token com `getClaims()`.
   Nunca confie em `getSession()` no servidor.
7. **Nunca** registrar nome, notas ou contato de paciente em logs ou ferramentas de erro.
8. **Chave secreta do Supabase** só em código de servidor, nunca com prefixo `NEXT_PUBLIC_`.
9. Regras de negócio (cálculos) em funções puras dentro de `src/modules/<dominio>`, com testes.
10. Interface: componentes de `src/ui`, alvos de toque >= 44px, contraste AA, bordô é marca (não erro).

## Antes de abrir PR

`npm run check` e, se mexeu no banco, `npm run db:test`. Siga o template de PR.

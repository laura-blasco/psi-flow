# 0001 · Stack: Next.js + Supabase (São Paulo) + Vercel

**Status:** aceita · 2026-12-04

**Contexto.** MVP de SaaS com dados sensíveis de saúde, desenvolvido por uma pessoa, que precisa escalar sem reescrita.

**Decisão.** Um único app Next.js 16 em TypeScript estrito; Postgres e Auth gerenciados pelo Supabase na região
sa-east-1; hospedagem na Vercel com prévia por PR.

**Consequências.** Pouca infraestrutura para operar; segurança de dados no banco (RLS) independente do código;
dependência de dois fornecedores, mitigada por usar Postgres padrão e migrações SQL versionadas (portáveis).

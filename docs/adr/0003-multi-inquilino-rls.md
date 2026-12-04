# 0003 · Multi-inquilino por espaço de trabalho com RLS

**Status:** aceita · 2026-12-04

**Decisão.** Todo dado de negócio pertence a um `workspace`. Usuárias acessam espaços via `workspace_members`
(papéis `owner` e `member`). Políticas RLS usam funções `security definer` no schema `private`
(não exposto pela API). Cada cadastro cria automaticamente perfil, espaço e vínculo de dona.

**Por quê.** Hoje cada psicóloga tem um espaço; amanhã clínicas terão várias profissionais e secretárias sem migração.
Mesmo com bug na aplicação, o banco não entrega dados de outro espaço.

**Auditoria.** `audit_log` registra tabela, registro, ação, campos alterados e autora — nunca os valores, para não
duplicar dados sensíveis. Não tem FK para `workspaces`, para sobreviver à exclusão do espaço.

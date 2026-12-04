# 0004 · Cadastros: arquivar em vez de apagar, e chaves compostas por espaço

**Status:** aceita · 2026-12-04

**Contexto.** Consultórios, serviços e canais serão referenciados pelos atendimentos (etapa 2). Pacientes são dado
sensível (LGPD) e podem ter obrigação de guarda. Uma FK simples (`patient_id`) não impede que um registro de um espaço
aponte para um id de outro espaço se o código errar.

**Decisão.**

- Consultórios, serviços e canais não são apagados pelo cliente, só arquivados (`archived_at`).
- Paciente é apagada em dois passos: arquivar e, depois, apagar com confirmação. A política RLS de `delete` exige
  `archived_at is not null`.
- Tabelas filhas usam FK composta `(workspace_id, x_id) → x (workspace_id, id)`: o banco recusa referência cruzada
  entre espaços.
- Privilégios por coluna em `insert`/`update`: `workspace_id`, ids, autor e datas de controle não são graváveis pelo
  cliente (o autor do comentário vem de `auth.uid()`).
- Percentuais em pontos-base inteiros (`fee_bps`, 2,9% = 290), como dinheiro em centavos.

**Consequências.** Histórico estável para a agenda e o financeiro; exclusão definitiva continua possível para atender
pedidos de titulares. Os comentários são anotações administrativas, não prontuário (decisão da Laura, 2026-12-04), então seguem a mesma regra
de exclusão do restante do perfil. Se um dia houver prontuário, ele será um módulo próprio com regra de guarda do CFP.

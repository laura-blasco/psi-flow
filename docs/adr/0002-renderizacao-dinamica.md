# 0002 · Renderização dinâmica e CSP com nonce

**Status:** aceita · 2026-12-04

**Contexto.** Quase todas as telas são autenticadas e personalizadas. Uma CSP estrita com nonce exige renderização
por requisição. O Next.js 16 oferece Cache Components, que traz complexidade extra para leitura de sessão.

**Decisão.** `cacheComponents` desligado. O layout raiz lê `headers()`, tornando todas as páginas dinâmicas, e o
`src/proxy.ts` gera um nonce por requisição aplicado à CSP.

**Consequências.** Sem cache estático de páginas (irrelevante para um app logado); proteção forte contra XSS.
Revisitar se surgirem páginas públicas de marketing (podem ir para outro projeto ou rota sem nonce).

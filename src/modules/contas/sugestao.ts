/** Contas ativas como aparecem na escolha ao marcar como pago. */
export type ContaParaPagar = { id: string; name: string; is_default: boolean };

export type OpcoesDePagamento = {
  contas: ContaParaPagar[];
  /** Canal → conta onde o repasse dele costuma cair (só contas ativas). */
  contaDoCanal: Record<string, string>;
};

/**
 * Conta já marcada ao abrir a escolha: a que o pagamento já tem (se ativa), senão a do
 * canal, senão a padrão, senão a primeira. Mesma ordem do banco ao preencher sozinho.
 */
export function contaSugerida(
  opcoes: OpcoesDePagamento,
  pagamento: { channelId?: string | null; accountId?: string | null },
): string | null {
  const ativa = (id: string | null | undefined) => (id && opcoes.contas.some((c) => c.id === id) ? id : null);
  return (
    ativa(pagamento.accountId) ??
    ativa(pagamento.channelId ? opcoes.contaDoCanal[pagamento.channelId] : null) ??
    opcoes.contas.find((c) => c.is_default)?.id ??
    opcoes.contas[0]?.id ??
    null
  );
}

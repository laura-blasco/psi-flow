/**
 * Dados de quem oferece o Sincro, usados na política de privacidade e nos termos de uso.
 *
 * Enquanto um campo estiver `null`, as páginas mostram um aviso "[a preencher: …]" bem visível
 * e uma faixa no topo. Preencha todos antes de convidar a primeira psicóloga e antes de pedir
 * a verificação do app no Google.
 */
export type Responsavel = {
  /** Nome completo (pessoa física) ou razão social (empresa). */
  nome: string | null;
  /** CPF ou CNPJ, já formatado. */
  documento: string | null;
  /** Endereço para correspondência (pode ser comercial). */
  endereco: string | null;
  /** E-mail de contato geral e de suporte. */
  emailContato: string | null;
  /** Encarregado pelo tratamento de dados pessoais (DPO), art. 41 da LGPD. */
  encarregadoNome: string | null;
  /** E-mail do encarregado, para pedidos de titulares e da ANPD. */
  encarregadoEmail: string | null;
};

export const RESPONSAVEL: Responsavel = {
  nome: null,
  documento: null,
  endereco: null,
  emailContato: null,
  encarregadoNome: null,
  encarregadoEmail: null,
};

/**
 * Versão dos documentos. Mude quando o texto mudar de forma relevante: a versão aceita
 * fica gravada no cadastro de cada psicóloga.
 */
export const VERSAO_DOCUMENTOS = "2026-12-04";

/** Data da versão por extenso, para exibir no topo das páginas. */
export const ATUALIZADO_EM = "4 de dezembro de 2026";

export const ROTULOS: Record<keyof Responsavel, string> = {
  nome: "nome completo ou razão social",
  documento: "CPF ou CNPJ",
  endereco: "endereço para correspondência",
  emailContato: "e-mail de contato",
  encarregadoNome: "nome do encarregado (DPO)",
  encarregadoEmail: "e-mail do encarregado (DPO)",
};

/** Campos que ainda faltam preencher, na ordem em que aparecem em ROTULOS. */
export function camposPendentes(dados: Responsavel): (keyof Responsavel)[] {
  return (Object.keys(ROTULOS) as (keyof Responsavel)[]).filter((campo) => {
    const valor = dados[campo];
    return valor === null || valor.trim() === "";
  });
}

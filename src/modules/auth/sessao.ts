/** Aviso do login quando a sessão aberta pertence a uma conta que não existe mais. */
export const SESSAO_ENCERRADA = "sessao-encerrada";

/** Rota que encerra a sessão (limpa os cookies) e leva ao login com o aviso. */
export const ROTA_SAIR = `/auth/sair?aviso=${SESSAO_ENCERRADA}`;

/** Cookies de sessão gravados pelo @supabase/ssr (`sb-<ref>-auth-token`, inclusive os fatiados `.0`, `.1`...). */
export function isSupabaseAuthCookie(name: string): boolean {
  return /^sb-.+-auth-token(\.\d+)?$/.test(name) || /^sb-.+-auth-token-code-verifier$/.test(name);
}

/**
 * O que fazer quando a busca do espaço de trabalho termina.
 * Sem erro e sem espaço: o token ainda é válido, mas a conta foi apagada ou perdeu o acesso.
 * Isso não é falha do sistema, então a pessoa volta ao login em vez de ver "Algo deu errado".
 */
export function desfechoBuscaEspaco({ erro, temEspaco }: { erro: boolean; temEspaco: boolean }) {
  if (temEspaco) return "ok" as const;
  if (erro) return "falha" as const;
  return "sair" as const;
}

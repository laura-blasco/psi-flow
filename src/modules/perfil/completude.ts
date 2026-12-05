/**
 * Quanto do perfil profissional está preenchido, e qual o próximo passo
 * sugerido. Só itens que ajudam no dia a dia: apresentação, contato e PIX.
 */
export type PerfilParaCompletude = {
  professional_title: string | null;
  council_registration: string | null;
  specialties: string | null;
  approach: string | null;
  bio: string | null;
  phone: string | null;
  contact_email: string | null;
  pix_key: string | null;
};

const ITENS: ReadonlyArray<{ campos: ReadonlyArray<keyof PerfilParaCompletude>; dica: string }> = [
  { campos: ["council_registration"], dica: "Informe seu registro no conselho (CRP)." },
  { campos: ["professional_title"], dica: "Diga como você se apresenta, ex.: Psicóloga clínica." },
  { campos: ["specialties", "approach"], dica: "Conte suas especialidades ou sua abordagem." },
  { campos: ["phone", "contact_email"], dica: "Deixe um telefone ou e-mail de trabalho." },
  { campos: ["pix_key"], dica: "Cadastre sua chave PIX para copiar com um toque." },
  { campos: ["bio"], dica: "Escreva uma apresentação curta." },
];

export type Completude = { feitos: number; total: number; proximaDica: string | null };

export function completudePerfil(perfil: PerfilParaCompletude | null): Completude {
  let feitos = 0;
  let proximaDica: string | null = null;
  for (const item of ITENS) {
    const ok = perfil !== null && item.campos.some((c) => Boolean(perfil[c]?.trim()));
    if (ok) feitos += 1;
    else proximaDica ??= item.dica;
  }
  return { feitos, total: ITENS.length, proximaDica };
}

/** Iniciais para o avatar: "Maria Fernanda Lima" → "ML". */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const primeira = partes[0]?.charAt(0) ?? "";
  const ultima = partes.length > 1 ? (partes.at(-1)?.charAt(0) ?? "") : "";
  return (primeira + ultima).toUpperCase() || "S";
}

/** Link do Instagram a partir do nome de usuário guardado. */
export function instagramHref(usuario: string | null): string | null {
  return usuario ? `https://instagram.com/${encodeURIComponent(usuario)}` : null;
}

/** Site para exibir sem o protocolo: "https://ana.com.br/" → "ana.com.br". */
export function siteCurto(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

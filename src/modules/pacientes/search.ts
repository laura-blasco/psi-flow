/** Remove acentos e caixa para busca: "Júlia" encontra "julia". */
export function normalizeForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Filtra por todas as palavras digitadas, em qualquer ordem. */
export function matchesQuery(name: string, query: string): boolean {
  const terms = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalizeForSearch(name);
  return terms.every((term) => haystack.includes(term));
}

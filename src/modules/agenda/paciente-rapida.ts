/**
 * Cadastro rápido de paciente na marcação. Funções puras.
 */

/** Compara nomes sem diferenciar maiúsculas, acentos e espaços extras. */
export function normalizeName(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").trim();
}

/** Paciente já cadastrada com o mesmo nome, para não criar duplicada. */
export function findSamePatient<T extends { name: string }>(patients: readonly T[], typed: string): T | null {
  const target = normalizeName(typed);
  if (target.length < 3) return null;
  return patients.find((p) => normalizeName(p.name) === target) ?? null;
}

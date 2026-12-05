/** Fusos do Brasil (um por diferença de horário). A agenda e o financeiro usam o do espaço. */
export const FUSOS = [
  { value: "America/Sao_Paulo", label: "Brasília (maior parte do país)" },
  { value: "America/Manaus", label: "Brasília −1h (AM, MT, MS, RO, RR)" },
  { value: "America/Rio_Branco", label: "Brasília −2h (Acre)" },
  { value: "America/Noronha", label: "Brasília +1h (Noronha)" },
] as const;

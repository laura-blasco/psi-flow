export const TITLE_MODE_OPTIONS = [
  { value: "generic", label: "Só “Atendimento” (recomendado)" },
  { value: "initials", label: "“Atendimento · J. P.” (iniciais da paciente)" },
] as const;

export const CONNECT_NOTICES: Record<string, { tone: "ok" | "warn"; text: string }> = {
  conectado: { tone: "ok", text: "Google Agenda conectado. Seus atendimentos vão aparecer na agenda “Sincro”." },
  cancelado: { tone: "warn", text: "Conexão cancelada na tela do Google. Nada foi alterado." },
  permissao: {
    tone: "warn",
    text: "Faltou permitir o acesso à agenda na tela do Google. Tente de novo e deixe as caixas marcadas.",
  },
  expirou: { tone: "warn", text: "A tela do Google demorou ou foi aberta em outra aba. Tente conectar de novo." },
  erro: { tone: "warn", text: "Não foi possível conectar agora. Tente de novo em instantes." },
  "nao-configurado": { tone: "warn", text: "A integração com o Google ainda não foi configurada neste ambiente." },
};

export const SYNC_ERROR_LABEL: Record<string, string> = {
  http_401: "o Google recusou o acesso",
  http_403: "o Google limitou ou negou o acesso",
  http_429: "muitos envios seguidos; tentaremos de novo",
  timeout: "o Google demorou a responder",
  invalid_grant: "o acesso foi revogado ou expirou",
};

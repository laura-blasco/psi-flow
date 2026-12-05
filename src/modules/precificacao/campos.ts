import { cents, centsToInput, parseBRL, type Cents } from "@/lib/format/money";
import { BPS_100, bpsToInput, parsePercentToBps } from "@/lib/format/percent";

import {
  entradaSimuladorSchema,
  unidadesPorMes,
  type CustoFixo,
  type EntradaSimulador,
  type OutroServico,
  type TipoOutroServico,
} from "./simulador";

/** Um outro serviço como digitado na tela. */
export type CampoOutroServico = {
  id: string;
  nome: string;
  tipo: TipoOutroServico;
  valor: string;
  quantidade: string;
  periodo: "mes" | "semana";
  duracao: string;
  encontros: string;
  taxa: string;
  /** Id do serviço do cadastro que serviu de ponto de partida. */
  servicoId?: string;
};

/**
 * Um serviço do cadastro, com a média dos últimos meses, para preencher a tela.
 * Mesmo formato que o módulo de planejamento calcula (a página faz a ponte).
 */
export type ServicoDoSimulador = {
  id: string;
  nome: string;
  tipo: "session" | "room_rental";
  unidade: "atendimento" | "pacote";
  /** Valor de um atendimento (o por hora já vem multiplicado pela duração) ou do pacote. */
  precoUnidade: number;
  volumeDoMes: number;
  taxaMediaBp: number;
  duracaoMin: number;
  encontrosPorUnidade: number;
};

/** O que a pessoa digita na tela, sempre como texto. */
export type CamposSimulador = {
  /** `origem` marca as linhas que vieram do cadastro (consultórios e custos gerais). */
  custos: { id: string; rotulo: string; valor: string; origem?: CustoFixo["origem"] }[];
  meta: string;
  imposto: string;
  taxas: string;
  custoPorSessao: string;
  diasPorSemana: string;
  horasPorDia: string;
  duracaoSessao: string;
  intervalo: string;
  semanasPorAno: string;
  ocupacao: string;
  precoAtual: string;
  /** Sublocação e outras entradas fixas por mês (abatem os custos). */
  outrasEntradas: string;
  /** Nome do serviço principal (o que ocupa o resto da agenda). */
  servicoPrincipal: string;
  /** Sessões do principal por semana que pretende marcar (vazio = todo o resto da agenda). */
  sessoesPrevistas: string;
  outros: CampoOutroServico[];
};

type CampoDoOutro = "valor" | "quantidade" | "duracao" | "encontros" | "taxa";

export type ErrosCampos = Partial<
  Record<keyof CamposSimulador | `custo-${string}` | `outro-${string}-${CampoDoOutro}`, string>
>;

export const CAMPOS_INICIAIS: CamposSimulador = {
  custos: [
    { id: "aluguel", rotulo: "Aluguel do consultório", valor: "1.200,00" },
    { id: "supervisao", rotulo: "Supervisão e terapia pessoal", valor: "400,00" },
    { id: "outros", rotulo: "CRP, contador e sistemas", valor: "250,00" },
  ],
  meta: "6.000,00",
  imposto: "6",
  taxas: "0",
  custoPorSessao: "0,00",
  diasPorSemana: "5",
  horasPorDia: "6",
  duracaoSessao: "50",
  intervalo: "10",
  semanasPorAno: "46",
  ocupacao: "75",
  precoAtual: "",
  outrasEntradas: "",
  servicoPrincipal: "Psicoterapia",
  sessoesPrevistas: "",
  outros: [],
};

/** Tipo na tela a partir do cadastro: sublocação, pacote ou atendimento. */
function tipoDoServico(s: ServicoDoSimulador): TipoOutroServico {
  if (s.tipo === "room_rental") return "sublocacao";
  return s.unidade === "pacote" ? "pacote" : "atendimento";
}

/** Linha de outro serviço preenchida com o cadastro; `quantidade` é a média do mês. */
export function outroDoServico(s: ServicoDoSimulador, id: string, quantidade = s.volumeDoMes): CampoOutroServico {
  return {
    id,
    nome: s.nome,
    tipo: tipoDoServico(s),
    valor: centsToInput(cents(s.precoUnidade)),
    quantidade: String(quantidade),
    periodo: "mes",
    duracao: String(s.duracaoMin),
    encontros: String(s.encontrosPorUnidade),
    taxa: bpsToInput(Math.min(s.taxaMediaBp, BPS_100 - 1)),
    servicoId: s.id,
  };
}

/** Linhas sem nome, valor e quantidade são ignoradas. */
export function outroPreenchido(o: CampoOutroServico): boolean {
  return o.nome.trim() !== "" || o.valor.trim() !== "" || o.quantidade.trim() !== "";
}

/** Linha em branco para um serviço novo, só na simulação. */
export function outroEmBranco(id: string): CampoOutroServico {
  return {
    id,
    nome: "",
    tipo: "atendimento",
    valor: "",
    quantidade: "",
    periodo: "mes",
    duracao: "50",
    encontros: "1",
    taxa: "0",
  };
}

/** O principal: o atendimento avulso (por sessão ou por hora) mais feito; empate, o mais caro. */
export function servicoPrincipalDoCadastro(servicos: readonly ServicoDoSimulador[]): ServicoDoSimulador | undefined {
  return servicos
    .filter((s) => s.tipo === "session" && s.unidade === "atendimento")
    .sort((a, b) => b.volumeDoMes - a.volumeDoMes || b.precoUnidade - a.precoUnidade)[0];
}

/**
 * Campos com os serviços do cadastro: o principal preenche nome, duração e preço de hoje;
 * os outros que tiveram movimento nos últimos meses entram com a média por mês.
 * Sem serviços cadastrados, nada muda.
 */
export function camposComServicos(c: CamposSimulador, servicos: readonly ServicoDoSimulador[]): CamposSimulador {
  const principal = servicoPrincipalDoCadastro(servicos);
  const outros = servicos
    .filter((s) => s.id !== principal?.id && s.volumeDoMes > 0)
    .map((s) => outroDoServico(s, `servico-${s.id}`));
  if (!principal) return { ...c, outros };
  return {
    ...c,
    servicoPrincipal: principal.nome,
    duracaoSessao: String(principal.duracaoMin),
    precoAtual: principal.precoUnidade > 0 ? centsToInput(cents(principal.precoUnidade)) : c.precoAtual,
    outros,
  };
}

/**
 * Campos iniciais com os custos reais do cadastro no lugar do exemplo.
 * Sem nada cadastrado, mantém o exemplo para a pessoa ver como funciona.
 */
export function camposComCustos(linhas: readonly CustoFixo[], outrasEntradas: Cents = cents(0)): CamposSimulador {
  const outras = outrasEntradas > 0 ? centsToInput(outrasEntradas) : "";
  if (linhas.length === 0) return { ...CAMPOS_INICIAIS, outrasEntradas: outras };
  return {
    ...CAMPOS_INICIAIS,
    outrasEntradas: outras,
    custos: linhas.map((l, i) => ({
      id: l.origem.tipo === "consultorio" ? `consultorio-${l.origem.consultorioId}` : `cadastro-${l.origem.tipo}-${i}`,
      rotulo: l.rotulo,
      valor: centsToInput(l.valorMensal),
      origem: l.origem,
    })),
  };
}

function dinheiro(valor: string, vazio: Cents | null = null): Cents | null {
  return valor.trim() === "" ? vazio : parseBRL(valor);
}

function inteiro(valor: string): number | null {
  return /^\d{1,4}$/.test(valor.trim()) ? Number(valor.trim()) : null;
}

/** Aceita "6", "6,5" ou "6:30" (horas e minutos) e devolve minutos. */
export function parseHoras(valor: string): number | null {
  const v = valor.trim();
  const hm = /^(\d{1,2}):([0-5]\d)$/.exec(v);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
  const dec = /^(\d{1,2})(?:[,.](\d{1,2}))?$/.exec(v);
  if (!dec) return null;
  const frac = (dec[2] ?? "").padEnd(2, "0");
  return Number(dec[1]) * 60 + Math.round((Number(frac) * 60) / 100);
}

/**
 * Converte os textos da tela numa entrada válida do simulador, ou em mensagens por campo.
 * A validação final é sempre a do schema Zod do módulo.
 */
export function lerCampos(
  c: CamposSimulador,
): { ok: true; entrada: EntradaSimulador } | { ok: false; erros: ErrosCampos } {
  const erros: ErrosCampos = {};
  const exigir = <T>(campo: keyof ErrosCampos, valor: T | null, msg: string): T => {
    if (valor === null) erros[campo] = msg;
    return valor as T;
  };

  const custosFixos: CustoFixo[] = c.custos
    .filter((item) => item.rotulo.trim() !== "" || item.valor.trim() !== "")
    .map((item) => ({
      rotulo: item.rotulo.trim() || "Custo sem nome",
      valorMensal: exigir(`custo-${item.id}`, dinheiro(item.valor, cents(0)), "Valor inválido. Ex.: 1.200,00"),
      origem: item.origem ?? { tipo: "manual" },
    }));

  const precoAtual = dinheiro(c.precoAtual);
  if (c.precoAtual.trim() !== "" && precoAtual === null) erros.precoAtual = "Valor inválido. Ex.: 150,00";

  const outrasEntradas = dinheiro(c.outrasEntradas, cents(0));
  if (outrasEntradas === null) erros.outrasEntradas = "Valor inválido. Ex.: 800,00";

  const semanasPorAno = inteiro(c.semanasPorAno) ?? 0;
  const outrosServicos: OutroServico[] = c.outros.filter(outroPreenchido).map((o) => {
    const chave = (campo: CampoDoOutro) => `outro-${o.id}-${campo}` as const;
    const sublocacao = o.tipo === "sublocacao";
    const taxasBp = parsePercentToBps(o.taxa || "0");
    if (taxasBp !== null && taxasBp >= BPS_100) erros[chave("taxa")] = "Abaixo de 100%.";
    const duracao = sublocacao ? 0 : inteiro(o.duracao);
    if (duracao !== null && !sublocacao && (duracao < 10 || duracao > 600)) {
      erros[chave("duracao")] = "Entre 10 e 600 minutos.";
    }
    const encontros = o.tipo === "pacote" ? inteiro(o.encontros) : 1;
    if (encontros !== null && encontros < 1) erros[chave("encontros")] = "Ao menos 1.";
    return {
      nome: o.nome.trim() || "Serviço sem nome",
      tipo: o.tipo,
      valorUnidade: exigir(chave("valor"), dinheiro(o.valor, cents(0)), "Valor inválido. Ex.: 2.400,00"),
      unidadesMes: unidadesPorMes(
        exigir(chave("quantidade"), inteiro(o.quantidade || "0"), "Use um número inteiro.") ?? 0,
        o.periodo,
        semanasPorAno,
      ),
      encontrosPorUnidade: exigir(chave("encontros"), encontros, "Use um número inteiro.") ?? 1,
      duracaoMin: exigir(chave("duracao"), duracao, "Minutos, ex.: 50") ?? 0,
      taxasBp: exigir(chave("taxa"), taxasBp, "Percentual inválido. Ex.: 2,9") ?? 0,
    };
  });
  const principal = c.servicoPrincipal.trim().slice(0, 80);
  const previstas = c.sessoesPrevistas.trim() === "" ? undefined : inteiro(c.sessoesPrevistas);
  if (previstas === null) erros.sessoesPrevistas = "Use um número inteiro.";

  const bruta: EntradaSimulador = {
    ...(principal ? { nomePrincipal: principal } : {}),
    ...(previstas ? { sessoesPrevistasSemana: previstas } : {}),
    ...(outrosServicos.length > 0 ? { outrosServicos } : {}),
    custosFixos,
    metaRendaMensal: exigir("meta", dinheiro(c.meta, cents(0)), "Valor inválido. Ex.: 6.000,00"),
    impostoBp: exigir("imposto", parsePercentToBps(c.imposto || "0"), "Percentual inválido. Ex.: 6 ou 6,5"),
    taxasBp: exigir("taxas", parsePercentToBps(c.taxas || "0"), "Percentual inválido. Ex.: 2,9"),
    custoPorSessao: exigir("custoPorSessao", dinheiro(c.custoPorSessao, cents(0)), "Valor inválido. Ex.: 25,00"),
    diasPorSemana: exigir("diasPorSemana", inteiro(c.diasPorSemana), "Use um número inteiro."),
    minutosPorDia: exigir("horasPorDia", parseHoras(c.horasPorDia), "Ex.: 6, 6,5 ou 6:30"),
    duracaoSessaoMin: exigir("duracaoSessao", inteiro(c.duracaoSessao), "Minutos, ex.: 50"),
    intervaloMin: exigir("intervalo", inteiro(c.intervalo || "0"), "Minutos, ex.: 10"),
    semanasPorAno: exigir("semanasPorAno", inteiro(c.semanasPorAno), "Use um número inteiro."),
    ocupacaoBp: exigir("ocupacao", parsePercentToBps(c.ocupacao), "Percentual inválido. Ex.: 75"),
    ...(precoAtual !== null && precoAtual > 0 ? { precoAtual } : {}),
    ...(outrasEntradas !== null && outrasEntradas > 0 ? { outrasEntradasMensais: outrasEntradas } : {}),
  };

  if (Object.keys(erros).length > 0) return { ok: false, erros };

  const r = entradaSimuladorSchema.safeParse(bruta);
  if (!r.success) {
    const mapa: Record<string, keyof CamposSimulador> = {
      metaRendaMensal: "meta",
      impostoBp: "imposto",
      taxasBp: "taxas",
      minutosPorDia: "horasPorDia",
      duracaoSessaoMin: "duracaoSessao",
      intervaloMin: "intervalo",
      ocupacaoBp: "ocupacao",
      outrasEntradasMensais: "outrasEntradas",
      sessoesPrevistasSemana: "sessoesPrevistas",
    };
    for (const issue of r.error.issues) {
      const chave = String(issue.path[0] ?? "");
      const campo =
        chave === "custosFixos"
          ? "custos"
          : chave === "outrosServicos"
            ? "outros"
            : (mapa[chave] ?? (chave as keyof CamposSimulador));
      erros[campo] ??= issue.message;
    }
    return { ok: false, erros };
  }
  return { ok: true, entrada: bruta };
}

import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";

import {
  calcularCapacidade,
  entradaSimuladorSchema,
  precoParaAlvo,
  rendaMensal,
  sessoesParaAlvo,
  simular,
  somarCustos,
  type EntradaSimulador,
} from "./simulador";

const manual = { tipo: "manual" } as const;

const base: EntradaSimulador = {
  custosFixos: [
    { rotulo: "Aluguel", valorMensal: cents(120000), origem: manual },
    { rotulo: "Supervisão", valorMensal: cents(40000), origem: manual },
  ],
  metaRendaMensal: cents(800000),
  impostoBp: 600,
  taxasBp: 0,
  custoPorSessao: cents(0),
  diasPorSemana: 5,
  minutosPorDia: 8 * 60,
  duracaoSessaoMin: 50,
  intervaloMin: 10,
  semanasPorAno: 48,
  ocupacaoBp: 8000,
};

function ok(e: EntradaSimulador) {
  const r = simular(e);
  if (!r.ok) throw new Error(`esperava resultado, veio ${r.erro.tipo}`);
  return r.resultado;
}

describe("capacidade da agenda", () => {
  it("8h com sessões de 50 + 10 min cabem 8 sessões por dia (a última dispensa intervalo)", () => {
    const c = calcularCapacidade(base);
    expect(c.sessoesPorDia).toBe(8);
    expect(c.sessoesPorSemana).toBe(40);
    expect(c.sessoesNaAgendaMes).toBe(160); // 40 × 48 / 12
    expect(c.sessoesRealizadasMes).toBe(128); // 80%
  });

  it("sem intervalo e com sobra de minutos arredonda para baixo", () => {
    const c = calcularCapacidade({ ...base, minutosPorDia: 230, intervaloMin: 0, duracaoSessaoMin: 50 });
    expect(c.sessoesPorDia).toBe(4);
  });

  it("meses médios arredondam para baixo", () => {
    const c = calcularCapacidade({ ...base, diasPorSemana: 1, minutosPorDia: 50, semanasPorAno: 46 });
    expect(c.sessoesNaAgendaMes).toBe(3); // 46/12 = 3,83
  });
});

describe("preço por sessão", () => {
  it("cenário de referência", () => {
    const r = ok(base);
    expect(r.custosFixosMes).toBe(160000);
    // (1.600 + 8.000) / (128 × 0,94) = 79,787… → R$ 79,79
    expect(r.precoMinimo).toBe(7979);
    // 1.600 / (128 × 0,94) = 13,297… → R$ 13,30
    expect(r.precoEquilibrio).toBe(1330);
  });

  it("sem impostos nem custos variáveis a conta é a divisão simples", () => {
    expect(precoParaAlvo(cents(100000), 100, cents(0), 0)).toBe(1000);
    expect(precoParaAlvo(cents(100001), 100, cents(0), 0)).toBe(1001); // sempre para cima
  });

  it("inclui custo por sessão e taxas", () => {
    // (10.000 + 100 × 20) / (100 × 0,9) = 133,333… → 133,34
    expect(precoParaAlvo(cents(1000000), 100, cents(2000), 1000)).toBe(13334);
  });

  it("recusa agenda vazia e deduções de 100%", () => {
    expect(() => precoParaAlvo(cents(1), 0, cents(0), 0)).toThrow(RangeError);
    expect(() => precoParaAlvo(cents(1), 10, cents(0), 10000)).toThrow(RangeError);
  });

  it("o preço sugerido sempre alcança a meta, e um centavo a menos não (propriedade)", () => {
    let seed = 42;
    const rand = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % (max + 1);
    };
    for (let i = 0; i < 2000; i++) {
      const e = {
        impostoBp: rand(2000),
        taxasBp: rand(1500),
        custoPorSessao: cents(rand(5000)),
      };
      const fixos = cents(rand(1_000_000));
      const meta = cents(rand(3_000_000));
      const n = 1 + rand(300);
      const alvo = cents(fixos + meta);
      const p = precoParaAlvo(alvo, n, e.custoPorSessao, e.impostoBp + e.taxasBp);
      expect(rendaMensal(p, n, e, fixos)).toBeGreaterThanOrEqual(meta);
      if (p > 0) {
        // Com 1 centavo a menos, a renda exata (sem arredondar imposto) fica abaixo da meta.
        const exato = (p - 1) * n * (10000 - e.impostoBp - e.taxasBp) - (e.custoPorSessao * n + alvo) * 10000;
        expect(exato).toBeLessThan(0);
      }
    }
  });
});

describe("composição de uma sessão", () => {
  it("soma exatamente o preço", () => {
    const { composicao: c } = ok({ ...base, taxasBp: 290, custoPorSessao: cents(1500) });
    expect(c.imposto + c.taxas + c.custoPorSessao + c.custosFixos + c.renda).toBe(c.preco);
    expect(c.custoPorSessao).toBe(1500);
  });

  it("renda por sessão × sessões ≈ meta", () => {
    const r = ok(base);
    expect(r.composicao.custosFixos).toBe(1250); // 1.600 / 128
    expect(r.composicao.renda * r.capacidade.sessoesRealizadasMes).toBeGreaterThanOrEqual(800000 - 128);
  });
});

describe("comparação com o preço atual", () => {
  it("preço abaixo do mínimo não cabe na agenda", () => {
    const r = ok({ ...base, precoAtual: cents(6000) });
    // margem por sessão: 60 × 0,94 = 56,40 → 9.600 / 56,40 = 170,2 → 171
    expect(r.precoAtual?.sessoesParaMeta).toBe(171);
    expect(r.precoAtual?.cabeNaAgenda).toBe(false);
    expect(r.precoAtual?.sessoesEquilibrio).toBe(29); // 1.600 / 56,40 = 28,4
    // 128 × 60 = 7.680 − 460,80 imposto − 1.600 = 5.619,20
    expect(r.precoAtual?.rendaNaOcupacao).toBe(561920);
  });

  it("preço acima do mínimo cabe", () => {
    const r = ok({ ...base, precoAtual: cents(15000) });
    expect(r.precoAtual?.cabeNaAgenda).toBe(true);
    expect(r.precoAtual?.sessoesParaMeta).toBe(69); // 9.600 / 141 = 68,09
  });

  it("preço que não paga o custo da sessão é impossível", () => {
    const r = ok({ ...base, custoPorSessao: cents(5000), precoAtual: cents(5000) });
    expect(r.precoAtual?.sessoesParaMeta).toBeNull();
    expect(r.precoAtual?.sessoesEquilibrio).toBeNull();
    expect(r.precoAtual?.cabeNaAgenda).toBe(false);
  });

  it("sem preço atual não compara", () => {
    expect(ok(base).precoAtual).toBeUndefined();
    expect(ok({ ...base, precoAtual: cents(0) }).precoAtual).toBeUndefined();
  });

  it("alvo zero precisa de zero sessões mesmo sem margem", () => {
    expect(sessoesParaAlvo(cents(0), cents(100), cents(200), 0)).toBe(0);
  });
});

describe("casos de borda", () => {
  it("ocupação muito baixa que zera as sessões avisa em vez de dividir por zero", () => {
    const r = simular({ ...base, diasPorSemana: 1, minutosPorDia: 50, semanasPorAno: 12, ocupacaoBp: 100 });
    expect(r).toEqual({ ok: false, erro: { tipo: "agenda-vazia" } });
  });

  it("sem custos nem meta o preço é zero", () => {
    const r = ok({ ...base, custosFixos: [], metaRendaMensal: cents(0) });
    expect(r.precoMinimo).toBe(0);
  });

  it("soma custos", () => {
    expect(somarCustos([])).toBe(0);
    expect(somarCustos(base.custosFixos)).toBe(160000);
  });
});

describe("validação da entrada", () => {
  it("aceita o cenário de referência", () => {
    expect(entradaSimuladorSchema.safeParse(base).success).toBe(true);
  });

  it.each([
    ["deduções de 100%", { impostoBp: 6000, taxasBp: 4000 }, "taxasBp"],
    ["sessão maior que o dia", { minutosPorDia: 40 }, "duracaoSessaoMin"],
    ["8 dias", { diasPorSemana: 8 }, "diasPorSemana"],
    ["ocupação zero", { ocupacaoBp: 0 }, "ocupacaoBp"],
    ["centavos fracionados", { metaRendaMensal: 10.5 }, "metaRendaMensal"],
    ["valor negativo", { custoPorSessao: -1 }, "custoPorSessao"],
  ])("recusa %s", (_, patch, campo) => {
    const r = entradaSimuladorSchema.safeParse({ ...base, ...patch });
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path[0] === campo)).toBe(true);
  });
});

describe("sublocação abate os custos", () => {
  it("com sublocação, o preço mínimo cai como se os custos fossem menores", () => {
    const custosTotais = ok(base).custosFixosMes;
    const comSublocacao = ok({ ...base, outrasEntradasMensais: cents(80000) });
    const custosMenores = ok({
      ...base,
      custosFixos: [{ rotulo: "Custos", valorMensal: cents(custosTotais - 80000), origem: manual }],
    });
    expect(comSublocacao.custosFixosMes).toBe(custosTotais);
    expect(comSublocacao.custosACobrir).toBe(custosTotais - 80000);
    expect(comSublocacao.precoMinimo).toBe(custosMenores.precoMinimo);
    expect(comSublocacao.precoEquilibrio).toBe(custosMenores.precoEquilibrio);
  });

  it("sublocação maior que os custos zera o equilíbrio e ajuda na meta", () => {
    const r = ok({
      ...base,
      outrasEntradasMensais: cents(base.custosFixos.reduce((t, c) => t + c.valorMensal, 0) + 100000),
    });
    expect(r.custosACobrir).toBe(0);
    expect(r.precoEquilibrio).toBe(0);
    expect(r.precoMinimo).toBeLessThan(ok(base).precoMinimo);
  });
});

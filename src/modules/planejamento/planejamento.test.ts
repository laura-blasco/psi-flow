import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";
import { limitesDoMes } from "@/modules/financeiro/mes";

import { camposIniciais, lerCampos, servicoInicial, type CamposPlanejamento, type ServicoParaPlanejar } from "./campos";
import { mesDeQuitacao, mesesParaPagar, planejar, type EntradaPlanejamento } from "./planejamento";
import {
  semSublocacao,
  servicosComMedias,
  servicosParaPlanejar,
  type AtendimentoDoServico,
  type ServicoDoCadastro,
} from "./servicos";

/** Maria compra testes de R$ 4.500 para a avaliação, que vende 4 vezes por mês a R$ 2.000. */
const base: EntradaPlanejamento = {
  valorTotal: cents(450000),
  parcelas: 1,
  custoPorAplicacao: cents(0),
  custoMensal: cents(0),
  precoUnidade: cents(200000),
  volumeMensal: 4,
  deducoesBp: 1000, // 10%
  sobraMensal: cents(100000),
  prazoMeses: 6,
};

describe("meses para pagar", () => {
  it("arredonda para cima: 4.500 com 1.000 por mês leva 5 meses", () => {
    expect(mesesParaPagar(cents(450000), cents(100000))).toBe(5);
  });
  it("sem sobra não paga nunca", () => {
    expect(mesesParaPagar(cents(450000), cents(0))).toBeNull();
    expect(mesesParaPagar(cents(450000), cents(-5000))).toBeNull();
  });
});

describe("planejar", () => {
  it("só com a sobra: 5 meses", () => {
    const r = planejar(base);
    expect(r.comSobra.meses).toBe(5);
    expect(r.comSobra.ganhoMensal).toBe(100000);
    expect(r.alvoMensal).toBe(75000); // 4.500 / 6
  });

  it("reajuste para pagar em 6 meses: 750 por mês ÷ 4 vendas ÷ 90% = 208,34", () => {
    const r = planejar(base);
    expect(r.reajuste.aumento).toBe(20834);
    expect(r.reajuste.novoPreco).toBe(220834);
    expect(r.reajuste.aumentoBp).toBe(1042); // 10,42%
    // Confere: o aumento líquido no volume cobre o alvo.
    expect(Math.floor((20834 * 4 * 9000) / 10000)).toBeGreaterThanOrEqual(75000);
  });

  it("atendimentos a mais: cada venda deixa 1.800, então 1 a mais por mês paga 750", () => {
    const r = planejar(base);
    expect(r.extras.porMes).toBe(1);
    expect(r.extras.totalPorMes).toBe(5);
  });

  it("gastos que vêm junto entram em todos os caminhos", () => {
    const r = planejar({ ...base, custoPorAplicacao: cents(5000), custoMensal: cents(10000) });
    expect(r.custoExtraMensal).toBe(30000); // 100 + 4 × 50
    expect(r.alvoMensal).toBe(105000);
    expect(r.comSobra.ganhoMensal).toBe(70000);
    expect(r.comSobra.meses).toBe(7); // 4.500 / 700
    // Cada venda extra: 2.000 × 90% − 50 = 1.750 → 105.000 / 175.000 → 1.
    expect(r.extras.porMes).toBe(1);
  });

  it("sem volume do serviço, reajuste não tem como pagar", () => {
    const r = planejar({ ...base, volumeMensal: 0 });
    expect(r.reajuste.aumento).toBeNull();
    expect(r.extras.totalPorMes).toBe(r.extras.porMes);
  });

  it("sobra negativa: não paga só com o caixa", () => {
    const r = planejar({ ...base, sobraMensal: cents(-20000) });
    expect(r.comSobra.meses).toBeNull();
  });

  it("parcela maior que a sobra é sinalizada", () => {
    const r = planejar({ ...base, parcelas: 3 });
    expect(r.parcela).toBe(150000);
    expect(r.comSobra.parcelaCabe).toBe(false);
    expect(planejar({ ...base, parcelas: 10 }).comSobra.parcelaCabe).toBe(true);
  });

  it("preço novo: +200 em 4 vendas com 10% de dedução rende 720 e paga em 7 meses", () => {
    const r = planejar({ ...base, novoPreco: cents(220000) });
    expect(r.comNovoPreco).toMatchObject({ aumento: 20000, ganhoMensal: 72000, meses: 7 });
  });

  it("preço novo igual ou menor que o atual é ignorado", () => {
    expect(planejar({ ...base, novoPreco: cents(200000) }).comNovoPreco).toBeUndefined();
  });

  it("dedução alta demais: atender mais não fecha a conta", () => {
    const r = planejar({ ...base, deducoesBp: 9000, custoPorAplicacao: cents(20000) });
    expect(r.extras.porMes).toBeNull();
  });
});

describe("mês de quitação", () => {
  it("conta o mês atual como o primeiro e vira o ano", () => {
    expect(mesDeQuitacao({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2026, mes: 12 });
    expect(mesDeQuitacao({ ano: 2026, mes: 12 }, 5)).toEqual({ ano: 2027, mes: 4 });
  });
});

const servicos: ServicoParaPlanejar[] = [
  {
    id: "a",
    nome: "Individual",
    unidade: "atendimento",
    precoUnidade: 22000,
    volumeDoMes: 12,
    volumeNoPeriodo: 36,
    mesesNoPeriodo: 3,
    taxaMediaBp: 0,
  },
  {
    id: "b",
    nome: "Avaliação",
    unidade: "pacote",
    precoUnidade: 250000,
    volumeDoMes: 2,
    volumeNoPeriodo: 6,
    mesesNoPeriodo: 3,
    taxaMediaBp: 0,
  },
];

describe("campos", () => {
  const campos = (extra: Partial<CamposPlanejamento> = {}): CamposPlanejamento => ({
    ...camposIniciais(servicos, cents(150000)),
    valor: "4.500,00",
    ...extra,
  });

  it("começa com o serviço mais feito no mês e a sobra do Financeiro", () => {
    const c = camposIniciais(servicos, cents(150000));
    expect(c.servicoId).toBe("a");
    expect(c.preco).toBe("220,00");
    expect(c.volume).toBe("12");
    expect(c.sobra).toBe("1.500,00");
    expect(servicoInicial([])).toBeUndefined();
  });

  it("lê os textos e soma imposto com taxa", () => {
    const r = lerCampos(campos({ imposto: "6", taxa: "2,5" }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.entrada.valorTotal).toBe(450000);
      expect(r.entrada.deducoesBp).toBe(850);
      expect(r.entrada.sobraMensal).toBe(150000);
    }
  });

  it("aceita sobra negativa", () => {
    const r = lerCampos(campos({ sobra: "-300,00" }));
    expect(r.ok && r.entrada.sobraMensal).toBe(-30000);
  });

  it("aponta o campo com erro", () => {
    const r = lerCampos(campos({ valor: "abc", prazo: "0" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros.valor).toBeDefined();
    const r2 = lerCampos(campos({ prazo: "0" }));
    expect(!r2.ok && r2.erros.prazo).toBe("Pelo menos 1 mês.");
  });

  it("valor zero pede o custo", () => {
    const r = lerCampos(campos({ valor: "0" }));
    expect(!r.ok && r.erros.valor).toBe("Informe quanto custa.");
  });

  it("imposto e taxa que somam 100% são recusados", () => {
    const r = lerCampos(campos({ imposto: "60", taxa: "40" }));
    expect(!r.ok && r.erros.taxa).toBeDefined();
  });
});

describe("serviços para planejar", () => {
  const tz = "America/Sao_Paulo";
  const meses = [
    { ano: 2026, mes: 10 },
    { ano: 2026, mes: 11 },
    { ano: 2026, mes: 12 },
  ].map((m) => limitesDoMes(m, tz));
  const cadastro: ServicoDoCadastro[] = [
    { id: "s1", name: "Individual", kind: "session", pricing: "per_session", price_cents: 22000, duration_minutes: 50 },
    { id: "s2", name: "Supervisão", kind: "session", pricing: "per_hour", price_cents: 18000, duration_minutes: 90 },
    { id: "s3", name: "Avaliação", kind: "session", pricing: "package", price_cents: 250000, duration_minutes: 60 },
    { id: "s4", name: "Sala", kind: "room_rental", pricing: "per_hour", price_cents: 5000, duration_minutes: 60 },
  ];
  const at = (
    service_id: string | null,
    status: AtendimentoDoServico["status"],
    extra: Partial<AtendimentoDoServico> = {},
  ) => ({
    starts_at: "2026-12-10T13:00:00Z",
    service_id,
    status,
    package_id: null,
    price_cents: 22000,
    fee_cents: 0,
    ...extra,
  });

  it("ignora cancelados, faltas e sessões de pacote, tira a taxa média e deixa a sublocação fora", () => {
    const lista = servicosParaPlanejar(
      cadastro,
      [
        at("s1", "done"),
        at("s1", "scheduled", { fee_cents: 2200 }),
        at("s1", "cancelled"),
        at("s1", "no_show"),
        at("s3", "done", { package_id: "p1", price_cents: 0 }),
        at(null, "done"),
      ],
      [
        { sold_at: "2026-12-01T13:00:00Z", service_id: "s3", cancelled_at: null, price_cents: 250000, fee_cents: 0 },
        {
          sold_at: "2026-12-01T13:00:00Z",
          service_id: "s3",
          cancelled_at: "2026-12-02T10:00:00Z",
          price_cents: 250000,
          fee_cents: 0,
        },
      ],
      meses,
    );
    expect(lista.map((s) => s.id)).toEqual(["s1", "s2", "s3"]);
    expect(lista[0]).toMatchObject({ volumeDoMes: 2, taxaMediaBp: 500, unidade: "atendimento", mesesNoPeriodo: 1 });
    expect(lista[1]).toMatchObject({ precoUnidade: 27000, volumeDoMes: 0 }); // 180/h × 1h30
    expect(lista[2]).toMatchObject({ unidade: "pacote", volumeDoMes: 1, precoUnidade: 250000 });
  });

  it("faz a média só desde o primeiro mês com movimento, e quem vendeu algum fica com pelo menos 1", () => {
    const lista = servicosParaPlanejar(
      cadastro,
      [at("s1", "done", { starts_at: "2026-11-05T13:00:00Z" }), at("s1", "done"), at("s1", "done"), at("s1", "done")],
      [{ sold_at: "2026-11-20T13:00:00Z", service_id: "s3", cancelled_at: null, price_cents: 250000, fee_cents: 0 }],
      meses,
    );
    expect(lista[0]).toMatchObject({ volumeNoPeriodo: 4, mesesNoPeriodo: 2, volumeDoMes: 2 });
    expect(lista[2]).toMatchObject({ volumeNoPeriodo: 1, volumeDoMes: 1 });
  });

  it("para o simulador: inclui a sublocação, com tipo, duração e encontros do pacote", () => {
    const lista = servicosComMedias(
      cadastro.map((s) => (s.id === "s3" ? { ...s, package_sessions: 6 } : s)),
      [at("s4", "done", { price_cents: 5000 })],
      [],
      meses,
    );
    expect(lista.map((s) => s.id)).toEqual(["s1", "s2", "s3", "s4"]);
    expect(lista[2]).toMatchObject({ tipo: "session", encontrosPorUnidade: 6, duracaoMin: 60 });
    expect(lista[3]).toMatchObject({ tipo: "room_rental", volumeDoMes: 1, encontrosPorUnidade: 1 });
    // O planejador continua sem a sublocação e sem os campos extras.
    expect(semSublocacao(lista).map((s) => s.id)).toEqual(["s1", "s2", "s3"]);
    expect(semSublocacao(lista)[0]).not.toHaveProperty("tipo");
  });
});

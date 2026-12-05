import "server-only";

import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { zonedToInstant } from "@/modules/agenda/time";
import { rotuloDaCategoria } from "@/modules/financeiro/lancamentos";

import { tipoDeConta, type TipoDeConta } from "./labels";
import { montarMovimentos } from "./movimentos";
import type { Movimento } from "./saldos";
import type { OpcoesDePagamento } from "./sugestao";

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export type Conta = {
  id: string;
  name: string;
  kind: TipoDeConta;
  bank: string | null;
  opening_balance_cents: number;
  opening_on: string;
  is_default: boolean;
  archived_at: string | null;
};

/** Todas as contas do espaço (a RLS garante o espaço), ativas primeiro e a padrão no topo. */
export async function carregarContas(supabase: Supabase): Promise<Conta[]> {
  const { data, error } = await supabase
    .from("accounts")
    .select("id, name, kind, bank, opening_balance_cents, opening_on, is_default, archived_at")
    .order("is_default", { ascending: false })
    .order("name");
  if (error) throw new Error("Não foi possível carregar as contas.");
  return data.map((c) => ({ ...c, kind: tipoDeConta(c.kind) }));
}

/**
 * Movimentos (atendimentos e pacotes pagos, lançamentos avulsos) desde `desdeDia`, de
 * todas as contas e sem conta. Só dinheiro, datas e conta: nada de paciente.
 */
export async function carregarMovimentos(supabase: Supabase, timeZone: string, desdeDia: string): Promise<Movimento[]> {
  const desde = zonedToInstant(desdeDia, "00:00", timeZone).toISOString();
  const [atendimentos, pacotes, lancamentos] = await Promise.all([
    supabase
      .from("appointments")
      .select("id, paid_at, price_cents, fee_cents, net_cents, account_id, reconciled_at")
      .gte("paid_at", desde)
      .limit(10000),
    supabase
      .from("packages")
      .select("id, paid_at, price_cents, fee_cents, net_cents, account_id, reconciled_at")
      .gte("paid_at", desde)
      .limit(5000),
    supabase
      .from("cash_entries")
      .select("id, direction, amount_cents, occurred_on, account_id, reconciled_at")
      .gte("occurred_on", desdeDia)
      .limit(5000),
  ]);
  if (atendimentos.error || pacotes.error || lancamentos.error) {
    throw new Error("Não foi possível carregar os movimentos das contas.");
  }
  const pago = <T extends { paid_at: string | null; net_cents: number | null; price_cents: number; fee_cents: number }>(
    r: T,
  ) => ({ ...r, paid_at: r.paid_at ?? desde, net_cents: r.net_cents ?? r.price_cents - r.fee_cents });
  return montarMovimentos(
    {
      atendimentos: atendimentos.data.filter((a) => a.paid_at).map(pago),
      pacotes: pacotes.data.filter((p) => p.paid_at).map(pago),
      lancamentos: lancamentos.data.map((l) => ({ ...l, direction: l.direction === "out" ? "out" : "in" })),
    },
    timeZone,
  );
}

export type Descricao = { titulo: string; detalhe: string; href?: string };

/**
 * Títulos para mostrar no extrato (quem pagou, serviço, categoria). Só para os movimentos
 * da tela: a lista de ids vem do extrato do mês.
 */
export async function descreverMovimentos(
  supabase: Supabase,
  movimentos: readonly Movimento[],
): Promise<Map<string, Descricao>> {
  const ids = (o: Movimento["origem"]) => movimentos.filter((m) => m.origem === o).map((m) => m.id);
  const [aIds, pIds, lIds] = [ids("atendimento"), ids("pacote"), ids("avulso")];
  const vazio = { data: [], error: null };
  const [atendimentos, pacotes, lancamentos] = await Promise.all([
    aIds.length
      ? supabase
          .from("appointments")
          .select("id, title, patient:patients(full_name), service:services(name), channel:channels(name)")
          .in("id", aIds)
      : vazio,
    pIds.length
      ? supabase.from("packages").select("id, name, title, patient:patients(full_name)").in("id", pIds)
      : vazio,
    lIds.length ? supabase.from("cash_entries").select("id, direction, category, description").in("id", lIds) : vazio,
  ]);

  const out = new Map<string, Descricao>();
  for (const a of atendimentos.data ?? []) {
    out.set(a.id, {
      titulo: a.patient?.full_name ?? a.title ?? "Atendimento",
      detalhe: ["Atendimento", a.service?.name, a.channel?.name].filter(Boolean).join(" · "),
      href: `/agenda/${a.id}`,
    });
  }
  for (const p of pacotes.data ?? []) {
    out.set(p.id, {
      titulo: p.patient?.full_name ?? p.title ?? "Pacote",
      detalhe: `Pacote · ${p.name}`,
      href: "/financeiro/pacotes",
    });
  }
  for (const l of lancamentos.data ?? []) {
    const direcao = l.direction === "out" ? "out" : "in";
    const categoria = rotuloDaCategoria(direcao, l.category);
    out.set(l.id, {
      titulo: l.description ?? categoria ?? (direcao === "in" ? "Entrada avulsa" : "Saída avulsa"),
      detalhe: [direcao === "in" ? "Entrada avulsa" : "Saída avulsa", l.description ? categoria : null]
        .filter(Boolean)
        .join(" · "),
      href: "/financeiro/lancamentos",
    });
  }
  return out;
}

/** Contas ativas e a conta de cada canal, para a escolha ao marcar como pago. */
export async function carregarOpcoesDePagamento(supabase: Supabase): Promise<OpcoesDePagamento> {
  const [contas, canais] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, name, is_default")
      .is("archived_at", null)
      .order("is_default", { ascending: false })
      .order("name"),
    supabase.from("channels").select("id, account_id").not("account_id", "is", null),
  ]);
  const ativas = contas.data ?? [];
  const contaDoCanal: Record<string, string> = {};
  for (const c of canais.data ?? []) {
    if (c.account_id && ativas.some((a) => a.id === c.account_id)) contaDoCanal[c.id] = c.account_id;
  }
  return { contas: ativas, contaDoCanal };
}

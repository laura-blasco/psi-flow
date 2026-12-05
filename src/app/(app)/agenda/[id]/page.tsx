import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, centsToInput, formatBRL } from "@/lib/format/money";
import { deleteAppointment } from "@/modules/agenda/actions";
import { AppointmentForm } from "@/modules/agenda/appointment-form";
import { loadDayCounts, loadDaySchedule, loadFormOptions } from "@/modules/agenda/queries";
import { STATUS_LABEL } from "@/modules/agenda/status";
import { CancelSeries } from "@/modules/agenda/cancel-series";
import { INTERVAL_LABEL } from "@/modules/agenda/recorrencia";
import { RepeatButton } from "@/modules/agenda/repeat-button";
import { StatusButtons } from "@/modules/agenda/status-buttons";
import { carregarOpcoesDePagamento } from "@/modules/contas/dados";
import { MoverForm } from "@/modules/contas/mover-form";
import { formatDayLabel, instantToZoned, isLocalDate, minutesBetween, todayIn } from "@/modules/agenda/time";
import { Card } from "@/ui/card";
import { ActionForm, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";

// O título da aba não leva o nome da paciente.
export const metadata: Metadata = { title: "Atendimento" };

export default async function AtendimentoPage({ params, searchParams }: PageProps<"/agenda/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();

  const ctx = await requireWorkspace();
  const { supabase, workspace } = ctx;
  const tz = workspace.timezone;

  const [{ data: appt }, options, pagamento] = await Promise.all([
    supabase
      .from("appointments")
      .select(
        "id, series_id, series:appointment_series(interval_weeks), kind, package_id, package:packages(id, name, sessions_total, paid_at), patient_id, title, service_id, office_id, channel_id, modality, starts_at, ends_at, status, price_cents, fee_cents, net_cents, expected_payment_on, paid_at, account_id, notes, patient:patients(full_name)",
      )
      .eq("id", id)
      .maybeSingle(),
    loadFormOptions(ctx),
    carregarOpcoesDePagamento(supabase),
  ]);
  if (!appt) notFound();
  const contas = pagamento.contas;
  const apptDay = instantToZoned(appt.starts_at, tz).date;
  const [dayCounts, daySchedule] = await Promise.all([
    loadDayCounts(ctx, apptDay),
    loadDaySchedule(ctx, apptDay).catch(() => undefined),
  ]);

  // Quantos atendimentos agendados da mesma série vêm depois deste.
  const { count: followingCount } = appt.series_id
    ? await supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("series_id", appt.series_id)
        .eq("status", "scheduled")
        .gt("starts_at", appt.starts_at)
    : { count: 0 };
  const series =
    appt.series_id && appt.series
      ? { intervalWeeks: appt.series.interval_weeks, followingCount: followingCount ?? 0 }
      : undefined;

  const start = instantToZoned(appt.starts_at, tz);
  const back = typeof query.dia === "string" && isLocalDate(query.dia) ? query.dia : start.date;

  // Cadastros arquivados continuam aparecendo no atendimento que já os usa.
  const ensure = <T extends { id: string }>(list: T[], id: string | null, fallback: (id: string) => T) =>
    id && !list.some((x) => x.id === id) ? [...list, fallback(id)] : list;
  const formOptions = {
    ...options,
    patients: ensure(options.patients, appt.patient_id, (pid) => ({
      id: pid,
      name: appt.patient?.full_name ?? "Paciente arquivada",
    })),
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title={appt.patient?.full_name ?? appt.title ?? "Atendimento"}
        eyebrow={`${formatDayLabel(start.date)} · ${start.time} · ${STATUS_LABEL[appt.status]}`}
        back={{ href: `/agenda?dia=${back}`, label: "Agenda" }}
      />

      <Card className="space-y-4">
        <StatusButtons
          id={appt.id}
          status={appt.status}
          paid={Boolean(appt.paid_at)}
          payable={!appt.package_id}
          pagamento={{
            opcoes: pagamento,
            channelId: appt.channel_id,
            accountId: appt.account_id,
            descricao: [appt.patient?.full_name ?? appt.title, formatBRL(cents(appt.net_cents ?? 0))]
              .filter(Boolean)
              .join(" · "),
          }}
        />
        {series ? (
          <p className="text-sm text-ink-muted">
            Atendimento {INTERVAL_LABEL[series.intervalWeeks] ?? "recorrente"}
            {series.followingCount > 0
              ? ` · mais ${series.followingCount} ${series.followingCount === 1 ? "agendado" : "agendados"} depois deste`
              : " · este é o último da série"}
            .
          </p>
        ) : (
          appt.status !== "cancelled" && <RepeatButton id={appt.id} />
        )}
        {appt.package ? (
          <p className="text-sm text-ink-muted">
            Usa um encontro do pacote “{appt.package.name}”. O valor e o pagamento ficam no pacote, em{" "}
            <Link href="/financeiro/pacotes" className="font-semibold text-brand underline">
              Financeiro › Pacotes
            </Link>
            .
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-ink-muted">Valor</dt>
              <dd className="font-semibold">{formatBRL(cents(appt.price_cents))}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Taxa</dt>
              <dd className="font-semibold">{formatBRL(cents(appt.fee_cents))}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Líquido</dt>
              <dd className="font-semibold">{formatBRL(cents(appt.net_cents ?? 0))}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">{appt.paid_at ? "Recebido em" : "Previsto para"}</dt>
              <dd className="font-semibold">
                {appt.paid_at
                  ? formatDayLabel(instantToZoned(appt.paid_at, tz).date)
                  : appt.expected_payment_on
                    ? formatDayLabel(appt.expected_payment_on)
                    : "—"}
              </dd>
            </div>
          </dl>
        )}
        {appt.paid_at && !appt.package_id && contas.length > 0 && (
          <div className="space-y-1 rounded-lg bg-surface-sunken px-4 py-3">
            <p className="text-xs text-ink-muted">Em qual conta o pagamento caiu</p>
            <MoverForm origem="atendimento" id={appt.id} contaAtual={appt.account_id} contas={contas} />
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-bold">Editar ou remarcar</h2>
        <AppointmentForm
          options={formOptions}
          today={todayIn(tz)}
          dayCounts={dayCounts}
          daySchedule={daySchedule}
          initial={{
            id: appt.id,
            patientId: appt.patient_id ?? "",
            title: appt.title ?? "",
            serviceId: appt.service_id ?? "",
            officeId: appt.office_id ?? "",
            channelId: appt.channel_id ?? "",
            modality: appt.modality,
            date: start.date,
            time: start.time,
            durationMinutes: String(minutesBetween(appt.starts_at, appt.ends_at)),
            // Com pacote, o campo de valor é o do pacote (vazio = não muda).
            price: appt.package_id ? "" : centsToInput(appt.price_cents),
            notes: appt.notes ?? "",
            kind: appt.kind,
            packageId: appt.package_id ?? undefined,
            series,
          }}
        />
      </Card>

      {series && (appt.status === "scheduled" || series.followingCount > 0) && (
        <CancelSeries id={appt.id} total={series.followingCount + (appt.status === "scheduled" ? 1 : 0)} />
      )}

      {appt.status === "cancelled" && (
        <ActionForm action={deleteAppointment}>
          <input type="hidden" name="id" value={appt.id} />
          <input type="hidden" name="dia" value={back} />
          <SubmitButton variant="ghost" pendingText="Apagando…" className="text-danger">
            Apagar atendimento cancelado de vez
          </SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { AppointmentForm } from "@/modules/agenda/appointment-form";
import { loadFormOptions } from "@/modules/agenda/queries";
import { instantToZoned, isLocalDate, suggestStartTime, todayIn, zonedToInstant, addDays } from "@/modules/agenda/time";
import { Card } from "@/ui/card";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Nova consulta" };

export default async function NovaConsultaPage({ searchParams }: PageProps<"/agenda/nova">) {
  const params = await searchParams;
  const ctx = await requireWorkspace();
  const { supabase, workspace } = ctx;
  const tz = workspace.timezone;

  const today = todayIn(tz);
  const day = typeof params.dia === "string" && isLocalDate(params.dia) ? params.dia : today;
  const patientParam = typeof params.paciente === "string" ? params.paciente : "";

  const [options, { data: dayRows }] = await Promise.all([
    loadFormOptions(ctx),
    supabase
      .from("appointments")
      .select("ends_at")
      .neq("status", "cancelled")
      .gte("starts_at", zonedToInstant(day, "00:00", tz).toISOString())
      .lt("starts_at", zonedToInstant(addDays(day, 1), "00:00", tz).toISOString()),
  ]);

  const time = suggestStartTime(
    (dayRows ?? []).map((r) => instantToZoned(r.ends_at, tz).time),
    { isToday: day === today, nowTime: instantToZoned(new Date(), tz).time },
  );

  const patientId = options.patients.some((p) => p.id === patientParam) ? patientParam : "";
  const last = (patientId && options.lastByPatient[patientId]) || options.lastAny;
  const pick = <T extends { id: string }>(list: T[], id: string | null | undefined) =>
    id && list.some((x) => x.id === id) ? id : list.length === 1 ? list[0]!.id : "";

  // Sem paciente escolhida, não chuta o serviço (consulta avulsa costuma ser outra coisa).
  const serviceId = patientId ? pick(options.services, last?.serviceId) : "";
  // Consultório: o último usado; senão a sala presencial de costume; senão o virtual.
  const officeId =
    pick(options.offices, last?.officeId) ||
    options.defaultInPersonOfficeId ||
    (options.offices.find((o) => o.virtual)?.id ?? "");
  const channelId = pick(options.channels, last?.channelId);
  const office = options.offices.find((o) => o.id === officeId);

  return (
    <div className="space-y-6">
      <PageHeader title="Nova consulta" back={{ href: `/agenda?dia=${day}`, label: "Agenda" }} />

      {options.services.length === 0 && (
        <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-strong">
          Dica: cadastre seus serviços em{" "}
          <Link href="/ajustes/servicos" className="font-semibold underline">
            Ajustes › Serviços
          </Link>{" "}
          para o valor e a duração virem preenchidos.
        </p>
      )}

      <Card>
        <AppointmentForm
          options={options}
          initial={{
            patientId,
            title: "",
            serviceId,
            officeId,
            channelId,
            modality: office?.virtual ? "online" : "in_person",
            date: day,
            time,
            durationMinutes: "",
            price: "",
            notes: "",
          }}
        />
      </Card>
    </div>
  );
}

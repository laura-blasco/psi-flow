"use client";

import { Building2, MonitorSmartphone, Repeat } from "lucide-react";
import { useState, useTransition } from "react";

import { centsToInput, formatBRL, parseBRL, cents } from "@/lib/format/money";
import { ActionForm, FormField, FormSelect, FormTextArea, SubmitButton, useFormCtx } from "@/ui/form/action-form";
import { cn } from "@/ui/cn";
import { Segmented } from "@/ui/segmented";

import { fetchDaySchedule, saveAppointment } from "./actions";
import { DatePickerCalendar } from "./date-picker";
import { DaySlots } from "./day-slots";
import type { DaySchedule } from "./horarios-do-dia";
import { appointmentNet } from "./money";
import { findSamePatient } from "./paciente-rapida";
import { parseSessions, suggestedRepeatCount } from "./pacote-marcacao";
import { INTERVAL_LABEL, MAX_OCCURRENCES, describeRecurrence, recurrenceDates, summarizeDates } from "./recorrencia";
import { NEW_PATIENT } from "./schemas";
import type { AppointmentModality } from "./status";
import { isLocalDate, isLocalTime, type LocalDate } from "./time";
import {
  describeService,
  describeUsage,
  hourlyPrice,
  type ServiceKind,
  type ServicePricing,
} from "@/modules/servicos/cobranca";

/** Pacote contratado (não cancelado) com o uso atual. */
export type PackageOption = {
  id: string;
  name: string;
  patientId: string | null;
  title: string | null;
  serviceId: string | null;
  kind: ServiceKind;
  total: number;
  used: number;
  /** Valor fechado do pacote (centavos). */
  priceCents: number;
};

export type FormOptions = {
  patients: { id: string; name: string }[];
  services: {
    id: string;
    name: string;
    priceCents: number;
    durationMinutes: number;
    kind: ServiceKind;
    pricing: ServicePricing;
    packageSessions: number | null;
    officeId: string | null;
  }[];
  /** Pacotes não cancelados (com ou sem encontros sobrando). */
  packages: PackageOption[];
  offices: { id: string; name: string; virtual: boolean }[];
  channels: { id: string; name: string; feeBps: number; feeFixedCents: number; payoutDays: number }[];
  /** Consultório presencial sugerido ao trocar para "Presencial" (último usado ou a única sala). */
  defaultInPersonOfficeId: string | null;
  /** Serviço/consultório/canal do último atendimento de cada paciente: marcar de novo é um toque. */
  lastByPatient: Record<string, { serviceId: string | null; officeId: string | null; channelId: string | null }>;
};

export type FormInitial = {
  id?: string;
  patientId: string;
  title: string;
  serviceId: string;
  officeId: string;
  channelId: string;
  modality: AppointmentModality;
  date: string;
  time: string;
  durationMinutes: string;
  price: string;
  notes: string;
  /** Pacote que este atendimento usa (edição). */
  packageId?: string;
  /** Sublocação de sala (edição ou cópia). */
  kind?: ServiceKind;
  /** Atendimento de uma série: intervalo e quantos agendados vêm depois deste. */
  series?: { intervalWeeks: number; followingCount: number };
};

/**
 * Marcação rápida: escolher a paciente já preenche serviço, consultório e canal
 * do último atendimento dela; o serviço preenche valor e duração (e, se for
 * pacote, encontros e repetição); consultório virtual vira "online". O
 * cadastro só pré-preenche: valor, duração e encontros podem mudar aqui.
 * O caminho mais curto é: paciente → Marcar.
 */
export function AppointmentForm({
  options,
  initial,
  today,
  dayCounts,
  daySchedule,
}: {
  options: FormOptions;
  initial: FormInitial;
  today: string;
  /** Atendimentos por dia, para o calendário (só os meses próximos). */
  dayCounts?: Record<string, number>;
  /** Horários do dia inicial (os outros dias carregam ao escolher). */
  daySchedule?: DaySchedule;
}) {
  return (
    <ActionForm action={saveAppointment} className="space-y-5">
      <Fields options={options} initial={initial} today={today} dayCounts={dayCounts} daySchedule={daySchedule} />
    </ActionForm>
  );
}

type RepeatValue = "" | "1" | "2";

function Fields({
  options,
  initial,
  today,
  dayCounts,
  daySchedule,
}: {
  options: FormOptions;
  initial: FormInitial;
  today: string;
  dayCounts?: Record<string, number>;
  daySchedule?: DaySchedule;
}) {
  const { state } = useFormCtx();
  // Ao abrir já com um serviço de pacote (paciente de costume), pré-preenche igual à troca de serviço.
  const start = startingPackage(options, initial);
  const [patientId, setPatientId] = useState(initial.patientId);
  const [serviceId, setServiceId] = useState(initial.serviceId);
  const [officeId, setOfficeId] = useState(initial.officeId);
  const [channelId, setChannelId] = useState(initial.channelId);
  const [modality, setModality] = useState<AppointmentModality>(initial.modality);
  const [price, setPrice] = useState(initial.price);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [repeat, setRepeat] = useState<RepeatValue>(start.repeatCount ? "1" : "");
  const [endKind, setEndKind] = useState<"count" | "until">("count");
  const [count, setCount] = useState(start.repeatCount ? String(start.repeatCount) : "10");
  const [until, setUntil] = useState("");
  // A repetição veio do pacote (e acompanha os encontros) até a pessoa mexer nela.
  const [repeatFromPackage, setRepeatFromPackage] = useState(Boolean(start.repeatCount));
  const [scope, setScope] = useState<"one" | "following">("one");
  const [kind, setKind] = useState<ServiceKind>(
    initial.kind ?? options.services.find((s) => s.id === initial.serviceId)?.kind ?? "session",
  );
  const [packageId, setPackageId] = useState(start.packageId);
  const [sessions, setSessions] = useState(start.sessions);
  const [duration, setDuration] = useState(initial.durationMinutes);
  // Horários por dia já carregados (o dia inicial vem do servidor).
  const [schedules, setSchedules] = useState<Record<string, DaySchedule | null>>(
    daySchedule ? { [daySchedule.date]: daySchedule } : {},
  );
  const [loadingDay, startLoadingDay] = useTransition();

  /** Troca o dia (calendário ou digitação) e busca os horários dele. */
  function changeDate(value: string) {
    setDate(value);
    if (!isLocalDate(value) || value in schedules) return;
    startLoadingDay(async () => {
      const result = await fetchDaySchedule(value).catch(() => null);
      setSchedules((s) => ({ ...s, [value]: result }));
    });
  }

  const service = options.services.find((s) => s.id === serviceId);
  const isRental = kind === "room_rental";
  const hasRentalServices = options.services.some((s) => s.kind === "room_rental");
  const visibleServices = options.services.filter((s) => s.kind === kind);
  const isPackageService = service?.pricing === "package";
  // Pacotes que servem para este atendimento: mesmo serviço e mesma paciente (ou sem paciente).
  const packageChoices = isPackageService
    ? options.packages.filter(
        (p) =>
          p.serviceId === serviceId &&
          (p.id === initial.packageId || (p.used < p.total && (isRental || !patientId || p.patientId === patientId))),
      )
    : [];
  const chosenPackage = options.packages.find((p) => p.id === packageId);
  const minutes = Number(duration || service?.durationMinutes || 50);
  const suggested =
    service?.pricing === "per_hour" && Number.isInteger(minutes) && minutes > 0
      ? hourlyPrice(service.priceCents, minutes)
      : isPackageService
        ? (chosenPackage?.priceCents ?? service.priceCents)
        : (service?.priceCents ?? null);
  const channel = options.channels.find((c) => c.id === channelId);
  const isEditing = Boolean(initial.id);

  // Encontros: o digitado; senão o do pacote escolhido; senão o do cadastro.
  const defaultSessions = chosenPackage?.total ?? service?.packageSessions ?? null;
  const sessionsValue = sessions ? parseSessions(sessions) : defaultSessions;
  // Encontros já usados por outros atendimentos (este, ao editar, não conta).
  const usedByOthers = chosenPackage
    ? chosenPackage.used - (isEditing && chosenPackage.id === initial.packageId ? 1 : 0)
    : 0;

  /** Pacote define quantos atendimentos marcar: "Repetir" já vem com os que sobram. */
  function syncRepeat(total: number | null, used: number, force = false) {
    if (isEditing || (!force && !repeatFromPackage && repeat !== "")) return;
    const suggestion = total === null ? null : suggestedRepeatCount(total - used);
    if (suggestion) {
      setRepeat((r) => (r === "" ? "1" : r));
      setEndKind("count");
      setCount(String(suggestion));
      setRepeatFromPackage(true);
    } else if (repeatFromPackage || force) {
      setRepeat("");
      setRepeatFromPackage(false);
    }
  }

  function choosePatient(id: string) {
    setPatientId(id);
    const last = options.lastByPatient[id];
    if (!isEditing && service?.pricing === "package" && !last?.serviceId) chooseService(service.id, id);
    if (!last || isEditing) return;
    if (last.serviceId && options.services.some((s) => s.id === last.serviceId)) chooseService(last.serviceId, id);
    if (last.officeId && options.offices.some((o) => o.id === last.officeId)) chooseOffice(last.officeId);
    if (last.channelId && options.channels.some((c) => c.id === last.channelId)) setChannelId(last.channelId);
  }

  /** Online usa o consultório virtual; presencial volta para a sala de costume. */
  function chooseModality(value: AppointmentModality) {
    setModality(value);
    const current = options.offices.find((o) => o.id === officeId);
    if (value === "online" && !current?.virtual) {
      const virtual = options.offices.find((o) => o.virtual);
      if (virtual) setOfficeId(virtual.id);
    }
    if (value === "in_person" && (!current || current.virtual)) {
      setOfficeId(options.defaultInPersonOfficeId ?? "");
    }
  }

  function choosePackage(id: string) {
    setPackageId(id);
    setPrice("");
    const pkg = options.packages.find((p) => p.id === id);
    const total = pkg?.total ?? service?.packageSessions ?? null;
    setSessions(total ? String(total) : "");
    syncRepeat(total, pkg ? pkg.used : 0);
  }

  function chooseService(id: string, forPatient: string = patientId) {
    setServiceId(id);
    setPrice(""); // vazio = valor do serviço (mostrado como sugestão)
    const next = options.services.find((s) => s.id === id);
    if (next?.kind === "room_rental" && next.officeId) chooseOffice(next.officeId);
    if (next?.pricing !== "package") {
      setPackageId("");
      setSessions("");
      if (repeatFromPackage && !isEditing) {
        setRepeat("");
        setRepeatFromPackage(false);
      }
      return;
    }
    // Pacote: usa o da paciente que ainda tem encontros; senão, cria um novo.
    const usable = options.packages.find(
      (p) =>
        p.serviceId === id &&
        p.used < p.total &&
        (next.kind === "room_rental" || (forPatient && p.patientId === forPatient)),
    );
    setPackageId(usable?.id ?? "");
    const total = usable?.total ?? next.packageSessions ?? null;
    setSessions(total ? String(total) : "");
    syncRepeat(total, usable?.used ?? 0);
  }

  function changeSessions(value: string) {
    setSessions(value);
    syncRepeat(parseSessions(value), usedByOthers);
  }

  /** Atendimento ou sublocação de sala: troca a lista de serviços e esconde a paciente. */
  function chooseKind(value: ServiceKind) {
    setKind(value);
    if (value === "room_rental") {
      setPatientId("");
      const first = options.services.find((s) => s.kind === "room_rental");
      chooseService(first?.id ?? "");
    } else if (service?.kind === "room_rental") {
      chooseService("");
    }
  }

  function chooseOffice(id: string) {
    setOfficeId(id);
    const office = options.offices.find((o) => o.id === id);
    if (office) setModality(office.virtual ? "online" : "in_person");
  }

  // Datas que esta marcação cria (o calendário mostra todas).
  const n = Number(count);
  const plannedDates =
    !isEditing && repeat && isLocalDate(date)
      ? endKind === "until"
        ? isLocalDate(until) && until >= date
          ? recurrenceDates(date, { intervalWeeks: Number(repeat) as 1 | 2, end: { kind: "until", until } })
          : null
        : Number.isInteger(n) && n >= 2 && n <= MAX_OCCURRENCES
          ? recurrenceDates(date, { intervalWeeks: Number(repeat) as 1 | 2, end: { kind: "count", count: n } })
          : null
      : null;
  const asked = plannedDates?.length ?? 1;
  const overPackage =
    isPackageService && sessionsValue !== null && !isEditing && asked > sessionsValue - usedByOthers
      ? sessionsValue - usedByOthers
      : null;

  const effectivePrice = price ? parseBRL(price) : suggested;
  const net =
    effectivePrice !== null && channel && (channel.feeBps || channel.feeFixedCents)
      ? appointmentNet(effectivePrice, channel.feeBps, channel.feeFixedCents)
      : null;

  return (
    <>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="modality" value={modality} />
      <input type="hidden" name="kind" value={kind} />

      {(hasRentalServices || isRental) && !(isEditing && initial.packageId) && (
        <Segmented
          legend="O que vai marcar"
          value={kind}
          onChange={chooseKind}
          options={[
            { value: "session", label: "Atendimento" },
            { value: "room_rental", label: "Sublocação de sala" },
          ]}
        />
      )}

      {isRental ? (
        <FormField
          label="Quem subloca"
          name="title"
          required
          autoComplete="off"
          maxLength={120}
          placeholder="Ex.: Dra. Paula (psicóloga)"
          defaultValue={initial.title}
        />
      ) : (
        <>
          <FormSelect
            label="Paciente"
            name="patientId"
            value={patientId}
            onChange={(e) => choosePatient(e.target.value)}
            options={[
              { value: "", label: "Atendimento avulso (sem paciente)" },
              { value: NEW_PATIENT, label: "+ Cadastrar nova paciente" },
              ...options.patients.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />

          {patientId === NEW_PATIENT && (
            <NewPatientField
              patients={options.patients}
              defaultValue={state.values?.newPatientName ?? ""}
              onUseExisting={choosePatient}
            />
          )}

          {!patientId && (
            <FormField
              label="Nome do atendimento avulso"
              name="title"
              required
              autoComplete="off"
              maxLength={120}
              placeholder="Ex.: Avaliação, Supervisão"
              defaultValue={initial.title}
            />
          )}
        </>
      )}

      {/* Primeiro o serviço: ele decide valor, duração e, no pacote, quantos encontros. */}
      <FormSelect
        label={isRental ? "Sublocação" : "Tipo de atendimento (serviço)"}
        name="serviceId"
        value={serviceId}
        onChange={(e) => chooseService(e.target.value)}
        options={[
          { value: "", label: isRental ? "Escolha a sublocação" : "Sem serviço" },
          ...visibleServices.map((s) => ({ value: s.id, label: `${s.name} · ${describeService(s)}` })),
          // Serviço arquivado ou de outro tipo que o atendimento já usa continua na lista.
          ...(service && service.kind !== kind ? [{ value: service.id, label: service.name }] : []),
        ]}
      />

      {isPackageService && (
        <div className="space-y-4 rounded-lg bg-brand-soft/60 p-4">
          <FormSelect
            label="Pacote"
            name="packageId"
            value={packageId}
            onChange={(e) => choosePackage(e.target.value)}
            options={[
              ...(isEditing && !initial.packageId
                ? [{ value: "", label: "Escolha o pacote" }]
                : isEditing
                  ? []
                  : [{ value: "", label: "Novo pacote" }]),
              ...packageChoices.map((p) => ({
                value: p.id,
                label: `${p.title ?? options.patients.find((x) => x.id === p.patientId)?.name ?? p.name} · ${describeUsage(p)}`,
              })),
            ]}
          />
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Encontros"
              name="packageSessions"
              inputMode="numeric"
              autoComplete="off"
              value={sessions}
              onChange={(e) => changeSessions(e.target.value)}
              placeholder={defaultSessions ? String(defaultSessions) : "4"}
              hint={
                chosenPackage
                  ? `${chosenPackage.used} já ${chosenPackage.used === 1 ? "marcado" : "marcados"}`
                  : sessionsValue === service.packageSessions
                    ? "Do serviço"
                    : `Serviço: ${service.packageSessions ?? "—"}`
              }
            />
            <FormField
              label="Valor total (R$)"
              name="price"
              inputMode="decimal"
              autoComplete="off"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={suggested !== null ? centsToInput(suggested) : "0,00"}
              hint={price ? undefined : chosenPackage ? "Do pacote" : "Do serviço"}
            />
          </div>
          <p className="text-sm text-brand-strong" aria-live="polite">
            {chosenPackage
              ? `Este atendimento usa um encontro do pacote (${describeUsage(chosenPackage)}${
                  chosenPackage.id === initial.packageId ? "" : " até agora"
                }). Mudar encontros ou valor aqui muda o pacote inteiro.`
              : `Cria o pacote agora: ${sessionsValue ?? "?"} encontros por ${formatBRL(
                  cents(effectivePrice ?? service.priceCents),
                )}, uma entrada só no financeiro. Este atendimento (e as repetições) usam os encontros.`}
          </p>
        </div>
      )}

      <fieldset className="space-y-4">
        <legend className="mb-1.5 block text-sm font-semibold text-ink">Quando</legend>
        <div className="grid grid-cols-2 gap-4">
          <FormField
            label="Dia"
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => changeDate(e.target.value)}
          />
          <FormField
            label="Horário"
            name="time"
            type="time"
            required
            step={300}
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
        <div className="grid gap-4">
          <DatePickerCalendar
            value={date}
            onChange={changeDate}
            today={today}
            dayCounts={dayCounts}
            planned={plannedDates?.slice(1) ?? []}
          />
          {isLocalDate(date) && (
            <DaySlots
              schedule={schedules[date] ?? undefined}
              loading={loadingDay && !(date in schedules)}
              failed={date in schedules && schedules[date] === null}
              time={time}
              durationMinutes={Number.isInteger(minutes) && minutes > 0 ? minutes : (service?.durationMinutes ?? 50)}
              space={{ kind, office_id: officeId || null }}
              ignoreId={initial.id}
              repeating={Boolean(plannedDates && plannedDates.length > 1)}
              onPick={setTime}
            />
          )}
        </div>
      </fieldset>

      {!isEditing && (
        <RepeatFields
          date={date}
          time={time}
          dates={plannedDates}
          repeat={repeat}
          setRepeat={(v) => {
            setRepeat(v);
            setRepeatFromPackage(false);
          }}
          endKind={endKind}
          setEndKind={(v) => {
            setEndKind(v);
            setRepeatFromPackage(false);
          }}
          count={count}
          setCount={(v) => {
            setCount(v);
            setRepeatFromPackage(false);
          }}
          until={until}
          setUntil={setUntil}
          packageHint={
            isPackageService && sessionsValue !== null
              ? overPackage !== null
                ? `O pacote tem ${overPackage <= 0 ? "nenhum encontro" : overPackage === 1 ? "1 encontro" : `${overPackage} encontros`} para marcar e aqui são ${asked}. Aumente os encontros ou diminua as repetições.`
                : repeatFromPackage
                  ? "Preenchido pelos encontros do pacote. Pode mudar."
                  : null
              : null
          }
          packageHintIsWarning={overPackage !== null}
        />
      )}

      {initial.series && initial.series.followingCount > 0 && (
        <Segmented
          legend={`Atendimento ${INTERVAL_LABEL[initial.series.intervalWeeks] ?? "recorrente"}: aplicar a`}
          name="scope"
          value={scope}
          onChange={setScope}
          options={[
            { value: "one", label: "Só este" },
            {
              value: "following",
              label: `Este e ${initial.series.followingCount === 1 ? "o próximo" : `os ${initial.series.followingCount} próximos`}`,
            },
          ]}
        />
      )}

      <fieldset>
        <legend className="mb-1.5 block text-sm font-semibold text-ink">Modalidade</legend>
        <div className="grid w-full grid-cols-2 gap-2 md:inline-grid md:w-auto">
          {(
            [
              { value: "in_person", label: "Presencial", Icon: Building2 },
              { value: "online", label: "Online", Icon: MonitorSmartphone },
            ] as const
          ).map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={modality === value}
              onClick={() => chooseModality(value)}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors md:min-h-10 md:px-5",
                modality === value
                  ? "bg-brand text-on-brand shadow-inset"
                  : "bg-surface text-ink-muted ring-1 ring-hairline ring-inset hover:bg-surface-sunken hover:text-ink",
              )}
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormSelect
          label="Consultório"
          name="officeId"
          value={officeId}
          onChange={(e) => chooseOffice(e.target.value)}
          options={[
            { value: "", label: "Não informar" },
            ...options.offices.map((o) => ({ value: o.id, label: o.name })),
          ]}
        />
        <FormSelect
          label="Canal (particular, plataforma, plano)"
          name="channelId"
          value={channelId}
          onChange={(e) => setChannelId(e.target.value)}
          options={[
            { value: "", label: "Não informar" },
            ...options.channels.map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        {!isPackageService && (
          <FormField
            label="Valor (R$)"
            name="price"
            inputMode="decimal"
            autoComplete="off"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder={suggested !== null ? centsToInput(suggested) : "0,00"}
            hint={
              service && !price
                ? service.pricing === "per_hour"
                  ? `${formatBRL(cents(service.priceCents))}/h × ${minutes} min`
                  : "Do serviço"
                : undefined
            }
          />
        )}
        <FormField
          label="Duração (min)"
          name="durationMinutes"
          inputMode="numeric"
          autoComplete="off"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          placeholder={String(service?.durationMinutes ?? 50)}
        />
      </div>

      {net !== null && (
        <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-strong">
          Você recebe {formatBRL(net)} líquido{isPackageService ? " pelo pacote" : ""}
          {channel?.payoutDays
            ? `, cerca de ${channel.payoutDays} dias depois ${isPackageService ? "da venda" : "do atendimento"}`
            : ""}
          .
        </p>
      )}

      <FormTextArea
        label="Observação (opcional)"
        name="notes"
        rows={2}
        maxLength={500}
        defaultValue={initial.notes}
        placeholder="Só o administrativo. Nada de prontuário aqui."
      />

      <input type="hidden" name="confirmarConflito" value={state.values?.confirmarConflito ?? ""} />
      {state.fieldErrors?.form && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          {state.fieldErrors.form}
        </p>
      )}

      <SubmitButton className="w-full" pendingText="Salvando…">
        {state.values?.confirmarConflito
          ? isEditing
            ? "Salvar mesmo assim"
            : "Marcar mesmo assim"
          : isEditing
            ? "Salvar alterações"
            : plannedDates && plannedDates.length > 1
              ? `Marcar ${plannedDates.length} atendimentos`
              : "Marcar atendimento"}
      </SubmitButton>
    </>
  );
}

/** Pacote, encontros e repetição iniciais (edição, cópia ou serviço já escolhido). */
function startingPackage(options: FormOptions, initial: FormInitial) {
  const editing = Boolean(initial.id);
  const own = options.packages.find((p) => p.id === initial.packageId);
  if (own || initial.packageId) {
    return { packageId: initial.packageId ?? "", sessions: own ? String(own.total) : "", repeatCount: null };
  }
  const service = options.services.find((s) => s.id === initial.serviceId);
  if (editing || service?.pricing !== "package") return { packageId: "", sessions: "", repeatCount: null };
  const usable = options.packages.find(
    (p) =>
      p.serviceId === service.id &&
      p.used < p.total &&
      (service.kind === "room_rental" || (initial.patientId && p.patientId === initial.patientId)),
  );
  const total = usable?.total ?? service.packageSessions ?? null;
  return {
    packageId: usable?.id ?? "",
    sessions: total ? String(total) : "",
    repeatCount: total === null ? null : suggestedRepeatCount(total - (usable?.used ?? 0)),
  };
}

/**
 * Cadastro rápido sem sair da marcação: só o nome. Se o nome já existe no
 * cadastro, oferece usar a paciente que já está lá (evita duplicar).
 */
function NewPatientField({
  patients,
  defaultValue,
  onUseExisting,
}: {
  patients: FormOptions["patients"];
  defaultValue: string;
  onUseExisting: (id: string) => void;
}) {
  const [name, setName] = useState(defaultValue);
  const existing = findSamePatient(patients, name);
  return (
    <div className="space-y-2">
      <FormField
        label="Nome da nova paciente"
        name="newPatientName"
        required
        autoFocus
        autoComplete="off"
        autoCapitalize="words"
        maxLength={160}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome e sobrenome"
        hint="Só o nome. Telefone e o resto você completa depois no perfil."
      />
      {existing && (
        <p
          role="status"
          className="flex flex-wrap items-center gap-x-2 rounded-xl bg-brand-soft px-4 py-2 text-sm text-brand-strong"
        >
          {existing.name} já está no cadastro.
          <button
            type="button"
            onClick={() => onUseExisting(existing.id)}
            className="min-h-11 font-semibold underline underline-offset-2"
          >
            Usar esse cadastro
          </button>
        </p>
      )}
    </div>
  );
}

/** "Repetir": semanal ou quinzenal, terminando após N atendimentos ou numa data. */
function RepeatFields(props: {
  date: string;
  time: string;
  /** Datas calculadas (null = ainda incompleto). */
  dates: LocalDate[] | null;
  repeat: RepeatValue;
  setRepeat: (v: RepeatValue) => void;
  endKind: "count" | "until";
  setEndKind: (v: "count" | "until") => void;
  count: string;
  setCount: (v: string) => void;
  until: string;
  setUntil: (v: string) => void;
  /** Aviso ou dica quando a quantidade vem de um pacote. */
  packageHint: string | null;
  packageHintIsWarning: boolean;
}) {
  const { date, time, dates, repeat, endKind, count, until } = props;

  return (
    <div className="space-y-4">
      <Segmented
        legend="Repetir"
        name="repeat"
        value={repeat}
        onChange={props.setRepeat}
        options={[
          { value: "", label: "Não" },
          { value: "1", label: "Semanal", icon: <Repeat aria-hidden className="size-4" /> },
          { value: "2", label: "Quinzenal", icon: <Repeat aria-hidden className="size-4" /> },
        ]}
      />
      {repeat && (
        <div className="space-y-4 rounded-lg bg-brand-soft/60 p-4">
          <Segmented
            legend="Termina"
            name="endKind"
            value={endKind}
            onChange={props.setEndKind}
            options={[
              { value: "count", label: "Nº de atendimentos" },
              { value: "until", label: "Numa data" },
            ]}
          />
          {endKind === "count" ? (
            <FormField
              label="Quantos atendimentos"
              name="count"
              inputMode="numeric"
              autoComplete="off"
              value={count}
              onChange={(e) => props.setCount(e.target.value)}
              hint={`De 2 a ${MAX_OCCURRENCES}`}
            />
          ) : (
            <FormField
              label="Última data"
              name="until"
              type="date"
              min={date}
              value={until}
              onChange={(e) => props.setUntil(e.target.value)}
            />
          )}
          {dates && isLocalTime(time) && (
            <p className="text-sm font-medium text-brand-strong" aria-live="polite">
              {describeRecurrence(date, time, Number(repeat))} · {summarizeDates(dates)}
              {endKind === "until" && dates.length === MAX_OCCURRENCES ? ` (máximo de ${MAX_OCCURRENCES})` : ""}
            </p>
          )}
        </div>
      )}
      {props.packageHint && (
        <p
          role={props.packageHintIsWarning ? "alert" : undefined}
          className={cn(
            "rounded-xl px-4 py-3 text-sm font-medium",
            props.packageHintIsWarning ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand-strong",
          )}
        >
          {props.packageHint}
        </p>
      )}
    </div>
  );
}

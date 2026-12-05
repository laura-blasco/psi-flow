"use client";

import { Building2, MonitorSmartphone, Repeat } from "lucide-react";
import { useState } from "react";

import { centsToInput, formatBRL, parseBRL, cents } from "@/lib/format/money";
import { ActionForm, FormField, FormSelect, FormTextArea, SubmitButton, useFormCtx } from "@/ui/form/action-form";
import { cn } from "@/ui/cn";
import { Segmented } from "@/ui/segmented";

import { saveAppointment } from "./actions";
import { appointmentNet } from "./money";
import { findSamePatient } from "./paciente-rapida";
import { INTERVAL_LABEL, MAX_OCCURRENCES, describeRecurrence, recurrenceDates, summarizeDates } from "./recorrencia";
import { NEW_PATIENT } from "./schemas";
import type { AppointmentModality } from "./status";
import { isLocalDate, isLocalTime } from "./time";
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
  /** Serviço/consultório/canal da última consulta de cada paciente: marcar de novo é um toque. */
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
  /** Pacote que esta consulta usa (edição). */
  packageId?: string;
  /** Sublocação de sala (edição ou cópia). */
  kind?: ServiceKind;
  /** Consulta de uma série: intervalo e quantas agendadas vêm depois desta. */
  series?: { intervalWeeks: number; followingCount: number };
};

/**
 * Marcação rápida: escolher a paciente já preenche serviço, consultório e canal
 * da última consulta dela; o serviço preenche valor e duração; consultório
 * virtual vira "online". O caminho mais curto é: paciente → Marcar.
 */
export function AppointmentForm({ options, initial }: { options: FormOptions; initial: FormInitial }) {
  return (
    <ActionForm action={saveAppointment} className="space-y-5">
      <Fields options={options} initial={initial} />
    </ActionForm>
  );
}

function Fields({ options, initial }: { options: FormOptions; initial: FormInitial }) {
  const { state } = useFormCtx();
  const [patientId, setPatientId] = useState(initial.patientId);
  const [serviceId, setServiceId] = useState(initial.serviceId);
  const [officeId, setOfficeId] = useState(initial.officeId);
  const [channelId, setChannelId] = useState(initial.channelId);
  const [modality, setModality] = useState<AppointmentModality>(initial.modality);
  const [price, setPrice] = useState(initial.price);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [repeat, setRepeat] = useState<"" | "1" | "2">("");
  const [endKind, setEndKind] = useState<"count" | "until">("count");
  const [count, setCount] = useState("10");
  const [until, setUntil] = useState("");
  const [scope, setScope] = useState<"one" | "following">("one");
  const [kind, setKind] = useState<ServiceKind>(
    initial.kind ?? options.services.find((s) => s.id === initial.serviceId)?.kind ?? "session",
  );
  const [packageId, setPackageId] = useState(initial.packageId ?? "");
  const [duration, setDuration] = useState(initial.durationMinutes);

  const service = options.services.find((s) => s.id === serviceId);
  const isRental = kind === "room_rental";
  const hasRentalServices = options.services.some((s) => s.kind === "room_rental");
  const visibleServices = options.services.filter((s) => s.kind === kind);
  const isPackageService = service?.pricing === "package";
  // Pacotes que servem para esta consulta: mesmo serviço e mesma paciente (ou sem paciente).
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
      : (service?.priceCents ?? null);
  const channel = options.channels.find((c) => c.id === channelId);
  const isEditing = Boolean(initial.id);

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

  function chooseService(id: string, forPatient: string = patientId) {
    setServiceId(id);
    setPrice(""); // vazio = valor do serviço (mostrado como sugestão)
    const next = options.services.find((s) => s.id === id);
    if (next?.kind === "room_rental" && next.officeId) chooseOffice(next.officeId);
    // Pacote: usa o da paciente que ainda tem encontros; senão, cria um novo.
    const usable =
      next?.pricing === "package"
        ? options.packages.find(
            (p) =>
              p.serviceId === id &&
              p.used < p.total &&
              (next.kind === "room_rental" || (forPatient && p.patientId === forPatient)),
          )
        : undefined;
    setPackageId(usable?.id ?? "");
  }

  /** Consulta ou sublocação de sala: troca a lista de serviços e esconde a paciente. */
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

  const coveredByPackage = isPackageService && Boolean(chosenPackage);
  const effectivePrice = coveredByPackage ? null : price ? parseBRL(price) : suggested;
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
            { value: "session", label: "Consulta" },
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
              { value: "", label: "Consulta avulsa (sem paciente)" },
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
              label="Nome da consulta avulsa"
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

      <div className="grid grid-cols-2 gap-4">
        <FormField
          label="Dia"
          name="date"
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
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

      {!isEditing && (
        <RepeatFields
          date={date}
          time={time}
          repeat={repeat}
          setRepeat={setRepeat}
          endKind={endKind}
          setEndKind={setEndKind}
          count={count}
          setCount={setCount}
          until={until}
          setUntil={setUntil}
        />
      )}

      {initial.series && initial.series.followingCount > 0 && (
        <Segmented
          legend={`Consulta ${INTERVAL_LABEL[initial.series.intervalWeeks] ?? "recorrente"}: aplicar a`}
          name="scope"
          value={scope}
          onChange={setScope}
          options={[
            { value: "one", label: "Só esta" },
            {
              value: "following",
              label: `Esta e ${initial.series.followingCount === 1 ? "a próxima" : `as ${initial.series.followingCount} próximas`}`,
            },
          ]}
        />
      )}

      <FormSelect
        label="Serviço"
        name="serviceId"
        value={serviceId}
        onChange={(e) => chooseService(e.target.value)}
        options={[
          { value: "", label: isRental ? "Escolha a sublocação" : "Sem serviço" },
          ...visibleServices.map((s) => ({ value: s.id, label: `${s.name} · ${describeService(s)}` })),
          // Serviço arquivado ou de outro tipo que a consulta já usa continua na lista.
          ...(service && service.kind !== kind ? [{ value: service.id, label: service.name }] : []),
        ]}
      />

      {isPackageService && (
        <div className="space-y-3 rounded-2xl bg-brand-soft/60 p-4">
          <FormSelect
            label="Pacote"
            name="packageId"
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            options={[
              ...(isEditing && !initial.packageId
                ? [{ value: "", label: "Escolha o pacote" }]
                : isEditing
                  ? []
                  : [
                      {
                        value: "",
                        label: `Novo pacote · ${service.packageSessions ?? 0} encontros`,
                      },
                    ]),
              ...packageChoices.map((p) => ({
                value: p.id,
                label: `${p.title ?? options.patients.find((x) => x.id === p.patientId)?.name ?? p.name} · ${describeUsage(p)}`,
              })),
            ]}
          />
          <p className="text-sm text-brand-strong" aria-live="polite">
            {chosenPackage
              ? `Esta consulta usa um encontro do pacote (${describeUsage(chosenPackage)}${
                  chosenPackage.id === initial.packageId ? "" : " até agora"
                }). O valor já está no pacote.`
              : `Cria o pacote agora: ${service.packageSessions ?? 0} encontros por ${formatBRL(
                  cents(price ? (parseBRL(price) ?? service.priceCents) : service.priceCents),
                )}, uma entrada só no financeiro. Esta consulta (e as repetições) usam os encontros.`}
          </p>
        </div>
      )}

      <fieldset>
        <legend className="mb-1.5 block text-sm font-semibold text-ink">Modalidade</legend>
        <div className="grid grid-cols-2 gap-3">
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
                "flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all",
                modality === value
                  ? "bg-brand text-on-brand shadow-inset"
                  : "bg-surface text-ink-muted shadow-raised-sm hover:text-ink",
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
        {coveredByPackage ? (
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-ink">Valor</p>
            <p className="flex min-h-11 items-center text-sm text-ink-muted">No pacote</p>
          </div>
        ) : (
          <FormField
            label={isPackageService ? "Valor do pacote (R$)" : "Valor (R$)"}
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
          Você recebe {formatBRL(net)} líquido
          {channel?.payoutDays ? `, cerca de ${channel.payoutDays} dias depois da consulta` : ""}.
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
            : repeat
              ? "Marcar consultas"
              : "Marcar consulta"}
      </SubmitButton>
    </>
  );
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

/** "Repetir": semanal ou quinzenal, terminando após N consultas ou numa data. */
function RepeatFields(props: {
  date: string;
  time: string;
  repeat: "" | "1" | "2";
  setRepeat: (v: "" | "1" | "2") => void;
  endKind: "count" | "until";
  setEndKind: (v: "count" | "until") => void;
  count: string;
  setCount: (v: string) => void;
  until: string;
  setUntil: (v: string) => void;
}) {
  const { date, time, repeat, endKind, count, until } = props;
  const n = Number(count);
  const validCount = Number.isInteger(n) && n >= 2 && n <= MAX_OCCURRENCES;
  const dates =
    repeat && isLocalDate(date)
      ? endKind === "until"
        ? isLocalDate(until) && until >= date
          ? recurrenceDates(date, { intervalWeeks: Number(repeat) as 1 | 2, end: { kind: "until", until } })
          : null
        : validCount
          ? recurrenceDates(date, { intervalWeeks: Number(repeat) as 1 | 2, end: { kind: "count", count: n } })
          : null
      : null;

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
        <div className="space-y-4 rounded-2xl bg-brand-soft/60 p-4">
          <Segmented
            legend="Termina"
            name="endKind"
            value={endKind}
            onChange={props.setEndKind}
            options={[
              { value: "count", label: "Nº de consultas" },
              { value: "until", label: "Numa data" },
            ]}
          />
          {endKind === "count" ? (
            <FormField
              label="Quantas consultas"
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
    </div>
  );
}

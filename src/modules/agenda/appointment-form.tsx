"use client";

import { Building2, MonitorSmartphone } from "lucide-react";
import { useState } from "react";

import { centsToInput, formatBRL, parseBRL, cents } from "@/lib/format/money";
import { ActionForm, FormField, FormSelect, FormTextArea, SubmitButton, useFormCtx } from "@/ui/form/action-form";
import { cn } from "@/ui/cn";

import { saveAppointment } from "./actions";
import { appointmentNet } from "./money";
import type { AppointmentModality } from "./status";

export type FormOptions = {
  patients: { id: string; name: string }[];
  services: { id: string; name: string; priceCents: number; durationMinutes: number }[];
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

  const service = options.services.find((s) => s.id === serviceId);
  const channel = options.channels.find((c) => c.id === channelId);
  const isEditing = Boolean(initial.id);

  function choosePatient(id: string) {
    setPatientId(id);
    const last = options.lastByPatient[id];
    if (!last || isEditing) return;
    if (last.serviceId && options.services.some((s) => s.id === last.serviceId)) chooseService(last.serviceId);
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

  function chooseService(id: string) {
    setServiceId(id);
    setPrice(""); // vazio = valor do serviço (mostrado como sugestão)
  }

  function chooseOffice(id: string) {
    setOfficeId(id);
    const office = options.offices.find((o) => o.id === id);
    if (office) setModality(office.virtual ? "online" : "in_person");
  }

  const effectivePrice = price ? parseBRL(price) : (service?.priceCents ?? null);
  const net =
    effectivePrice !== null && channel && (channel.feeBps || channel.feeFixedCents)
      ? appointmentNet(effectivePrice, channel.feeBps, channel.feeFixedCents)
      : null;

  return (
    <>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="modality" value={modality} />

      <FormSelect
        label="Paciente"
        name="patientId"
        value={patientId}
        onChange={(e) => choosePatient(e.target.value)}
        options={[
          { value: "", label: "Consulta avulsa (sem paciente)" },
          ...options.patients.map((p) => ({ value: p.id, label: p.name })),
        ]}
      />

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

      <div className="grid grid-cols-2 gap-4">
        <FormField label="Dia" name="date" type="date" required defaultValue={initial.date} />
        <FormField label="Horário" name="time" type="time" required step={300} defaultValue={initial.time} />
      </div>

      <FormSelect
        label="Serviço"
        name="serviceId"
        value={serviceId}
        onChange={(e) => chooseService(e.target.value)}
        options={[
          { value: "", label: "Sem serviço" },
          ...options.services.map((s) => ({
            value: s.id,
            label: `${s.name} · ${formatBRL(cents(s.priceCents))} · ${s.durationMinutes} min`,
          })),
        ]}
      />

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
        <FormField
          label="Valor (R$)"
          name="price"
          inputMode="decimal"
          autoComplete="off"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder={service ? centsToInput(service.priceCents) : "0,00"}
          hint={service && !price ? "Do serviço" : undefined}
        />
        <FormField
          label="Duração (min)"
          name="durationMinutes"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={initial.durationMinutes}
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
        {state.values?.confirmarConflito ? "Marcar mesmo assim" : isEditing ? "Salvar alterações" : "Marcar consulta"}
      </SubmitButton>
    </>
  );
}

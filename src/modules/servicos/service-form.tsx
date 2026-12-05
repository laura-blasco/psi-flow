"use client";

import { useState } from "react";

import { cents, centsToInput, formatBRL, parseBRL } from "@/lib/format/money";
import { ActionForm, FormField, FormSelect, SubmitButton } from "@/ui/form/action-form";
import { Segmented } from "@/ui/segmented";

import { saveService } from "./actions";
import { PRICE_FIELD_LABEL, PRICING_LABEL, pricePerMeeting, type ServiceKind, type ServicePricing } from "./cobranca";

export type ServiceFormValue = {
  id: string;
  name: string;
  kind: ServiceKind;
  pricing: ServicePricing;
  duration_minutes: number;
  price_cents: number;
  package_sessions: number | null;
  office_id: string | null;
};

/**
 * Cadastro de serviço: o que é (atendimento ou sublocação de sala) e como cobra
 * (por sessão, por hora ou pacote). Os campos mudam conforme a escolha.
 */
export function ServiceForm({
  service,
  offices,
}: {
  service?: ServiceFormValue;
  offices: { id: string; name: string }[];
}) {
  const prefix = service ? `servico-${service.id}` : "novo-servico";
  const [kind, setKind] = useState<ServiceKind>(service?.kind ?? "session");
  const [pricing, setPricing] = useState<ServicePricing>(service?.pricing ?? "per_session");
  const [price, setPrice] = useState(centsToInput(service?.price_cents));
  const [meetings, setMeetings] = useState(String(service?.package_sessions ?? 4));

  const priceCents = price ? parseBRL(price) : null;
  const n = Number(meetings);
  const perMeeting =
    pricing === "package" && priceCents !== null && Number.isInteger(n) && n >= 2
      ? pricePerMeeting(priceCents, n)
      : null;

  return (
    <ActionForm action={saveService} resetOnSuccess={!service} className="space-y-4">
      {service && <input type="hidden" name="id" value={service.id} />}
      <Segmented
        legend="Tipo"
        name="kind"
        value={kind}
        onChange={setKind}
        options={[
          { value: "session", label: "Atendimento" },
          { value: "room_rental", label: "Sublocação de sala" },
        ]}
      />
      <FormField
        id={`${prefix}-nome`}
        label="Nome"
        name="name"
        required
        placeholder={kind === "room_rental" ? "Ex.: Sublocação sala 1" : "Ex.: Sessão individual"}
        defaultValue={service?.name}
      />
      {kind === "room_rental" && (
        <FormSelect
          id={`${prefix}-sala`}
          label="Sala sublocada"
          name="officeId"
          defaultValue={service?.office_id ?? offices[0]?.id ?? ""}
          options={[{ value: "", label: "Escolha a sala" }, ...offices.map((o) => ({ value: o.id, label: o.name }))]}
        />
      )}
      <Segmented
        legend="Cobrança"
        name="pricing"
        value={pricing}
        onChange={setPricing}
        options={(["per_session", "per_hour", "package"] as const).map((p) => ({
          value: p,
          label: PRICING_LABEL[p],
        }))}
      />
      <div className="grid grid-cols-2 gap-4">
        <FormField
          id={`${prefix}-valor`}
          label={PRICE_FIELD_LABEL[pricing]}
          name="price"
          inputMode="decimal"
          required
          placeholder="0,00"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        {pricing === "package" ? (
          <FormField
            id={`${prefix}-encontros`}
            label="Encontros"
            name="packageSessions"
            inputMode="numeric"
            required
            value={meetings}
            onChange={(e) => setMeetings(e.target.value)}
          />
        ) : (
          <FormField
            id={`${prefix}-duracao`}
            label={pricing === "per_hour" ? "Duração padrão (min)" : "Duração (min)"}
            name="durationMinutes"
            inputMode="numeric"
            required
            defaultValue={service?.duration_minutes ?? (pricing === "per_hour" || kind === "room_rental" ? 60 : 50)}
          />
        )}
      </div>
      {pricing === "package" && (
        <FormField
          id={`${prefix}-duracao`}
          label="Duração de cada encontro (min)"
          name="durationMinutes"
          inputMode="numeric"
          required
          defaultValue={service?.duration_minutes ?? 50}
        />
      )}
      <p className="text-sm text-ink-muted" aria-live="polite">
        {pricing === "per_hour" &&
          "Na marcação, o valor é calculado pela duração: 1h30 cobra uma hora e meia. Você ainda pode ajustar."}
        {pricing === "package" &&
          `O pacote entra no financeiro uma vez, na venda, com o valor fechado${
            perMeeting !== null ? ` (cerca de ${formatBRL(cents(perMeeting))} por encontro)` : ""
          }. Os atendimentos do pacote só descontam encontros.`}
        {pricing === "per_session" &&
          (kind === "room_rental"
            ? "Valor fixo por período sublocado (turno, manhã, dia)."
            : "Valor fixo por atendimento, sugerido ao marcar.")}
      </p>
      <SubmitButton className="w-full sm:w-auto">{service ? "Salvar serviço" : "Adicionar serviço"}</SubmitButton>
    </ActionForm>
  );
}

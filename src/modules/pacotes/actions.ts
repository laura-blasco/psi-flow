"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { formDataToObject, toFieldErrors, type FormState } from "@/lib/forms/form-state";
import { zonedToInstant } from "@/modules/agenda/time";

import { editPackageSchema, packageIdSchema, packagePaidSchema, sellPackageSchema } from "./schemas";

function revalidate() {
  revalidatePath("/financeiro", "layout");
  revalidatePath("/agenda", "layout");
  revalidatePath("/painel");
}

/**
 * Vende um pacote: uma entrada no financeiro com o valor fechado (o do serviço ou
 * o negociado) e as condições do canal copiadas. Taxa, líquido e previsão de
 * recebimento são calculados pelo banco.
 */
export async function sellPackage(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formDataToObject(formData);
  const parsed = sellPackageSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error), values: raw };
  const input = parsed.data;
  const { workspace, supabase } = await requireWorkspace();

  const [{ data: service }, channel] = await Promise.all([
    supabase
      .from("services")
      .select("name, kind, pricing, price_cents, package_sessions, office_id")
      .eq("id", input.serviceId)
      .eq("workspace_id", workspace.id)
      .maybeSingle(),
    input.channelId
      ? supabase
          .from("channels")
          .select("fee_bps, fee_fixed_cents, payout_days")
          .eq("id", input.channelId)
          .eq("workspace_id", workspace.id)
          .maybeSingle()
      : null,
  ]);
  if (!service || service.pricing !== "package") {
    return { fieldErrors: { serviceId: "Escolha um serviço do tipo pacote." }, values: raw };
  }
  if (input.channelId && !channel?.data) return { fieldErrors: { channelId: "Canal não encontrado." }, values: raw };

  const rental = service.kind === "room_rental";
  if (rental && !input.title) {
    return { fieldErrors: { title: "Quem subloca a sala?" }, values: raw };
  }
  // Meio-dia no fuso do espaço: a data escolhida nunca escorrega para o dia vizinho.
  const soldAt = zonedToInstant(input.soldOn, "12:00", workspace.timezone);

  const { error } = await supabase.from("packages").insert({
    workspace_id: workspace.id,
    patient_id: rental ? null : input.patientId,
    title: rental || !input.patientId ? input.title : null,
    service_id: input.serviceId,
    office_id: input.officeId ?? service.office_id,
    channel_id: input.channelId,
    kind: service.kind,
    name: service.name,
    sessions_total: service.package_sessions ?? 1,
    sold_at: soldAt.toISOString(),
    price_cents: input.price ?? service.price_cents,
    fee_bps: channel?.data?.fee_bps ?? 0,
    fee_fixed_cents: channel?.data?.fee_fixed_cents ?? 0,
    payout_days: channel?.data?.payout_days ?? 0,
    paid_at: input.paid ? new Date().toISOString() : null,
    notes: input.notes,
  });
  if (error) return dbErrorState(error, "sellPackage");
  revalidate();
  return saved(`Pacote “${service.name}” registrado.`);
}

export async function updatePackage(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formDataToObject(formData);
  const parsed = editPackageSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error), values: raw };
  const input = parsed.data;
  const { workspace, supabase } = await requireWorkspace();

  const { data: pkg } = await supabase
    .from("packages")
    .select("id, appointments(status)")
    .eq("id", input.id)
    .eq("workspace_id", workspace.id)
    .maybeSingle();
  if (!pkg) return NOT_FOUND_STATE;
  const used = pkg.appointments.filter((a) => a.status !== "cancelled").length;
  if (input.sessionsTotal < used) {
    return {
      fieldErrors: { sessionsTotal: `Já há ${used} encontros marcados neste pacote.` },
      values: raw,
    };
  }

  const { error } = await supabase
    .from("packages")
    .update({
      price_cents: input.price,
      sessions_total: input.sessionsTotal,
      sold_at: zonedToInstant(input.soldOn, "12:00", workspace.timezone).toISOString(),
      notes: input.notes,
    })
    .eq("id", input.id)
    .eq("workspace_id", workspace.id);
  if (error) return dbErrorState(error, "updatePackage");
  revalidate();
  return saved("Pacote atualizado.");
}

/** Um toque: pacote pago ou não pago (o pagamento é do pacote, não das consultas). */
export async function setPackagePaid(formData: FormData): Promise<void> {
  const parsed = packagePaidSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return;
  const { workspace, supabase } = await requireWorkspace();
  const { error } = await supabase
    .from("packages")
    .update(
      parsed.data.paid
        ? {
            paid_at: new Date().toISOString(),
            ...(parsed.data.accountId ? { account_id: parsed.data.accountId } : {}),
          }
        : { paid_at: null },
    )
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id);
  if (error) dbErrorState(error, "setPackagePaid");
  revalidate();
}

/**
 * Cancela o pacote: não aceita novos encontros e as consultas dele que ainda
 * estão agendadas são canceladas. Se já foi pago, continua contando como
 * recebido (devolução fica fora do sistema por enquanto).
 */
export async function cancelPackage(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = packageIdSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;
  const { workspace, supabase } = await requireWorkspace();

  const { error: apptError } = await supabase
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("workspace_id", workspace.id)
    .eq("package_id", parsed.data.id)
    .eq("status", "scheduled");
  if (apptError) return dbErrorState(apptError, "cancelPackage");

  const { data, error } = await supabase
    .from("packages")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "cancelPackage");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate();
  return saved("Pacote cancelado. Os atendimentos agendados dele foram cancelados.");
}

/** Apaga de vez: o banco só deixa se o pacote não tem nenhum encontro. */
export async function deletePackage(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = packageIdSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;
  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("packages")
    .delete()
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "deletePackage");
  if (!data.length) return { error: "Pacote com encontros não pode ser apagado. Cancele em vez de apagar." };
  revalidate();
  redirect("/financeiro/pacotes");
}

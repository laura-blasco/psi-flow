"use server";

import { revalidatePath } from "next/cache";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { dbErrorState, saved } from "@/lib/forms/action-result";
import { formDataToObject, toFieldErrors, type FormState } from "@/lib/forms/form-state";

import { perfilSchema } from "./schemas";

/**
 * Salva nome, consultório/marca, fuso e perfil profissional de uma vez.
 * Nada aqui vai para log além do código de erro do banco.
 */
export async function salvarPerfil(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = perfilSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { user, workspace, supabase } = await requireWorkspace();
  const { fullName, workspaceName, timezone, ...p } = parsed.data;
  const perfil = {
    professional_title: p.professionalTitle,
    council_registration: p.councilRegistration,
    specialties: p.specialties,
    approach: p.approach,
    audience: p.audience,
    bio: p.bio,
    phone: p.phone,
    contact_email: p.contactEmail,
    website: p.website,
    instagram: p.instagram,
    pix_key: p.pixKey,
  };

  const nome = await supabase.from("profiles").update({ full_name: fullName }).eq("id", user.id);
  if (nome.error) return dbErrorState(nome.error, "salvarPerfil:nome");

  const espaco = await supabase
    .from("workspaces")
    .update({ name: workspaceName, timezone })
    .eq("id", workspace.id)
    .select("id");
  if (espaco.error) return dbErrorState(espaco.error, "salvarPerfil:espaco");
  if (!espaco.data.length) return { error: "Só a dona do espaço pode mudar o nome do consultório e o fuso." };

  // Atualiza; se ainda não existe (primeira vez), cria. Evita upsert, que
  // pediria permissão de alterar a chave workspace_id.
  const atualizado = await supabase
    .from("professional_profiles")
    .update(perfil)
    .eq("workspace_id", workspace.id)
    .select("workspace_id");
  if (atualizado.error) return dbErrorState(atualizado.error, "salvarPerfil:perfil");
  if (!atualizado.data.length) {
    const criado = await supabase.from("professional_profiles").insert({ workspace_id: workspace.id, ...perfil });
    if (criado.error) return dbErrorState(criado.error, "salvarPerfil:perfil");
  }

  // Nome aparece no topo de todas as telas; fuso muda agenda e financeiro.
  revalidatePath("/", "layout");
  return saved("Perfil salvo.");
}

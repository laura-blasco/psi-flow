import { CalendarPlus, ExternalLink, Mail, MessageCircle, Phone, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { formatDateTime } from "@/lib/format/date";
import { STATUS_LABEL } from "@/modules/agenda/status";
import { formatDayLabel, instantToZoned } from "@/modules/agenda/time";
import {
  addPatientLink,
  addPatientNote,
  deletePatient,
  deletePatientLink,
  deletePatientNote,
  savePatientProfile,
  setPatientArchived,
} from "@/modules/pacientes/actions";
import { telHref, whatsappHref } from "@/modules/pacientes/contact";
import { ArchiveButton } from "@/ui/archive-button";
import { Card } from "@/ui/card";
import { Disclosure } from "@/ui/disclosure";
import { ActionForm, FormField, FormSelect, FormTextArea, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";

// O título da aba não leva o nome da paciente (histórico do navegador, prints).
export const metadata: Metadata = { title: "Perfil da paciente" };

const LINK_KIND_OPTIONS = [
  { value: "document", label: "Documento" },
  { value: "useful", label: "Link útil" },
];

const quickAction =
  "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-surface px-3 text-sm font-semibold text-brand shadow-raised-sm active:shadow-inset";

export default async function PacientePage({ params }: PageProps<"/pacientes/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { supabase, workspace } = await requireWorkspace();
  const [{ data: patient }, { data: links }, { data: notes }, { data: appointments }] = await Promise.all([
    supabase
      .from("patients")
      .select("id, full_name, phone, email, address, summary, archived_at, created_at")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("patient_links").select("id, kind, label, url").eq("patient_id", id).order("created_at"),
    supabase
      .from("patient_notes")
      .select("id, body, created_at")
      .eq("patient_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("appointments")
      .select("id, starts_at, status, paid_at")
      .eq("patient_id", id)
      .order("starts_at", { ascending: false })
      .limit(8),
  ]);
  if (!patient) notFound();

  const whatsapp = whatsappHref(patient.phone);
  const tel = telHref(patient.phone);
  const documents = (links ?? []).filter((l) => l.kind === "document");
  const useful = (links ?? []).filter((l) => l.kind === "useful");
  const profileIsEmpty = !patient.phone && !patient.email && !patient.address && !patient.summary;

  return (
    <div className="space-y-8">
      <PageHeader
        title={patient.full_name}
        eyebrow={patient.archived_at ? "Paciente arquivada" : "Paciente"}
        back={{ href: "/pacientes", label: "Pacientes" }}
      />

      {(whatsapp || tel || patient.email) && (
        <nav aria-label="Contato rápido" className="flex gap-3">
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={quickAction}>
              <MessageCircle aria-hidden className="size-4" /> WhatsApp
            </a>
          )}
          {tel && (
            <a href={tel} className={quickAction}>
              <Phone aria-hidden className="size-4" /> Ligar
            </a>
          )}
          {patient.email && (
            <a href={`mailto:${patient.email}`} className={quickAction}>
              <Mail aria-hidden className="size-4" /> E-mail
            </a>
          )}
        </nav>
      )}

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-semibold tracking-wider text-brand uppercase">Consultas</h2>
          {!patient.archived_at && (
            <Link href={`/agenda/nova?paciente=${patient.id}`} className={`${quickAction} flex-none`}>
              <CalendarPlus aria-hidden className="size-4" /> Marcar consulta
            </Link>
          )}
        </div>
        {appointments?.length ? (
          <ul className="divide-y divide-line/60">
            {appointments.map((a) => {
              const at = instantToZoned(a.starts_at, workspace.timezone);
              return (
                <li key={a.id}>
                  <Link
                    href={`/agenda/${a.id}`}
                    className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span>
                      {formatDayLabel(at.date)} · {at.time}
                    </span>
                    <span className="text-ink-muted">
                      {STATUS_LABEL[a.status]}
                      {a.paid_at ? " · paga" : ""}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">Nenhuma consulta ainda.</p>
        )}
      </Card>

      {patient.summary && (
        <Card>
          <h2 className="mb-1 text-xs font-semibold tracking-wider text-brand uppercase">Resumo</h2>
          <p className="text-sm whitespace-pre-line">{patient.summary}</p>
        </Card>
      )}

      <Disclosure
        defaultOpen={profileIsEmpty}
        summary={<span className="font-semibold">{profileIsEmpty ? "Completar perfil" : "Dados do perfil"}</span>}
      >
        <ActionForm action={savePatientProfile} className="space-y-4">
          <input type="hidden" name="id" value={patient.id} />
          <FormField label="Nome" name="fullName" required autoComplete="off" defaultValue={patient.full_name} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Telefone / WhatsApp"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="(11) 99999-0000"
              defaultValue={patient.phone ?? ""}
            />
            <FormField
              label="E-mail"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="off"
              defaultValue={patient.email ?? ""}
            />
          </div>
          <FormField label="Endereço" name="address" autoComplete="off" defaultValue={patient.address ?? ""} />
          <FormTextArea
            label="Resumo"
            name="summary"
            rows={3}
            hint="Informações de referência rápida. Use os comentários para registros datados."
            defaultValue={patient.summary ?? ""}
          />
          <SubmitButton className="w-full sm:w-auto">Salvar perfil</SubmitButton>
        </ActionForm>
      </Disclosure>

      <section aria-labelledby="titulo-links" className="space-y-3">
        <h2 id="titulo-links" className="text-sm font-semibold text-ink-muted">
          Documentos e links
        </h2>
        {[
          { title: "Documentos", items: documents },
          { title: "Links úteis", items: useful },
        ]
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <Card key={group.title} className="space-y-2 p-4 sm:p-5">
              <h3 className="text-xs font-semibold tracking-wider text-brand uppercase">{group.title}</h3>
              <ul className="divide-y divide-line">
                {group.items.map((link) => (
                  <li key={link.id} className="flex items-center gap-2">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      referrerPolicy="no-referrer"
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm font-medium text-brand underline-offset-4 hover:underline"
                    >
                      <ExternalLink aria-hidden className="size-4 shrink-0" />
                      <span className="truncate">{link.label}</span>
                    </a>
                    <ActionForm action={deletePatientLink} showSuccess={false}>
                      <input type="hidden" name="id" value={link.id} />
                      <SubmitButton
                        variant="ghost"
                        pendingText="…"
                        aria-label={`Remover link ${link.label}`}
                        className="px-3"
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        <Disclosure
          defaultOpen={(links ?? []).length === 0}
          summary={<span className="font-semibold text-brand">Adicionar link</span>}
        >
          <ActionForm action={addPatientLink} resetOnSuccess className="space-y-4">
            <input type="hidden" name="patientId" value={patient.id} />
            <div className="grid grid-cols-[2fr_3fr] gap-4">
              <FormSelect label="Tipo" name="kind" options={LINK_KIND_OPTIONS} defaultValue="document" />
              <FormField label="Nome" name="label" required autoComplete="off" placeholder="Ex.: Contrato" />
            </div>
            <FormField
              label="Link"
              name="url"
              type="url"
              inputMode="url"
              required
              autoComplete="off"
              placeholder="https://drive.google.com/…"
              hint="O Sincro guarda só o link. O arquivo continua no seu Drive ou OneDrive."
            />
            <SubmitButton className="w-full sm:w-auto">Adicionar link</SubmitButton>
          </ActionForm>
        </Disclosure>
      </section>

      <section aria-labelledby="titulo-comentarios" className="space-y-3">
        <h2 id="titulo-comentarios" className="text-sm font-semibold text-ink-muted">
          Comentários
        </h2>
        <Card>
          <ActionForm action={addPatientNote} resetOnSuccess className="space-y-3">
            <input type="hidden" name="patientId" value={patient.id} />
            <FormTextArea
              label="Novo comentário"
              name="body"
              rows={3}
              placeholder="Escreva um registro rápido…"
              hint="Anotações administrativas (combinados, pagamentos, contatos). Não use como prontuário."
            />
            <SubmitButton className="w-full sm:w-auto">Salvar comentário</SubmitButton>
          </ActionForm>
        </Card>
        {(notes ?? []).length > 0 && (
          <ol className="space-y-3">
            {(notes ?? []).map((note) => (
              <li key={note.id}>
                <Card className="space-y-2 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <time dateTime={note.created_at} className="text-xs font-medium text-ink-muted">
                      {formatDateTime(note.created_at, workspace.timezone)}
                    </time>
                    <ActionForm action={deletePatientNote} showSuccess={false}>
                      <input type="hidden" name="id" value={note.id} />
                      <SubmitButton variant="ghost" pendingText="…" aria-label="Remover comentário" className="px-3">
                        <Trash2 aria-hidden className="size-4" />
                      </SubmitButton>
                    </ActionForm>
                  </div>
                  <p className="text-sm whitespace-pre-line">{note.body}</p>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="titulo-cadastro" className="space-y-3 border-t border-line pt-6">
        <h2 id="titulo-cadastro" className="text-sm font-semibold text-ink-muted">
          Cadastro
        </h2>
        <p className="text-xs text-ink-muted">
          Criado em {formatDateTime(patient.created_at, workspace.timezone)}. Arquivar tira a paciente das listas sem
          apagar nada.
        </p>
        <ArchiveButton
          id={patient.id}
          archived={Boolean(patient.archived_at)}
          action={setPatientArchived}
          label="paciente"
        />
        {patient.archived_at && (
          <Card className="space-y-3">
            <h3 className="font-semibold text-danger">Apagar definitivamente</h3>
            <p className="text-sm text-ink-muted">Remove o perfil, os links e os comentários. Não dá para desfazer.</p>
            <ActionForm action={deletePatient} className="space-y-3">
              <input type="hidden" name="id" value={patient.id} />
              <ConfirmCheckbox />
              <SubmitButton variant="soft" pendingText="Apagando…" className="text-danger">
                <Trash2 aria-hidden className="size-4" /> Apagar de vez
              </SubmitButton>
            </ActionForm>
          </Card>
        )}
      </section>
    </div>
  );
}

function ConfirmCheckbox() {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" name="confirm" className="size-5 accent-brand" />
      Entendo que isso não pode ser desfeito.
    </label>
  );
}

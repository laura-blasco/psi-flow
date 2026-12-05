import { AlertTriangle, CalendarCheck2, CheckCircle2, Link2Off, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { after } from "next/server";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { calendarEnv } from "@/lib/env-server";
import { formatDateTime } from "@/lib/format/date";
import { disconnectGoogleCalendar, saveCalendarPreferences } from "@/modules/agenda-google/actions";
import { GOOGLE_SCOPES } from "@/modules/agenda-google/google/oauth";
import { CONNECT_NOTICES, SYNC_ERROR_LABEL, TITLE_MODE_OPTIONS } from "@/modules/agenda-google/labels";
import { syncPendingCalendarEvents } from "@/modules/agenda-google/sync";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { ActionForm, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";
import { Select } from "@/ui/select";

export const metadata: Metadata = { title: "Google Agenda" };

const CONNECT_HREF = "/api/integracoes/google/conectar";

export default async function GoogleAgendaPage({ searchParams }: PageProps<"/ajustes/agenda-google">) {
  const params = await searchParams;
  const notice = typeof params.aviso === "string" ? CONNECT_NOTICES[params.aviso] : undefined;

  const { user, workspace, supabase } = await requireWorkspace();
  const configured = calendarEnv().ok;

  const { data: conn } = await supabase
    .from("calendar_connections")
    .select(
      "id, account_email, status, title_mode, push_enabled, busy_enabled, granted_scopes, last_error, last_synced_at",
    )
    .eq("workspace_id", workspace.id)
    .eq("user_id", user.id)
    .eq("provider", "google")
    .maybeSingle();

  const { data: queue } = conn
    ? await supabase
        .from("appointment_calendar_events")
        .select("pending, attempts")
        .eq("workspace_id", workspace.id)
        .eq("connection_id", conn.id)
        .eq("pending", true)
    : { data: null };
  const pending = queue?.length ?? 0;
  const failing = queue?.filter((q) => q.attempts > 0).length ?? 0;

  // Abrir esta tela também empurra o que estiver pendente.
  if (conn?.status === "active") after(() => syncPendingCalendarEvents(workspace.id));

  return (
    <div className="space-y-6">
      <PageHeader title="Google Agenda" back={{ href: "/ajustes", label: "Ajustes" }} />

      {notice && (
        <p
          role="status"
          className={cn(
            "flex items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium",
            notice.tone === "ok"
              ? "bg-surface text-positive ring-1 ring-hairline ring-inset"
              : "bg-danger-soft text-danger",
          )}
        >
          {notice.tone === "ok" ? (
            <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />
          ) : (
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          )}
          {notice.text}
        </p>
      )}

      {!conn && (
        <Card className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-surface text-brand ring-1 ring-hairline ring-inset">
              <CalendarCheck2 aria-hidden className="size-5" />
            </span>
            <h2 className="font-semibold">Veja seus atendimentos no Google Agenda</h2>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
            <li>Cada atendimento marcado no Sincro aparece numa agenda separada chamada “Sincro”.</li>
            <li>Remarcou ou cancelou aqui? O Google acompanha sozinho.</li>
            <li>Os horários ocupados da sua agenda principal aparecem na agenda do Sincro, para evitar choques.</li>
          </ul>
          <Privacy />
          {configured ? (
            <a
              href={CONNECT_HREF}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand shadow-raised-sm hover:bg-brand-strong sm:w-auto"
            >
              Conectar Google Agenda
            </a>
          ) : (
            <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
              A integração ainda não foi configurada neste ambiente. Assim que as chaves do Google forem cadastradas, o
              botão de conectar aparece aqui.
            </p>
          )}
        </Card>
      )}

      {conn && (
        <>
          <Card className="space-y-3">
            <p className="text-sm text-ink-muted">Conta conectada</p>
            <p className="font-semibold break-all">{conn.account_email ?? "Conta Google"}</p>

            {conn.status === "needs_reconnect" ? (
              <div className="space-y-3 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
                <p className="flex items-start gap-2 font-medium">
                  <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />O Google pediu para confirmar o acesso
                  de novo. Até lá, nada é enviado.
                </p>
                {configured && (
                  <a
                    href={CONNECT_HREF}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 font-semibold text-on-brand"
                  >
                    Reconectar
                  </a>
                )}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                {conn.last_synced_at
                  ? `Última atualização: ${formatDateTime(conn.last_synced_at, workspace.timezone)}.`
                  : "Primeiro envio em andamento."}{" "}
                {pending > 0 && `${pending} atendimento(s) na fila.`}
              </p>
            )}

            {(failing > 0 || conn.last_error) && conn.status === "active" && (
              <p className="text-sm text-danger">
                Alguns envios falharam
                {conn.last_error && SYNC_ERROR_LABEL[conn.last_error] ? ` (${SYNC_ERROR_LABEL[conn.last_error]})` : ""}.
                O Sincro tenta de novo sozinho.
              </p>
            )}
          </Card>

          <Card>
            <h2 className="mb-4 font-semibold">Preferências</h2>
            <ActionForm action={saveCalendarPreferences} className="space-y-4">
              <Select
                label="Título do evento no Google"
                name="titleMode"
                options={TITLE_MODE_OPTIONS}
                defaultValue={conn.title_mode}
              />
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  name="pushEnabled"
                  defaultChecked={conn.push_enabled}
                  className="size-5 accent-brand"
                />
                Enviar meus atendimentos para o Google Agenda
              </label>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  name="busyEnabled"
                  defaultChecked={conn.busy_enabled}
                  disabled={!conn.granted_scopes.includes(GOOGLE_SCOPES.freeBusy)}
                  className="size-5 accent-brand"
                />
                Mostrar no Sincro os horários ocupados do Google
              </label>
              {!conn.granted_scopes.includes(GOOGLE_SCOPES.freeBusy) && (
                <p className="text-xs text-ink-muted">
                  Para ver os horários ocupados, reconecte e permita “ver sua disponibilidade” na tela do Google.
                </p>
              )}
              <SubmitButton>Salvar preferências</SubmitButton>
            </ActionForm>
            <div className="mt-4">
              <Privacy />
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <Link2Off aria-hidden className="size-5 text-ink-muted" /> Desconectar
            </h2>
            <p className="text-sm text-ink-muted">
              O Sincro deixa de enviar atendimentos e perde o acesso à sua conta Google na hora.
            </p>
            <ActionForm action={disconnectGoogleCalendar} className="space-y-3">
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" name="deleteCalendar" className="size-5 accent-brand" />
                Apagar também a agenda “Sincro” do meu Google
              </label>
              <SubmitButton variant="soft" pendingText="Desconectando…">
                Desconectar Google Agenda
              </SubmitButton>
            </ActionForm>
          </Card>
        </>
      )}
    </div>
  );
}

function Privacy() {
  return (
    <p className="flex items-start gap-2 text-xs text-ink-muted">
      <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
      <span>
        Privacidade: o Google recebe só data, horário e “Atendimento”, num evento privado. O nome da paciente nunca é
        enviado; as iniciais, só se você escolher. O Sincro não lê os seus outros eventos, apenas se o horário está
        livre ou ocupado.
      </span>
    </p>
  );
}

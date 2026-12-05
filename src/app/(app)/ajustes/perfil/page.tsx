import { AtSign, Building2, CalendarHeart, Globe, Mail, MessageCircle, Phone, Stethoscope, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { telHref, whatsappHref } from "@/modules/pacientes/contact";
import { salvarPerfil } from "@/modules/perfil/actions";
import { completudePerfil, iniciais, instagramHref, siteCurto } from "@/modules/perfil/completude";
import { BotaoCopiar } from "@/modules/perfil/copiar";
import { FUSOS } from "@/modules/perfil/fusos";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { Disclosure } from "@/ui/disclosure";
import { ActionForm, FormField, FormSelect, FormTextArea, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Seu perfil" };

const contato =
  "flex min-h-11 items-center justify-center gap-2 rounded-xl border border-hairline bg-surface px-3 text-sm font-semibold text-brand shadow-raised-sm hover:bg-surface-raised";

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 text-sm font-bold text-ink">{titulo}</legend>
      {children}
    </fieldset>
  );
}

export default async function PerfilPage() {
  const { user, workspace, supabase } = await requireWorkspace();
  const [{ data: perfil }, { data: espaco }, pacientes, consultorios, servicos] = await Promise.all([
    supabase
      .from("professional_profiles")
      .select(
        "professional_title, council_registration, specialties, approach, audience, bio, phone, contact_email, website, instagram, pix_key",
      )
      .eq("workspace_id", workspace.id)
      .maybeSingle(),
    supabase.from("workspaces").select("created_at").eq("id", workspace.id).maybeSingle(),
    supabase.from("patients").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("offices").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("services").select("id", { count: "exact", head: true }).is("archived_at", null),
  ]);

  const completude = completudePerfil(perfil);
  const vazio = completude.feitos === 0;
  const especialidades = (perfil?.specialties ?? "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const subtitulo = [perfil?.professional_title, perfil?.council_registration].filter(Boolean).join(" · ");
  const whatsapp = whatsappHref(perfil?.phone);
  const tel = telHref(perfil?.phone);
  const instagram = instagramHref(perfil?.instagram ?? null);
  const desde = espaco?.created_at
    ? new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: workspace.timezone }).format(
        new Date(espaco.created_at),
      )
    : null;

  const numeros = [
    { icon: Users, valor: pacientes.count ?? 0, rotulo: "pacientes ativas", href: "/pacientes" },
    { icon: Building2, valor: consultorios.count ?? 0, rotulo: "consultórios", href: "/ajustes/consultorios" },
    { icon: Stethoscope, valor: servicos.count ?? 0, rotulo: "serviços", href: "/ajustes/servicos" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Seu perfil" eyebrow="Perfil profissional" back={{ href: "/ajustes", label: "Ajustes" }} />

      {/* Cartão de apresentação: como os dados aparecem para você. */}
      <Card className="space-y-5">
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-peach to-blush text-xl font-bold text-brand-strong ring-4 ring-surface-sunken"
          >
            {iniciais(user.name)}
          </span>
          <div className="min-w-0">
            <p className="text-lg leading-tight font-bold break-words">{user.name}</p>
            {subtitulo && <p className="text-sm text-ink-muted">{subtitulo}</p>}
            <p className="text-sm text-ink-muted">{workspace.name}</p>
          </div>
        </div>

        {(especialidades.length > 0 || perfil?.approach || perfil?.audience) && (
          <ul aria-label="Especialidades, abordagem e público" className="flex flex-wrap gap-2">
            {perfil?.approach && (
              <li className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong">
                {perfil.approach}
              </li>
            )}
            {especialidades.map((e) => (
              <li key={e} className="rounded-full bg-surface-sunken px-3 py-1 text-xs font-medium text-ink">
                {e}
              </li>
            ))}
            {perfil?.audience && (
              <li className="rounded-full bg-positive-soft px-3 py-1 text-xs font-medium text-positive">
                {perfil.audience}
              </li>
            )}
          </ul>
        )}

        {perfil?.bio && <p className="text-sm leading-relaxed whitespace-pre-line">{perfil.bio}</p>}

        {(whatsapp || tel || perfil?.contact_email || perfil?.website || instagram) && (
          <nav aria-label="Seus contatos de trabalho" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={contato}>
                <MessageCircle aria-hidden className="size-4" /> WhatsApp
              </a>
            )}
            {tel && (
              <a href={tel} className={contato}>
                <Phone aria-hidden className="size-4" /> Telefone
              </a>
            )}
            {perfil?.contact_email && (
              <a href={`mailto:${perfil.contact_email}`} className={contato}>
                <Mail aria-hidden className="size-4" /> E-mail
              </a>
            )}
            {perfil?.website && (
              <a
                href={perfil.website}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(contato, "col-span-2 min-w-0")}
              >
                <Globe aria-hidden className="size-4 shrink-0" />
                <span className="truncate">{siteCurto(perfil.website)}</span>
              </a>
            )}
            {instagram && (
              <a
                href={instagram}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(contato, "col-span-2 min-w-0")}
              >
                <AtSign aria-hidden className="size-4 shrink-0" />
                <span className="truncate">{perfil?.instagram}</span>
              </a>
            )}
          </nav>
        )}
      </Card>

      {perfil?.pix_key && (
        <Card className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 basis-48">
            <p className="text-sm font-semibold">Sua chave PIX</p>
            <p className="font-medium break-all text-ink-muted">{perfil.pix_key}</p>
          </div>
          <BotaoCopiar
            texto={perfil.pix_key}
            acao="Copiar chave PIX"
            aviso="Chave PIX copiada."
            className="w-full sm:w-auto"
          />
        </Card>
      )}

      {completude.proximaDica && (
        <Card className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold">Perfil preenchido</p>
            <p className="text-sm text-ink-muted tabular-nums">
              {completude.feitos} de {completude.total}
            </p>
          </div>
          <div
            role="progressbar"
            aria-label="Perfil preenchido"
            aria-valuemin={0}
            aria-valuemax={completude.total}
            aria-valuenow={completude.feitos}
            className="flex gap-1.5"
          >
            {Array.from({ length: completude.total }, (_, i) => (
              <span
                key={i}
                className={cn("h-2 flex-1 rounded-full", i < completude.feitos ? "bg-brand" : "bg-line/70")}
              />
            ))}
          </div>
          <p className="text-sm text-ink-muted">Próximo passo: {completude.proximaDica}</p>
        </Card>
      )}

      <section aria-labelledby="titulo-pratica" className="space-y-3">
        <h2 id="titulo-pratica" className="text-base font-bold">
          Sua prática no Sincro
        </h2>
        <ul className="grid grid-cols-3 gap-3">
          {numeros.map(({ icon: Icon, valor, rotulo, href }) => (
            <li key={href}>
              <Link href={href} className="block h-full rounded-card focus-visible:outline-offset-4">
                <Card className="h-full space-y-1 p-4 sm:p-5">
                  <Icon aria-hidden className="size-5 text-brand" />
                  <p className="text-2xl font-bold tabular-nums">{valor}</p>
                  <p className="text-xs leading-snug text-ink-muted">{rotulo}</p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
        {desde && (
          <p className="flex items-center gap-2 text-sm text-ink-muted">
            <CalendarHeart aria-hidden className="size-4 text-brand" /> No Sincro desde {desde}.
          </p>
        )}
      </section>

      <Disclosure
        defaultOpen={vazio}
        summary={<span className="font-semibold">{vazio ? "Preencher perfil" : "Editar perfil"}</span>}
      >
        <ActionForm action={salvarPerfil} className="space-y-8">
          <Secao titulo="Conta">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Seu nome" name="fullName" required autoComplete="name" defaultValue={user.name} />
              <FormField
                label="Nome do consultório ou da sua marca"
                name="workspaceName"
                required
                autoComplete="organization"
                defaultValue={workspace.name}
              />
            </div>
            <FormSelect label="Fuso horário" name="timezone" options={FUSOS} defaultValue={workspace.timezone} />
            {user.email && (
              <p className="text-sm text-ink-muted">
                E-mail de login: <span className="font-medium text-ink">{user.email}</span>
              </p>
            )}
          </Secao>

          <Secao titulo="Apresentação">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Como você se apresenta"
                name="professionalTitle"
                placeholder="Psicóloga clínica"
                autoComplete="organization-title"
                defaultValue={perfil?.professional_title ?? ""}
              />
              <FormField
                label="Registro no conselho"
                name="councilRegistration"
                placeholder="CRP 06/123456"
                autoComplete="off"
                defaultValue={perfil?.council_registration ?? ""}
              />
            </div>
            <FormField
              label="Especialidades"
              name="specialties"
              hint="Separe por vírgulas. Ex.: ansiedade, luto, avaliação neuropsicológica"
              autoComplete="off"
              defaultValue={perfil?.specialties ?? ""}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Abordagem"
                name="approach"
                placeholder="TCC, psicanálise, ACT…"
                autoComplete="off"
                defaultValue={perfil?.approach ?? ""}
              />
              <FormField
                label="Público que atende"
                name="audience"
                placeholder="Adultos e adolescentes"
                autoComplete="off"
                defaultValue={perfil?.audience ?? ""}
              />
            </div>
            <FormTextArea
              label="Apresentação curta"
              name="bio"
              rows={4}
              maxLength={1000}
              hint="Até 1000 caracteres. Útil para colar em plataformas e redes."
              defaultValue={perfil?.bio ?? ""}
            />
          </Secao>

          <Secao titulo="Contato de trabalho">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Telefone / WhatsApp"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(11) 98888-7777"
                defaultValue={perfil?.phone ?? ""}
              />
              <FormField
                label="E-mail de contato"
                name="contactEmail"
                type="email"
                inputMode="email"
                autoComplete="email"
                hint="Pode ser diferente do e-mail de login."
                defaultValue={perfil?.contact_email ?? ""}
              />
              <FormField
                label="Site"
                name="website"
                inputMode="url"
                autoComplete="url"
                placeholder="seusite.com.br"
                defaultValue={perfil?.website ?? ""}
              />
              <FormField
                label="Instagram"
                name="instagram"
                autoComplete="off"
                autoCapitalize="none"
                placeholder="@seu.perfil"
                defaultValue={perfil?.instagram ? `@${perfil.instagram}` : ""}
              />
            </div>
          </Secao>

          <Secao titulo="Recebimento">
            <FormField
              label="Chave PIX"
              name="pixKey"
              autoComplete="off"
              autoCapitalize="none"
              hint="E-mail, telefone, CPF/CNPJ ou chave aleatória. Fica aqui para copiar com um toque."
              defaultValue={perfil?.pix_key ?? ""}
            />
          </Secao>

          <SubmitButton className="w-full sm:w-auto">Salvar perfil</SubmitButton>
        </ActionForm>
      </Disclosure>
    </div>
  );
}

import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { destinationAfterConfirm, invalidLinkNotice } from "@/modules/auth/recovery";

const ALLOWED_TYPES: EmailOtpType[] = ["signup", "email", "email_change", "recovery", "invite"];

/**
 * Recebe o link de confirmação enviado por e-mail.
 * Aceita os dois formatos do Supabase: `code` (PKCE, template padrão) e `token_hash`.
 * Links de recuperação de senha seguem para /redefinir-senha.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const route = { type, tipo: params.get("tipo") };
  const invalid = new URL(`/entrar?aviso=${invalidLinkNotice(route)}`, request.url);

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(destinationAfterConfirm(route), request.url));
    return NextResponse.redirect(invalid);
  }

  if (tokenHash && type && ALLOWED_TYPES.includes(type)) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      return NextResponse.redirect(new URL(destinationAfterConfirm(route), request.url));
    }
  }

  return NextResponse.redirect(invalid);
}

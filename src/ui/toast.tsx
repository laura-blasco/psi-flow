"use client";

import { CheckCircle2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const EVENT = "sincro:aviso";

/**
 * Mostra um aviso curto de sucesso. Funciona mesmo quando o formulário que
 * salvou some da tela (ex.: o primeiro item de uma lista troca o formulário de lugar).
 */
export function showToast(message: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: message }));
}

/** Área de avisos, montada uma vez no layout. Fica acima da barra inferior no celular. */
export function Toaster() {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    function onToast(event: Event) {
      const message = (event as CustomEvent<string>).detail;
      setToast({ id: Date.now(), message });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), 3500);
    }
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      clearTimeout(timer.current);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-5 lg:bottom-8 lg:pl-72"
    >
      {toast && (
        <p
          key={toast.id}
          className="pointer-events-auto flex max-w-sm items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-surface shadow-lifted motion-safe:animate-surgir"
        >
          <CheckCircle2 aria-hidden className="size-4 shrink-0 text-on-brand" />
          {toast.message}
        </p>
      )}
    </div>
  );
}

/**
 * Aviso vindo de um redirecionamento (?aviso=...): mostra uma vez e limpa a URL,
 * para não reaparecer quando a página atualiza por outra ação.
 */
export function ToastFromQuery({ messages }: { messages: Record<string, string> }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const key = params.get("aviso");

  useEffect(() => {
    if (!key) return;
    const message = messages[key];
    if (message) showToast(message);
    const next = new URLSearchParams(params);
    next.delete("aviso");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [key, messages, params, pathname, router]);

  return null;
}

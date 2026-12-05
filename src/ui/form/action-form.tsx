"use client";

import {
  createContext,
  startTransition,
  useActionState,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ComponentProps,
  type FormEvent,
} from "react";

import type { FormState } from "@/lib/forms/form-state";

import { Button } from "../button";
import { cn } from "../cn";
import { Field } from "../field";
import { Select } from "../select";
import { TextArea } from "../textarea";
import { showToast } from "../toast";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

const FormCtx = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });

type ActionFormProps = Omit<ComponentProps<"form">, "action" | "onSubmit"> & {
  action: Action;
  /** Limpa os campos depois de salvar (formulários de "adicionar"). */
  resetOnSuccess?: boolean;
  /** Mostra a mensagem de sucesso devolvida pela ação. */
  showSuccess?: boolean;
};

/**
 * Formulário ligado a uma Server Action. Diferente do <form action> puro,
 * não apaga o que foi digitado quando há erro de validação: só limpa ao salvar,
 * se pedido. Sem JavaScript, o envio nativo continua funcionando.
 */
export function ActionForm({
  action,
  resetOnSuccess,
  showSuccess = true,
  children,
  className,
  ...props
}: ActionFormProps) {
  // O aviso de sucesso vai para a área global de avisos: assim aparece mesmo
  // quando a lista se reorganiza e este formulário é desmontado.
  const withToast = useCallback(
    async (prev: FormState, data: FormData) => {
      const next = await action(prev, data);
      if (showSuccess && next.savedAt && next.message) showToast(next.message);
      return next;
    },
    [action, showSuccess],
  );
  const [state, formAction, pending] = useActionState(withToast, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state.savedAt || !resetOnSuccess || !ref.current) return;
    ref.current.reset();
    ref.current.querySelector<HTMLElement>("input:not([type=hidden]), textarea")?.focus();
  }, [state.savedAt, resetOnSuccess]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form ref={ref} action={formAction} onSubmit={onSubmit} noValidate className={className} {...props}>
      <FormCtx.Provider value={{ state, pending }}>
        {state.error && (
          <p
            role="alert"
            className="mb-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger motion-safe:animate-surgir"
          >
            {state.error}
          </p>
        )}
        {children}
      </FormCtx.Provider>
    </form>
  );
}

export function useFormCtx() {
  return useContext(FormCtx);
}

export function FormField(props: Omit<ComponentProps<typeof Field>, "error">) {
  const { state } = useFormCtx();
  return <Field {...props} error={state.fieldErrors?.[props.name]} />;
}

export function FormTextArea(props: Omit<ComponentProps<typeof TextArea>, "error">) {
  const { state } = useFormCtx();
  return <TextArea {...props} error={state.fieldErrors?.[props.name]} />;
}

export function FormSelect(props: Omit<ComponentProps<typeof Select>, "error">) {
  const { state } = useFormCtx();
  return <Select {...props} error={state.fieldErrors?.[props.name]} />;
}

export function SubmitButton({
  children,
  pendingText = "Salvando…",
  className,
  ...props
}: ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormCtx();
  return (
    <Button type="submit" disabled={pending} className={cn(className)} {...props}>
      {pending ? pendingText : children}
    </Button>
  );
}

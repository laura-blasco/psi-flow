import { getImageProps } from "next/image";

import { cn } from "../cn";
import cerebroMeditando from "./cerebro-meditando.webp";

/**
 * Ilustração decorativa da área pública: um cerebrozinho meditando.
 * As bordas se dissolvem no fundo com uma máscara radial.
 *
 * Usa getImageProps em vez de <Image>: o componente injeta um atributo
 * `style`, que a nossa CSP (style-src com nonce) bloqueia.
 */
export function CalmIllustration({
  className,
  sizes,
  lazy = false,
}: {
  className?: string;
  sizes: string;
  /** Use em ilustrações fora da primeira dobra ou escondidas no celular. */
  lazy?: boolean;
}) {
  const { props } = getImageProps({
    src: cerebroMeditando,
    alt: "",
    sizes,
    loading: lazy ? "lazy" : "eager",
    fetchPriority: lazy ? "auto" : "high",
  });

  return (
    // eslint-disable-next-line @next/next/no-img-element -- ver comentário acima
    <img
      {...props}
      style={undefined}
      alt=""
      className={cn(
        "h-auto [mask-image:radial-gradient(closest-side,black_70%,transparent_100%)] select-none motion-safe:animate-flutuar",
        className,
      )}
    />
  );
}

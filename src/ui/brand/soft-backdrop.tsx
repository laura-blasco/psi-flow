/** Manchas de luz pêssego e rosa atrás do conteúdo. Puramente decorativo. */
export function SoftBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-28 -left-24 size-96 rounded-full bg-peach/50 blur-3xl" />
      <div className="absolute top-1/3 -right-32 size-80 rounded-full bg-sage/40 blur-3xl" />
      <div className="absolute -right-28 -bottom-28 size-96 rounded-full bg-blush/45 blur-3xl" />
    </div>
  );
}

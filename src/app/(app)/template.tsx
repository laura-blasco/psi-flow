/** Recriado a cada navegação: a página nova entra deslizando de leve. */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="motion-safe:animate-surgir">{children}</div>;
}

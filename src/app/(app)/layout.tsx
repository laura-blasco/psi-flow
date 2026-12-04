import { requireUser } from "@/lib/auth/current-user";
import { AppShell } from "@/ui/shell/app-shell";

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <AppShell userName={user.name}>{children}</AppShell>;
}

import { CalmIllustration } from "../brand/calm-illustration";
import { Card } from "../card";

export function ComingSoon({ title, description, stage }: { title: string; description: string; stage: string }) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <Card className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
        <CalmIllustration lazy sizes="96px" className="w-24 shrink-0" />
        <div className="space-y-2">
          <p className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong">
            {stage}
          </p>
          <p className="text-sm text-ink-muted">{description}</p>
        </div>
      </Card>
    </div>
  );
}

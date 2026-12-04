import { Card } from "../card";

export function ComingSoon({ title, description, stage }: { title: string; description: string; stage: string }) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <Card className="space-y-2">
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">{stage}</p>
        <p className="text-sm text-ink-muted">{description}</p>
      </Card>
    </div>
  );
}

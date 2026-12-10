import type { ReactNode } from "react";

type Props = { title: string; body?: string; action?: ReactNode };

export function EmptyState({ title, body, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
      <p className="font-display text-xl font-semibold">{title}</p>
      {body ? <p className="max-w-sm text-sm text-muted-foreground">{body}</p> : null}
      {action}
    </div>
  );
}

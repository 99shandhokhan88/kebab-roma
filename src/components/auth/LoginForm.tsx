"use client";

import { useActionState } from "react";
import { signInWithEmail, signInWithGoogle, type EmailLoginState } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";

const initialState: EmailLoginState = { status: "idle" };

type Props = {
  next: string;
  googleEnabled: boolean;
  errorMessage?: string;
};

export function LoginForm({ next, googleEnabled, errorMessage }: Props) {
  const [state, formAction, pending] = useActionState(signInWithEmail, initialState);

  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-xl border border-mint/40 bg-surface p-4 text-mint">
        {copy.auth.linkSent(state.email)}
      </p>
    );
  }

  const message = state.status === "error" ? state.message : errorMessage;

  return (
    <div className="flex flex-col gap-6">
      {message ? (
        <p role="alert" className="rounded-xl border border-danger/40 bg-surface p-3 text-sm text-danger">
          {message}
        </p>
      ) : null}

      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <label htmlFor="email" className="text-sm font-medium">
          {copy.auth.emailLabel}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder={copy.auth.emailPlaceholder}
          className="min-h-11 rounded-xl border bg-surface-2 px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <Button type="submit" disabled={pending} className="min-h-11 text-base">
          {pending ? copy.auth.sending : copy.auth.sendLink}
        </Button>
      </form>

      {googleEnabled ? (
        <>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {copy.auth.or}
            <span className="h-px flex-1 bg-border" />
          </div>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <Button type="submit" variant="secondary" className="min-h-11 w-full text-base">
              {copy.auth.google}
            </Button>
          </form>
        </>
      ) : null}
    </div>
  );
}

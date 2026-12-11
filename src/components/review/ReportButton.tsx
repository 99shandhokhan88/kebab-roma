"use client";

import Link from "next/link";
import { Flag } from "lucide-react";
import { useActionState, useId, useRef } from "react";
import { reportContent, type ReportState } from "@/actions/reports";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";
import { REPORT_REASON_MAX, REPORT_REASON_MIN } from "@/lib/validation/review";

type Props = {
  target: "review" | "place";
  id: string;
  signedIn: boolean;
  loginHref: string;
};

const initialState: ReportState = { status: "idle" };

const triggerClass =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs text-muted-foreground hover:bg-surface-2 hover:text-foreground";

/** "Segnala" su recensioni e locali (SPEC §6). Nessun nascondimento automatico. */
export function ReportButton({ target, id, signedIn, loginHref }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const reasonId = useId();
  const [state, formAction, pending] = useActionState(reportContent, initialState);

  if (!signedIn) {
    return (
      <Link href={loginHref} className={triggerClass} title={copy.report.signIn}>
        <Flag aria-hidden className="size-3.5" />
        {copy.report.button}
      </Link>
    );
  }

  const title = target === "review" ? copy.report.titleReview : copy.report.titlePlace;

  return (
    <>
      <button
        type="button"
        className={triggerClass}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <Flag aria-hidden className="size-3.5" />
        {copy.report.button}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border bg-card p-0 text-foreground backdrop:bg-black/70"
      >
        <div className="flex flex-col gap-4 p-5">
          <h2 id={titleId} className="text-lg">
            {title}
          </h2>
          {state.status === "sent" ? (
            <>
              <p role="status" className="text-mint">
                {copy.report.sent}
              </p>
              <Button type="button" variant="secondary" className="min-h-11" onClick={() => dialogRef.current?.close()}>
                {copy.report.cancel}
              </Button>
            </>
          ) : (
            <form action={formAction} className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">{copy.report.intro}</p>
              <input type="hidden" name="target" value={target} />
              <input type="hidden" name="id" value={id} />
              <label htmlFor={reasonId} className="text-sm font-medium">
                {copy.report.reasonLabel}
              </label>
              <textarea
                id={reasonId}
                name="reason"
                required
                minLength={REPORT_REASON_MIN}
                maxLength={REPORT_REASON_MAX}
                rows={3}
                placeholder={copy.report.reasonPlaceholder}
                className="rounded-xl border bg-surface-2 p-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              {state.status === "error" ? (
                <p role="alert" className="text-sm text-danger">
                  {state.message}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11"
                  onClick={() => dialogRef.current?.close()}
                >
                  {copy.report.cancel}
                </Button>
                <Button type="submit" disabled={pending} className="min-h-11">
                  {pending ? copy.report.sending : copy.report.send}
                </Button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}

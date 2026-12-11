"use client";

import { useActionState, useState } from "react";
import { deleteReview, type DeleteReviewState } from "@/actions/reviews";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";

const initialState: DeleteReviewState = { status: "idle" };

/** Cancellazione della propria recensione, con conferma in due passi. */
export function DeleteReviewForm({ reviewId }: { reviewId: string }) {
  const [state, formAction, pending] = useActionState(deleteReview, initialState);
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button type="button" variant="destructive" className="min-h-11 w-fit" onClick={() => setConfirming(true)}>
        {copy.reviewForm.delete}
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-xl border border-danger/40 bg-surface p-4">
      <input type="hidden" name="reviewId" value={reviewId} />
      <p className="text-sm">{copy.reviewForm.deleteConfirm}</p>
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirming(false)}>
          {copy.reviewForm.cancel}
        </Button>
        <Button type="submit" variant="destructive" disabled={pending} className="min-h-11">
          {pending ? copy.reviewForm.deleting : copy.reviewForm.deleteYes}
        </Button>
      </div>
    </form>
  );
}

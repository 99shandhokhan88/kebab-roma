"use server";

import { revalidateTag, updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { reachedDailyLimit } from "@/lib/daily-limits";
import { dbErrorKey } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { voteSchema } from "@/lib/validation/review";
import { voteOperation, type MyVote, type VoteState } from "@/lib/votes";

export type VoteResult = { ok: true; state: VoteState } | { ok: false; message: string };

/**
 * Voto utile (+1) / non utile (−1). Ripremere lo stesso voto lo toglie (SPEC §6).
 * Contatori e punti dell'autore li aggiornano i trigger; qui si rileggono i contatori.
 */
export async function voteReview(reviewId: string, value: number): Promise<VoteResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: copy.votes.signIn };

  const parsed = voteSchema.safeParse({ reviewId, value });
  if (!parsed.success) return { ok: false, message: copy.errors.invalid };
  const { reviewId: id, value: pressed } = parsed.data;

  const supabase = await createClient();
  const { data: review } = await supabase
    .from("reviews")
    .select("place_id, user_id, is_hidden")
    .eq("id", id)
    .maybeSingle();
  if (!review || review.is_hidden) return { ok: false, message: copy.errors.hiddenReviewVote };
  if (review.user_id === user.id) return { ok: false, message: copy.errors.ownReviewVote };

  const { data: existing } = await supabase
    .from("review_votes")
    .select("value")
    .eq("review_id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  const current: MyVote = existing ? (existing.value === 1 ? 1 : -1) : 0;
  const op = voteOperation(current, pressed);

  if (op === "insert" && (await reachedDailyLimit(supabase, "review_votes", user.id))) {
    return { ok: false, message: copy.errors.dailyVoteLimit };
  }

  const votes = supabase.from("review_votes");
  const { error } =
    op === "insert"
      ? await votes.insert({ review_id: id, user_id: user.id, value: pressed })
      : op === "update"
        ? await votes.update({ value: pressed }).eq("review_id", id).eq("user_id", user.id)
        : await votes.delete().eq("review_id", id).eq("user_id", user.id);
  if (error) return { ok: false, message: copy.errors[dbErrorKey(error)] };

  const { data: counts } = await supabase.from("reviews").select("upvotes, downvotes").eq("id", id).single();

  // La scheda si ridisegna con i contatori nuovi; punteggi e classifiche (cambiano solo se cambia il
  // livello dell'autore) si aggiornano in background.
  updateTag(`reviews:${review.place_id}`);
  revalidateTag("places", "max");
  revalidateTag("reviewers", "max");

  const mine: MyVote = op === "delete" ? 0 : pressed;
  return { ok: true, state: { up: counts?.upvotes ?? 0, down: counts?.downvotes ?? 0, mine } };
}

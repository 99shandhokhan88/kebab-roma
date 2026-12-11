"use server";

import { revalidateTag, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { reachedDailyLimit } from "@/lib/daily-limits";
import { dbErrorKey } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { reviewFormToObject, reviewSchema, uuidSchema, type ReviewField } from "@/lib/validation/review";

export type ReviewFormState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors: Partial<Record<ReviewField, string>> };

function fieldMessage(field: ReviewField): string {
  if (field.startsWith("rating_")) return copy.reviewForm.errors.rating;
  if (field === "place") return copy.errors.placeNotFound;
  return copy.reviewForm.errors[field as Exclude<ReviewField, `rating_${string}` | "place">];
}

/** Pubblico: elenco, schede, classifica e profili cambiano quando cambia una recensione. */
function invalidateAfterReviewChange(placeId: string, username: string) {
  updateTag("places");
  updateTag(`reviews:${placeId}`);
  updateTag(`user:${username}`);
  revalidateTag("reviewers", "max");
}

/** Crea o modifica la recensione dell'utente per un locale (una per utente per locale). */
export async function saveReview(_prev: ReviewFormState, formData: FormData): Promise<ReviewFormState> {
  const raw = reviewFormToObject(formData);
  const user = await getCurrentUser();
  if (!user) {
    const slug = typeof raw.place === "string" ? raw.place : "";
    redirect(`/auth/login?next=${encodeURIComponent(`/kebabbari/${slug}/recensisci`)}`);
  }

  const parsed = reviewSchema(new Date()).safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<ReviewField, string>> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as ReviewField | undefined;
      if (field && !fieldErrors[field]) fieldErrors[field] = fieldMessage(field);
    }
    return { status: "error", message: copy.reviewForm.errors.form, fieldErrors };
  }
  const input = parsed.data;

  const supabase = await createClient();
  const { data: place } = await supabase
    .from("places")
    .select("id, slug")
    .eq("slug", input.place)
    .eq("status", "published")
    .maybeSingle();
  if (!place) return { status: "error", message: copy.errors.placeNotFound, fieldErrors: {} };

  const { count: existing } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("place_id", place.id)
    .eq("user_id", user.id);
  if (!existing && (await reachedDailyLimit(supabase, "reviews", user.id))) {
    return { status: "error", message: copy.errors.dailyReviewLimit, fieldErrors: {} };
  }

  const { error } = await supabase.rpc("save_review", {
    p_place: place.id,
    p_rating_meat: input.rating_meat,
    p_rating_bread: input.rating_bread,
    p_rating_sauce: input.rating_sauce,
    p_rating_value: input.rating_value,
    p_body: input.body,
    p_format: input.format,
    p_visited_on: input.visited_on,
    p_ingredients: input.ingredients,
    p_price_paid: input.price_paid,
    p_portion: input.portion,
    p_meat_cut_fresh: input.meat_cut_fresh,
  });
  if (error) return { status: "error", message: copy.errors[dbErrorKey(error)], fieldErrors: {} };

  invalidateAfterReviewChange(place.id, user.profile.username);
  redirect(`/kebabbari/${place.slug}#recensioni`);
}

export type DeleteReviewState = { status: "idle" } | { status: "error"; message: string };

/** Cancella la propria recensione (RLS: solo l'autore). Le penalità già prese restano (SPEC §4). */
export async function deleteReview(_prev: DeleteReviewState, formData: FormData): Promise<DeleteReviewState> {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const id = uuidSchema.safeParse(formData.get("reviewId"));
  if (!id.success) return { status: "error", message: copy.errors.reviewNotFound };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .delete()
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("place_id, place:places(slug)")
    .maybeSingle();
  if (error) return { status: "error", message: copy.errors[dbErrorKey(error)] };
  if (!data) return { status: "error", message: copy.errors.reviewNotFound };

  invalidateAfterReviewChange(data.place_id, user.profile.username);
  redirect(data.place ? `/kebabbari/${data.place.slug}#recensioni` : "/account");
}

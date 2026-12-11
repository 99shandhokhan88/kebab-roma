import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DeleteReviewForm } from "@/components/review/DeleteReviewForm";
import { ReviewForm, type ReviewFormValues } from "@/components/review/ReviewForm";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { getPlaceBySlug } from "@/lib/places";
import { getMyReview, getSelectableIngredients } from "@/lib/reviews";
import { romeDate } from "@/lib/scoring";

export const metadata: Metadata = {
  title: copy.reviewForm.metaTitle,
  robots: { index: false },
};

async function ReviewFormContent({ params }: PageProps<"/kebabbari/[slug]/recensisci">) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/kebabbari/${slug}/recensisci`)}`);

  const place = await getPlaceBySlug(slug);
  if (!place) notFound();
  // Si recensiscono solo locali pubblicati (SPEC §3)
  if (place.status !== "published") redirect(`/kebabbari/${slug}`);

  const [ingredients, existing] = await Promise.all([getSelectableIngredients(), getMyReview(place.id, user.id)]);
  const today = romeDate(new Date());

  const initial: ReviewFormValues = existing
    ? {
        rating_meat: existing.rating_meat,
        rating_bread: existing.rating_bread,
        rating_sauce: existing.rating_sauce,
        rating_value: existing.rating_value,
        body: existing.body,
        format: existing.format,
        price_paid: existing.price_paid === null ? "" : String(existing.price_paid).replace(".", ","),
        portion: existing.portion ?? "",
        meat_cut_fresh: existing.meat_cut_fresh === null ? "" : existing.meat_cut_fresh ? "si" : "no",
        visited_on: existing.visited_on,
        ingredients: existing.ingredients,
      }
    : {
        rating_meat: 6,
        rating_bread: 6,
        rating_sauce: 6,
        rating_value: 6,
        body: "",
        format: "",
        price_paid: "",
        portion: "",
        meat_cut_fresh: "",
        visited_on: today,
        ingredients: [],
      };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Link href={`/kebabbari/${slug}`} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← {place.name}
        </Link>
        <h1 className="text-2xl">
          {existing ? copy.reviewForm.titleEdit(place.name) : copy.reviewForm.titleNew(place.name)}
        </h1>
        {existing ? null : <p className="text-muted-foreground">{copy.reviewForm.intro}</p>}
      </header>
      <ReviewForm
        placeSlug={slug}
        ingredients={ingredients}
        initial={initial}
        isEdit={existing !== null}
        verificationAtRisk={existing?.verification === "approved" || existing?.verification === "pending"}
        today={today}
      />
      {existing ? <DeleteReviewForm reviewId={existing.id} /> : null}
    </div>
  );
}

export default function ReviewPage(props: PageProps<"/kebabbari/[slug]/recensisci">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Skeleton className="h-[40rem] w-full rounded-xl" />}>
        <ReviewFormContent {...props} />
      </Suspense>
    </div>
  );
}

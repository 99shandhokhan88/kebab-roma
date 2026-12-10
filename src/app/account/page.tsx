import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/actions/auth";
import { TrustBadge } from "@/components/review/TrustBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";

export const metadata: Metadata = {
  title: copy.account.title,
  robots: { index: false },
};

const dateFormat = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Rome",
});

async function AccountContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/account");

  const { profile } = user;
  const stats = [
    { label: copy.account.points, value: profile.trust_points },
    { label: copy.account.reviews, value: profile.review_count },
    { label: copy.account.verified, value: profile.verified_review_count },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="font-display text-2xl font-bold" data-testid="account-username">
          {profile.username}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <TrustBadge level={user.level} />
          {user.isAdmin ? (
            <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
              {copy.account.admin}
            </span>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {copy.account.memberSince(dateFormat.format(new Date(profile.created_at)))}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border bg-card p-3">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="font-display text-2xl font-bold tabular">{s.value}</dd>
          </div>
        ))}
      </dl>

      <p className="text-sm text-muted-foreground">{copy.account.comingSoon}</p>

      <form action={signOut}>
        <Button type="submit" variant="secondary" className="min-h-11">
          {copy.auth.signOut}
        </Button>
      </form>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl">{copy.account.title}</h1>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <AccountContent />
      </Suspense>
    </div>
  );
}

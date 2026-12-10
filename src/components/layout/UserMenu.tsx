import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";

/** Stato di login nell'header. Legge i cookie: va dentro <Suspense>. */
export async function UserMenu() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <Link
        href="/auth/login"
        className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
      >
        {copy.auth.signIn}
      </Link>
    );
  }

  return (
    <Link
      href="/account"
      aria-label={copy.auth.userMenuLabel}
      className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium hover:bg-surface-2"
      data-testid="user-menu"
    >
      <span
        aria-hidden
        className="flex size-8 items-center justify-center rounded-full bg-surface-2 font-display text-sm uppercase"
      >
        {user.profile.username.slice(0, 1)}
      </span>
      <span className="hidden sm:inline">{user.profile.username}</span>
    </Link>
  );
}

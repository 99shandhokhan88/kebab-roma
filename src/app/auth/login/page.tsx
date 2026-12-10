import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { getPublicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/validation/auth";

export const metadata: Metadata = {
  title: copy.auth.signIn,
  robots: { index: false },
};

async function LoginContent({ searchParams }: PageProps<"/auth/login">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);

  if (await getCurrentUser()) redirect(next);

  const errorMessage =
    params.error === "callback"
      ? copy.auth.callbackError
      : params.error
        ? copy.auth.genericError
        : undefined;

  return (
    <LoginForm
      next={next}
      googleEnabled={getPublicEnv().NEXT_PUBLIC_AUTH_GOOGLE_ENABLED}
      errorMessage={errorMessage}
    />
  );
}

export default function LoginPage(props: PageProps<"/auth/login">) {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl">{copy.auth.loginTitle}</h1>
        <p className="text-muted-foreground">{copy.auth.loginIntro}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-36 w-full rounded-xl" />}>
        <LoginContent {...props} />
      </Suspense>
      <p className="text-xs text-muted-foreground">{copy.auth.privacyNote}</p>
    </div>
  );
}

"use server";

import { redirect } from "next/navigation";
import { copy } from "@/lib/copy";
import { getPublicEnv, siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { emailLoginSchema, safeNextPath } from "@/lib/validation/auth";

export type EmailLoginState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string };

function callbackUrl(next: string): string {
  const url = new URL(siteUrl("/auth/callback"));
  if (next !== "/") url.searchParams.set("next", next);
  return url.toString();
}

/** Magic link via email (SPEC: niente password). */
export async function signInWithEmail(
  _prev: EmailLoginState,
  formData: FormData,
): Promise<EmailLoginState> {
  const parsed = emailLoginSchema.safeParse({
    email: formData.get("email"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return { status: "error", message: copy.auth.invalidEmail };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: callbackUrl(parsed.data.next), shouldCreateUser: true },
  });
  if (error) {
    return { status: "error", message: copy.auth.genericError };
  }
  return { status: "sent", email: parsed.data.email };
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  if (!getPublicEnv().NEXT_PUBLIC_AUTH_GOOGLE_ENABLED) {
    redirect("/auth/login?error=google");
  }
  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(next) },
  });
  if (error || !data.url) {
    redirect("/auth/login?error=google");
  }
  redirect(data.url);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

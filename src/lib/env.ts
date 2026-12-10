import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_AUTH_GOOGLE_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * Variabili pubbliche (finiscono nel bundle del browser).
 * Vanno lette per nome esplicito, altrimenti Next.js non le sostituisce in build.
 */
function readPublicEnv() {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    NEXT_PUBLIC_AUTH_GOOGLE_ENABLED: process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED || undefined,
  };
}

export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse(readPublicEnv());
}

export function hasPublicEnv(): boolean {
  return publicEnvSchema.safeParse(readPublicEnv()).success;
}

/** URL assoluto sul sito (mai costruito dall'header Host della richiesta). */
export function siteUrl(path = "/"): string {
  return new URL(path, getPublicEnv().NEXT_PUBLIC_SITE_URL).toString();
}

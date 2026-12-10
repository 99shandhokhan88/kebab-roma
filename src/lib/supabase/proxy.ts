import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv, hasPublicEnv } from "@/lib/env";

/**
 * Aggiorna la sessione Supabase (refresh del token) a ogni richiesta.
 * Non fa controlli di accesso: quelli stanno nelle pagine/azioni lato server e nelle RLS.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Senza Supabase configurato (es. primo avvio) il sito resta navigabile.
  if (!hasPublicEnv()) return response;

  const env = getPublicEnv();
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // no-cache sulle risposte che scrivono cookie di sessione
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Non mettere codice tra createServerClient e getClaims: serve a rinnovare il token.
  await supabase.auth.getClaims();

  return response;
}

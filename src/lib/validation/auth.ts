import { z } from "zod";

/** Percorso interno sicuro per il redirect dopo il login (niente open redirect). */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (value.length > 200 || /[\r\n]/.test(value)) return "/";
  if (value.startsWith("/auth/")) return "/";
  return value;
}

export const emailLoginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  next: z.string().optional().transform(safeNextPath),
});

export type EmailLoginInput = z.infer<typeof emailLoginSchema>;

"use server";

import { getCurrentUser } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { reachedDailyLimit } from "@/lib/daily-limits";
import { dbErrorKey } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { reportSchema } from "@/lib/validation/review";

export type ReportState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; message: string };

/** Segnala una recensione o un locale (una volta per utente per contenuto, SPEC §6). */
export async function reportContent(_prev: ReportState, formData: FormData): Promise<ReportState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", message: copy.report.signIn };

  const parsed = reportSchema.safeParse({
    target: formData.get("target"),
    id: formData.get("id"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    const reasonIssue = parsed.error.issues.some((i) => i.path[0] === "reason");
    return { status: "error", message: reasonIssue ? copy.report.invalidReason : copy.errors.invalid };
  }
  const { target, id, reason } = parsed.data;

  const supabase = await createClient();
  if (await reachedDailyLimit(supabase, "reports", user.id)) {
    return { status: "error", message: copy.errors.dailyReportLimit };
  }

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    reason,
    ...(target === "review" ? { review_id: id } : { place_id: id }),
  });
  if (error) {
    const key = dbErrorKey(error);
    return { status: "error", message: key === "duplicate" ? copy.report.already : copy.errors[key] };
  }
  return { status: "sent" };
}

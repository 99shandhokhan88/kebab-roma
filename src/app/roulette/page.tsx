import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/common/EmptyState";
import { copy } from "@/lib/copy";

export const metadata: Metadata = { title: copy.nav.roulette };

/** Segnaposto: la Roulette arriva in fase 5. Evita un 404 dalla barra di navigazione. */
export default function RoulettePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl md:text-4xl">{copy.nav.roulette}</h1>
      <EmptyState
        title={copy.comingSoon.roulette}
        action={
          <Link href="/classifica" className="text-sm text-primary underline-offset-4 hover:underline">
            {copy.comingSoon.back}
          </Link>
        }
      />
    </div>
  );
}

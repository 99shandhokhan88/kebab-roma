"use client";

import Link from "next/link";
import { ThumbsDown, ThumbsUp, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useOptimistic, useState, useTransition } from "react";
import { voteReview } from "@/actions/votes";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/utils";
import { applyVote, type VoteState, type VoteValue } from "@/lib/votes";

type Props = {
  reviewId: string;
  initial: VoteState;
  /** "active": può votare · "own": è la sua recensione · "anon": non ha fatto il login */
  mode: "active" | "own" | "anon";
  loginHref: string;
};

/** Contatore che scorre in su/giù quando cambia (solo dissolvenza con reduced motion). */
function Count({ value, reduced }: { value: number; reduced: boolean }) {
  return (
    <span className="relative inline-flex h-4 min-w-[1ch] overflow-hidden tabular" aria-hidden>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          initial={reduced ? { opacity: 0 } : { y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: "-100%", opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function VoteButton({
  icon: Icon,
  label,
  countLabel,
  count,
  active,
  activeClass,
  onClick,
  reduced,
}: {
  icon: LucideIcon;
  label: string;
  countLabel: string;
  count: number;
  active: boolean;
  activeClass: string;
  onClick: () => void;
  reduced: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label} (${countLabel})`}
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
        "hover:bg-surface-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active ? activeClass : "text-muted-foreground",
      )}
    >
      <motion.span
        key={active ? "on" : "off"}
        initial={false}
        animate={active && !reduced ? { scale: [1, 1.25, 1] } : { scale: 1 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="inline-flex"
      >
        <Icon aria-hidden className="size-4" fill={active ? "currentColor" : "none"} />
      </motion.span>
      <Count value={count} reduced={reduced} />
    </button>
  );
}

/** Utile / non utile con aggiornamento ottimistico e rollback se il server rifiuta (SPEC §11). */
export function VoteButtons({ reviewId, initial, mode, loginHref }: Props) {
  // Stato confermato dal server: dalle props, o dalla risposta dell'azione.
  const [confirmed, setConfirmed] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);
  if (
    initial.up !== prevInitial.up ||
    initial.down !== prevInitial.down ||
    initial.mine !== prevInitial.mine
  ) {
    setPrevInitial(initial);
    setConfirmed(initial);
  }
  const [optimistic, setOptimistic] = useOptimistic(confirmed, applyVote);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const reduced = useReducedMotion() ?? false;

  if (mode !== "active") {
    return (
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span className="sr-only">{copy.reviewList.votesLabel}: </span>
        <span className="inline-flex min-h-11 items-center gap-1.5 px-2 tabular">
          <ThumbsUp aria-hidden className="size-4" />
          <span className="sr-only">{copy.votes.upCount(initial.up)}</span>
          <span aria-hidden>{initial.up}</span>
        </span>
        <span className="inline-flex min-h-11 items-center gap-1.5 px-2 tabular">
          <ThumbsDown aria-hidden className="size-4" />
          <span className="sr-only">{copy.votes.downCount(initial.down)}</span>
          <span aria-hidden>{initial.down}</span>
        </span>
        {mode === "anon" ? (
          <Link href={loginHref} className="min-h-11 content-center px-2 underline-offset-4 hover:underline">
            {copy.votes.signIn}
          </Link>
        ) : null}
      </div>
    );
  }

  const press = (value: VoteValue) => {
    setError(null);
    startTransition(async () => {
      setOptimistic(value);
      const result = await voteReview(reviewId, value);
      // In caso di errore l'ottimistico torna da solo allo stato confermato (rollback).
      if (result.ok) setConfirmed(result.state);
      else setError(result.message);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div role="group" aria-label={copy.votes.label} className="flex items-center" data-testid="vote-buttons">
        <VoteButton
          icon={ThumbsUp}
          label={copy.votes.up}
          countLabel={copy.votes.upCount(optimistic.up)}
          count={optimistic.up}
          active={optimistic.mine === 1}
          activeClass="text-primary"
          onClick={() => press(1)}
          reduced={reduced}
        />
        <VoteButton
          icon={ThumbsDown}
          label={copy.votes.down}
          countLabel={copy.votes.downCount(optimistic.down)}
          count={optimistic.down}
          active={optimistic.mine === -1}
          activeClass="text-danger"
          onClick={() => press(-1)}
          reduced={reduced}
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

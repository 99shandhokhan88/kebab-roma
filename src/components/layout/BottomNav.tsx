"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Dices, ListOrdered, Map, UserRound, type LucideIcon } from "lucide-react";
import { copy } from "@/lib/copy";
import { isActivePath, mainNav, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";

const icons: Record<NavItem["href"], LucideIcon> = {
  "/classifica": ListOrdered,
  "/mappa": Map,
  "/roulette": Dices,
  "/account": UserRound,
};

/**
 * Barra di navigazione in basso, solo mobile (SPEC §11).
 * Sulle rotte dinamiche il pathname si conosce solo a runtime: finché non arriva
 * si mostra la stessa barra senza voce attiva (nessuno spostamento di layout).
 */
export function BottomNav() {
  return (
    <Suspense fallback={<BottomNavBar pathname={null} />}>
      <ActiveBottomNav />
    </Suspense>
  );
}

function ActiveBottomNav() {
  return <BottomNavBar pathname={usePathname()} />;
}

function BottomNavBar({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label={copy.nav.label}
      data-testid="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-4">
        {mainNav.map((item) => {
          const Icon = icons[item.href];
          const active = pathname !== null && isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon aria-hidden className="size-5" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

import Link from "next/link";
import { copy } from "@/lib/copy";
import { mainNav } from "@/lib/nav";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link
          href="/"
          className="font-display text-xl font-bold tracking-tight"
          aria-label={copy.nav.home}
        >
          {copy.site.wordmark[0]} <span className="text-primary">{copy.site.wordmark[1]}</span>
        </Link>
        <nav aria-label={copy.nav.label} className="hidden md:block" data-testid="desktop-nav">
          <ul className="flex gap-1">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

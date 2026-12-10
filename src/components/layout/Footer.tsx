import Link from "next/link";
import { copy } from "@/lib/copy";

export function Footer() {
  return (
    <footer className="mt-16 border-t pb-24 md:pb-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
        <nav className="flex gap-4">
          <Link href="/privacy" className="inline-flex min-h-11 items-center hover:text-foreground">
            {copy.footer.privacy}
          </Link>
          <Link href="/regole" className="inline-flex min-h-11 items-center hover:text-foreground">
            {copy.footer.rules}
          </Link>
        </nav>
        <p aria-label={copy.footer.attributionsLabel} className="flex flex-wrap gap-x-3">
          <a
            href="https://www.openstreetmap.org/copyright"
            className="hover:text-foreground"
            rel="noopener noreferrer"
            target="_blank"
          >
            {copy.footer.osm}
          </a>
          <a
            href="https://carto.com/attributions"
            className="hover:text-foreground"
            rel="noopener noreferrer"
            target="_blank"
          >
            {copy.footer.carto}
          </a>
        </p>
      </div>
    </footer>
  );
}

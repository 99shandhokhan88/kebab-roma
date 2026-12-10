import { copy } from "@/lib/copy";

export type NavItem = {
  href: "/classifica" | "/mappa" | "/roulette" | "/account";
  label: string;
};

/** Voci della navigazione principale (SPEC §11: Classifica · Mappa · Roulette · Profilo). */
export const mainNav: readonly NavItem[] = [
  { href: "/classifica", label: copy.nav.ranking },
  { href: "/mappa", label: copy.nav.map },
  { href: "/roulette", label: copy.nav.roulette },
  { href: "/account", label: copy.nav.profile },
];

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

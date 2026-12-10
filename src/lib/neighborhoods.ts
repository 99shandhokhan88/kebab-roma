/**
 * Quartieri (SPEC §8). Lista fissa: deve coincidere con il check su places.neighborhood
 * (supabase/migrations/*_places.sql) — lo verifica tests/unit/neighborhoods.test.ts.
 */
export const NEIGHBORHOODS = [
  "Centro Storico",
  "Trastevere",
  "Testaccio",
  "Esquilino/Termini",
  "San Lorenzo",
  "Pigneto",
  "Torpignattara",
  "Centocelle",
  "Tuscolano",
  "Appio",
  "San Giovanni",
  "Prati",
  "Monteverde",
  "Ostiense/Garbatella",
  "EUR",
  "Nomentano",
  "Trieste/Salario",
  "Montesacro",
  "Tiburtino",
  "Flaminio",
  "Balduina/Monte Mario",
  "Primavalle",
  "Ostia",
  "Altro",
] as const;

export type Neighborhood = (typeof NEIGHBORHOODS)[number];

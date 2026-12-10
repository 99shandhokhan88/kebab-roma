export type MapPlace = {
  id: string;
  slug: string;
  name: string;
  lat: number;
  lng: number;
  /** null = "In prova" (pin tratteggiato senza numero) */
  score: number | null;
  neighborhood: string;
};

export const ROME_CENTER: [number, number] = [41.893, 12.4964];

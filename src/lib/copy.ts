/**
 * Tutti i testi dell'interfaccia (italiano). I componenti non contengono stringhe UI.
 */
export const copy = {
  site: {
    name: "Spiedo Romano",
    wordmark: ["Spiedo", "Romano"],
    tagline: "La classifica più affidabile dei kebabbari di Roma",
    description:
      "Recensioni pesate sulla fiducia: chi recensisce bene e verifica le visite conta di più.",
  },
  nav: {
    label: "Navigazione principale",
    home: "Home",
    ranking: "Classifica",
    map: "Mappa",
    roulette: "Roulette",
    profile: "Profilo",
  },
  footer: {
    attributionsLabel: "Attribuzioni",
    osm: "© OpenStreetMap contributors",
    carto: "© CARTO",
    privacy: "Privacy",
    rules: "Regole",
    rights: "Spiedo Romano",
  },
  home: {
    title: "Il kebab migliore di Roma, senza recensioni finte.",
    intro:
      "Ogni recensione pesa in base a quanto ci si può fidare di chi la scrive e se la visita è stata verificata.",
    comingSoon: "In costruzione: classifica, mappa e roulette arrivano a breve.",
    paletteTitle: "Palette",
    scoreExample: "Esempio di punteggio",
  },
  notFound: {
    title: "Pagina non trovata",
    body: "Questo spiedo non gira. Torna alla home.",
    back: "Torna alla home",
  },
  score: {
    label: (score: string) => `Punteggio ${score} su 10`,
    trial: "In prova: meno di 3 recensioni",
  },
} as const;

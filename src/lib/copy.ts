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
  trust: {
    novice: "Novizio del Cartoccio",
    taster: "Assaggiatore di Quartiere",
    sommelier: "Sommelier dello Spiedo",
    inspector: "Ispettore Supremo",
    label: (level: string) => `Livello: ${level}`,
  },
  auth: {
    signIn: "Accedi",
    signOut: "Esci",
    loginTitle: "Accedi a Spiedo Romano",
    loginIntro: "Ti mandiamo un link via email: niente password da ricordare.",
    emailLabel: "Email",
    emailPlaceholder: "tu@esempio.it",
    sendLink: "Mandami il link",
    sending: "Invio in corso…",
    linkSent: (email: string) => `Fatto! Controlla la casella di ${email} e apri il link per entrare.`,
    or: "oppure",
    google: "Continua con Google",
    invalidEmail: "Inserisci un indirizzo email valido.",
    genericError: "Qualcosa è andato storto. Riprova tra poco.",
    callbackError: "Il link non è valido o è scaduto. Richiedine uno nuovo.",
    privacyNote: "Accedendo accetti le regole della community e la privacy policy.",
    userMenuLabel: "Il tuo profilo",
  },
  account: {
    title: "Il tuo profilo",
    username: "Username",
    level: "Livello",
    points: "Punti fiducia",
    reviews: "Recensioni",
    verified: "Verificate",
    memberSince: (date: string) => `Su Spiedo Romano dal ${date}`,
    admin: "Amministratore",
    comingSoon: "Modifica username e avatar e cancellazione account arrivano nelle prossime fasi.",
  },
  loading: "Caricamento…",
} as const;

export const FC_TITLE =
  "EA SPORTS FC 27 – Standard Edition (PS5 Physical Disc)"

export const FC_SUBTITLE =
  "The new FIFA · Brand new & factory sealed · 4K + DualSense on PS5"

export const FC_DESCRIPTION = `Buy EA SPORTS FC 27 for PlayStation 5 in Cameroon — the next evolution of the world's game (the series formerly known as FIFA). Brand new and factory-sealed in its original PlayStation packaging, delivered to you in Douala, Yaoundé, Bamenda, Buea, and nationwide.

What's new in FC 27:
- All-new "The Grounds" mode: an open-world football district built for Clubs, street-style matches, skill challenges, and online play with friends.
- True-to-football gameplay: sharper player-controlled defending, smarter AI attacking runs, fluid dribbling, and a revamped two-phase corner kick system.
- Rebuilt Career Mode: smarter real-world transfer negotiations and Dynamic OVR ratings that rise and fall with actual matchday form — in Manager and Player careers.
- Ultimate Team & cross-play: build your dream squad of legends and current stars, compete in Rivals and Champions, and play across consoles with friends.
- Unrivaled authenticity: 21,000+ licensed players, 800+ clubs, 130+ stadiums, and 35+ leagues — including the UEFA Champions League, Premier League, LaLiga, Serie A, and Bundesliga.
- PS5 performance: ultra-fast SSD load times, crisp 4K visuals, lifelike animations, and immersive DualSense haptic feedback and adaptive triggers.

Specifications:
- Game: EA SPORTS FC 27 (Standard Edition)
- Platform: PlayStation 5 (PS5)
- Format: physical Blu-Ray disc — works on PS5 consoles with a disc drive (not compatible with PS5 Digital Edition)
- Condition: 100% brand new & factory sealed (original shrink-wrap with authenticity seal)
- Players: 1–4 offline multiplayer | online multiplayer & cross-play supported
- Age rating: PEGI 16

In the package:
1 × factory-sealed EA SPORTS FC 27 PS5 Blu-Ray disc in original case.

Searching for the new FIFA on PS5? This is it — EA SPORTS FC 27 is the official continuation of the FIFA series. Order your sealed PS5 disc today from Ojong Playstation on Hybreed.`

export const FC_METADATA = {
  brand: "EA Sports",
  gender: "Unisex",
  condition: "New",
  product_type: "Video Games",
  breadcrumb: ["Electronics & Gaming", "Video Games"],
  platform: "PlayStation 5",
  format: "Physical Blu-Ray disc",
  edition: "Standard Edition",
  age_rating: "PEGI 16",
  players: "1–4 offline · online cross-play",
  country_of_origin: "Imported",
}

export const FC_TAGS = [
  "fc 27",
  "fifa 27",
  "ea sports fc",
  "ps5 game",
  "ps5 disc",
  "football game",
  "video game",
  "soccer game",
  "playstation 5",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const FC_IMAGES = [1, 2, 3, 4].map(
  (i) => `${STATIC}/images/ojong-fc27-ps5/fc27-${i}.jpg`
)

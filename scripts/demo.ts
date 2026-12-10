/**
 * Fills an empty catalogue with sample jerseys, drawn as flat illustrations, so the
 * shop can be tried before the real photos exist. Refuses to run in production
 * and never touches a catalogue that already holds products.
 * Usage: npm run demo
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ProductInput } from "../shared/catalogue.ts";
import { openDb } from "../server/db.ts";
import { addPhoto, createProduct, listProducts } from "../server/store.ts";

if (process.env.NODE_ENV === "production") {
  console.error("Les exemples ne s’installent pas en production.");
  process.exit(1);
}

interface Kit {
  body: string;
  sleeve: string;
  collar: string;
  trim: string;
  pattern?: "stripes" | "hoops" | "sash" | "none";
  patternColour?: string;
  number: string;
}

function jersey(kit: Kit, back: boolean): string {
  const stripes =
    kit.pattern === "stripes"
      ? [150, 210, 270, 330, 390].map(x => `<rect x="${x}" y="120" width="30" height="420" fill="${kit.patternColour}"/>`).join("")
      : kit.pattern === "hoops"
        ? [190, 270, 350, 430].map(y => `<rect x="120" y="${y}" width="360" height="40" fill="${kit.patternColour}"/>`).join("")
        : kit.pattern === "sash"
          ? `<polygon points="150,120 230,120 470,470 470,560 400,560" fill="${kit.patternColour}"/>`
          : "";
  const neck = back ? "Q300 122 370 100" : "Q300 140 370 100";
  const body = `M230 100 ${neck} L470 140 L470 560 Q300 585 130 560 L130 140 Z`;
  const front = `
    <path d="M224 97 Q300 146 376 97" fill="none" stroke="${kit.collar}" stroke-width="16" stroke-linecap="round"/>
    <path d="M268 124 L300 182 L332 124 L320 121 L300 156 L280 121 Z" fill="${kit.collar}"/>`;
  const rear = `
    <path d="M226 98 Q300 128 374 98" fill="none" stroke="${kit.collar}" stroke-width="16" stroke-linecap="round"/>
    <text x="300" y="390" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900"
      font-size="170" fill="${kit.trim}">${kit.number}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
  <rect width="600" height="750" fill="#EEF4FB"/>
  <defs><clipPath id="b"><path d="${body}"/></clipPath></defs>
  <g transform="translate(0 55)">
  <path d="M230 100 L130 140 L40 250 L105 300 L130 270 Z" fill="${kit.sleeve}"/>
  <path d="M370 100 L470 140 L560 250 L495 300 L470 270 Z" fill="${kit.sleeve}"/>
  <path d="M40 250 L105 300 L95 312 L30 262 Z" fill="${kit.trim}"/>
  <path d="M560 250 L495 300 L505 312 L570 262 Z" fill="${kit.trim}"/>
  <g clip-path="url(#b)">
    <rect x="120" y="90" width="360" height="500" fill="${kit.body}"/>
    ${stripes}
  </g>
  <path d="${body}" fill="none" stroke="#0A326F" stroke-opacity=".18" stroke-width="3"/>
  ${back ? rear : front}
  </g>
</svg>`;
}

const samples: { input: ProductInput; kit: Kit }[] = [
  {
    input: base("Maillot domicile", "retro", "selection", "France", "France", "1998", 8900, null, true, "tres_bon"),
    kit: { body: "#1B3A8C", sleeve: "#1B3A8C", collar: "#FFFFFF", trim: "#D7263D", pattern: "none", number: "10" },
  },
  {
    input: base("Maillot domicile", "retro", "selection", "Brésil", "Brésil", "1994", 7900, null, true, "bon"),
    kit: { body: "#F4D225", sleeve: "#F4D225", collar: "#1E8C4E", trim: "#1E8C4E", pattern: "none", number: "11" },
  },
  {
    input: base("Maillot domicile", "retro", "selection", "Italie", "Italie", "1990", 7500, 8500, false, "tres_bon"),
    kit: { body: "#2F6FD0", sleeve: "#2F6FD0", collar: "#FFFFFF", trim: "#FFFFFF", pattern: "none", number: "9" },
  },
  {
    input: base("Maillot domicile", "retro", "selection", "Pays-Bas", "Pays-Bas", "1988", 8500, null, false, "bon"),
    kit: { body: "#F26A1B", sleeve: "#F26A1B", collar: "#FFFFFF", trim: "#FFFFFF", pattern: "hoops", patternColour: "#E85E12", number: "10" },
  },
  {
    input: base("Maillot domicile", "retro", "selection", "Argentine", "Argentine", "1986", 8900, null, false, "correct"),
    kit: { body: "#FFFFFF", sleeve: "#FFFFFF", collar: "#1A2E5A", trim: "#1A2E5A", pattern: "stripes", patternColour: "#8EC5EC", number: "10" },
  },
  {
    input: base("Maillot domicile", "retro", "club", "Olympique de Marseille", "France", "1992-93", 9900, null, true, "tres_bon"),
    kit: { body: "#FFFFFF", sleeve: "#FFFFFF", collar: "#3FA9E0", trim: "#3FA9E0", pattern: "none", number: "7" },
  },
  {
    input: base("Maillot domicile", "retro", "club", "AC Milan", "Italie", "1988-89", 8900, null, false, "bon"),
    kit: { body: "#111111", sleeve: "#C8102E", collar: "#FFFFFF", trim: "#FFFFFF", pattern: "stripes", patternColour: "#C8102E", number: "9" },
  },
  {
    input: base("Maillot extérieur", "retro", "club", "Celtic", "Écosse", "1996-97", 6900, null, false, "correct"),
    kit: { body: "#FFFFFF", sleeve: "#FFFFFF", collar: "#0B7A3E", trim: "#0B7A3E", pattern: "hoops", patternColour: "#0B7A3E", number: "8" },
  },
  {
    input: base("Maillot domicile", "actuel", "selection", "Espagne", "Espagne", "2026", 9500, null, false, "neuf"),
    kit: { body: "#C1121F", sleeve: "#C1121F", collar: "#F7C948", trim: "#F7C948", pattern: "none", number: "16" },
  },
  {
    input: base("Maillot domicile", "actuel", "selection", "Japon", "Japon", "2026", 9500, null, false, "neuf"),
    kit: { body: "#13286B", sleeve: "#13286B", collar: "#FFFFFF", trim: "#E63946", pattern: "sash", patternColour: "#1D3A8F", number: "14" },
  },
];

function base(
  name: string,
  collection: ProductInput["collection"],
  teamKind: ProductInput["teamKind"],
  team: string,
  country: string,
  season: string,
  price: number,
  oldPrice: number | null,
  featured: boolean,
  condition: ProductInput["condition"],
): ProductInput {
  const stocks: [ProductInput["variants"][number]["size"], number][] =
    collection === "actuel"
      ? [["S", 3], ["M", 5], ["L", 4], ["XL", 2]]
      : [["S", 0], ["M", 1], ["L", 2], ["XL", 1]];
  return {
    name,
    collection,
    teamKind,
    team,
    country,
    season,
    maker: "",
    condition,
    description:
      "Exemple de démonstration : remplace cette fiche par un vrai maillot, avec ses photos devant et dos, ses mesures et son état.",
    price,
    oldPrice,
    published: true,
    featured,
    variants: stocks.map(([size, stock]) => ({ size, stock })),
  };
}

const dataDir = resolve(process.env.DATA_DIR ?? "./data");
const db = openDb(join(dataDir, "boutique.db"));
if (listProducts(db, { includeHidden: true }).length > 0) {
  console.log("Le catalogue contient déjà des maillots : aucun exemple ajouté.");
  process.exit(0);
}
const photoDir = join(dataDir, "photos");
mkdirSync(photoDir, { recursive: true });
for (const { input, kit } of samples) {
  const p = createProduct(db, input);
  for (const view of ["recto", "verso"] as const) {
    const file = `demo-${p.id}-${view}.svg`;
    writeFileSync(join(photoDir, file), jersey(kit, view === "verso"));
    addPhoto(db, p.id, file, view);
  }
}
console.log(`${samples.length} maillots d’exemple ajoutés.`);

// Catalog complet de neume: glife SBMuFL (font Neanes), nume românești,
// intervale, paletă (toate semnele simple și compuse din font), modificatori
// (gorgon, timp, expresie vocală, fthore, alterații) și setările de pagină.
// Codepoint-urile vin din cmap-ul fontului Neanes.otf (SBMuFL, 440 glife).

export type ScoreElement = {
  id: string;
  type: "note" | "martyria" | "text" | "dropcap" | "modekey" | "barline" | "pagebreak" | "symbol";
  q?: string;
  lyrics?: string;
  ison?: string;
  gorgon?: string;
  time?: string;
  fthora?: string;
  vocal?: string;
  accidental?: string;
  vareia?: boolean;
  stavros?: boolean;
  breath?: boolean;
  melisma?: boolean;
  hyphen?: boolean;
  lineBreak?: boolean;
  note?: string;
  rootSign?: string;
  content?: string;
  confidence?: number;
  uncertain?: boolean;
};

const cp = (hex: string) => String.fromCodePoint(parseInt(hex, 16));

// Toate cele 78 de semne cantitative din font: [nume .byzx, codepoint,
// interval net în trepte]. Ordinea urmează blocurile SBMuFL: oligon compus,
// descendente, petasti ascendent, petasti descendent, kentima/kentemata.
const QUANTITATIVE_TABLE: Array<[string, string, number]> = [
  // Oligon și compusele lui (E000–E015)
  ["Ison", "E000", 0],
  ["Oligon", "E001", 1],
  ["OligonPlusKentima", "E002", 2],
  ["OligonPlusKentimaBelow", "E003", 2],
  ["OligonPlusKentimaAbove", "E004", 3],
  ["OligonPlusHypsiliRight", "E005", 5],
  ["OligonPlusHypsiliLeft", "E006", 5],
  ["OligonPlusKentimaPlusHypsiliRight", "E007", 6],
  ["OligonPlusKentimaPlusHypsiliMiddle", "E008", 6],
  ["OligonPlusDoubleHypsili", "E009", 7],
  ["OligonPlusKentemataPlusDoubleHypsili", "E00A", 8],
  ["OligonPlusKentimaPlusDoubleHypsiliRight", "E00B", 9],
  ["OligonPlusKentimaPlusDoubleHypsiliLeft", "E00C", 8],
  ["OligonPlusTripleHypsili", "E00D", 9],
  ["OligonPlusKentemataPlusTripleHypsili", "E00E", 10],
  ["OligonPlusKentimaPlusTripleHypsili", "E00F", 10],
  ["OligonPlusIson", "E010", 0],
  ["OligonPlusApostrophos", "E011", 0],
  ["OligonPlusHyporoe", "E012", -1],
  ["OligonPlusElaphron", "E013", -1],
  ["OligonPlusElaphronPlusApostrophos", "E014", -2],
  ["OligonPlusHamili", "E015", -3],
  // Descendente simple și compuse (E020–E02F)
  ["IsonPlusApostrophos", "E020", -1],
  ["Apostrophos", "E021", -1],
  ["DoubleApostrophos", "E022", -2],
  ["Hyporoe", "E023", -2],
  ["Elaphron", "E024", -2],
  ["RunningElaphron", "E025", -2],
  ["ElaphronPlusApostrophos", "E026", -3],
  ["Hamili", "E027", -4],
  ["HamiliPlusApostrophos", "E028", -5],
  ["HamiliPlusElaphron", "E029", -6],
  ["HamiliPlusElaphronPlusApostrophos", "E02A", -7],
  ["DoubleHamili", "E02B", -6],
  ["DoubleHamiliPlusApostrophos", "E02C", -7],
  ["DoubleHamiliPlusElaphron", "E02D", -8],
  ["DoubleHamiliPlusElaphronPlusApostrophos", "E02E", -9],
  ["TripleHamili", "E02F", -8],
  // Petasti ascendent compus (E040–E04E)
  ["PetastiWithIson", "E040", 1],
  ["Petasti", "E041", 1],
  ["PetastiPlusOligon", "E042", 2],
  ["PetastiPlusKentimaAbove", "E043", 3],
  ["PetastiPlusHypsiliRight", "E044", 5],
  ["PetastiPlusHypsiliLeft", "E045", 5],
  ["PetastiPlusKentimaPlusHypsiliRight", "E046", 6],
  ["PetastiPlusKentimaPlusHypsiliMiddle", "E047", 6],
  ["PetastiPlusDoubleHypsili", "E048", 7],
  ["PetastiPlusKentemataPlusDoubleHypsili", "E049", 8],
  ["PetastiPlusKentimaPlusDoubleHypsiliRight", "E04A", 9],
  ["PetastiPlusKentimaPlusDoubleHypsiliLeft", "E04B", 8],
  ["PetastiPlusTripleHypsili", "E04C", 9],
  ["PetastiPlusKentemataPlusTripleHypsili", "E04D", 10],
  ["PetastiPlusKentimaPlusTripleHypsili", "E04E", 10],
  // Petasti descendent compus (E060–E06A)
  ["PetastiPlusApostrophos", "E060", 0],
  ["PetastiPlusHyporoe", "E061", -1],
  ["PetastiPlusElaphron", "E062", -1],
  ["PetastiPlusRunningElaphron", "E063", -1],
  ["PetastiPlusElaphronPlusApostrophos", "E064", -2],
  ["PetastiHamili", "E065", -3],
  ["PetastiPlusHamiliPlusApostrophos", "E066", -4],
  ["PetastiPlusHamiliPlusElaphron", "E067", -5],
  ["PetastiPlusHamiliPlusElaphronPlusApostrophos", "E068", -6],
  ["PetastiPlusDoubleHamili", "E069", -5],
  ["PetastiPlusDoubleHamiliPlusApostrophos", "E06A", -6],
  // Kentima / kentemata și compusele lor (E080–E08D)
  ["Kentima", "E080", 1],
  ["Kentemata", "E081", 1],
  ["OligonPlusKentemata", "E082", 2],
  ["KentemataPlusOligon", "E083", 2],
  ["OligonPlusIsonPlusKentemata", "E084", 1],
  ["OligonPlusKentimaPlusKentemata", "E085", 3],
  ["OligonPlusHypsiliRightPlusKentemata", "E086", 6],
  ["OligonPlusHypsiliLeftPlusKentemata", "E087", 6],
  ["OligonPlusApostrophosPlusKentemata", "E088", 1],
  ["OligonPlusHyporoePlusKentemata", "E089", 0],
  ["OligonPlusElaphronPlusKentemata", "E08A", 0],
  ["OligonPlusRunningElaphronPlusKentemata", "E08B", 0],
  ["OligonPlusElaphronPlusApostrophosPlusKentemata", "E08C", -1],
  ["OligonPlusHamiliPlusKentemata", "E08D", -2],
];

export const GLYPH: Record<string, string> = Object.fromEntries(
  QUANTITATIVE_TABLE.map(([name, hex]) => [name, cp(hex)]),
);
// Aliasuri pentru nume întâlnite în fișiere .byzx / versiuni mai vechi.
GLYPH.PetastiPlusIson = cp("E040");
GLYPH.PetastiPlusHamili = cp("E065");
GLYPH.PetastiPlusKentima = cp("E043");
GLYPH.OligonPlusHypsiliPlusKentimaHorizontal = cp("E008");
GLYPH.ApostrophosPlusSyndesmos = cp("E022");

export const QUANTITATIVE_NAMES = QUANTITATIVE_TABLE.map(([name]) => name);

// Interval net (trepte diatonice), pentru verificarea orientativă a
// martiriilor și redarea audio de control.
export const INTERVAL: Record<string, number> = Object.fromEntries(
  QUANTITATIVE_TABLE.map(([name, , interval]) => [name, interval]),
);
INTERVAL.PetastiPlusIson = 1;
INTERVAL.PetastiPlusHamili = -3;
INTERVAL.PetastiPlusKentima = 3;
INTERVAL.OligonPlusHypsiliPlusKentimaHorizontal = 6;
INTERVAL.ApostrophosPlusSyndesmos = -2;

const NAME_TOKEN_RO: Record<string, string> = {
  Ison: "ison", Oligon: "oligon", Petasti: "petasti", Apostrophos: "apostrof",
  Elaphron: "elafron", Running: "alergător", Hyporoe: "iporoi", Hamili: "hamili",
  Kentima: "kentima", Kentemata: "kentemata", Hypsili: "ipsili",
  Double: "dublu", Triple: "triplu", Below: "jos", Above: "sus",
  Middle: "mijloc", Right: "dreapta", Left: "stânga", With: "cu",
  Syndesmos: "sindesmos", Horizontal: "orizontal",
};

const NAME_OVERRIDE_RO: Record<string, string> = {
  PetastiWithIson: "petasti cu ison",
  DoubleApostrophos: "apostrof dublu (sindesmos)",
  DoubleHamili: "hamili dublu",
  TripleHamili: "hamili triplu",
  RunningElaphron: "elafron alergător",
  OligonPlusKentima: "oligon + kentima (mijloc)",
  KentemataPlusOligon: "kentemata + oligon (sus)",
  OligonPlusKentemata: "oligon + kentemata (jos)",
  PetastiHamili: "petasti + hamili",
};

export function neumeName(q: string | undefined): string {
  if (!q) return "neumă";
  const override = NAME_OVERRIDE_RO[q];
  if (override) return override;
  return q
    .split("Plus")
    .map((part) =>
      (part.match(/[A-Z][a-z]*/g) ?? [part])
        .map((token) => NAME_TOKEN_RO[token] ?? token.toLowerCase())
        .join(" "),
    )
    .join(" + ")
    .replaceAll("dublu hamili", "hamili dublu")
    .replaceAll("dublu ipsili", "ipsili dublu")
    .replaceAll("triplu ipsili", "ipsili triplu")
    .replaceAll("alergător elafron", "elafron alergător");
}

export const MODIFIER_GLYPH = {
  gorgon: cp("E0F0"), gorgonBelow: cp("E0F1"),
  digorgon: cp("E0F4"), trigorgon: cp("E0F8"),
  argon: cp("E0FC"), diargon: cp("E0FD"), triargon: cp("E0FE"),
  klasma: cp("E0D0"), klasmaBelow: cp("E0D1"),
  apli: cp("E0D2"), dipli: cp("E0D3"),
  tripli: cp("E0D4"), tetrapli: cp("E0D5"), koronis: cp("E0D6"),
  vareia: cp("E0A0"), psifiston: cp("E0A1"), antikenoma: cp("E0A2"),
  omalon: cp("E0A3"), omalonConnecting: cp("E0A4"),
  heteron: cp("E0A5"), heteronConnecting: cp("E0A6"), endofonon: cp("E0A7"),
  yfen: cp("E0B0"), yfenBelow: cp("E0B1"),
  stavros: cp("E0C0"), breath: cp("E0C1"),
  stavrosAbove: cp("E0C8"),
};

// Poziția e parte din valoare (ca în Neanes): Gorgon_Top/Gorgon_Bottom,
// Klasma_Top/Klasma_Bottom, fthora _Top/_Bottom, YfenAbove/YfenBelow.
// Randarea respectă sufixul — klasma de sub petasti nu mai apare deasupra.
export function gorgonGlyph(gorgon: string | undefined): string {
  if (!gorgon) return "";
  const g = gorgon.toLowerCase();
  if (g.includes("triargon")) return MODIFIER_GLYPH.triargon;
  if (g.includes("hemiolion")) return MODIFIER_GLYPH.diargon;
  if (g.includes("diargon")) return MODIFIER_GLYPH.diargon;
  if (g.includes("argon")) return MODIFIER_GLYPH.argon;
  if (g.includes("trigorgon")) return MODIFIER_GLYPH.trigorgon;
  if (g.includes("digorgon")) return MODIFIER_GLYPH.digorgon;
  return g.includes("bottom") ? MODIFIER_GLYPH.gorgonBelow : MODIFIER_GLYPH.gorgon;
}

export function timeGlyph(time: string | undefined): string {
  if (!time) return "";
  const t = time.toLowerCase();
  if (t.includes("tetrapli")) return MODIFIER_GLYPH.tetrapli;
  if (t.includes("tripli")) return MODIFIER_GLYPH.tripli;
  if (t.includes("dipli")) return MODIFIER_GLYPH.dipli;
  if (t.includes("apli") || t.includes("hapli")) return MODIFIER_GLYPH.apli;
  if (t.includes("koronis")) return MODIFIER_GLYPH.koronis;
  return t.includes("bottom") ? MODIFIER_GLYPH.klasmaBelow : MODIFIER_GLYPH.klasma;
}

export function vocalGlyph(vocal: string | undefined): string {
  if (!vocal) return "";
  const v = vocal.toLowerCase();
  if (v.includes("psifiston")) return MODIFIER_GLYPH.psifiston;
  if (v.includes("antikenoma")) return MODIFIER_GLYPH.antikenoma;
  if (v.includes("omalon") || v.includes("homalon")) {
    return v.includes("connecting") ? MODIFIER_GLYPH.omalonConnecting : MODIFIER_GLYPH.omalon;
  }
  if (v.includes("heteron")) {
    return v.includes("connecting") ? MODIFIER_GLYPH.heteronConnecting : MODIFIER_GLYPH.heteron;
  }
  if (v.includes("endofonon")) return MODIFIER_GLYPH.endofonon;
  if (v.includes("vareia")) return MODIFIER_GLYPH.vareia;
  if (v.includes("yfen")) {
    return v.includes("below") || v.includes("bottom") ? MODIFIER_GLYPH.yfenBelow : MODIFIER_GLYPH.yfen;
  }
  return "";
}

// Fthorele au variante deasupra (E190–E19F) și dedesubt (E1C0–E1CF,
// +0x30). Numele acceptă și forma noastră (FthoraDiatonicPa_Top), și forma
// Neanes (DiatonicPa_Top, HardChromaticThi_Top = Di, SoftChromaticPa = Ke).
const FTHORA_ABOVE_HEX: Record<string, string> = {
  DiatonicNi: "E190", DiatonicNiLow: "E190", DiatonicPa: "E191",
  DiatonicVu: "E192", DiatonicVou: "E192", DiatonicGa: "E193",
  DiatonicDi: "E194", DiatonicThi: "E194", DiatonicKe: "E195",
  DiatonicZo: "E196", DiatonicNiHigh: "E197",
  HardChromaticPa: "E198", HardChromaticDi: "E199", HardChromaticThi: "E199",
  SoftChromaticDi: "E19A", SoftChromaticThi: "E19A",
  SoftChromaticKe: "E19B", SoftChromaticPa: "E19B",
  Enharmonic: "E19C", Zygos: "E19D", Kliton: "E19E", Spathi: "E19F",
};

export function fthoraBase(fthora: string | undefined): string {
  if (!fthora) return "";
  return fthora
    .replace(/_(Top|Bottom)(Secondary|Tertiary)?$/g, "")
    .replace(/^Fthora/, "")
    .replace(/^Chroa/, "");
}

export function fthoraGlyph(fthora: string | undefined): string {
  if (!fthora) return "";
  const hex = FTHORA_ABOVE_HEX[fthoraBase(fthora)];
  if (!hex) return "";
  const below = /_Bottom/.test(fthora);
  return cp((parseInt(hex, 16) + (below ? 0x30 : 0)).toString(16).toUpperCase());
}

const ACCIDENTAL_GLYPH: Record<string, string> = {
  Diesis2: cp("E1F0"), Diesis4: cp("E1F1"), Diesis6: cp("E1F2"), Diesis8: cp("E1F3"),
  Yfesis2: cp("E200"), Yfesis4: cp("E201"), Yfesis6: cp("E202"), Yfesis8: cp("E203"),
};

export function accidentalGlyph(accidental: string | undefined): string {
  if (!accidental) return "";
  // Forma Neanes: Sharp_2_Left (diesis, stânga), Flat_2_Right (yfesis, dreapta).
  const neanes = accidental.match(/^(Sharp|Flat)_(\d)_(Left|Right)/);
  const key = neanes
    ? `${neanes[1] === "Sharp" ? "Diesis" : "Yfesis"}${neanes[2]}`
    : accidental.replace(/_Top|_Bottom/g, "");
  return ACCIDENTAL_GLYPH[key] ?? "";
}

// Diesis stă în stânga neumei, yfesis în dreapta (ca în Neanes).
export function accidentalSide(accidental: string | undefined): "left" | "right" {
  const a = (accidental ?? "").toLowerCase();
  return a.includes("yfesis") || a.startsWith("flat") ? "right" : "left";
}

// ---- Reguli de poziționare a semnelor ajutătoare (verificate în Neanes) ----
// Neanes nu pune semnele oriunde: fiecare semn cantitativ acceptă klasma
// doar dedesubt, doar deasupra, în ambele părți sau deloc; gorgonul simplu
// are variante sus/jos, dar jos e permis doar pe anumite neume; petasti
// (cu excepția petasti+iporoi) nu ia gorgon; argonul stă doar pe
// kentemata+oligon; apli/dipli… au și ele combinații interzise.
// Aici: aceleași liste, rescrise pe numele din catalogul nostru, cu
// pornirea dedesubt unde Neanes permite ambele părți (cum se scrie în
// partiturile românești); apăsarea repetată comută sus → jos → scos.

const Q_ALIAS: Record<string, string> = {
  PetastiPlusIson: "PetastiWithIson",
  PetastiPlusHamili: "PetastiHamili",
  PetastiPlusKentima: "PetastiPlusKentimaAbove",
  OligonPlusHypsiliPlusKentimaHorizontal: "OligonPlusKentimaPlusHypsiliMiddle",
  OligonPlusHypsiliPlusKentimaVertical: "OligonPlusKentimaPlusHypsiliRight",
};
const canonQ = (q: string | undefined): string => Q_ALIAS[q ?? ""] ?? q ?? "";
const isPetasti = (q: string) => q.startsWith("Petasti");

// Kentemata compuse (fără KentemataPlusOligon, care e caz separat).
const KENTEMATA_COMPOUNDS = new Set([
  "Kentemata", "OligonPlusKentemata", "OligonPlusIsonPlusKentemata",
  "OligonPlusKentimaPlusKentemata", "OligonPlusHypsiliRightPlusKentemata",
  "OligonPlusHypsiliLeftPlusKentemata", "OligonPlusApostrophosPlusKentemata",
  "OligonPlusHyporoePlusKentemata", "OligonPlusElaphronPlusKentemata",
  "OligonPlusRunningElaphronPlusKentemata",
  "OligonPlusElaphronPlusApostrophosPlusKentemata", "OligonPlusHamiliPlusKentemata",
]);
// Oligon cu semn descendent dedesubt (ison/apostrof/elafron/iporoi/hamili).
const OLIGON_DESCENDING = new Set([
  "OligonPlusIson", "OligonPlusApostrophos", "OligonPlusElaphron",
  "OligonPlusHyporoe", "OligonPlusElaphronPlusApostrophos", "OligonPlusHamili",
]);
const HAMILI_FAMILY = new Set([
  "Hamili", "HamiliPlusApostrophos", "HamiliPlusElaphron",
  "HamiliPlusElaphronPlusApostrophos", "DoubleHamili",
  "DoubleHamiliPlusApostrophos", "DoubleHamiliPlusElaphron",
  "DoubleHamiliPlusElaphronPlusApostrophos", "TripleHamili",
]);
// Oligon înalt (ipsili dublu/triplu): deasupra nu mai e loc de klasma.
const OLIGON_HIGH = new Set([
  "OligonPlusDoubleHypsili", "OligonPlusKentemataPlusDoubleHypsili",
  "OligonPlusKentimaPlusDoubleHypsiliRight", "OligonPlusKentimaPlusDoubleHypsiliLeft",
  "OligonPlusTripleHypsili", "OligonPlusKentemataPlusTripleHypsili",
  "OligonPlusKentimaPlusTripleHypsili",
]);

export type KlasmaPlacement = "bottom" | "top" | "either" | "none";

export function klasmaPlacement(q: string | undefined): KlasmaPlacement {
  const name = canonQ(q);
  // Dedesubt obligatoriu: tot petasti, oligonul înalt și oligonul
  // descendent (mai puțin oligon+iporoi, care nu ia klasma deloc).
  if (isPetasti(name) || OLIGON_HIGH.has(name)) return "bottom";
  if (OLIGON_DESCENDING.has(name)) return name === "OligonPlusHyporoe" ? "none" : "bottom";
  // Deasupra obligatoriu: ison, oligon simplu/cu kentima jos/mijloc,
  // oligon+ipsili dreapta, kentemata+oligon și descendentele simple.
  if (
    name === "Ison" || name === "Oligon" || name === "OligonPlusKentima" ||
    name === "OligonPlusKentimaBelow" || name === "OligonPlusHypsiliRight" ||
    name === "KentemataPlusOligon" || name === "Apostrophos" ||
    name === "Elaphron" || name === "ElaphronPlusApostrophos" ||
    name === "RunningElaphron" || HAMILI_FAMILY.has(name)
  ) return "top";
  // Fără klasma: kentemata compuse, iporoi, apostrof dublu, ison+apostrof.
  if (
    KENTEMATA_COMPOUNDS.has(name) || name === "Hyporoe" ||
    name === "DoubleApostrophos" || name === "IsonPlusApostrophos"
  ) return "none";
  // Restul (oligon+kentima sus, oligon+ipsili stânga, oligon+kentima+ipsili,
  // kentima): ambele părți, comutabile.
  return "either";
}

// Neumele pe care gorgonul simplu poate sta dedesubt (lista Neanes).
const GORGON_BOTTOM_ALLOWED = new Set([
  "Apostrophos", "Ison", "Oligon", "OligonPlusKentima",
  "OligonPlusKentimaBelow", "OligonPlusKentimaAbove",
  "OligonPlusHypsiliRight", "OligonPlusHypsiliLeft",
  "OligonPlusKentimaPlusHypsiliRight", "OligonPlusKentimaPlusHypsiliMiddle",
  ...OLIGON_HIGH, ...OLIGON_DESCENDING,
  "Kentemata", "Elaphron", "ElaphronPlusApostrophos", "Hamili",
]);

export function gorgonBottomAllowed(q: string | undefined): boolean {
  return GORGON_BOTTOM_ALLOWED.has(canonQ(q));
}

// Gorgon/digorgon/trigorgon: nu pe petasti (excepție petasti+iporoi),
// nu pe ison+apostrof.
export function gorgonAllowed(q: string | undefined): boolean {
  const name = canonQ(q);
  if (name === "IsonPlusApostrophos") return false;
  return !isPetasti(name) || name === "PetastiPlusHyporoe";
}

// Argon/diargon/triargon: doar pe kentemata+oligon.
export function argonAllowed(q: string | undefined): boolean {
  return canonQ(q) === "KentemataPlusOligon";
}

export function defaultKlasma(q: string | undefined): string | undefined {
  const placement = klasmaPlacement(q);
  if (placement === "none") return undefined;
  return placement === "top" ? "Klasma_Top" : "Klasma_Bottom";
}

export function defaultGorgon(q: string | undefined): string | undefined {
  if (!gorgonAllowed(q)) return undefined;
  return gorgonBottomAllowed(q) ? "Gorgon_Bottom" : "Gorgon_Top";
}

export type CycleResult = { value: string | undefined; blocked?: string };

// Apăsare repetată pe klasma: jos → sus → scos (unde ambele sunt permise);
// unde poziția e forțată: pus → scos.
export function cycleKlasma(q: string | undefined, current: string | undefined): CycleResult {
  const placement = klasmaPlacement(q);
  if (placement === "none") {
    return { value: current, blocked: `Pe ${neumeName(q)} nu se pune klasma (ca în Neanes).` };
  }
  if (placement === "bottom") {
    return { value: current === "Klasma_Bottom" ? undefined : "Klasma_Bottom" };
  }
  if (placement === "top") {
    return { value: current === "Klasma_Top" ? undefined : "Klasma_Top" };
  }
  if (current === "Klasma_Bottom") return { value: "Klasma_Top" };
  if (current === "Klasma_Top") return { value: undefined };
  return { value: "Klasma_Bottom" };
}

// Apăsare repetată pe gorgon: jos → sus → scos (unde jos e permis);
// altfel sus → scos. Digorgonul/trigorgonul/argonul existent e înlocuit.
export function cycleGorgon(q: string | undefined, current: string | undefined): CycleResult {
  if (!gorgonAllowed(q)) {
    return { value: current, blocked: `Pe ${neumeName(q)} nu se pune gorgon (ca în Neanes).` };
  }
  if (gorgonBottomAllowed(q)) {
    if (current === "Gorgon_Bottom") return { value: "Gorgon_Top" };
    if (current === "Gorgon_Top") return { value: undefined };
    return { value: "Gorgon_Bottom" };
  }
  return { value: current === "Gorgon_Top" ? undefined : "Gorgon_Top" };
}

// Motivul pentru care un semn ajutător nu poate sta pe neuma dată
// (null = permis). Listele de combinații interzise sunt cele din Neanes.
export function modifierBlockReason(
  q: string | undefined, kind: string, value: string,
): string | null {
  const name = canonQ(q);
  const v = value.toLowerCase();
  if (kind === "gorgon") {
    if (v.includes("argon")) {
      return argonAllowed(name) ? null : "Argonul stă doar pe kentemata + oligon (ca în Neanes).";
    }
    if (v === "gorgon") {
      return gorgonAllowed(name) ? null : `Pe ${neumeName(q)} nu se pune gorgon (ca în Neanes).`;
    }
    return gorgonAllowed(name) ? null : `Pe ${neumeName(q)} nu se pune ${v.includes("tri") ? "trigorgon" : "digorgon"} (ca în Neanes).`;
  }
  if (kind === "time") {
    if (v === "klasma" || v.startsWith("klasma_")) {
      return klasmaPlacement(name) === "none"
        ? `Pe ${neumeName(q)} nu se pune klasma (ca în Neanes).` : null;
    }
    if (v.startsWith("apli") || v.startsWith("hapli")) {
      return KENTEMATA_COMPOUNDS.has(name) || OLIGON_DESCENDING.has(name)
        ? `Pe ${neumeName(q)} nu se pune apli (ca în Neanes).` : null;
    }
    if (v.startsWith("dipli") || v.startsWith("tripli") || v.startsWith("tetrapli")) {
      const label = v.startsWith("dipli") ? "dipli" : v.startsWith("tripli") ? "tripli" : "tetrapli";
      return KENTEMATA_COMPOUNDS.has(name) || isPetasti(name) ||
        name === "KentemataPlusOligon" || name === "OligonPlusKentimaBelow" ||
        OLIGON_DESCENDING.has(name)
        ? `Pe ${neumeName(q)} nu se pune ${label} (ca în Neanes).` : null;
    }
    return null;
  }
  if (kind === "vocal") {
    if (v.includes("antikenoma")) {
      return KENTEMATA_COMPOUNDS.has(name) || OLIGON_DESCENDING.has(name) ||
        name === "IsonPlusApostrophos" || name === "DoubleApostrophos"
        ? `Pe ${neumeName(q)} nu se pune antikenoma (ca în Neanes).` : null;
    }
    if (v.includes("psifiston")) {
      return name === "Kentemata" || name === "Apostrophos" ||
        name === "IsonPlusApostrophos" || name === "DoubleApostrophos" ||
        name === "Hyporoe" || name === "Elaphron" ||
        name === "ElaphronPlusApostrophos" || name === "RunningElaphron" ||
        name === "PetastiPlusRunningElaphron" || HAMILI_FAMILY.has(name)
        ? `Pe ${neumeName(q)} nu se pune psifiston (ca în Neanes).` : null;
    }
    if (v.includes("omalon") || v.includes("homalon")) {
      return isPetasti(name) || KENTEMATA_COMPOUNDS.has(name) ||
        OLIGON_DESCENDING.has(name) || HAMILI_FAMILY.has(name) ||
        name === "Apostrophos" || name === "DoubleApostrophos" ||
        name === "IsonPlusApostrophos" || name === "Hyporoe" ||
        name === "Elaphron" || name === "ElaphronPlusApostrophos" ||
        name === "RunningElaphron"
        ? `Pe ${neumeName(q)} nu se pune omalon (ca în Neanes).` : null;
    }
    if (v.includes("heteron")) {
      const allowed = name === "Ison" || name === "Oligon" ||
        name === "OligonPlusApostrophos" || name === "OligonPlusDoubleHypsili" ||
        name === "OligonPlusHypsiliLeft" || name === "OligonPlusHypsiliRight" ||
        name === "OligonPlusKentima" || name === "OligonPlusKentimaAbove" ||
        name === "OligonPlusKentimaBelow" ||
        name === "OligonPlusKentimaPlusHypsiliRight" ||
        name === "OligonPlusKentimaPlusHypsiliMiddle";
      return allowed ? null : `Heteronul stă doar pe ison/oligon (nu pe ${neumeName(q)}).`;
    }
    return null;
  }
  if (kind === "flag" && value === "vareia") {
    const kentemataNoOmalon = KENTEMATA_COMPOUNDS.has(name) && name !== "OligonPlusKentemata";
    return kentemataNoOmalon || name === "KentemataPlusOligon" ||
      name === "RunningElaphron" || name === "Hyporoe" || OLIGON_DESCENDING.has(name)
      ? `Pe ${neumeName(q)} nu se pune vareia (ca în Neanes).` : null;
  }
  return null;
}

// După schimbarea neumei cantitative, semnele ajutătoare rămase sunt
// aduse în poziția permisă (sau scoase, dacă nu mai au voie acolo).
export function normalizeNoteModifiers<T extends ScoreElement>(el: T): T {
  if (el.type !== "note") return el;
  const next = { ...el };
  if (next.time?.toLowerCase().startsWith("klasma")) {
    const placement = klasmaPlacement(next.q);
    if (placement === "none") next.time = undefined;
    else if (placement === "bottom") next.time = "Klasma_Bottom";
    else if (placement === "top") next.time = "Klasma_Top";
  } else if (next.time && modifierBlockReason(next.q, "time", next.time)) {
    next.time = undefined;
  }
  if (next.gorgon) {
    const g = next.gorgon.toLowerCase();
    if (g.includes("argon")) {
      if (!argonAllowed(next.q)) next.gorgon = undefined;
    } else if (!gorgonAllowed(next.q)) {
      next.gorgon = undefined;
    } else if (g === "gorgon_bottom" && !gorgonBottomAllowed(next.q)) {
      next.gorgon = "Gorgon_Top";
    }
  }
  if (next.vocal && modifierBlockReason(next.q, "vocal", next.vocal)) next.vocal = undefined;
  if (next.vareia && modifierBlockReason(next.q, "flag", "vareia")) next.vareia = false;
  return next;
}

// Forme canonice ale valorilor de semne ajutătoare. Documentele vechi au
// sufixe _Top peste tot (Argon_Top, Apli_Top, Psifiston_Top…), Neanes
// actual scrie altfel (Hapli, Homalon, DiatonicPa_Top, Sharp_2_Left,
// Hemiolion/Diargon pentru diargon/triargon). La încărcare/import totul
// e adus la forma canonică; la export se scrie forma Neanes.
export function canonicalGorgon(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const v = value.replace(/_Top$/, "");
  if (v === "Hemiolion") return "DiArgon";
  if (v === "Diargon") return "TriArgon"; // numele Neanes pentru triargon
  if (v === "Argon" || v === "DiArgon" || v === "TriArgon") return v;
  if (v === "Digorgon" || v === "Trigorgon") return v;
  if (value === "Gorgon_Bottom") return "Gorgon_Bottom";
  if (value.startsWith("Gorgon")) return "Gorgon_Top";
  return value;
}

export function canonicalTime(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (value === "Klasma_Bottom") return "Klasma_Bottom";
  if (value.startsWith("Klasma")) return "Klasma_Top";
  const v = value.replace(/_Top$/, "");
  if (v === "Hapli") return "Apli";
  return v;
}

export function canonicalVocal(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (value === "YfenAbove" || value === "Yfen_Top") return "Yfen_Top";
  if (value === "YfenBelow" || value === "Yfen_Bottom") return "Yfen_Bottom";
  const v = value.replace(/_Top$/, "");
  if (v === "Homalon") return "Omalon";
  if (v === "HomalonConnecting") return "OmalonConnecting";
  return v;
}

const FTHORA_CANONICAL: Record<string, string> = {
  DiatonicNiLow: "FthoraDiatonicNi", DiatonicNi: "FthoraDiatonicNi",
  DiatonicPa: "FthoraDiatonicPa", DiatonicVou: "FthoraDiatonicVu",
  DiatonicVu: "FthoraDiatonicVu", DiatonicGa: "FthoraDiatonicGa",
  DiatonicThi: "FthoraDiatonicDi", DiatonicDi: "FthoraDiatonicDi",
  DiatonicKe: "FthoraDiatonicKe", DiatonicZo: "FthoraDiatonicZo",
  DiatonicNiHigh: "FthoraDiatonicNiHigh",
  HardChromaticPa: "FthoraHardChromaticPa",
  HardChromaticThi: "FthoraHardChromaticDi", HardChromaticDi: "FthoraHardChromaticDi",
  SoftChromaticThi: "FthoraSoftChromaticDi", SoftChromaticDi: "FthoraSoftChromaticDi",
  SoftChromaticPa: "FthoraSoftChromaticKe", SoftChromaticKe: "FthoraSoftChromaticKe",
  Enharmonic: "FthoraEnharmonic",
  Zygos: "ChroaZygos", Kliton: "ChroaKliton", Spathi: "ChroaSpathi",
};

export function canonicalFthora(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const bottom = /_Bottom/.test(value);
  const base = FTHORA_CANONICAL[fthoraBase(value)];
  if (!base) return value;
  return `${base}_${bottom ? "Bottom" : "Top"}`;
}

export function canonicalAccidental(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const neanes = value.match(/^(Sharp|Flat)_(\d)_(Left|Right)/);
  if (neanes) return `${neanes[1] === "Sharp" ? "Diesis" : "Yfesis"}${neanes[2]}`;
  return value.replace(/_Top|_Bottom/g, "");
}

// Repoziționarea semnelor deja existente după reguli: gorgonul de
// deasupra coboară dedesubt unde Neanes permite, klasma trece în partea
// ei (dedesubt pe petasti/compuse, deasupra pe ison/oligon/apostrof…).
// Excepțiile legitime (gorgon pe kentemata compuse, digorgon/trigorgon
// deasupra) rămân cum sunt.
export function repositionElement<T extends ScoreElement>(el: T): T {
  if (el.type !== "note") return el;
  const next = canonicalizeElement(el);
  if (next.gorgon === "Gorgon_Top" && gorgonBottomAllowed(next.q)) {
    next.gorgon = "Gorgon_Bottom";
  }
  if (next.time?.startsWith("Klasma")) {
    const placement = klasmaPlacement(next.q);
    if (placement === "none") next.time = undefined;
    else if (placement === "top") next.time = "Klasma_Top";
    else next.time = "Klasma_Bottom";
  }
  return next;
}

export function canonicalizeElement<T extends ScoreElement>(el: T): T {
  if (el.type !== "note") return el;
  return {
    ...el,
    gorgon: canonicalGorgon(el.gorgon),
    time: canonicalTime(el.time),
    vocal: canonicalVocal(el.vocal),
    fthora: canonicalFthora(el.fthora),
    accidental: canonicalAccidental(el.accidental),
  };
}

// Forma scrisă în .byzx (numele din Neanes).
const GORGON_TO_BYZX: Record<string, string> = {
  Argon: "Argon", DiArgon: "Hemiolion", TriArgon: "Diargon",
};
const TIME_TO_BYZX: Record<string, string> = {
  Apli: "Hapli", Dipli: "Dipli", Tripli: "Tripli",
  Tetrapli: "Tetrapli", Koronis: "Koronis",
};
const VOCAL_TO_BYZX: Record<string, string> = {
  Psifiston: "Psifiston", Antikenoma: "Antikenoma", Omalon: "Homalon",
  OmalonConnecting: "HomalonConnecting", Heteron: "Heteron",
  HeteronConnecting: "HeteronConnecting", Endofonon: "Endofonon",
  Yfen_Top: "YfenAbove", Yfen_Bottom: "YfenBelow",
};
const FTHORA_TO_BYZX: Record<string, string> = {
  FthoraDiatonicNi: "DiatonicNiLow", FthoraDiatonicPa: "DiatonicPa",
  FthoraDiatonicVu: "DiatonicVou", FthoraDiatonicGa: "DiatonicGa",
  FthoraDiatonicDi: "DiatonicThi", FthoraDiatonicKe: "DiatonicKe",
  FthoraDiatonicZo: "DiatonicZo", FthoraDiatonicNiHigh: "DiatonicNiHigh",
  FthoraHardChromaticPa: "HardChromaticPa", FthoraHardChromaticDi: "HardChromaticThi",
  FthoraSoftChromaticDi: "SoftChromaticThi", FthoraSoftChromaticKe: "SoftChromaticPa",
  FthoraEnharmonic: "Enharmonic",
  ChroaZygos: "Zygos", ChroaKliton: "Kliton", ChroaSpathi: "Spathi",
};

export const BARLINE_GLYPH: Record<string, string> = {
  single: cp("E210"), double: cp("E211"), theseos: cp("E212"),
  shortSingle: cp("E213"), shortDouble: cp("E214"),
};

// Semne de sine stătătoare inserabile în pagină (pauze, agogi/tempo).
export const SYMBOL_GLYPH: Record<string, { glyph: string; label: string }> = {
  leimma1: { glyph: cp("E0E0"), label: "leima 1 timp" },
  leimma2: { glyph: cp("E0E1"), label: "leima 2 timpi" },
  leimma3: { glyph: cp("E0E2"), label: "leima 3 timpi" },
  leimma4: { glyph: cp("E0E3"), label: "leima 4 timpi" },
  agogiPoliArgi: { glyph: cp("E120"), label: "agogi foarte rar" },
  agogiArgoteri: { glyph: cp("E121"), label: "agogi mai rar" },
  agogiArgi: { glyph: cp("E122"), label: "agogi rar" },
  agogiMetria: { glyph: cp("E123"), label: "agogi potrivit" },
  agogiMesi: { glyph: cp("E124"), label: "agogi mijlociu" },
  agogiGorgi: { glyph: cp("E125"), label: "agogi iute" },
  agogiGorgoteri: { glyph: cp("E126"), label: "agogi mai iute" },
  agogiPoliGorgi: { glyph: cp("E127"), label: "agogi foarte iute" },
};

export const ISON_GLYPH: Record<string, string> = {
  Ni: cp("E264"), Pa: cp("E265"), Vu: cp("E266"), Ga: cp("E267"),
  Di: cp("E268"), Ke: cp("E269"), Zo: cp("E263"), Thi: cp("E263"),
};

export const MARTYRIA_GLYPH: Record<string, { note: string; root: string }> = {
  Ni: { note: cp("E138"), root: cp("E150") },
  Pa: { note: cp("E139"), root: cp("E152") },
  Vu: { note: cp("E13A"), root: cp("E153") },
  Ga: { note: cp("E13B"), root: cp("E151") },
  Di: { note: cp("E13C"), root: cp("E155") },
  Ke: { note: cp("E13D"), root: cp("E152") },
  Zo: { note: cp("E137"), root: cp("E150") },
  Thi: { note: cp("E137"), root: cp("E155") },
};

export const NOTE_NAMES = ["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"];
export const NOTE_GREEK: Record<string, string> = {
  Ni: "νη", Pa: "πα", Vu: "βου", Ga: "γα", Di: "δι", Ke: "κε", Zo: "ζω", Thi: "ζω",
};

// Treapta (relativ la Pa=0) a unei note numite, în octava de bază.
export function noteStep(name: string | undefined): number {
  const idx = NOTE_NAMES.indexOf(name === "Thi" ? "Zo" : name ?? "Pa");
  return (idx < 0 ? 1 : idx) - 1;
}

export function stepName(step: number): string {
  const idx = ((step + 1) % 7 + 7) % 7;
  const octave = Math.floor((step + 1) / 7);
  const base = NOTE_NAMES[idx] ?? "Pa";
  return octave === 0 ? base : `${base}${octave > 0 ? "′".repeat(octave) : ",".repeat(-octave)}`;
}

export type PaletteItem = { q: string; label: string };
const paletteGroup = (category: string, names: string[]) => ({
  category,
  items: names.map((q) => ({ q, label: neumeName(q) })),
});

// Paleta completă: toate cele 78 de semne cantitative, grupate ca în Neanes.
export const PALETTE: Array<{ category: string; items: PaletteItem[] }> = [
  paletteGroup("Simple", [
    "Ison", "Oligon", "Petasti", "Apostrophos", "Elaphron", "RunningElaphron",
    "Hyporoe", "Hamili", "Kentima", "Kentemata", "DoubleApostrophos",
  ]),
  paletteGroup("Oligon compus", [
    "OligonPlusKentima", "OligonPlusKentimaBelow", "OligonPlusKentimaAbove",
    "OligonPlusHypsiliRight", "OligonPlusHypsiliLeft",
    "OligonPlusKentimaPlusHypsiliRight", "OligonPlusKentimaPlusHypsiliMiddle",
    "OligonPlusDoubleHypsili", "OligonPlusKentemataPlusDoubleHypsili",
    "OligonPlusKentimaPlusDoubleHypsiliRight", "OligonPlusKentimaPlusDoubleHypsiliLeft",
    "OligonPlusTripleHypsili", "OligonPlusKentemataPlusTripleHypsili",
    "OligonPlusKentimaPlusTripleHypsili",
    "OligonPlusIson", "OligonPlusApostrophos", "OligonPlusHyporoe",
    "OligonPlusElaphron", "OligonPlusElaphronPlusApostrophos", "OligonPlusHamili",
  ]),
  paletteGroup("Petasti compus ↑", [
    "PetastiWithIson", "PetastiPlusOligon", "PetastiPlusKentimaAbove",
    "PetastiPlusHypsiliRight", "PetastiPlusHypsiliLeft",
    "PetastiPlusKentimaPlusHypsiliRight", "PetastiPlusKentimaPlusHypsiliMiddle",
    "PetastiPlusDoubleHypsili", "PetastiPlusKentemataPlusDoubleHypsili",
    "PetastiPlusKentimaPlusDoubleHypsiliRight", "PetastiPlusKentimaPlusDoubleHypsiliLeft",
    "PetastiPlusTripleHypsili", "PetastiPlusKentemataPlusTripleHypsili",
    "PetastiPlusKentimaPlusTripleHypsili",
  ]),
  paletteGroup("Descendente compuse", [
    "IsonPlusApostrophos", "ElaphronPlusApostrophos",
    "HamiliPlusApostrophos", "HamiliPlusElaphron", "HamiliPlusElaphronPlusApostrophos",
    "DoubleHamili", "DoubleHamiliPlusApostrophos", "DoubleHamiliPlusElaphron",
    "DoubleHamiliPlusElaphronPlusApostrophos", "TripleHamili",
  ]),
  paletteGroup("Petasti compus ↓", [
    "PetastiPlusApostrophos", "PetastiPlusHyporoe", "PetastiPlusElaphron",
    "PetastiPlusRunningElaphron", "PetastiPlusElaphronPlusApostrophos",
    "PetastiHamili", "PetastiPlusHamiliPlusApostrophos",
    "PetastiPlusHamiliPlusElaphron", "PetastiPlusHamiliPlusElaphronPlusApostrophos",
    "PetastiPlusDoubleHamili", "PetastiPlusDoubleHamiliPlusApostrophos",
  ]),
  paletteGroup("Kentemata compuse", [
    "OligonPlusKentemata", "KentemataPlusOligon", "OligonPlusIsonPlusKentemata",
    "OligonPlusKentimaPlusKentemata",
    "OligonPlusHypsiliRightPlusKentemata", "OligonPlusHypsiliLeftPlusKentemata",
    "OligonPlusApostrophosPlusKentemata", "OligonPlusHyporoePlusKentemata",
    "OligonPlusElaphronPlusKentemata", "OligonPlusRunningElaphronPlusKentemata",
    "OligonPlusElaphronPlusApostrophosPlusKentemata", "OligonPlusHamiliPlusKentemata",
  ]),
];

export type ModifierKind = "gorgon" | "time" | "vocal" | "fthora" | "accidental" | "flag";
export type ModifierItem = {
  kind: ModifierKind;
  value: string;
  label: string;
  glyph: string;
  rubric?: boolean;
};

// Semne ajutătoare: se aplică neumei selectate. Gorgonul și klasma își
// aleg singure partea (jos/sus) după regulile Neanes; apăsarea repetată
// comută partea, apoi scoate semnul. Fthora comută sus → jos → scos,
// ifenul jos → sus → scos. Restul: apasă din nou ca să-l scoți.
export const MODIFIER_PALETTE: Array<{ category: string; items: ModifierItem[] }> = [
  {
    category: "Gorgon / argon",
    items: [
      { kind: "gorgon", value: "Gorgon", label: "gorgon (jos → sus → scos)", glyph: MODIFIER_GLYPH.gorgonBelow, rubric: true },
      { kind: "gorgon", value: "Digorgon", label: "digorgon (deasupra)", glyph: MODIFIER_GLYPH.digorgon, rubric: true },
      { kind: "gorgon", value: "Trigorgon", label: "trigorgon (deasupra)", glyph: MODIFIER_GLYPH.trigorgon, rubric: true },
      { kind: "gorgon", value: "Argon", label: "argon (doar kentemata + oligon)", glyph: MODIFIER_GLYPH.argon, rubric: true },
      { kind: "gorgon", value: "DiArgon", label: "diargon (doar kentemata + oligon)", glyph: MODIFIER_GLYPH.diargon, rubric: true },
      { kind: "gorgon", value: "TriArgon", label: "triargon (doar kentemata + oligon)", glyph: MODIFIER_GLYPH.triargon, rubric: true },
    ],
  },
  {
    category: "Timp",
    items: [
      { kind: "time", value: "Klasma", label: "klasma (partea după neumă; apasă din nou pentru cealaltă parte)", glyph: MODIFIER_GLYPH.klasmaBelow },
      { kind: "time", value: "Apli", label: "apli (dedesubt)", glyph: MODIFIER_GLYPH.apli },
      { kind: "time", value: "Dipli", label: "dipli (dedesubt)", glyph: MODIFIER_GLYPH.dipli },
      { kind: "time", value: "Tripli", label: "tripli (dedesubt)", glyph: MODIFIER_GLYPH.tripli },
      { kind: "time", value: "Tetrapli", label: "tetrapli (dedesubt)", glyph: MODIFIER_GLYPH.tetrapli },
      { kind: "time", value: "Koronis", label: "koronis (deasupra)", glyph: MODIFIER_GLYPH.koronis },
    ],
  },
  {
    category: "Expresie vocală",
    items: [
      { kind: "flag", value: "vareia", label: "vareia (înaintea neumei)", glyph: MODIFIER_GLYPH.vareia },
      { kind: "vocal", value: "Psifiston", label: "psifiston", glyph: MODIFIER_GLYPH.psifiston },
      { kind: "vocal", value: "Antikenoma", label: "antikenoma (dedesubt)", glyph: MODIFIER_GLYPH.antikenoma },
      { kind: "vocal", value: "Omalon", label: "omalon (dedesubt)", glyph: MODIFIER_GLYPH.omalon },
      { kind: "vocal", value: "Heteron", label: "heteron (dedesubt, doar ison/oligon)", glyph: MODIFIER_GLYPH.heteron },
      { kind: "vocal", value: "Endofonon", label: "endofonon (dedesubt)", glyph: MODIFIER_GLYPH.endofonon },
      { kind: "vocal", value: "Yfen", label: "ifen (jos → sus → scos)", glyph: MODIFIER_GLYPH.yfenBelow },
      { kind: "flag", value: "stavros", label: "stavros + (după neumă)", glyph: MODIFIER_GLYPH.stavros },
      { kind: "flag", value: "breath", label: "respirație (după neumă)", glyph: MODIFIER_GLYPH.breath },
    ],
  },
  {
    category: "Fthore (sus → jos → scos)",
    items: [
      { kind: "fthora", value: "FthoraDiatonicNi_Top", label: "fthora diatonică Ni", glyph: cp("E190"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicPa_Top", label: "fthora diatonică Pa", glyph: cp("E191"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicVu_Top", label: "fthora diatonică Vu", glyph: cp("E192"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicGa_Top", label: "fthora diatonică Ga", glyph: cp("E193"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicDi_Top", label: "fthora diatonică Di", glyph: cp("E194"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicKe_Top", label: "fthora diatonică Ke", glyph: cp("E195"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicZo_Top", label: "fthora diatonică Zo", glyph: cp("E196"), rubric: true },
      { kind: "fthora", value: "FthoraHardChromaticPa_Top", label: "fthora cromatică tare Pa", glyph: cp("E198"), rubric: true },
      { kind: "fthora", value: "FthoraHardChromaticDi_Top", label: "fthora cromatică tare Di", glyph: cp("E199"), rubric: true },
      { kind: "fthora", value: "FthoraSoftChromaticDi_Top", label: "fthora cromatică moale Di", glyph: cp("E19A"), rubric: true },
      { kind: "fthora", value: "FthoraSoftChromaticKe_Top", label: "fthora cromatică moale Ke", glyph: cp("E19B"), rubric: true },
      { kind: "fthora", value: "FthoraEnharmonic_Top", label: "fthora enarmonică", glyph: cp("E19C"), rubric: true },
      { kind: "fthora", value: "ChroaZygos_Top", label: "hroa zigos", glyph: cp("E19D"), rubric: true },
      { kind: "fthora", value: "ChroaKliton_Top", label: "hroa kliton", glyph: cp("E19E"), rubric: true },
      { kind: "fthora", value: "ChroaSpathi_Top", label: "hroa spathi", glyph: cp("E19F"), rubric: true },
    ],
  },
  {
    category: "Diesis (stânga) / yfesis (dreapta)",
    items: [
      { kind: "accidental", value: "Diesis2", label: "diesis 2", glyph: cp("E1F0"), rubric: true },
      { kind: "accidental", value: "Diesis4", label: "diesis 4", glyph: cp("E1F1"), rubric: true },
      { kind: "accidental", value: "Diesis6", label: "diesis 6", glyph: cp("E1F2"), rubric: true },
      { kind: "accidental", value: "Diesis8", label: "diesis 8", glyph: cp("E1F3"), rubric: true },
      { kind: "accidental", value: "Yfesis2", label: "yfesis 2", glyph: cp("E200"), rubric: true },
      { kind: "accidental", value: "Yfesis4", label: "yfesis 4", glyph: cp("E201"), rubric: true },
      { kind: "accidental", value: "Yfesis6", label: "yfesis 6", glyph: cp("E202"), rubric: true },
      { kind: "accidental", value: "Yfesis8", label: "yfesis 8", glyph: cp("E203"), rubric: true },
    ],
  },
];

// Opțiuni pentru Properties (selectoarele semnului selectat), cu partea
// explicită acolo unde semnul are variante sus/jos.
export const GORGON_OPTIONS: ModifierItem[] = [
  { kind: "gorgon", value: "Gorgon_Bottom", label: "gorgon dedesubt", glyph: MODIFIER_GLYPH.gorgonBelow, rubric: true },
  { kind: "gorgon", value: "Gorgon_Top", label: "gorgon deasupra", glyph: MODIFIER_GLYPH.gorgon, rubric: true },
  ...(MODIFIER_PALETTE[0]?.items ?? []).slice(1),
];
export const TIME_OPTIONS: ModifierItem[] = [
  { kind: "time", value: "Klasma_Bottom", label: "klasma dedesubt", glyph: MODIFIER_GLYPH.klasmaBelow },
  { kind: "time", value: "Klasma_Top", label: "klasma deasupra", glyph: MODIFIER_GLYPH.klasma },
  ...(MODIFIER_PALETTE[1]?.items ?? []).slice(1),
];
export const VOCAL_OPTIONS: ModifierItem[] = [
  ...(MODIFIER_PALETTE[2]?.items ?? []).filter((i) => i.kind === "vocal" && i.value !== "Yfen"),
  { kind: "vocal", value: "Yfen_Bottom", label: "ifen dedesubt", glyph: MODIFIER_GLYPH.yfenBelow },
  { kind: "vocal", value: "Yfen_Top", label: "ifen deasupra", glyph: MODIFIER_GLYPH.yfen },
];
export const FTHORA_OPTIONS: ModifierItem[] = (MODIFIER_PALETTE[3]?.items ?? []).flatMap((item) => [
  { ...item, label: `${item.label} deasupra` },
  {
    ...item,
    value: item.value.replace(/_Top$/, "_Bottom"),
    label: `${item.label} dedesubt`,
    glyph: fthoraGlyph(item.value.replace(/_Top$/, "_Bottom")),
  },
]);
export const ACCIDENTAL_OPTIONS = MODIFIER_PALETTE[4]?.items ?? [];

// ---- Setări de pagină (editare pagină, coloane, justify, paginație) ----
export type PageSetup = {
  pageSize: "A4" | "A5" | "Letter";
  orientation: "portrait" | "landscape";
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  columns: number;
  columnGap: number;
  justify: boolean;
  lineHeight: number;
  neumeSize: number;
  lyricsSize: number;
  showPageNumbers: boolean;
  headerText: string;
  footerText: string;
};

export const DEFAULT_PAGE_SETUP: PageSetup = {
  pageSize: "A4",
  orientation: "portrait",
  marginTop: 18,
  marginBottom: 18,
  marginLeft: 16,
  marginRight: 16,
  columns: 1,
  columnGap: 10,
  justify: true,
  lineHeight: 17,
  neumeSize: 30,
  lyricsSize: 13,
  showPageNumbers: true,
  headerText: "",
  footerText: "",
};

export const PAGE_SIZE_MM: Record<PageSetup["pageSize"], [number, number]> = {
  A4: [210, 297],
  A5: [148, 210],
  Letter: [216, 279],
};

export function pageDimensionsMm(setup: PageSetup): { width: number; height: number } {
  const [w, h] = PAGE_SIZE_MM[setup.pageSize];
  return setup.orientation === "landscape" ? { width: h, height: w } : { width: w, height: h };
}

const clampNum = (value: unknown, min: number, max: number, fallback: number) => {
  const n = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, n));
};

export function parsePageSetup(json: string | undefined | null): PageSetup {
  let raw: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(json ?? "{}") as unknown;
    if (parsed && typeof parsed === "object") raw = parsed as Record<string, unknown>;
  } catch { raw = {}; }
  const d = DEFAULT_PAGE_SETUP;
  return {
    pageSize: raw.pageSize === "A5" || raw.pageSize === "Letter" ? raw.pageSize : "A4",
    orientation: raw.orientation === "landscape" ? "landscape" : "portrait",
    marginTop: clampNum(raw.marginTop, 5, 60, d.marginTop),
    marginBottom: clampNum(raw.marginBottom, 5, 60, d.marginBottom),
    marginLeft: clampNum(raw.marginLeft, 5, 60, d.marginLeft),
    marginRight: clampNum(raw.marginRight, 5, 60, d.marginRight),
    columns: Math.round(clampNum(raw.columns, 1, 3, d.columns)),
    columnGap: clampNum(raw.columnGap, 2, 30, d.columnGap),
    justify: typeof raw.justify === "boolean" ? raw.justify : d.justify,
    lineHeight: clampNum(raw.lineHeight, 10, 30, d.lineHeight),
    neumeSize: clampNum(raw.neumeSize, 18, 48, d.neumeSize),
    lyricsSize: clampNum(raw.lyricsSize, 9, 24, d.lyricsSize),
    showPageNumbers: typeof raw.showPageNumbers === "boolean" ? raw.showPageNumbers : d.showPageNumbers,
    headerText: typeof raw.headerText === "string" ? raw.headerText.slice(0, 160) : "",
    footerText: typeof raw.footerText === "string" ? raw.footerText.slice(0, 160) : "",
  };
}

// Verificare orientativă a martiriilor: cumulează intervalele de la ultima
// martirie (sau de la Pa inițial) și compară cu martiria scrisă.
export type MartyriaCheck = {
  elementIndex: number;
  written: string;
  computed: string;
  ok: boolean;
  phraseLyrics: string;
};

export function checkMartyriae(elements: ScoreElement[]): MartyriaCheck[] {
  const checks: MartyriaCheck[] = [];
  let step = 0; // Pa
  let phraseLyrics = "";
  elements.forEach((el, index) => {
    if (el.type === "note") {
      step += INTERVAL[el.q ?? ""] ?? 0;
      if (el.lyrics) phraseLyrics += el.lyrics;
    } else if (el.type === "martyria" && el.note) {
      const writtenStep = noteStep(el.note);
      // Compară clasa de înălțime (octava poate diferi în notație).
      const ok = ((step - writtenStep) % 7 + 7) % 7 === 0;
      checks.push({
        elementIndex: index,
        written: el.note,
        computed: stepName(step),
        ok,
        phraseLyrics: phraseLyrics.slice(-42),
      });
      step = writtenStep;
      phraseLyrics = "";
    } else if (el.type === "modekey") {
      step = noteStep(el.note ?? "Pa");
      phraseLyrics = "";
    }
  });
  return checks;
}

// Frecvență aproximativă (temperat) pentru redarea de control, Pa = 196 Hz.
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];
export function stepFrequency(step: number): number {
  const idx = ((step + 1) % 7 + 7) % 7;
  const octave = Math.floor((step + 1) / 7);
  const semis = (SEMITONES[idx] ?? 0) - 2 + octave * 12;
  return 196 * Math.pow(2, semis / 12);
}

export function elementsToByzx(
  title: string, author: string, elements: ScoreElement[],
  pageSetup: PageSetup = DEFAULT_PAGE_SETUP,
): string {
  const heading: Array<Record<string, unknown>> = [
    { id: 0, elementType: "TextBox", alignment: "center", content: title, fontSize: 22, lineBreak: true },
    ...(author ? [{ id: 0, elementType: "TextBox", alignment: "center", content: author, fontSize: 16, lineBreak: true }] : []),
  ];
  const staffElements: Array<Record<string, unknown>> = [...heading];
  let pendingPageBreak = false;
  for (const el of elements) {
    if (el.type === "pagebreak") {
      pendingPageBreak = true;
      const last = staffElements[staffElements.length - 1];
      if (last) {
        last.pageBreak = true;
        last.lineBreak = true;
        pendingPageBreak = false;
      }
      continue;
    }
    const base: Record<string, unknown> = {};
    if (el.lineBreak) base.lineBreak = true;
    if (pendingPageBreak) {
      base.pageBreakBefore = true;
      pendingPageBreak = false;
    }
    if (el.type === "note") {
      base.elementType = "Note";
      base.quantitativeNeume = el.q ?? "Ison";
      if (el.lyrics) base.lyrics = el.lyrics;
      if (el.melisma) base.isMelisma = true;
      if (el.hyphen) base.isHyphen = true;
      if (el.ison) base.ison = `Ison.${el.ison === "Vu" ? "Vou" : el.ison === "Di" ? "Thi" : el.ison}`;
      if (el.gorgon) base.gorgonNeume = GORGON_TO_BYZX[el.gorgon] ?? el.gorgon;
      if (el.time) base.timeNeume = TIME_TO_BYZX[el.time] ?? el.time;
      if (el.fthora) {
        const bottom = /_Bottom$/.test(el.fthora);
        const baseName = FTHORA_TO_BYZX[el.fthora.replace(/_(Top|Bottom)$/, "")];
        base.fthora = baseName ? `${baseName}_${bottom ? "Bottom" : "Top"}` : el.fthora;
      }
      if (el.vocal) {
        // Ifenul e „tie” în Neanes, nu expresie vocală.
        if (el.vocal === "Yfen_Top" || el.vocal === "Yfen_Bottom") {
          base.tie = VOCAL_TO_BYZX[el.vocal];
        } else {
          base.vocalExpressionNeume = VOCAL_TO_BYZX[el.vocal] ?? el.vocal;
        }
      }
      if (el.accidental) {
        const m = el.accidental.match(/^(Diesis|Yfesis)(\d)$/);
        base.accidental = m
          ? (m[1] === "Diesis" ? `Sharp_${m[2]}_Left` : `Flat_${m[2]}_Right`)
          : el.accidental;
      }
      if (el.vareia) base.vareia = true;
      if (el.stavros) base.stavros = true;
      if (el.breath) base.breath = true;
    } else if (el.type === "martyria") {
      base.elementType = "Martyria";
      base.note = el.note ?? "Pa";
      base.rootSign = el.rootSign ?? "Alpha";
      base.scale = "Diatonic";
    } else if (el.type === "dropcap") {
      base.elementType = "DropCap";
      base.content = el.content ?? "";
      base.fontSize = 42;
    } else if (el.type === "modekey") {
      base.elementType = "ModeKey";
      base.templateId = 100;
      base.alignment = "center";
      base.mode = 1;
      base.scale = "Diatonic";
      base.scaleNote = el.note ?? "Pa";
      base.martyria = "ModeSign.AlphaWithDeltaHat";
      base.note = `ModeSign.${el.note ?? "Pa"}`;
      base.content = el.content ?? "";
    } else if (el.type === "barline") {
      base.elementType = "Barline";
      base.barlineType = el.content ?? "single";
    } else if (el.type === "symbol") {
      base.elementType = "Symbol";
      base.symbol = el.content ?? "";
    } else {
      base.elementType = "TextBox";
      base.alignment = "center";
      base.content = el.content ?? "";
      base.fontSize = 16;
    }
    staffElements.push(base);
  }
  const dims = pageDimensionsMm(pageSetup);
  const mmToPt = 72 / 25.4;
  return JSON.stringify({
    version: "1.1",
    appVersion: "0.5.61",
    documentProperties: { title, author },
    pageSetup: {
      pageSize: pageSetup.pageSize,
      orientation: pageSetup.orientation,
      pageWidth: Math.round(dims.width * mmToPt * 10) / 10,
      pageHeight: Math.round(dims.height * mmToPt * 10) / 10,
      topMargin: Math.round(pageSetup.marginTop * mmToPt),
      bottomMargin: Math.round(pageSetup.marginBottom * mmToPt),
      leftMargin: Math.round(pageSetup.marginLeft * mmToPt),
      rightMargin: Math.round(pageSetup.marginRight * mmToPt),
      columns: pageSetup.columns,
      columnGap: Math.round(pageSetup.columnGap * mmToPt),
      justify: pageSetup.justify,
      lineHeight: Math.round(pageSetup.lineHeight * mmToPt),
      neumeDefaultFontFamily: "Neanes",
      neumeDefaultFontSize: pageSetup.neumeSize,
      lyricsDefaultFontSize: pageSetup.lyricsSize,
      showPageNumbers: pageSetup.showPageNumbers,
      headerText: pageSetup.headerText,
      footerText: pageSetup.footerText,
      martyriaDefaultColor: "#ED0000", isonDefaultColor: "#ED0000",
      gorgonDefaultColor: "#ED0000", fthoraDefaultColor: "#ED0000",
    },
    staff: { elements: staffElements.map((el, i) => ({ ...el, id: i + 1 })) },
  }, null, 2);
}

export function parseByzx(text: string): {
  title: string; author: string; elements: ScoreElement[]; pageSetup: PageSetup;
} {
  const data = JSON.parse(text) as {
    documentProperties?: { title?: string; author?: string };
    pageSetup?: Record<string, unknown>;
    staff?: { elements?: Array<Record<string, unknown>> };
  };
  const ptToMm = 25.4 / 72;
  const ps = data.pageSetup ?? {};
  const num = (value: unknown) => (typeof value === "number" ? value : undefined);
  const pageSetup = parsePageSetup(JSON.stringify({
    pageSize: typeof ps.pageSize === "string" ? ps.pageSize : undefined,
    orientation: typeof ps.orientation === "string" ? ps.orientation : undefined,
    marginTop: num(ps.topMargin) !== undefined ? (num(ps.topMargin) ?? 0) * ptToMm : undefined,
    marginBottom: num(ps.bottomMargin) !== undefined ? (num(ps.bottomMargin) ?? 0) * ptToMm : undefined,
    marginLeft: num(ps.leftMargin) !== undefined ? (num(ps.leftMargin) ?? 0) * ptToMm : undefined,
    marginRight: num(ps.rightMargin) !== undefined ? (num(ps.rightMargin) ?? 0) * ptToMm : undefined,
    columns: num(ps.columns),
    columnGap: num(ps.columnGap) !== undefined ? (num(ps.columnGap) ?? 0) * ptToMm : undefined,
    justify: typeof ps.justify === "boolean" ? ps.justify : undefined,
    lineHeight: num(ps.lineHeight) !== undefined ? (num(ps.lineHeight) ?? 0) * ptToMm : undefined,
    neumeSize: num(ps.neumeDefaultFontSize),
    lyricsSize: num(ps.lyricsDefaultFontSize),
    showPageNumbers: typeof ps.showPageNumbers === "boolean" ? ps.showPageNumbers : undefined,
    headerText: typeof ps.headerText === "string" ? ps.headerText : undefined,
    footerText: typeof ps.footerText === "string" ? ps.footerText : undefined,
  }));
  const raw = data.staff?.elements ?? [];
  const elements: ScoreElement[] = [];
  raw.forEach((e, i) => {
    const type = String(e.elementType ?? "");
    if (e.pageBreakBefore && elements.length > 0) {
      elements.push({ id: `imp-pb-${i}`, type: "pagebreak" });
    }
    const el: ScoreElement = { id: `imp-${i}`, type: "note" };
    if (e.lineBreak) el.lineBreak = true;
    if (type === "Note") {
      el.type = "note";
      // Numele cantitative din Neanes actual → numele din catalogul nostru.
      const Q_FROM_BYZX: Record<string, string> = {
        OligonPlusHypsiliPlusKentimaHorizontal: "OligonPlusKentimaPlusHypsiliMiddle",
        OligonPlusHypsiliPlusKentimaVertical: "OligonPlusKentimaPlusHypsiliRight",
        OligonKentimataDoubleYpsili: "OligonPlusKentemataPlusDoubleHypsili",
        OligonKentimaDoubleYpsiliRight: "OligonPlusKentimaPlusDoubleHypsiliRight",
        OligonKentimaDoubleYpsiliLeft: "OligonPlusKentimaPlusDoubleHypsiliLeft",
        OligonTripleYpsili: "OligonPlusTripleHypsili",
        OligonKentimataTripleYpsili: "OligonPlusKentemataPlusTripleHypsili",
        OligonKentimaTripleYpsili: "OligonPlusKentimaPlusTripleHypsili",
        PetastiPlusHypsiliPlusKentimaHorizontal: "PetastiPlusKentimaPlusHypsiliMiddle",
        PetastiPlusHypsiliPlusKentimaVertical: "PetastiPlusKentimaPlusHypsiliRight",
        PetastiKentimataDoubleYpsili: "PetastiPlusKentemataPlusDoubleHypsili",
        PetastiKentimaDoubleYpsiliRight: "PetastiPlusKentimaPlusDoubleHypsiliRight",
        PetastiKentimaDoubleYpsiliLeft: "PetastiPlusKentimaPlusDoubleHypsiliLeft",
        PetastiTripleYpsili: "PetastiPlusTripleHypsili",
        PetastiKentimataTripleYpsili: "PetastiPlusKentemataPlusTripleHypsili",
        PetastiKentimaTripleYpsili: "PetastiPlusKentimaPlusTripleHypsili",
        DoubleHamiliApostrofos: "DoubleHamiliPlusApostrophos",
        DoubleHamiliElafron: "DoubleHamiliPlusElaphron",
        DoubleHamiliElafronApostrofos: "DoubleHamiliPlusElaphronPlusApostrophos",
        PetastiHamiliApostrofos: "PetastiPlusHamiliPlusApostrophos",
        PetastiHamiliElafron: "PetastiPlusHamiliPlusElaphron",
        PetastiHamiliElafronApostrofos: "PetastiPlusHamiliPlusElaphronPlusApostrophos",
        PetastiDoubleHamili: "PetastiPlusDoubleHamili",
        PetastiDoubleHamiliApostrofos: "PetastiPlusDoubleHamiliPlusApostrophos",
        OligonKentimaMiddleKentimata: "OligonPlusKentimaPlusKentemata",
        OligonPlusKentemataPlusHypsiliLeft: "OligonPlusHypsiliLeftPlusKentemata",
        OligonPlusKentemataPlusHypsiliRight: "OligonPlusHypsiliRightPlusKentemata",
      };
      const rawQ = String(e.quantitativeNeume ?? "Ison");
      el.q = Q_FROM_BYZX[rawQ] ?? rawQ;
      if (typeof e.lyrics === "string" && e.lyrics) el.lyrics = e.lyrics;
      if (typeof e.ison === "string") {
        const isonName = e.ison.replace("Ison.", "");
        el.ison = isonName === "Vou" ? "Vu" : isonName === "Thi" ? "Di" : isonName;
      }
      if (typeof e.gorgonNeume === "string") el.gorgon = canonicalGorgon(e.gorgonNeume);
      if (typeof e.timeNeume === "string") el.time = canonicalTime(e.timeNeume);
      if (typeof e.fthora === "string") el.fthora = canonicalFthora(e.fthora);
      if (typeof e.vocalExpressionNeume === "string") {
        if (e.vocalExpressionNeume === "Cross_Top") el.stavros = true;
        else el.vocal = canonicalVocal(e.vocalExpressionNeume);
      }
      if (typeof e.tie === "string") el.vocal = canonicalVocal(e.tie);
      if (typeof e.accidental === "string") el.accidental = canonicalAccidental(e.accidental);
      if (e.vareia) el.vareia = true;
      if (e.stavros) el.stavros = true;
      if (e.breath) el.breath = true;
      if (e.isMelisma) el.melisma = true;
      if (e.isHyphen) el.hyphen = true;
    } else if (type === "Martyria") {
      el.type = "martyria";
      el.note = String(e.note ?? "Pa");
      el.rootSign = String(e.rootSign ?? "Alpha");
    } else if (type === "DropCap") {
      el.type = "dropcap";
      el.content = String(e.content ?? "");
    } else if (type === "ModeKey") {
      el.type = "modekey";
      el.note = String(e.scaleNote ?? "Pa");
      el.content = typeof e.content === "string" && e.content
        ? e.content
        : `Ἦχος — ${NOTE_GREEK[el.note] ?? el.note}`;
    } else if (type === "Barline") {
      el.type = "barline";
      el.content = String(e.barlineType ?? "single");
    } else if (type === "Symbol") {
      el.type = "symbol";
      el.content = String(e.symbol ?? "");
      if (!SYMBOL_GLYPH[el.content]) return;
    } else if (type === "TextBox") {
      el.type = "text";
      el.content = String(e.content ?? "");
      if (!el.content) return;
    } else {
      return;
    }
    elements.push(el);
    if (e.pageBreak) elements.push({ id: `imp-pb2-${i}`, type: "pagebreak" });
  });
  const titleText = (data.documentProperties?.title ?? "").toLowerCase();
  const authorText = (data.documentProperties?.author ?? "").toLowerCase();
  const deduped = elements.filter((el, i) => {
    if (el.type !== "text" || i > 3) return true;
    const content = (el.content ?? "").toLowerCase();
    const words = content.split(/[^\p{L}]+/u).filter((w) => w.length > 3);
    const inTitle = words.some((w) => titleText.includes(w));
    const inAuthor = words.some((w) => authorText.includes(w));
    return !(inTitle || inAuthor);
  });
  return {
    title: data.documentProperties?.title ?? "Document importat",
    author: data.documentProperties?.author ?? "",
    elements: deduped,
    pageSetup,
  };
}

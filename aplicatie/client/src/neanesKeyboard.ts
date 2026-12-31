// Tastatura de neume după comportamentul Neanes (documentația oficială:
// https://neanes.github.io/neanes/guide/keyboard.html și
// https://neanes.github.io/neanes/guide/editor-basics.html, citite la
// 26 decembrie 2026). Neanes e GPL-3.0: aici e cod Kratima propriu, scris
// din regulile documentate (mâna dreaptă scrie semnele cantitative, mâna
// stângă ține tasta de categorie), nu cod copiat din Neanes.
// Regula lui Stefan rămâne peste Neanes unde diferă: gorgonul sus, sub
// oligon doar fără sprijin dedesubt, 2 mm între neume, justify.

import type { ModifierItem } from "./neumes";

export type KeyboardAction =
  | { kind: "neume"; q: string }
  | { kind: "modifier"; item: ModifierItem }
  | { kind: "martyria"; note: string; alignRight?: boolean }
  | { kind: "martyriaAuto" }
  | { kind: "martyriaAlignRight" }
  | { kind: "martyriaAutoToggle" }
  | { kind: "ison"; note: string | null }
  | { kind: "symbol"; content: string }
  | { kind: "barline"; content: string }
  | { kind: "martyriaScale"; scale: string }
  | { kind: "martyriaTempo"; tempo: string }
  | { kind: "measureNumber"; digit: string }
  | { kind: "klasma" }
  | { kind: "gorgon" }
  | { kind: "repeat" };

const neume = (q: string): KeyboardAction => ({ kind: "neume", q });
const mod = (
  kind: ModifierItem["kind"], value: string, label: string,
): KeyboardAction => ({
  kind: "modifier",
  item: { kind, value, label, glyph: "" },
});

// Semne cantitative fără tastă de categorie (mâna dreaptă), ca în Neanes:
// J ison, K oligon, L oligon+kentima jos, ; oligon+kentima sus,
// ' oligon+ipsili dreapta, U oligon+ipsili stânga, I/O oligon+kentima+ipsili,
// P oligon+ipsili dublu, N apostrof, M elafron, , elafron+apostrof,
// . hamili, / hamili+apostrof, = respirație, Shift+= stavros.
const BASE: Record<string, string> = {
  j: "Ison", k: "Oligon", l: "OligonPlusKentimaBelow",
  ";": "OligonPlusKentimaAbove", "'": "OligonPlusHypsiliRight",
  u: "OligonPlusHypsiliLeft",
  i: "OligonPlusHypsiliPlusKentimaHorizontal",
  o: "OligonPlusHypsiliPlusKentimaVertical", p: "OligonPlusDoubleHypsili",
  n: "Apostrophos", m: "Elaphron", ",": "ElaphronPlusApostrophos",
  ".": "Hamili", "/": "HamiliPlusApostrophos",
};
// Cu Shift: familia petasti, pe aceleași taste.
const BASE_SHIFT: Record<string, string> = {
  j: "PetastiWithIson", k: "Petasti", l: "PetastiPlusOligon",
  ";": "PetastiPlusKentimaAbove", "'": "PetastiPlusHypsiliRight",
  u: "PetastiPlusHypsiliLeft",
  i: "PetastiPlusHypsiliPlusKentimaHorizontal",
  o: "PetastiPlusHypsiliPlusKentimaVertical", p: "PetastiPlusDoubleHypsili",
  n: "PetastiPlusApostrophos", m: "PetastiPlusElaphron",
  ",": "PetastiPlusElaphronPlusApostrophos",
};

// Tastele de categorie ținute cu mâna stângă, ca în Neanes:
// S/D/F modificatori cantitativi, R kentemata, T fthore, E alterații,
// V expresie vocală, B timp, G gorgon, A ison, C martirii, X tempo,
// W bare, Z scări de martirie.
export const CATEGORY_KEYS = new Set([
  "s", "d", "f", "r", "t", "e", "v", "b", "g", "a", "c", "x", "w", "z",
]);

const FTHORA_BY_KEY: Record<string, [string, string]> = {
  j: ["FthoraDiatonicNi_Top", "fthora diatonică Ni"],
  k: ["FthoraDiatonicPa_Top", "fthora diatonică Pa"],
  l: ["FthoraDiatonicVu_Top", "fthora diatonică Vu"],
  ";": ["FthoraDiatonicGa_Top", "fthora diatonică Ga"],
  "'": ["FthoraDiatonicDi_Top", "fthora diatonică Di"],
  u: ["FthoraDiatonicKe_Top", "fthora diatonică Ke"],
  i: ["FthoraDiatonicZo_Top", "fthora diatonică Zo"],
  o: ["FthoraDiatonicNiHigh_Top", "fthora diatonică Ni înalt"],
  n: ["FthoraSoftChromaticDi_Top", "fthora cromatică moale Di"],
  m: ["FthoraSoftChromaticKe_Top", "fthora cromatică moale Ke"],
  ",": ["FthoraHardChromaticPa_Top", "fthora cromatică tare Pa"],
  ".": ["FthoraHardChromaticDi_Top", "fthora cromatică tare Di"],
  p: ["FthoraEnharmonic_Top", "fthora enarmonică"],
  "7": ["ChroaZygos_Top", "hroa zigos"],
  "8": ["ChroaKliton_Top", "hroa kliton"],
  "9": ["ChroaSpathi_Top", "hroa spathi"],
  // Fthore generale, ca în Neanes: T+[ general flat, T+] general
  // sharp (poziții fizice BracketLeft/BracketRight, mapate în App).
  "[": ["YfesisGeniki_Top", "fthora generală yfesis (general flat)"],
  "]": ["DiesisGeniki_Top", "fthora generală diesis (general sharp)"],
};

// Notele martiriei cu octavă, ca în documentația Neanes: C+J Ni,
// C+K Pa, C+L Vu, C+; Ga, C+' Di, C+U Ke, C+I Zo înalt, C+O Ni înalt,
// C+P Pa înalt, C+[ Vu înalt, C+] Ga înalt, C+7 Di înalt, C+8 Ke
// înalt, C+N Zo, C+M Ke jos, C+, Di jos, C+. Ga jos, C+/ Vu jos.
// Aceleași taste dau indicatorul de ison (categoria A), care are în
// font exact aceste octave (DiLow/KeLow/GaLow/ZoHigh).
const NOTE_BY_KEY: Record<string, string> = {
  j: "Ni", k: "Pa", l: "Vu", ";": "Ga", "'": "Di", u: "Ke",
  i: "ZoHigh", o: "NiHigh", p: "PaHigh", "[": "VuHigh",
  "]": "GaHigh", "7": "DiHigh", "8": "KeHigh",
  n: "Zo", m: "KeLow", ",": "DiLow", ".": "GaLow", "/": "VuLow",
};

const TEMPO_BY_KEY: Record<string, string> = {
  j: "agogiMesi", k: "agogiGorgi", l: "agogiGorgoteri",
  ";": "agogiPoliGorgi", n: "agogiMetria", m: "agogiArgi",
  ",": "agogiArgoteri", ".": "agogiPoliArgi",
};

// Tempo deasupra martiriei (Neanes initMartyriaTempoKeyboardMap,
// docs/guide/keyboard.md „Tempo Above a Martyria”): aceleași taste
// ca tempo de sine stătător, cu Shift ținut, pe martiria selectată.
// Valorile sunt enumul Neanes TempoSign cu variantele *Above.
const MARTYRIA_TEMPO_BY_KEY: Record<string, string> = {
  j: "MediumAbove", k: "QuickAbove", l: "QuickerAbove",
  ";": "VeryQuickAbove", n: "ModerateAbove", m: "SlowAbove",
  ",": "SlowerAbove", ".": "VerySlowAbove",
};

// Rezolvă o apăsare: categoria ținută (sau null) + tasta + Shift.
// Întoarce null când combinația nu e în tastatura Neanes.
export function keyboardAction(
  category: string | null, key: string, shift: boolean,
): KeyboardAction | null {
  const k = key.toLowerCase();
  if (!category) {
    if (k === "=") return neume(shift ? "Cross" : "Breath");
    if (k === "y" && !shift) return { kind: "martyriaAuto" };
    if (k === "h" && !shift) return { kind: "klasma" };
    if (k === "g" && !shift) return { kind: "gorgon" };
    // Q = Repetă aceeași neumă ca precedenta (17,1% din tranziții
    // în cele 8.814 note Neanes ale lui Stefan).
    if (k === "q" && !shift) return { kind: "repeat" };
    if (k === "b" && !shift) return mod("time", "Apli", "apli (dedesubt)");
    // Numerele de măsură, ca în Neanes (Measure Numbers): cifrele
    // simple 2–9 pun/scot numărul deasupra neumei selectate, 1
    // ciclează 10→11→12→scos (sursa Neanes actuală; documentația
    // publică listează 2–8). Poziții fizice Digit1–Digit9, mapate
    // în App. Shift+cifră rămâne acceptarea silabei (Shift+7…0).
    if (!shift && /^[1-9]$/.test(k)) {
      return { kind: "measureNumber", digit: k };
    }
    const q = shift ? BASE_SHIFT[k] : BASE[k];
    return q ? neume(q) : null;
  }
  switch (category) {
    case "s":
      if (shift && k === "m") return neume("PetastiPlusRunningElaphron");
      return {
        l: neume("OligonPlusKentima"), n: neume("IsonPlusApostrophos"),
        m: neume("DoubleApostrophos"), "/": neume("HamiliPlusElaphron"),
      }[k] ?? null;
    case "d":
      if (shift && k === "m") return neume("PetastiPlusHyporoe");
      // Oligon de sprijin (keyboard.md): Shift+D+/ = iporoi cu
      // oligon de sprijin E012, nu compusul cu kentemata E089.
      if (shift && k === "/") return neume("OligonPlusHyporoe");
      return {
        m: neume("Hyporoe"),
        "/": neume("HamiliPlusElaphronPlusApostrophos"),
      }[k] ?? null;
    case "f":
      // Oligon de sprijin (keyboard.md): Shift+F+J/N/M/,/. =
      // ison/apostrof/elafron/elafron+apostrof/hamili cu oligon de
      // sprijin (E010/E011/E013/E014/E015), nu compusele cu
      // kentemata (acelea sunt pe R).
      if (shift) {
        return {
          j: neume("OligonPlusIson"),
          n: neume("OligonPlusApostrophos"),
          m: neume("OligonPlusElaphron"),
          ",": neume("OligonPlusElaphronPlusApostrophos"),
          ".": neume("OligonPlusHamili"),
        }[k] ?? null;
      }
      return {
        m: neume("RunningElaphron"), "/": neume("DoubleHamili"),
      }[k] ?? null;
    case "r":
      // R+K = oligon+kentimata sus (E083), Shift+R+K = kentimata
      // jos + oligon (E082), identitatea exact Neanes.
      if (shift && k === "k") return neume("KentemataPlusOligon");
      if (shift && k === "m") {
        return neume("OligonPlusRunningElaphronPlusKentemata");
      }
      return {
        ";": neume("Kentemata"), j: neume("OligonPlusIsonPlusKentemata"),
        k: neume("OligonPlusKentemata"),
        l: neume("OligonKentimaMiddleKentimata"),
        "'": neume("OligonPlusKentemataPlusHypsiliRight"),
        u: neume("OligonPlusKentemataPlusHypsiliLeft"),
        n: neume("OligonPlusApostrophosPlusKentemata"),
        m: neume("OligonPlusElaphronPlusKentemata"),
        ",": neume("OligonPlusElaphronPlusApostrophosPlusKentemata"),
        ".": neume("OligonPlusHamiliPlusKentemata"),
        "/": neume("OligonPlusHyporoePlusKentemata"),
      }[k] ?? null;
    case "t": {
      const fthora = FTHORA_BY_KEY[k];
      return fthora ? mod("fthora", fthora[0], fthora[1]) : null;
    }
    case "e":
      return {
        j: mod("accidental", "Yfesis2", "yfesis 2"),
        k: mod("accidental", "Yfesis4", "yfesis 4"),
        l: mod("accidental", "Yfesis6", "yfesis 6"),
        ";": mod("accidental", "Yfesis8", "yfesis 8"),
        u: mod("accidental", "Diesis2", "diesis 2"),
        i: mod("accidental", "Diesis4", "diesis 4"),
        o: mod("accidental", "Diesis6", "diesis 6"),
        p: mod("accidental", "Diesis8", "diesis 8"),
      }[k] ?? null;
    case "v":
      // Variantele cu Shift, exact ca în Neanes: Shift+V+K =
      // psifiston înclinat, Shift+V+M = heteron legat lung. Alt
      // Shift+V+tastă nu scrie nimic (nu aplatizează în semnul de
      // bază); V fără Shift rămâne ca înainte.
      if (shift) {
        return {
          k: mod("vocal", "PsifistonSlanted", "psifiston înclinat"),
          m: mod("vocal", "HeteronConnectingLong", "heteron legat lung (dedesubt)"),
        }[k] ?? null;
      }
      return {
        j: mod("flag", "vareia", "vareia (înaintea neumei)"),
        k: mod("vocal", "Psifiston", "psifiston"),
        l: mod("vocal", "Antikenoma", "antikenoma (dedesubt)"),
        u: mod("vocal", "Omalon", "omalon (dedesubt)"),
        i: mod("vocal", "OmalonConnecting", "omalon legat (dedesubt)"),
        n: mod("vocal", "Heteron", "heteron (dedesubt, doar ison/oligon)"),
        m: mod("vocal", "HeteronConnecting", "heteron legat (dedesubt)"),
        ",": mod("vocal", "Endofonon", "endofonon (dedesubt)"),
        ".": mod("vocal", "Yfen", "ifen (jos → sus → scos)"),
      }[k] ?? null;
    case "b":
      if (shift) {
        const leimma = { j: "leimma1", k: "leimma2", l: "leimma3", ";": "leimma4" }[k];
        return leimma ? { kind: "symbol", content: leimma } : null;
      }
      return {
        j: mod("time", "Dipli", "dipli (dedesubt)"),
        k: mod("time", "Tripli", "tripli (dedesubt)"),
        l: mod("time", "Tetrapli", "tetrapli (dedesubt)"),
        ";": mod("time", "Koronis", "koronis (deasupra)"),
      }[k] ?? null;
    case "g":
      // Familia gorgon punctat exact ca în Neanes (keyboard.md):
      // valorile stocate sunt numele enumului GorgonNeume, ca
      // dus-întorsul .byzx să fie identic. G singur rămâne gorgonul
      // simplu cu regula lui Stefan (sus; sub oligon doar fără
      // sprijin dedesubt), prin cycleGorgon.
      return {
        j: mod("gorgon", "GorgonDottedLeft", "gorgon punct stânga"),
        k: mod("gorgon", "GorgonDottedRight", "gorgon punct dreapta"),
        l: mod("gorgon", "Digorgon", "digorgon (deasupra)"),
        ";": mod("gorgon", "DigorgonDottedLeft1", "digorgon punct stânga 1"),
        "'": mod("gorgon", "DigorgonDottedLeft2", "digorgon punct stânga 2"),
        u: mod("gorgon", "DigorgonDottedRight", "digorgon punct dreapta"),
        i: mod("gorgon", "Trigorgon", "trigorgon (deasupra)"),
        o: mod("gorgon", "TrigorgonDottedLeft1", "trigorgon punct stânga 1"),
        p: mod("gorgon", "TrigorgonDottedLeft2", "trigorgon punct stânga 2"),
        "[": mod("gorgon", "TrigorgonDottedRight", "trigorgon punct dreapta"),
        n: mod("gorgon", "Argon", "argon (oligon cu kentemata dedesubt)"),
        m: mod("gorgon", "Hemiolion", "hemiolion (oligon cu kentemata dedesubt)"),
        ",": mod("gorgon", "Diargon", "diargon (oligon cu kentemata dedesubt)"),
      }[k] ?? null;
    case "a":
      if (k === "o") return { kind: "ison", note: null };
      return NOTE_BY_KEY[k] && "jkl;'uinm,.".includes(k)
        ? { kind: "ison", note: NOTE_BY_KEY[k] } : null;
    case "c": {
      // C+Y comută alinierea la dreapta, C+H auto-calculat, pe
      // martiria selectată; Shift ținut la tasta notei inserează
      // martirie aliniată la dreapta, ca în Neanes.
      if (k === "y" && !shift) return { kind: "martyriaAlignRight" };
      if (k === "h" && !shift) return { kind: "martyriaAutoToggle" };
      const note = NOTE_BY_KEY[k];
      return note
        ? { kind: "martyria", note, alignRight: shift || undefined }
        : null;
    }
    case "x": {
      // Shift+X+tastă = tempo deasupra martiriei selectate, nu
      // tempo de sine stătător; X fără Shift rămâne semnul separat.
      if (shift) {
        const above = MARTYRIA_TEMPO_BY_KEY[k];
        return above ? { kind: "martyriaTempo", tempo: above } : null;
      }
      const tempo = TEMPO_BY_KEY[k];
      return tempo ? { kind: "symbol", content: tempo } : null;
    }
    case "w":
      return {
        j: { kind: "barline", content: shift ? "shortSingle" : "single" },
        k: { kind: "barline", content: shift ? "shortDouble" : "double" },
        l: { kind: "barline", content: shift ? "shortTheseos" : "theseos" },
      }[k] as KeyboardAction | undefined ?? null;
    case "z":
      // Scările de martirie, fiecare cu valoarea ei distinctă din
      // enumul Neanes Scale (documentația oficială, secțiunea
      // Scales; NeumeKeyboard.ts initMartyriaKeyboardMap): cele
      // cinci enarmonice diferă după ancoră, nu se aplatizează în
      // „Enharmonic”. Shift+Z+tastă nu e în Neanes: nu scrie nimic.
      if (shift) return null;
      return {
        j: { kind: "martyriaScale", scale: "Diatonic" },
        k: { kind: "martyriaScale", scale: "SoftChromatic" },
        l: { kind: "martyriaScale", scale: "HardChromatic" },
        ";": { kind: "martyriaScale", scale: "EnharmonicGa" },
        "'": { kind: "martyriaScale", scale: "EnharmonicZoHigh" },
        u: { kind: "martyriaScale", scale: "EnharmonicVouHigh" },
        i: { kind: "martyriaScale", scale: "EnharmonicVou" },
        o: { kind: "martyriaScale", scale: "EnharmonicZo" },
        p: { kind: "martyriaScale", scale: "Zygos" },
        "[": { kind: "martyriaScale", scale: "Spathi" },
        "]": { kind: "martyriaScale", scale: "Kliton" },
      }[k] as KeyboardAction | undefined ?? null;
    default:
      return null;
  }
}

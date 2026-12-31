import {
  MARTYRIA_ROOT_GLYPH, MODE_VARIANTS, isKnownMartyriaScale,
  martyriaScaleName, normalizeRootSignName, rootSignForScaleNote,
} from "./modes";
import { MARK_ANCHOR_OFFSETS, MARK_INK_BOUNDS } from "./neumeAnchors";

// Proveniența regulilor: comportamentul de scriere (selecție = punct de
// inserare, moduri Auto/Insert/Single, Delete/Backspace, copiere/lipire,
// tastatură, combinații permise/interzise și așezarea semnelor auxiliare
// pe componente) urmează documentația oficială Neanes
// (https://neanes.github.io/neanes/guide/editor-basics.html,
// https://neanes.github.io/neanes/guide/writing-music.html,
// https://neanes.github.io/neanes/guide/keyboard.html — citite la
// 26 decembrie 2026). Neanes e GPL-3.0: codul de aici e Kratima propriu,
// scris din reguli, fără fișiere Neanes copiate. Regula lui Stefan rămâne
// peste Neanes unde diferă: gorgonul sus, sub oligon doar fără sprijin
// dedesubt, spațiere strânsă sub 0 mm între neume (cererea lui
// Stefan din 26 dec 2026, înlocuiește vechiul standard de 2 mm), justify.
//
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
  // Semnele pe componentele secundară/terțiară ale unei compuse
  // (Neanes: secondaryGorgonNeume, secondaryFthora, tertiaryFthora,
  // secondaryAccidental, tertiaryAccidental pe NoteElement). Se
  // păstrează verbatim la import — chiar dacă paleta/tastatura nu le
  // scriu încă, niciun semn nu se pierde tăcut și nu se aplatizează
  // în forma de bază. Valorile: gorgon = numele Neanes exact
  // (GorgonSecondary…), fthora = forma canonică Kratima cu sufixul
  // păstrat (FthoraDiatonicPa_TopSecondary), accidental = forma
  // canonică cu sufix (Diesis2Secondary). Necunoscutul rămâne brut.
  secondaryGorgon?: string;
  secondaryFthora?: string;
  tertiaryFthora?: string;
  secondaryAccidental?: string;
  tertiaryAccidental?: string;
  // Nota cromatică și carry-ul fthorelor secundară/terțiară din
  // Neanes (secondaryChromaticFthoraNote, secondaryFthoraCarry…):
  // călătoresc cu semnul, altfel modulația scrisă se rupe la
  // dus-întors.
  secondaryChromaticFthoraNote?: string;
  tertiaryChromaticFthoraNote?: string;
  secondaryFthoraCarry?: string;
  tertiaryFthoraCarry?: string;
  // Deplasările manuale Neanes ale semnelor secundare/terțiare, în
  // em (secondaryGorgonNeumeOffsetX/Y etc. în .byzx). Lipsa =
  // ancora GPOS a componentei.
  secondaryGorgonOffsetX?: number;
  secondaryGorgonOffsetY?: number;
  secondaryFthoraOffsetX?: number;
  secondaryFthoraOffsetY?: number;
  tertiaryFthoraOffsetX?: number;
  tertiaryFthoraOffsetY?: number;
  secondaryAccidentalOffsetX?: number;
  secondaryAccidentalOffsetY?: number;
  tertiaryAccidentalOffsetX?: number;
  tertiaryAccidentalOffsetY?: number;
  vareia?: boolean;
  stavros?: boolean;
  breath?: boolean;
  melisma?: boolean;
  hyphen?: boolean;
  // Acceptarea silabei (Neanes, acceptsLyrics): suprascrierea explicită
  // a comportamentului implicit, pusă cu Shift+7 (Yes), Shift+8
  // (MelismaOnly) sau Shift+0 (No); Shift+9 (Default) o șterge, deci
  // lipsa câmpului = Default, ca în fișierele .byzx (Neanes nu scrie
  // Default) și în documentele vechi, fără câmp.
  acceptsLyrics?: AcceptsLyrics;
  // Numărul de măsură (beat number) deasupra neumei, ca în Neanes:
  // câmpul .byzx e `measureNumber` pe elementul Note, cu valorile
  // "Two"…"Twelve" (enum MeasureNumber din sursa Neanes). Documentația
  // publică listează 2–8 (tastele 2–8); sursa actuală are și 9 (tasta
  // 9) și 10/11/12 (tasta 1, ciclată). Fontul încorporat are glifele
  // measureNumber2–8 (U+E220–U+E226, avans zero, cerneală
  // y 0,65–0,96em, x ±0,10em — măsurat în cmap/hmtx/CFF); 9–12 se
  // desenează ca text, cum face Neanes actual (beat numbers sunt
  // text). O valoare necunoscută din fișier se păstrează brut, ca să
  // nu se piardă la dus-întors, și se arată/editază în Properties.
  measureNumber?: string;
  // Deplasarea manuală a numărului, în em, ca în Neanes
  // (measureNumberOffsetX/Y în .byzx). Lipsa = poziția automată.
  measureNumberOffsetX?: number;
  measureNumberOffsetY?: number;
  // Capătul rândului din sursă (transcriere) sau al frazei: marcaj de
  // structură, NU rupe rândul în paginație — ca în Neanes, rândurile se
  // calculează din setările de pagină și curg continuu.
  lineBreak?: boolean;
  // Capăt manual de rând/paragraf, ca lineBreak-ul din Neanes sau
  // paragraphEnd din .byztex, ori marcat de Stefan: acesta rupe rândul,
  // ultimul rând al paragrafului rămâne natural, fără justify.
  manualBreak?: boolean;
  // Nota martiriei/martiriei inițiale, cu octavă ca în Neanes:
  // ZoLow…KeLow, Zo…Ke, ZoHigh…KeHigh (forma Kratima Vu/Di, nu
  // Vou/Thi). O valoare necunoscută din fișier se păstrează brut și
  // se editează în Properties, ca numerele de măsură.
  note?: string;
  rootSign?: string;
  // Martiria aliniată la dreapta (Neanes alignRight, C+Y; Shift la
  // tasta notei la inserare) și martiria auto-calculată (Neanes
  // auto, C+H; Y inserează una auto): nota celei auto se recalculează
  // din intervalele dinainte, cu octavă. Lipsa = oprit, ca în
  // documentele vechi; la export .byzx se scriu doar când sunt pornite
  // (auto se scrie și explicit false pe martiria scrisă de mână, ca
  // Neanes să nu o recalculeze peste nota lui Stefan).
  alignRight?: boolean;
  auto?: boolean;
  // Tempo deasupra martiriei (Neanes MartyriaElement.tempo, scris
  // cu Shift+X+tastă) și variantele lui laterale (tempoLeft /
  // tempoRight, doar din fișier/Properties — tastatura scrie doar
  // tempo central). Valorile sunt numele enumului Neanes TempoSign
  // (MediumAbove…VerySlowAbove deasupra; VerySlow…VeryQuick
  // lateral); forma veche din fișierele lui Stefan („agogiGorgiAbove”
  // pe martirie) se mapează la enum la import/canonizare. Cele trei
  // câmpuri sunt mutual exclusive în Neanes: scrierea unuia le
  // golește pe celelalte. O valoare necunoscută se păstrează brut.
  tempo?: string;
  tempoLeft?: string;
  tempoRight?: string;
  // Neuma cantitativă atașată martiriei aliniate la dreapta
  // (quantitativeNeume pe Martyria în .byzx): se desenează în stânga
  // martiriei, în aceeași căsuță, și intervalul ei mișcă sunetul
  // pentru ce urmează. Valoarea brută necunoscută se păstrează.
  martyriaNeume?: string;
  // Scara martiriei, valoarea exactă din enumul Neanes Scale
  // (MARTYRIA_SCALES în modes.ts; cele cinci enarmonice distincte)
  // și, pe martiria inițială (modekey), varianta de glas aleasă din
  // selectorul Theoreticon Mega (vezi modes.ts).
  scale?: string;
  variant?: string;
  // Martiria inițială din fișierul Neanes: șablonul (templateId,
  // ex. 200 = glas 2) și semnul de glas (ModeSign.SoftChromatic2).
  // Din ele se derivează glasul din conținut, nu din titlu.
  templateId?: number;
  martyriaSign?: string;
  content?: string;
  confidence?: number;
  uncertain?: boolean;
  // Reglaj fin vertical (mutare mai sus / mai jos), pe semn: cheia e
  // ținta (base = semnul bazic, gorgon, time, fthora, vocal,
  // accidental, ison, vareia, stavros, breath), valoarea e deplasarea
  // în trepte întregi (negativ = mai sus, pozitiv = mai jos; o treaptă
  // ≈ 3% din mărimea neumei). Lipsa cheii = poziția automată, după
  // regulile de așezare. Din repetări, Kratima învață preseturi de
  // așezare pe combinația exactă semn bazic + semn temporal + parte.
  offsets?: Partial<Record<OffsetTarget, number>>;
};

export type OffsetTarget =
  | "base" | "gorgon" | "time" | "fthora" | "vocal"
  | "accidental" | "ison" | "vareia" | "stavros" | "breath"
  // Semnele pe componentele secundară/terțiară ale compusei: părți
  // reglabile separat (reglaj fin + Planșa Diez), cu valoarea lor
  // exactă — nu prăbușite în semnul principal.
  | "secondaryGorgon" | "secondaryFthora" | "tertiaryFthora"
  | "secondaryAccidental" | "tertiaryAccidental"
  // Părțile martiriei/martiriei inițiale, reglabile fiecare pe
  // Planșa Diez: rădăcina (semnul de glas de sub/deasupra notei) și
  // tempo-ul (deasupra martiriei sau lateral). Fthora martiriei
  // folosește aceeași țintă "fthora" ca pe neume, cu valoarea ei
  // exactă — nicio prăbușire tăcută în forma de bază.
  | "root" | "tempo";

// Acceptarea silabei, valorile Neanes (AcceptsLyricsOption). Default
// nu se stochează: e lipsa suprascrierii. Implicitul, ca în Neanes
// (LyricService.getDefaultAcceptsLyrics): stavros/respirație și
// vareia cu puncte nu primesc silabă (No), kentimata și neuma de după
// un ifen (tie) primesc doar continuare de melismă (MelismaOnly),
// restul primesc silabă nouă (Yes). Suprascrierea explicită câștigă
// întotdeauna: Yes forțează acceptarea și pe kentimata.
export type AcceptsLyrics = "Yes" | "No" | "MelismaOnly";

export const ACCEPTS_LYRICS_LABEL: Record<AcceptsLyrics, string> = {
  Yes: "acceptă silaba",
  MelismaOnly: "doar melismă",
  No: "fără silabă",
};

export function cleanAcceptsLyrics(
  value: unknown,
): AcceptsLyrics | undefined {
  return value === "Yes" || value === "No" || value === "MelismaOnly"
    ? value : undefined;
}

// Numerele de măsură Neanes: numele din .byzx → cifra arătată.
// Ordinea e cea din meniul Neanes (toolbar, lângă bară).
export const MEASURE_NUMBERS: Array<{ value: string; beats: number }> = [
  { value: "Two", beats: 2 }, { value: "Three", beats: 3 },
  { value: "Four", beats: 4 }, { value: "Five", beats: 5 },
  { value: "Six", beats: 6 }, { value: "Seven", beats: 7 },
  { value: "Eight", beats: 8 }, { value: "Nine", beats: 9 },
  { value: "Ten", beats: 10 }, { value: "Eleven", beats: 11 },
  { value: "Twelve", beats: 12 },
];

export function measureNumberBeats(
  value: string | undefined,
): number | undefined {
  return MEASURE_NUMBERS.find((item) => item.value === value)?.beats;
}

// Eticheta românească; valoarea brută necunoscută se arată ca atare.
export function measureNumberLabel(value: string | undefined): string {
  const beats = measureNumberBeats(value);
  return beats ? `număr de măsură ${beats}` : `număr de măsură „${value ?? ""}”`;
}

// Glifa din fontul Neanes încorporat pentru 2–8 (measureNumber2–8,
// U+E220–U+E226); 9–12 și valorile brute nu au glifă → text.
export function measureNumberGlyph(
  value: string | undefined,
): string | undefined {
  const beats = measureNumberBeats(value);
  return beats && beats >= 2 && beats <= 8
    ? String.fromCodePoint(0xe220 + beats - 2) : undefined;
}

// Textul desenat când nu e glifă: cifra (9–12) sau valoarea brută.
export function measureNumberText(value: string | undefined): string {
  const beats = measureNumberBeats(value);
  return beats ? String(beats) : (value ?? "");
}

// Curăță valoarea venită din document/fișier: numele Neanes rămân,
// orice alt șir nevid se păstrează brut (fallback editabil), restul
// dispare. Nu se inventează numere.
export function cleanMeasureNumber(
  value: unknown,
): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 40) : undefined;
}

export function cleanMeasureOffset(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(2, Math.max(-2, value)) : undefined;
}

// Apăsarea tastei de număr, ca în Neanes: aceeași cifră scoate
// numărul, altă cifră îl înlocuiește; tasta 1 ciclează 10→11→12→scos.
export function nextMeasureNumber(
  current: string | undefined, digit: string,
): string | undefined {
  if (digit === "1") {
    if (current === "Ten") return "Eleven";
    if (current === "Eleven") return "Twelve";
    if (current === "Twelve") return undefined;
    return "Ten";
  }
  const target = MEASURE_NUMBERS.find(
    (item) => String(item.beats) === digit)?.value;
  if (!target) return current;
  return current === target ? undefined : target;
}

export function effectiveAcceptsLyrics(
  elements: ScoreElement[], index: number,
): AcceptsLyrics {
  const el = elements[index];
  if (!el || el.type !== "note") return "No";
  if (el.acceptsLyrics) return el.acceptsLyrics;
  if (el.q === "Cross" || el.q === "Breath"
    || (el.q?.startsWith("VareiaDotted") ?? false)) return "No";
  if (el.q === "Kentemata") return "MelismaOnly";
  // Neuma de după un ifen (tie în Neanes) continuă silaba, nu începe
  // una nouă. Se caută neuma precedentă, peste martirii, ca în Neanes.
  for (let i = index - 1; i >= 0; i -= 1) {
    const prev = elements[i];
    if (!prev) break;
    if (prev.type === "note") {
      return prev.vocal === "Yfen_Top" || prev.vocal === "Yfen_Bottom"
        ? "MelismaOnly" : "Yes";
    }
    if (prev.type !== "martyria") break;
  }
  return "Yes";
}

// Următoarea neumă care primește o silabă nouă după poziția dată, în
// fluxul de scriere a silabelor: cele cu No și cele doar-melismă se
// sar. -1 = nu mai e niciuna, fluxul ajunge la sfârșitul partiturii.
export function nextSyllableIndex(
  elements: ScoreElement[], fromIndex: number,
): number {
  for (let i = fromIndex + 1; i < elements.length; i += 1) {
    if (elements[i]?.type === "note"
      && effectiveAcceptsLyrics(elements, i) === "Yes") return i;
  }
  return -1;
}

export const OFFSET_TARGETS: Array<{ key: OffsetTarget; label: string }> = [
  { key: "base", label: "semnul bazic" },
  { key: "gorgon", label: "gorgon / argon" },
  { key: "time", label: "timp (klasma, apli…)" },
  { key: "fthora", label: "fthora" },
  { key: "vocal", label: "expresie vocală" },
  { key: "accidental", label: "diesis / yfesis" },
  { key: "ison", label: "indicator de ison" },
  { key: "vareia", label: "vareia" },
  { key: "stavros", label: "stavros" },
  { key: "breath", label: "respirație" },
  { key: "root", label: "rădăcina martiriei (semn de glas)" },
  { key: "tempo", label: "tempo / agogi pe martirie" },
  { key: "secondaryGorgon", label: "gorgon secundar (componenta a doua)" },
  { key: "secondaryFthora", label: "fthora secundară (componenta a doua)" },
  { key: "tertiaryFthora", label: "fthora terțiară (componenta a treia)" },
  { key: "secondaryAccidental", label: "diesis / yfesis secundar" },
  { key: "tertiaryAccidental", label: "diesis / yfesis terțiar" },
];

export const OFFSET_MIN = -24;
export const OFFSET_MAX = 24;

export function clampOffset(value: number): number {
  return Math.max(OFFSET_MIN, Math.min(OFFSET_MAX, Math.round(value)));
}

// Deplasarea verticală ca transform CSS, raportată la mărimea neumei,
// ca reglajul să arate la fel la orice zoom/pagină.
export function offsetTransform(steps: number | undefined): string | undefined {
  if (!steps) return undefined;
  return `translateY(calc(var(--neume-size, 34px) * ${(steps * 0.03).toFixed(3)}))`;
}

// Țintele care există efectiv pe element (semnul bazic întotdeauna,
// semnele ajutătoare doar când sunt prezente pe neumă).
export function presentOffsetTargets(el: ScoreElement): OffsetTarget[] {
  if (el.type === "martyria" || el.type === "modekey") {
    // Martiria se reglează parte cu parte: nota (baza, mișcă tot
    // grupul), rădăcina, fthora scrisă pe ea și tempo-ul.
    const targets: OffsetTarget[] = ["base", "root"];
    if (el.fthora) targets.push("fthora");
    if (el.tempo || el.tempoLeft || el.tempoRight) targets.push("tempo");
    return targets;
  }
  if (isRestNeume(el)) return ["base"];
  if (el.type !== "note") return ["base"];
  const targets: OffsetTarget[] = ["base"];
  if (el.gorgon) targets.push("gorgon");
  if (el.time) targets.push("time");
  if (el.fthora) targets.push("fthora");
  if (el.vocal) targets.push("vocal");
  if (el.accidental) targets.push("accidental");
  if (el.ison) targets.push("ison");
  if (el.vareia) targets.push("vareia");
  if (el.stavros) targets.push("stavros");
  if (el.breath) targets.push("breath");
  if (el.secondaryGorgon) targets.push("secondaryGorgon");
  if (el.secondaryFthora) targets.push("secondaryFthora");
  if (el.tertiaryFthora) targets.push("tertiaryFthora");
  if (el.secondaryAccidental) targets.push("secondaryAccidental");
  if (el.tertiaryAccidental) targets.push("tertiaryAccidental");
  return targets;
}

// Identitatea gazdei unei compuneri/presetări, aceeași în editor,
// pe Planșa Diez, pe server și în copia locală: neuma cantitativă
// după q, martiria după notă (cu octavă), martiria inițială după
// șablon + notă + rădăcină + semn de glas (varianta ei exactă, nu
// doar nota), semnul de sine stătător (agogi/leima) după conținut.
// Presetarea unui simbol de glas/temporal reglat ca semn în sine
// (fthora, gorgon, timp, tempo, rădăcină — pe orice purtătoare) are
// gazda "*" și se aplică unde purtătoarea nu are presetarea ei exactă.
export function elementBaseKey(el: ScoreElement): string {
  if (el.type === "note") return el.q ?? "Ison";
  if (el.type === "martyria") {
    return `Martyria:${canonicalNoteName(el.note) ?? el.note ?? "Pa"}`;
  }
  if (el.type === "modekey") {
    return `ModeKey:${el.templateId ?? 0}:${
      canonicalNoteName(el.note) ?? el.note ?? "Pa"}:${
      normalizeRootSignName(el.rootSign) ?? ""}:${el.martyriaSign ?? ""}`;
  }
  if (el.type === "symbol") return `Symbol:${el.content ?? ""}`;
  return el.type;
}

// Rădăcina efectiv desenată a martiriei: cea scrisă, normalizată la
// numele Neanes; fără rootSign scris, rădăcina diatonică implicită
// a notei (glifa din MARTYRIA_GLYPH), numită explicit — presetarea
// se leagă de varianta văzută, nu de un gol.
export function martyriaRootValue(el: ScoreElement): string {
  const written = normalizeRootSignName(el.rootSign);
  if (written) return written;
  const canonical = canonicalNoteName(el.note) ?? "Pa";
  const rootGlyph = MARTYRIA_GLYPH[canonical]?.root;
  const found = Object.entries(MARTYRIA_ROOT_GLYPH)
    .find(([, glyph]) => glyph === rootGlyph);
  return found?.[0] ?? "Alpha";
}

// Valoarea semnului pentru o țintă (pentru combinația exactă din
// istoricul de învățare și preseturi), adusă la forma canonică:
// DiArgon vechi = Hemiolion, Gorgon = Gorgon_Top, fthora Neanes
// SoftChromaticDi_Top = FthoraSoftChromaticDi_Top, tempo vechi
// agogiGorgiAbove = QuickAbove. Aceeași variantă scrisă în două
// forme se reglează o singură dată; variantele distincte
// (punctate, Secondary, sus/jos, octava) rămân distincte.
export function offsetSignValue(el: ScoreElement, target: OffsetTarget): string {
  switch (target) {
    case "base": return elementBaseKey(el);
    case "gorgon": return canonicalGorgon(el.gorgon) ?? "";
    case "time": return canonicalTime(el.time) ?? "";
    case "fthora": return canonicalFthora(el.fthora) ?? "";
    case "vocal": return canonicalVocal(el.vocal) ?? "";
    case "accidental": return canonicalAccidental(el.accidental) ?? "";
    case "ison": return canonicalNoteName(el.ison) ?? "";
    case "vareia": return el.vareia ? "Vareia" : "";
    case "stavros": return el.stavros ? "Stavros" : "";
    case "breath": return el.breath ? "Breath" : "";
    case "root":
      return el.type === "martyria" || el.type === "modekey"
        ? martyriaRootValue(el) : "";
    case "tempo":
      return canonicalTempo(el.tempo ?? el.tempoLeft ?? el.tempoRight) ?? "";
    case "secondaryGorgon": return canonicalGorgon(el.secondaryGorgon) ?? "";
    case "secondaryFthora": return canonicalFthora(el.secondaryFthora) ?? "";
    case "tertiaryFthora": return canonicalFthora(el.tertiaryFthora) ?? "";
    case "secondaryAccidental":
      return canonicalAccidental(el.secondaryAccidental) ?? "";
    case "tertiaryAccidental":
      return canonicalAccidental(el.tertiaryAccidental) ?? "";
  }
}

// Partea în care stă semnul: sus / jos / automat (după glifă).
export function offsetSide(target: OffsetTarget, signValue: string): string {
  const v = signValue.toLowerCase();
  if (v.endsWith("_bottom") || v.endsWith("below")) return "jos";
  if (v.endsWith("_top") || v.endsWith("above")) return "sus";
  if (target === "root") {
    // Rădăcina *Low stă deasupra notei joase, restul dedesubt.
    return /low$/.test(v) ? "sus" : "jos";
  }
  if (["apli", "dipli", "tripli", "tetrapli", "heteron", "heteronconnecting",
    "heteronconnectinglong"].includes(v)) return "jos";
  if (["koronis", "psifiston", "psifistonslanted", "antikenoma", "omalon",
    "omalonconnecting", "endofonon", "vareia"].includes(v)) return "sus";
  if (target === "gorgon" || target === "ison"
    || target === "secondaryGorgon") return "sus";
  return "automat";
}

export function offsetComboKey(
  baseQ: string, target: OffsetTarget, signValue: string, side: string,
): string {
  return `${baseQ}|${target}|${signValue}|${side}`;
}

// Curăță deplasările: doar ținte cunoscute, trepte întregi în limite,
// zero = poziție automată (cheia dispare).
export function cleanOffsets(
  offsets: ScoreElement["offsets"],
): ScoreElement["offsets"] {
  if (!offsets) return undefined;
  const known = new Set(OFFSET_TARGETS.map((t) => t.key));
  const result: Partial<Record<OffsetTarget, number>> = {};
  for (const [key, value] of Object.entries(offsets)) {
    if (!known.has(key as OffsetTarget)) continue;
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const steps = clampOffset(value);
    if (steps !== 0) result[key as OffsetTarget] = steps;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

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
  ["OligonPlusHypsiliPlusKentimaHorizontal", "E007", 6],
  ["OligonPlusHypsiliPlusKentimaVertical", "E008", 7],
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
  ["PetastiPlusHypsiliPlusKentimaHorizontal", "E046", 6],
  ["PetastiPlusHypsiliPlusKentimaVertical", "E047", 7],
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
  ["KentemataPlusOligon", "E082", 2],
  ["OligonPlusKentemata", "E083", 2],
  ["OligonPlusIsonPlusKentemata", "E084", 1],
  ["OligonKentimaMiddleKentimata", "E085", 3],
  ["OligonPlusKentemataPlusHypsiliRight", "E086", 5],
  ["OligonPlusKentemataPlusHypsiliLeft", "E087", 6],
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
GLYPH.RunningElafron = cp("E025");
// Oligonul cu kentimata, identitatea exact Neanes
// (NeumeMappingService): OligonPlusKentemata =
// oligonKentimataAbove, E083, kentimata deasupra arcului (forma
// frecventă, R+K); KentemataPlusOligon = oligonKentimataBelow,
// E082, kentimata sub arc (Shift+R+K). Numele inventate vechi din
// documentele existente rămân aliasuri de citire pe aceeași glifă;
// la export se scrie doar enum-ul Neanes.
GLYPH.OligonPlusKentemataBelow = cp("E082");
GLYPH.OligonPlusKentimaPlusHypsiliRight = cp("E007");
GLYPH.OligonPlusKentimaPlusHypsiliMiddle = cp("E008");
GLYPH.PetastiPlusKentimaPlusHypsiliRight = cp("E046");
GLYPH.PetastiPlusKentimaPlusHypsiliMiddle = cp("E047");
GLYPH.OligonPlusKentimaPlusKentemata = cp("E085");
GLYPH.OligonPlusHypsiliRightPlusKentemata = cp("E086");
GLYPH.OligonPlusHypsiliLeftPlusKentemata = cp("E087");
GLYPH.PetastiPlusIson = cp("E040");
GLYPH.PetastiPlusHamili = cp("E065");
GLYPH.PetastiPlusKentima = cp("E043");
GLYPH.ApostrophosPlusSyndesmos = cp("E022");
// Stavrosul și respirația sunt neume cantitative separate, ca în
// Neanes (QuantitativeNeume.Cross / .Breath, src/models/Neumes.ts):
// elemente de sine stătătoare, cu căsuța lor, nu semne atașate neumei
// dinainte. În analiza Neanes (AnalysisService) sunt noduri de pauză
// (RestNode, durată 0) și închid fraza.
GLYPH.Cross = cp("E0C0");
GLYPH.Breath = cp("E0C1");
// Vareia punctată (pauza scrisă ca vareia cu puncte, din fișierele
// Neanes vechi: VareiaDotted, VareiaDotted2/3/4) și leimele au în
// font glifele precompuse leimma1–leimma4 (E0E0–E0E3: forma vareiei
// plus 0–3 puncte). Fără maparea aceasta se randau ca „?” în
// partitură. VareiaDotted4 = leimma4 + un punct (leimmaDot, E0E4).
GLYPH.Leimma1 = cp("E0E0");
GLYPH.Leimma2 = cp("E0E1");
GLYPH.Leimma3 = cp("E0E2");
GLYPH.Leimma4 = cp("E0E3");
GLYPH.VareiaDotted = cp("E0E1");
GLYPH.VareiaDotted2 = cp("E0E2");
GLYPH.VareiaDotted3 = cp("E0E3");
GLYPH.VareiaDotted4 = cp("E0E3") + cp("E0E4");

export const REST_NEUMES = ["Cross", "Breath"] as const;
export function isRestNeume(el: ScoreElement | undefined): boolean {
  return el?.type === "note" && (el.q === "Cross" || el.q === "Breath"
    || (el.q?.startsWith("VareiaDotted") ?? false)
    || (el.q?.startsWith("Leimma") ?? false));
}

export const QUANTITATIVE_NAMES = QUANTITATIVE_TABLE.map(([name]) => name);

// Interval net (trepte diatonice), pentru verificarea orientativă a
// martiriilor și redarea audio de control.
export const INTERVAL: Record<string, number> = Object.fromEntries(
  QUANTITATIVE_TABLE.map(([name, , interval]) => [name, interval]),
);
INTERVAL.OligonPlusKentemataBelow = 2;
INTERVAL.OligonPlusKentimaPlusHypsiliRight = 6;
INTERVAL.OligonPlusKentimaPlusHypsiliMiddle = 7;
INTERVAL.PetastiPlusKentimaPlusHypsiliRight = 6;
INTERVAL.PetastiPlusKentimaPlusHypsiliMiddle = 7;
INTERVAL.OligonPlusKentimaPlusKentemata = 3;
INTERVAL.OligonPlusHypsiliRightPlusKentemata = 5;
INTERVAL.OligonPlusHypsiliLeftPlusKentemata = 6;
INTERVAL.PetastiPlusIson = 1;
INTERVAL.PetastiPlusHamili = -3;
INTERVAL.PetastiPlusKentima = 3;
INTERVAL.ApostrophosPlusSyndesmos = -2;
INTERVAL.Cross = 0;
INTERVAL.Breath = 0;
INTERVAL.Leimma1 = 0;
INTERVAL.Leimma2 = 0;
INTERVAL.Leimma3 = 0;
INTERVAL.Leimma4 = 0;
INTERVAL.VareiaDotted = 0;
INTERVAL.VareiaDotted2 = 0;
INTERVAL.VareiaDotted3 = 0;
INTERVAL.VareiaDotted4 = 0;

const NAME_TOKEN_RO: Record<string, string> = {
  Ison: "ison", Oligon: "oligon", Petasti: "petasti", Apostrophos: "apostrof",
  Elaphron: "elafron", Running: "alergător", Hyporoe: "iporoi", Hamili: "hamili",
  Kentima: "kentima", Kentemata: "kentemata", Hypsili: "ipsili",
  Double: "dublu", Triple: "triplu", Below: "jos", Above: "sus",
  Middle: "mijloc", Right: "dreapta", Left: "stânga", With: "cu",
  Syndesmos: "sindesmos", Horizontal: "orizontal", Vertical: "vertical",
};

const NAME_OVERRIDE_RO: Record<string, string> = {
  Cross: "stavros +", Breath: "respirație",
  PetastiWithIson: "petasti cu ison",
  DoubleApostrophos: "apostrof dublu (sindesmos)",
  DoubleHamili: "hamili dublu",
  TripleHamili: "hamili triplu",
  RunningElaphron: "elafron alergător",
  OligonPlusKentima: "oligon + kentima (mijloc)",
  OligonPlusKentemata: "oligon + kentimata sus",
  KentemataPlusOligon: "oligon + kentimata jos",
  OligonPlusKentemataBelow: "oligon + kentimata jos (variantă veche)",
  OligonKentimaMiddleKentimata: "oligon + kentima mijloc + kentimata",
  VareiaDotted: "vareia punctată (pauză)",
  VareiaDotted2: "vareia punctată 2 (pauză)",
  VareiaDotted3: "vareia punctată 3 (pauză)",
  VareiaDotted4: "vareia punctată 4 (pauză)",
  Leimma1: "leima 1 timp (pauză)",
  Leimma2: "leima 2 timpi (pauză)",
  Leimma3: "leima 3 timpi (pauză)",
  Leimma4: "leima 4 timpi (pauză)",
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
  // Familia gorgon punctat, glifele reale din fontul încorporat
  // (verificate în cmap-ul Neanes.otf, 27 dec 2026): punctul e parte
  // din glifă, deci se vede nestrivit, pe ancora GPOS a bazei.
  gorgonDottedLeft: cp("E0F2"), gorgonDottedRight: cp("E0F3"),
  digorgon: cp("E0F4"),
  digorgonDottedLeft1: cp("E0F5"), digorgonDottedLeft2: cp("E0F6"),
  digorgonDottedRight: cp("E0F7"),
  trigorgon: cp("E0F8"),
  trigorgonDottedLeft1: cp("E0F9"), trigorgonDottedLeft2: cp("E0FA"),
  trigorgonDottedRight: cp("E0FB"),
  // Numele Neanes: Argon E0FC, Hemiolion E0FD, Diargon E0FE (fontul
  // își numește intern ultimele două diargon/triargon; enumul Neanes
  // GorgonNeume e cel care călătorește în .byzx).
  // Familia gorgon secundar, glifele ei distincte din font
  // (gorgonSecondary U+E100 … trigorgonDottedLeftSecondary U+E10A,
  // verificate în cmap-ul Neanes.otf la 31 dec 2026): ancora GPOS
  // a glifei secundare stă pe componenta a doua a compusei, nu peste
  // gorgonul principal — de aceea nu se randează cu glifa de bază.
  gorgonSecondary: cp("E100"),
  gorgonDottedLeftSecondary: cp("E101"),
  gorgonDottedRightSecondary: cp("E102"),
  digorgonSecondary: cp("E103"),
  digorgonDottedLeft1Secondary: cp("E104"),
  digorgonDottedRightSecondary: cp("E105"),
  trigorgonSecondary: cp("E106"),
  trigorgonDottedLeft1Secondary: cp("E107"),
  trigorgonDottedRightSecondary: cp("E108"),
  digorgonDottedLeft2Secondary: cp("E109"),
  trigorgonDottedLeft2Secondary: cp("E10A"),
  argon: cp("E0FC"), hemiolion: cp("E0FD"), diargon: cp("E0FE"),
  triargon: cp("E0FE"),
  klasma: cp("E0D0"), klasmaBelow: cp("E0D1"),
  apli: cp("E0D2"), dipli: cp("E0D3"),
  tripli: cp("E0D4"), tetrapli: cp("E0D5"), koronis: cp("E0D6"),
  vareia: cp("E0A0"), psifiston: cp("E0A1"), antikenoma: cp("E0A2"),
  omalon: cp("E0A3"), omalonConnecting: cp("E0A4"),
  heteron: cp("E0A5"), heteronConnecting: cp("E0A6"), endofonon: cp("E0A7"),
  // Variantele cu Shift ale categoriei V (Neanes keyboard.md):
  // psifiston înclinat (Shift+V+K) și heteron legat lung
  // (Shift+V+M). Verificat în cmap/hmtx/CFF al Neanes.otf încorporat
  // (28 dec 2026): psifiston.salt01 U+F006 și
  // heteronConnecting.salt01 U+F007 au glife reale, distincte de
  // U+E0A1/U+E0A6 (cerneală mai înaltă/lată), avans zero, ancore
  // GPOS proprii pe aceleași baze.
  psifistonSlanted: cp("F006"), heteronConnectingLong: cp("F007"),
  yfen: cp("E0B0"), yfenBelow: cp("E0B1"),
  stavros: cp("E0C0"), breath: cp("E0C1"),
  stavrosAbove: cp("E0C8"),
};

// Poziția e parte din valoare (ca în Neanes): Gorgon_Top/Gorgon_Bottom,
// Klasma_Top/Klasma_Bottom, fthora _Top/_Bottom, YfenAbove/YfenBelow.
// Randarea respectă sufixul — klasma de sub petasti nu mai apare deasupra.
//
// Familia gorgon completă, cu numele exacte din enumul Neanes
// GorgonNeume (docs/guide/keyboard.md + src/models/Neumes.ts din copia
// locală Neanes): gorgon/digorgon/trigorgon punctate stânga/dreapta,
// variantele Secondary (glifele lor U+E100–E10A, pe ancora
// componentei secundare, identitate separată în fișier)
// și Argon/Hemiolion/Diargon. Valorile vechi Kratima DiArgon/TriArgon
// se randează ca Hemiolion/Diargon fără a rescrie documentul; la
// export ies numele Neanes. O valoare necunoscută nu se prăbușește în
// gorgon simplu: rămâne păstrată ca atare (Properties o arată brută),
// fără glifă inventată.
const GORGON_GLYPH_BY_VALUE: Record<string, string> = {
  Gorgon: MODIFIER_GLYPH.gorgon,
  Gorgon_Top: MODIFIER_GLYPH.gorgon,
  Gorgon_Bottom: MODIFIER_GLYPH.gorgonBelow,
  GorgonDottedLeft: MODIFIER_GLYPH.gorgonDottedLeft,
  GorgonDottedRight: MODIFIER_GLYPH.gorgonDottedRight,
  Digorgon: MODIFIER_GLYPH.digorgon,
  DigorgonDottedLeft1: MODIFIER_GLYPH.digorgonDottedLeft1,
  DigorgonDottedLeft2: MODIFIER_GLYPH.digorgonDottedLeft2,
  DigorgonDottedRight: MODIFIER_GLYPH.digorgonDottedRight,
  Trigorgon: MODIFIER_GLYPH.trigorgon,
  TrigorgonDottedLeft1: MODIFIER_GLYPH.trigorgonDottedLeft1,
  TrigorgonDottedLeft2: MODIFIER_GLYPH.trigorgonDottedLeft2,
  TrigorgonDottedRight: MODIFIER_GLYPH.trigorgonDottedRight,
  GorgonSecondary: MODIFIER_GLYPH.gorgonSecondary,
  GorgonDottedLeftSecondary: MODIFIER_GLYPH.gorgonDottedLeftSecondary,
  GorgonDottedRightSecondary: MODIFIER_GLYPH.gorgonDottedRightSecondary,
  DigorgonSecondary: MODIFIER_GLYPH.digorgonSecondary,
  DigorgonDottedLeft1Secondary: MODIFIER_GLYPH.digorgonDottedLeft1Secondary,
  DigorgonDottedLeft2Secondary: MODIFIER_GLYPH.digorgonDottedLeft2Secondary,
  DigorgonDottedRightSecondary: MODIFIER_GLYPH.digorgonDottedRightSecondary,
  TrigorgonSecondary: MODIFIER_GLYPH.trigorgonSecondary,
  TrigorgonDottedLeft1Secondary: MODIFIER_GLYPH.trigorgonDottedLeft1Secondary,
  TrigorgonDottedLeft2Secondary: MODIFIER_GLYPH.trigorgonDottedLeft2Secondary,
  TrigorgonDottedRightSecondary: MODIFIER_GLYPH.trigorgonDottedRightSecondary,
  Argon: MODIFIER_GLYPH.argon,
  Hemiolion: MODIFIER_GLYPH.hemiolion,
  Diargon: MODIFIER_GLYPH.diargon,
  // Valori vechi Kratima (înainte de numele Neanes exacte).
  DiArgon: MODIFIER_GLYPH.hemiolion,
  TriArgon: MODIFIER_GLYPH.diargon,
};

export function gorgonGlyph(gorgon: string | undefined): string {
  if (!gorgon) return "";
  return GORGON_GLYPH_BY_VALUE[gorgon] ?? "";
}

// Eticheta românească scurtă a valorii stocate (paletă, Properties,
// selecție). Necunoscutul se arată brut, ca să nu pară alt semn.
const GORGON_LABEL_RO: Record<string, string> = {
  Gorgon: "gorgon",
  Gorgon_Top: "gorgon deasupra",
  Gorgon_Bottom: "gorgon dedesubt",
  GorgonDottedLeft: "gorgon punct stânga",
  GorgonDottedRight: "gorgon punct dreapta",
  Digorgon: "digorgon",
  DigorgonDottedLeft1: "digorgon punct stânga 1",
  DigorgonDottedLeft2: "digorgon punct stânga 2",
  DigorgonDottedRight: "digorgon punct dreapta",
  Trigorgon: "trigorgon",
  TrigorgonDottedLeft1: "trigorgon punct stânga 1",
  TrigorgonDottedLeft2: "trigorgon punct stânga 2",
  TrigorgonDottedRight: "trigorgon punct dreapta",
  Argon: "argon",
  Hemiolion: "hemiolion",
  Diargon: "diargon",
  DiArgon: "hemiolion",
  TriArgon: "diargon",
};

export function gorgonLabel(gorgon: string | undefined): string {
  if (!gorgon) return "";
  const direct = GORGON_LABEL_RO[gorgon];
  if (direct) return direct;
  if (gorgon.endsWith("Secondary")) {
    const base = GORGON_LABEL_RO[gorgon.slice(0, -"Secondary".length)];
    if (base) return `${base} (secundar)`;
  }
  return gorgon;
}

// Familia argon (Argon/Hemiolion/Diargon + valorile vechi
// DiArgon/TriArgon): stă doar pe oligonul cu kentemata dedesubt.
// Hemiolion nu conține „argon” în nume, deci testul e pe valori
// exacte, nu pe subșir.
export function isArgonGorgon(gorgon: string | undefined): boolean {
  if (!gorgon) return false;
  const base = gorgon.replace(/_Top$/, "");
  return base === "Argon" || base === "Hemiolion" || base === "Diargon"
    || base === "DiArgon" || base === "TriArgon";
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
  // Variantele cu Shift întâi, ca să nu se aplatizeze în baza lor:
  // psifiston înclinat (PsifistonSlanted / psifiston.salt01) și
  // heteron legat lung (HeteronConnectingLong /
  // heteronConnecting.salt01) au glifele lor distincte.
  if (v.includes("psifiston")) {
    return v.includes("slanted") || v.includes("salt01")
      ? MODIFIER_GLYPH.psifistonSlanted : MODIFIER_GLYPH.psifiston;
  }
  if (v.includes("antikenoma")) return MODIFIER_GLYPH.antikenoma;
  if (v.includes("omalon") || v.includes("homalon")) {
    return v.includes("connecting") ? MODIFIER_GLYPH.omalonConnecting : MODIFIER_GLYPH.omalon;
  }
  if (v.includes("heteron")) {
    if (v.includes("connectinglong") || v.includes("salt01")) {
      return MODIFIER_GLYPH.heteronConnectingLong;
    }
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

// Fthorele generale (general flat / general sharp din Neanes, T+[ /
// T+]): în cmap-ul fontului Neanes.otf încorporat sunt
// yfesisGenikiAbove U+E204 / yfesisGenikiBelow U+E205 și
// diesisGenikiAbove U+E1F4 / diesisGenikiBelow U+E1F5 — varianta
// dedesubt e +1, nu +0x30 ca la fthorele de mai sus. Numele .byzx
// Neanes: YfesisGeniki_Top/_Bottom, DiesisGeniki_Top/_Bottom
// (YfesisGeniki_Top apare deja într-un fișier Neanes al lui Stefan,
// în seed; diesis e perechea lui simetrică din font).
const FTHORA_GENIKI_HEX: Record<string, {
  above: string; below: string; secondary: string; tertiary: string;
}> = {
  // Secundara/terțiara generale: diesisGenikiSecondary U+E1FE /
  // Tertiary U+E1FF, yfesisGenikiSecondary U+E20E / Tertiary
  // U+E20F (cmap Neanes.otf, 31 dec 2026).
  YfesisGeniki: {
    above: "E204", below: "E205", secondary: "E20E", tertiary: "E20F",
  },
  GeneralFlat: {
    above: "E204", below: "E205", secondary: "E20E", tertiary: "E20F",
  },
  DiesisGeniki: {
    above: "E1F4", below: "E1F5", secondary: "E1FE", tertiary: "E1FF",
  },
  GeneralSharp: {
    above: "E1F4", below: "E1F5", secondary: "E1FE", tertiary: "E1FF",
  },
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
  const below = /_Bottom/.test(fthora);
  // Fthora secundară/terțiară are glifa ei (deasupra +0x10 / +0x20:
  // fthoraDiatonicPaSecondary U+E1A1, Tertiary U+E1B1), cu ancora pe
  // componenta a doua/a treia — nu glifa principală peste grup.
  const secondary = /Secondary$/.test(fthora);
  const tertiary = /Tertiary$/.test(fthora);
  const geniki = FTHORA_GENIKI_HEX[fthoraBase(fthora)];
  if (geniki) {
    return cp(secondary ? geniki.secondary
      : tertiary ? geniki.tertiary
      : below ? geniki.below : geniki.above);
  }
  const hex = FTHORA_ABOVE_HEX[fthoraBase(fthora)];
  if (!hex) return "";
  const shift = secondary ? 0x10 : tertiary ? 0x20 : below ? 0x30 : 0;
  return cp((parseInt(hex, 16) + shift).toString(16).toUpperCase());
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
    : accidental.replace(/_Top|_Bottom/g, "")
      .replace(/(Secondary|Tertiary)$/, "");
  const glyph = ACCIDENTAL_GLYPH[key];
  if (!glyph) return "";
  // Diesis/yfesis secundar/terțiar: glifele lor (diesis2Secondary
  // U+E1F6 = baza +6, Tertiary U+E1FA = baza +10; la fel yfesis),
  // cu ancora pe componenta respectivă.
  const shift = /Secondary$/.test(accidental) ? 6
    : /Tertiary$/.test(accidental) ? 10 : 0;
  return shift
    ? cp(((glyph.codePointAt(0) ?? 0) + shift).toString(16).toUpperCase())
    : glyph;
}

// Diesis stă în stânga neumei, yfesis în dreapta (ca în Neanes).
export function accidentalSide(accidental: string | undefined): "left" | "right" {
  const a = (accidental ?? "").toLowerCase();
  return a.includes("yfesis") || a.startsWith("flat") ? "right" : "left";
}

// ---- Reguli de așezare a semnelor de bază cu cele temporale ----
// Din analiza partiturilor încărcate de Stefan (Heruvic Pringgos glas 3/4,
// Axion Filanthidis și Theodosopoulos glas 2 — semne extrase exact din PDF,
// plus Axionul Stanitsas): gorgonul simplu stă DEASUPRA (212 sus față de 76
// jos în cele patru PDF-uri; pe apostrof 87 sus/27 jos, pe oligon 19/6, pe
// oligon+kentimata sus 23/0, pe oligon+kentimata jos 17/0), iar dedesubt apare mai
// ales pe kentemata singură (31 jos/1 sus). Regula lui Stefan: gorgonul sus;
// după caz, la oligonul fără sprijin dedesubt (fără kentemata/kentima sau
// semn descendent sub arc), poate sta și sub. Klasma: deasupra pe semnele
// simple (oligon 36, apostrof 34, ison 29, elafron 8), dedesubt pe petasti
// și compusele înalte (oligon+kentima sus, petasti+kentima) — listele de
// combinații permise/interzise sunt cele din Neanes, rescrise pe numele
// din catalogul nostru. Petasti (excepție petasti+iporoi) nu ia gorgon;
// argonul stă pe oligonul cu kentemata (6 în partituri, cum cere
// și Theoreticon Mega §126). Apăsarea repetată
// comută partea, apoi scoate semnul.

// Numele inventate vechi → enum-ul Neanes exact, pe aceeași glifă.
// Importul le acceptă în continuare (documente existente, kratimaQ
// vechi); exportul .byzx scrie doar numele Neanes.
export const LEGACY_Q_TO_NEANES: Record<string, string> = {
  OligonPlusKentemataBelow: "KentemataPlusOligon",
  OligonPlusKentimaPlusHypsiliRight:
    "OligonPlusHypsiliPlusKentimaHorizontal",
  OligonPlusKentimaPlusHypsiliMiddle:
    "OligonPlusHypsiliPlusKentimaVertical",
  PetastiPlusKentimaPlusHypsiliRight:
    "PetastiPlusHypsiliPlusKentimaHorizontal",
  PetastiPlusKentimaPlusHypsiliMiddle:
    "PetastiPlusHypsiliPlusKentimaVertical",
  OligonPlusKentimaPlusKentemata: "OligonKentimaMiddleKentimata",
  OligonPlusHypsiliRightPlusKentemata:
    "OligonPlusKentemataPlusHypsiliRight",
  OligonPlusHypsiliLeftPlusKentemata:
    "OligonPlusKentemataPlusHypsiliLeft",
};
export function neanesQName(q: string | undefined): string {
  return LEGACY_Q_TO_NEANES[q ?? ""] ?? q ?? "Ison";
}

// Migrarea identității kentemata (o singură dată, cu marcajul
// qIdentityVersion din setările paginii): documentele salvate cu
// sensul vechi au q-ul inversat față de glifa desenată —
// OligonPlusKentemata însemna forma de jos (E082) și
// KentemataPlusOligon forma de sus (E083). Schimbul celor două
// nume + varianta inventată below → KentemataPlusOligon păstrează
// exact forma desenată și avansul ei, deci paginația nu se mișcă;
// exportul dă de acum forma desenată. Importurile noi .byzx/.byztex
// au deja identitatea corectă și poartă marcajul, deci nu se întorc
// a doua oară.
export const Q_IDENTITY_VERSION = 2;
export function migrateLegacyQIdentity(
  elements: ScoreElement[],
): ScoreElement[] {
  const swap = (q: string | undefined): string | undefined => {
    if (q === "OligonPlusKentemata") return "KentemataPlusOligon";
    if (q === "KentemataPlusOligon") return "OligonPlusKentemata";
    return LEGACY_Q_TO_NEANES[q ?? ""] ?? q;
  };
  return elements.map((el) => {
    const q = swap(el.q);
    const martyriaNeume = swap(el.martyriaNeume);
    return q === el.q && martyriaNeume === el.martyriaNeume
      ? el : { ...el, q, martyriaNeume };
  });
}

const Q_ALIAS: Record<string, string> = {
  ...LEGACY_Q_TO_NEANES,
  RunningElafron: "RunningElaphron",
  PetastiPlusIson: "PetastiWithIson",
  PetastiPlusHamili: "PetastiHamili",
  PetastiPlusKentima: "PetastiPlusKentimaAbove",
};
const canonQ = (q: string | undefined): string => Q_ALIAS[q ?? ""] ?? q ?? "";
const isPetasti = (q: string) => q.startsWith("Petasti");

// Kentemata compuse (fără OligonPlusKentemata, forma de sus, care
// e caz separat; forma de jos KentemataPlusOligon e în listă).
const KENTEMATA_COMPOUNDS = new Set([
  "Kentemata", "KentemataPlusOligon", "OligonPlusIsonPlusKentemata",
  "OligonKentimaMiddleKentimata", "OligonPlusKentemataPlusHypsiliRight",
  "OligonPlusKentemataPlusHypsiliLeft", "OligonPlusApostrophosPlusKentemata",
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
  // oligon+ipsili dreapta, oligon+kentimata sus și descendentele simple.
  if (
    name === "Ison" || name === "Oligon" || name === "OligonPlusKentima" ||
    name === "OligonPlusKentimaBelow" || name === "OligonPlusHypsiliRight" ||
    name === "OligonPlusKentemata" || name === "Apostrophos" ||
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

// Oligon fără sprijin dedesubt: sub arc nu stă nimic (nici kentemata, nici
// kentima jos, nici semn descendent), deci gorgonul poate sta și sub el.
// Oligonul cu kentemata/kentima jos sau cu ison/apostrof/elafron/iporoi/
// hamili dedesubt are locul de sub arc ocupat — gorgonul rămâne deasupra.
const OLIGON_NO_SUPPORT_BELOW = new Set([
  "Oligon", "OligonPlusKentima", "OligonPlusKentimaAbove",
  "OligonPlusHypsiliRight", "OligonPlusHypsiliLeft",
  "OligonPlusHypsiliPlusKentimaHorizontal",
  "OligonPlusHypsiliPlusKentimaVertical",
  "OligonPlusDoubleHypsili",
  "OligonPlusKentimaPlusDoubleHypsiliRight", "OligonPlusKentimaPlusDoubleHypsiliLeft",
  "OligonPlusTripleHypsili", "OligonPlusKentimaPlusTripleHypsili",
]);

export function oligonFaraSprijinDedesubt(q: string | undefined): boolean {
  return OLIGON_NO_SUPPORT_BELOW.has(canonQ(q));
}

// Gorgonul dedesubt e permis doar pe oligonul fără sprijin dedesubt și pe
// kentemata singură (cum se vede în partiturile încărcate); în rest stă
// deasupra semnului de bază.
export function gorgonBottomAllowed(q: string | undefined): boolean {
  const name = canonQ(q);
  return name === "Kentemata" || OLIGON_NO_SUPPORT_BELOW.has(name);
}

// Așezarea semnului compus parte cu parte, pe ancorele fontului.
// Fiecare semn ajutător cu avans zero (gorgon, klasma, apli/dipli,
// heteron, fthora, diesis/yfesis, indicator de ison, rădăcina
// martiriei, numărul de măsură) are în fontul Neanes încorporat o
// ancoră GPOS pe fiecare bază; deplasarea față de originea bazei e
// în neumeAnchors.ts (generat din font). Așa gorgonul stă sus pe
// componenta purtătoare (sub oligon doar fără sprijin dedesubt, prin
// varianta glifei scrise), klasma/apli/dipli în partea lor, heteronul
// sub grup spre dreapta, vareia sus-stânga înaintea neumei, fthora și
// martiria lângă grup fără să acopere neuma — identic cu imaginile de
// referință și cu fișierele Neanes ale lui Stefan. Poziția scrisă în
// fișier se păstrează: măsurat pe fișierele lui, gorgonul e deasupra
// 67,26% și dedesubt 12,68% (kentimata singură 114/116 dedesubt, dar
// și apostrofos/oligon/ison cu gorgon dedesubt scris), regula lui
// acoperă 95,23% — restul nu se răsturnă automat la randare.
export type MarkOffset = { xEm: number; yEm: number };

export function markAnchorOffset(
  baseKey: string | undefined, glyph: string | undefined,
): MarkOffset | undefined {
  if (!baseKey || !glyph) return undefined;
  const cp = glyph.codePointAt(0);
  if (cp === undefined) return undefined;
  const value = MARK_ANCHOR_OFFSETS[baseKey]?.[cp.toString(16).toUpperCase()];
  return value ? { xEm: value[0], yEm: value[1] } : undefined;
}

function markInk(glyph: string | undefined) {
  const cp = glyph?.codePointAt(0);
  return cp === undefined
    ? undefined
    : MARK_INK_BOUNDS[cp.toString(16).toUpperCase()];
}

// Rezerva laterală a celulei din cerneala părților: cât iese grupul
// în stânga originii bazei și cât trece de avansul ei în dreapta.
// Semnele de legătură (heteron/omalon conectat, ifen) își întind
// coada peste spațiul următor fără să acopere neuma vecină (stau sub
// sau deasupra ei), deci rezerva lor se plafonează.
function inkReserves(
  advanceEm: number,
  parts: Array<{ glyph?: string; offset?: MarkOffset; capRight?: number }>,
): { leftReserveEm: number; rightReserveEm: number } {
  let left = 0;
  let right = advanceEm;
  for (const part of parts) {
    const ink = markInk(part.glyph);
    if (!ink || !part.offset) continue;
    left = Math.min(left, part.offset.xEm + ink[0]);
    const partRight = part.offset.xEm + ink[2];
    right = Math.max(
      right,
      part.capRight !== undefined
        ? Math.min(partRight, advanceEm + part.capRight)
        : partRight,
    );
  }
  return {
    leftReserveEm: Math.max(0, -left + 0.02),
    rightReserveEm: Math.max(0, right - advanceEm + 0.02),
  };
}

export type SignPlacement = {
  advanceEm: number;
  leftReserveEm: number;
  rightReserveEm: number;
  ison?: MarkOffset;
  gorgon?: MarkOffset;
  time?: MarkOffset;
  accidental?: MarkOffset;
  fthora?: MarkOffset;
  // Semnele pe componentele secundară/terțiară, pe ancorele GPOS ale
  // glifelor lor (E100–E10A, E1A0–E1BF, E1F6–E20F).
  secondaryGorgon?: MarkOffset;
  secondaryFthora?: MarkOffset;
  tertiaryFthora?: MarkOffset;
  secondaryAccidental?: MarkOffset;
  tertiaryAccidental?: MarkOffset;
  vocal?: MarkOffset;
  measure?: MarkOffset;
  vareiaXEm: number;
  breathXEm: number;
  stavrosXEm: number;
};

// Deplasare de rezervă când fontul nu are ancoră pentru combinație
// (combinație neobișnuită): semnul rămâne pe purtătoare, în partea
// lui, nu în centrul celulei.
function fallbackOffset(
  advanceEm: number, kind: string, value: string | undefined,
): MarkOffset {
  const v = (value ?? "").toLowerCase();
  const carrier = advanceEm * 0.52;
  if (kind === "gorgon") {
    return { xEm: carrier, yEm: v.includes("bottom") ? 0.14 : 0.3 };
  }
  // Fără ancoră în font pentru combinație (componenta secundară nu
  // e recunoscută de font pe baza aceasta): semnul secundar stă
  // spre stânga purtătoarei principale, vizibil și fără să acopere
  // semnul principal — niciodată peste el, niciodată pierdut.
  if (kind === "secondaryGorgon") {
    return { xEm: Math.max(0.05, carrier - 0.55), yEm: 0.24 };
  }
  if (kind === "secondaryFthora" || kind === "tertiaryFthora") {
    return {
      xEm: Math.max(0.05, carrier - (kind === "tertiaryFthora" ? 0.8 : 0.55)),
      yEm: 0.19,
    };
  }
  if (kind === "secondaryAccidental" || kind === "tertiaryAccidental") {
    return {
      xEm: Math.max(0.05, carrier - (kind === "tertiaryAccidental" ? 0.8 : 0.55)),
      yEm: 0.42,
    };
  }
  if (kind === "time") {
    if (v.includes("koronis")) return { xEm: carrier, yEm: 0.05 };
    if (v.includes("klasma")) {
      return { xEm: carrier, yEm: v.includes("bottom") ? 0.12 : 0.1 };
    }
    return { xEm: carrier, yEm: -0.05 }; // apli/dipli/tripli dedesubt
  }
  if (kind === "fthora") {
    return { xEm: carrier, yEm: v.includes("_bottom") ? 0.12 : 0.25 };
  }
  if (kind === "accidental") {
    return accidentalSide(value) === "left"
      ? { xEm: 0.2, yEm: 0.48 }
      : { xEm: advanceEm + 0.01, yEm: -0.16 };
  }
  if (kind === "vocal") {
    if (v.includes("heteron")) return { xEm: advanceEm * 0.72, yEm: -0.23 };
    if (v.includes("psifiston")) return { xEm: carrier, yEm: 0.32 };
    if (v.includes("yfen")) {
      return {
        xEm: advanceEm + 0.01,
        yEm: v.includes("below") || v.includes("bottom") ? 0 : 0.1,
      };
    }
    return { xEm: carrier, yEm: -0.05 }; // antikenoma/omalon/endofonon
  }
  if (kind === "measure") return { xEm: 0.17, yEm: -0.1 };
  return { xEm: carrier, yEm: 0.08 }; // indicator de ison
}

export function signPlacement(el: ScoreElement): SignPlacement {
  const advanceEm = GLYPH_ADVANCE_EM[el.q ?? ""] ?? 1.3;
  const baseKey = el.q;
  const at = (
    kind: string, value: string | undefined, glyph: string | undefined,
  ): MarkOffset | undefined => (value || glyph
    ? markAnchorOffset(baseKey, glyph)
      ?? fallbackOffset(advanceEm, kind, value)
    : undefined);
  const ison = el.ison
    ? at("ison", el.ison, ISON_GLYPH[el.ison]) : undefined;
  const gorgon = el.gorgon
    ? at("gorgon", el.gorgon, gorgonGlyph(el.gorgon)) : undefined;
  const time = el.time
    ? at("time", el.time, timeGlyph(el.time)) : undefined;
  const accidental = el.accidental
    ? at("accidental", el.accidental, accidentalGlyph(el.accidental))
    : undefined;
  const fthora = el.fthora
    ? at("fthora", el.fthora, fthoraGlyph(el.fthora)) : undefined;
  // Deplasarea manuală Neanes (em) se adaugă peste ancora GPOS a
  // componentei, ca la numărul de măsură.
  const shifted = (
    offset: MarkOffset | undefined, dx?: number, dy?: number,
  ): MarkOffset | undefined => (offset
    ? { xEm: offset.xEm + (dx ?? 0), yEm: offset.yEm + (dy ?? 0) }
    : undefined);
  const secondaryGorgon = el.secondaryGorgon
    ? shifted(
      at("secondaryGorgon", el.secondaryGorgon,
        gorgonGlyph(el.secondaryGorgon)),
      el.secondaryGorgonOffsetX, el.secondaryGorgonOffsetY)
    : undefined;
  const secondaryFthora = el.secondaryFthora
    ? shifted(
      at("secondaryFthora", el.secondaryFthora,
        fthoraGlyph(el.secondaryFthora)),
      el.secondaryFthoraOffsetX, el.secondaryFthoraOffsetY)
    : undefined;
  const tertiaryFthora = el.tertiaryFthora
    ? shifted(
      at("tertiaryFthora", el.tertiaryFthora,
        fthoraGlyph(el.tertiaryFthora)),
      el.tertiaryFthoraOffsetX, el.tertiaryFthoraOffsetY)
    : undefined;
  const secondaryAccidental = el.secondaryAccidental
    ? shifted(
      at("secondaryAccidental", el.secondaryAccidental,
        accidentalGlyph(el.secondaryAccidental)),
      el.secondaryAccidentalOffsetX, el.secondaryAccidentalOffsetY)
    : undefined;
  const tertiaryAccidental = el.tertiaryAccidental
    ? shifted(
      at("tertiaryAccidental", el.tertiaryAccidental,
        accidentalGlyph(el.tertiaryAccidental)),
      el.tertiaryAccidentalOffsetX, el.tertiaryAccidentalOffsetY)
    : undefined;
  const vocalGlyphValue = vocalGlyph(el.vocal);
  const vocal = vocalGlyphValue
    ? at("vocal", el.vocal, vocalGlyphValue) : undefined;
  const measureGlyph = measureNumberGlyph(el.measureNumber);
  const measure = measureGlyph
    ? at("measure", el.measureNumber, measureGlyph) : undefined;
  // Vareia stă sus-stânga, înaintea neumei, cu locul ei rezervat în
  // celulă; respirația/stavrosul atașat stau imediat după neumă.
  const vareiaXEm = -0.6;
  const breathXEm = advanceEm + 0.03;
  const stavrosXEm = advanceEm + 0.03;
  const connecting = /connecting/i.test(el.vocal ?? "");
  // Heteronul legat lung (U+F007) are cerneala cu ~0,08 em mai lată
  // spre dreapta decât cel obișnuit: rezerva crește cu atât, ca să
  // nu acopere neuma următoare.
  const connectingLong = /connectinglong|salt01/i.test(el.vocal ?? "")
    && /heteron/i.test(el.vocal ?? "");
  const yfen = /yfen/i.test(el.vocal ?? "");
  const reserves = inkReserves(advanceEm, [
    { glyph: el.ison ? ISON_GLYPH[el.ison] : undefined, offset: ison },
    { glyph: el.gorgon ? gorgonGlyph(el.gorgon) : undefined, offset: gorgon },
    { glyph: el.time ? timeGlyph(el.time) : undefined, offset: time },
    {
      glyph: el.accidental ? accidentalGlyph(el.accidental) : undefined,
      offset: accidental,
    },
    { glyph: el.fthora ? fthoraGlyph(el.fthora) : undefined, offset: fthora },
    {
      glyph: el.secondaryGorgon ? gorgonGlyph(el.secondaryGorgon) : undefined,
      offset: secondaryGorgon,
    },
    {
      glyph: el.secondaryFthora ? fthoraGlyph(el.secondaryFthora) : undefined,
      offset: secondaryFthora,
    },
    {
      glyph: el.tertiaryFthora ? fthoraGlyph(el.tertiaryFthora) : undefined,
      offset: tertiaryFthora,
    },
    {
      glyph: el.secondaryAccidental
        ? accidentalGlyph(el.secondaryAccidental) : undefined,
      offset: secondaryAccidental,
    },
    {
      glyph: el.tertiaryAccidental
        ? accidentalGlyph(el.tertiaryAccidental) : undefined,
      offset: tertiaryAccidental,
    },
    {
      glyph: vocalGlyphValue || undefined, offset: vocal,
      capRight: connectingLong ? 0.27 : connecting ? 0.18 : yfen ? 0.3 : undefined,
    },
    { glyph: measureGlyph, offset: measure },
    ...(el.vareia
      ? [{ glyph: MODIFIER_GLYPH.vareia, offset: { xEm: vareiaXEm, yEm: 0 } }]
      : []),
    ...(el.breath
      ? [{ glyph: MODIFIER_GLYPH.breath, offset: { xEm: breathXEm, yEm: 0 } }]
      : []),
    ...(el.stavros
      ? [{ glyph: MODIFIER_GLYPH.stavros, offset: { xEm: stavrosXEm, yEm: 0 } }]
      : []),
  ]);
  return {
    advanceEm, ...reserves, ison, gorgon, time, accidental, fthora,
    secondaryGorgon, secondaryFthora, tertiaryFthora,
    secondaryAccidental, tertiaryAccidental,
    vocal, measure, vareiaXEm, breathXEm, stavrosXEm,
  };
}

// Martiria parte cu parte: nota e baza, rădăcina stă dedesubt pe
// ancora ei (nu peste notă), fthora deasupra lângă grup, tempo
// deasupra martiriei pe ancora lui GPOS (centrat pe martirie,
// avans zero în font: nu împinge rândul; rezerva laterală e
// plafonată ca la semnele de legătură, ca paginația/justify și
// spațierea −0,75 mm să nu se miște și rândul să nu iasă din
// pagină pe telefon).
export function martyriaPlacement(
  note: string | undefined,
  rootGlyph: string | undefined,
  fthora: string | undefined,
  tempo?: string,
): {
  advanceEm: number; leftReserveEm: number; rightReserveEm: number;
  root: MarkOffset; fthora?: MarkOffset; tempo?: MarkOffset;
} {
  const canonical = canonicalNoteName(note) ?? "Pa";
  const advanceEm = MARTYRIA_ADVANCE_EM[canonical] ?? 0.74;
  const baseKey = `Martyria${canonical}`;
  // Nota joasă are cerneala sub linia de bază, rădăcina (varianta
  // Above) stă deasupra ei; în rest rădăcina stă dedesubt. Ancora
  // GPOS a fontului decide exact; rezerva urmează aceeași regulă.
  const root = markAnchorOffset(baseKey, rootGlyph)
    ?? { xEm: 0.52, yEm: canonical.endsWith("Low") ? -0.1 : 0.43 };
  const fthoraOffset = fthora
    ? markAnchorOffset(baseKey, fthoraGlyph(fthora))
      ?? { xEm: 0.54, yEm: /_Bottom/.test(fthora) ? 0.18 : 0.15 }
    : undefined;
  const tempoGlyphValue = tempo ? tempoGlyph(tempo) : "";
  const tempoOffset = tempoGlyphValue
    ? markAnchorOffset(baseKey, tempoGlyphValue)
      ?? { xEm: advanceEm * 0.7, yEm: -0.65 }
    : undefined;
  const reserves = inkReserves(advanceEm, [
    { glyph: rootGlyph, offset: root },
    {
      glyph: fthora ? fthoraGlyph(fthora) : undefined,
      offset: fthoraOffset,
    },
    {
      glyph: tempoGlyphValue || undefined,
      offset: tempoOffset,
      // Tempo deasupra are avans 0: cerneala lui (mai ales
      // VeryQuickAbove) poate trece puțin de avans, dar rezerva
      // plafonată ține rândul pe loc, fără acoperirea neumei
      // următoare (stă sus, peste marginea internă a glifei ei).
      capRight: 0.14,
    },
  ]);
  return {
    advanceEm, ...reserves, root, fthora: fthoraOffset,
    tempo: tempoOffset,
  };
}

// Avansurile reale din hmtx-ul fontului: notele înalte sunt mai
// late cu 0,148em (semnul de octavă), cele joase ca cele de bază.
export const MARTYRIA_ADVANCE_EM: Record<string, number> = {
  ZoLow: 0.783, NiLow: 0.731, PaLow: 0.737, VuLow: 0.701,
  GaLow: 0.692, DiLow: 0.738, KeLow: 0.744,
  Zo: 0.783, Ni: 0.731, Pa: 0.737, Vu: 0.701, Ga: 0.692,
  Di: 0.738, Ke: 0.746, Thi: 0.738, Vou: 0.701,
  ZoHigh: 0.931, NiHigh: 0.879, PaHigh: 0.885, VuHigh: 0.849,
  GaHigh: 0.84, DiHigh: 0.886, KeHigh: 0.894,
};

// Gorgon/digorgon/trigorgon: nu pe petasti (excepție petasti+iporoi),
// nu pe ison+apostrof.
export function gorgonAllowed(q: string | undefined): boolean {
  const name = canonQ(q);
  if (name === "IsonPlusApostrophos") return false;
  return !isPetasti(name) || name === "PetastiPlusHyporoe";
}

// Argon/diargon/triargon: pe oligonul cu kentemata (sus sau jos,
// cum se vede în partiturile încărcate și cum cere Theoreticon
// Mega §126).
export function argonAllowed(q: string | undefined): boolean {
  const name = canonQ(q);
  return name === "OligonPlusKentemata" || name === "KentemataPlusOligon";
}

export function defaultKlasma(q: string | undefined): string | undefined {
  const placement = klasmaPlacement(q);
  if (placement === "none") return undefined;
  return placement === "top" ? "Klasma_Top" : "Klasma_Bottom";
}

export function defaultGorgon(q: string | undefined): string | undefined {
  if (!gorgonAllowed(q)) return undefined;
  // Regula: gorgonul deasupra. Excepția din partituri: kentemata singură
  // îl poartă dedesubt; oligonul fără sprijin dedesubt îl poate purta sub,
  // dar pornește tot deasupra (apasă din nou ca să-l cobori).
  return canonQ(q) === "Kentemata" ? "Gorgon_Bottom" : "Gorgon_Top";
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

// Apăsare repetată pe gorgon: deasupra → dedesubt → scos, unde dedesubt e
// permis (oligon fără sprijin dedesubt); pe kentemata singură pornește
// dedesubt, ca în partituri; în rest deasupra → scos.
// Digorgonul/trigorgonul/argonul existent e înlocuit.
export function cycleGorgon(q: string | undefined, current: string | undefined): CycleResult {
  if (!gorgonAllowed(q)) {
    return { value: current, blocked: `Pe ${neumeName(q)} nu se pune gorgon (ca în Neanes).` };
  }
  const first = defaultGorgon(q);
  if (current === first) {
    return gorgonBottomAllowed(q)
      ? { value: first === "Gorgon_Top" ? "Gorgon_Bottom" : "Gorgon_Top" }
      : { value: undefined };
  }
  if (current === "Gorgon_Top" || current === "Gorgon_Bottom") {
    return { value: undefined };
  }
  return { value: first };
}

// Motivul pentru care un semn ajutător nu poate sta pe neuma dată
// (null = permis). Listele de combinații interzise sunt cele din Neanes.
export function modifierBlockReason(
  q: string | undefined, kind: string, value: string,
): string | null {
  const name = canonQ(q);
  const v = value.toLowerCase();
  if (name === "Cross" || name === "Breath") {
    return "Stavrosul și respirația sunt neume separate, fără semne ajutătoare pe ele.";
  }
  if (kind === "gorgon") {
    if (isArgonGorgon(value)) {
      return argonAllowed(name) ? null : `${gorgonLabel(value)} stă doar pe oligonul cu kentemata dedesubt (sau kentemata + oligon).`;
    }
    return gorgonAllowed(name) ? null : `Pe ${neumeName(q)} nu se pune ${gorgonLabel(value)} (ca în Neanes).`;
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
        name === "OligonPlusKentemata" || name === "OligonPlusKentimaBelow" ||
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
        name === "OligonPlusHypsiliPlusKentimaHorizontal" ||
        name === "OligonPlusHypsiliPlusKentimaVertical";
      return allowed ? null : `Heteronul stă doar pe ison/oligon (nu pe ${neumeName(q)}).`;
    }
    return null;
  }
  if (kind === "flag" && value === "vareia") {
    const kentemataNoOmalon = KENTEMATA_COMPOUNDS.has(name) && name !== "KentemataPlusOligon";
    return kentemataNoOmalon || name === "OligonPlusKentemata" ||
      name === "RunningElaphron" || name === "Hyporoe" || OLIGON_DESCENDING.has(name)
      ? `Pe ${neumeName(q)} nu se pune vareia (ca în Neanes).` : null;
  }
  return null;
}

// Componentele unei neume compuse, ca în Neanes (selectorul de
// componentă din toolbar: principală / a doua / a treia). Doar
// compusele de mai jos au componentă secundară; terțiară are doar
// oligon + elafron alergător + kentimata. Semnele scrise pe
// componenta a doua/a treia sunt câmpurile secondary*/tertiary* ale
// elementului, cu glifele lor distincte — nu forma principală
// aplatizată peste grup.
export type InnerNeumeSlot = "primary" | "secondary" | "tertiary";

const PRIMARY_COMPONENT: Record<string, string> = {
  OligonPlusIsonPlusKentemata: "Kentemata",
  OligonPlusApostrophosPlusKentemata: "Kentemata",
  OligonPlusElaphronPlusKentemata: "Kentemata",
  OligonPlusElaphronPlusApostrophosPlusKentemata: "Kentemata",
  OligonPlusHamiliPlusKentemata: "Kentemata",
  OligonPlusHyporoePlusKentemata: "Kentemata",
  OligonPlusRunningElaphronPlusKentemata: "Kentemata",
  OligonPlusKentemata: "Kentemata",
  RunningElaphron: "Elaphron",
  PetastiPlusRunningElaphron: "PetastiPlusElaphron",
  KentemataPlusOligon: "Oligon",
  Hyporoe: "Apostrophos",
  DoubleApostrophos: "Apostrophos",
};
const SECONDARY_COMPONENT: Record<string, string> = {
  OligonPlusIsonPlusKentemata: "Ison",
  OligonPlusApostrophosPlusKentemata: "Apostrophos",
  OligonPlusElaphronPlusKentemata: "Elaphron",
  OligonPlusElaphronPlusApostrophosPlusKentemata:
    "ElaphronPlusApostrophos",
  OligonPlusHamiliPlusKentemata: "Hamili",
  OligonPlusHyporoePlusKentemata: "Hyporoe",
  OligonPlusRunningElaphronPlusKentemata: "Elaphron",
  OligonPlusKentemata: "Oligon",
  RunningElaphron: "Apostrophos",
  PetastiPlusRunningElaphron: "Apostrophos",
  KentemataPlusOligon: "Kentemata",
  Hyporoe: "Apostrophos",
  DoubleApostrophos: "Apostrophos",
};
const TERTIARY_COMPONENT: Record<string, string> = {
  OligonPlusRunningElaphronPlusKentemata: "Apostrophos",
};

export function innerComponentQ(
  q: string | undefined, slot: InnerNeumeSlot,
): string | undefined {
  const name = canonQ(q);
  return slot === "primary" ? PRIMARY_COMPONENT[name]
    : slot === "secondary" ? SECONDARY_COMPONENT[name]
    : TERTIARY_COMPONENT[name];
}

export function hasInnerComponent(q: string | undefined): boolean {
  return innerComponentQ(q, "secondary") !== undefined;
}

// Gorgonul principal → varianta lui secundară (aceeași familie,
// inclusiv punctatele; argonul/hemiolionul/diargonul nu au variantă
// secundară în Neanes).
const SECONDARY_GORGON_BY_PRIMARY: Record<string, string> = {
  Gorgon: "GorgonSecondary",
  Gorgon_Top: "GorgonSecondary",
  Gorgon_Bottom: "GorgonSecondary",
  GorgonDottedLeft: "GorgonDottedLeftSecondary",
  GorgonDottedRight: "GorgonDottedRightSecondary",
  Digorgon: "DigorgonSecondary",
  DigorgonDottedLeft1: "DigorgonDottedLeft1Secondary",
  DigorgonDottedLeft2: "DigorgonDottedLeft2Secondary",
  DigorgonDottedRight: "DigorgonDottedRightSecondary",
  Trigorgon: "TrigorgonSecondary",
  TrigorgonDottedLeft1: "TrigorgonDottedLeft1Secondary",
  TrigorgonDottedLeft2: "TrigorgonDottedLeft2Secondary",
  TrigorgonDottedRight: "TrigorgonDottedRightSecondary",
};

export type ComponentModifierResult = {
  patch?: Partial<ScoreElement>;
  field?: OffsetTarget;
  blocked?: string;
};

// Scrierea unui semn pe componenta a doua/a treia selectată, dintr-o
// apăsare, ca în Neanes: gorgonul (doar secundar, nu pe iporoi —
// acolo gorgonul stă pe componenta principală), fthora și
// diesis/yfesis merg pe componentă cu sufixul lor; aceeași apăsare
// scoate semnul. Orice altă combinație (timp, expresie vocală,
// vareia/stavros, argon secundar, gorgon terțiar, componentă
// inexistentă) nu scrie nimic — niciodată forma de bază în loc.
// Excepția iporoi la yfesis, ca în Neanes: yfesisul pe componenta a
// doua a iporoiului e semnul principal, iar cel principal scris pe
// iporoi merge pe componenta a doua (vezi applyModifier).
export function componentModifierPatch(
  el: ScoreElement,
  item: { kind: string; value: string; label: string },
  slot: InnerNeumeSlot,
): ComponentModifierResult {
  const name = canonQ(el.q);
  const slotLabel = slot === "secondary" ? "a doua" : "a treia";
  if (slot === "primary" || !innerComponentQ(name, slot)) {
    return {
      blocked: `Pe ${neumeName(el.q)} nu există componentă ${slotLabel} `
        + `pentru «${item.label}» (ca în Neanes). Nu am scris nimic.`,
    };
  }
  if (item.kind === "gorgon") {
    if (slot === "tertiary") {
      return {
        blocked: "Gorgonul nu are variantă terțiară în Neanes. "
          + "Nu am scris nimic.",
      };
    }
    if (name === "Hyporoe") {
      return {
        blocked: "Pe iporoi gorgonul stă pe componenta principală, "
          + "nu pe a doua (ca în Neanes). Nu am scris nimic.",
      };
    }
    const value = item.value.endsWith("Secondary")
      ? item.value : SECONDARY_GORGON_BY_PRIMARY[item.value];
    if (!value) {
      return {
        blocked: `${gorgonLabel(item.value)} nu are variantă secundară `
          + "în Neanes. Nu am scris nimic.",
      };
    }
    return {
      field: "secondaryGorgon",
      patch: {
        secondaryGorgon: el.secondaryGorgon === value ? undefined : value,
      },
    };
  }
  if (item.kind === "fthora") {
    const suffix = slot === "secondary" ? "Secondary" : "Tertiary";
    const value = `${item.value.replace(/_(Top|Bottom)(Secondary|Tertiary)?$/, "_Top")}${suffix}`;
    const field = slot === "secondary"
      ? "secondaryFthora" as const : "tertiaryFthora" as const;
    const noteField = slot === "secondary"
      ? "secondaryChromaticFthoraNote" as const
      : "tertiaryChromaticFthoraNote" as const;
    const removing = el[field] === value;
    // Nota cromatică implicită a fthorei, ca în Neanes; la scoatere
    // dispare odată cu semnul.
    const chromaticNote = removing ? undefined
      : value.startsWith("FthoraSoftChromaticKe") ? "Ga"
      : value.startsWith("FthoraHardChromaticPa") ? "Pa"
      : value.startsWith("FthoraSoftChromaticDi")
        || value.startsWith("FthoraHardChromaticDi") ? "Di"
      : undefined;
    return {
      field,
      patch: {
        [field]: removing ? undefined : value,
        [noteField]: chromaticNote,
      } as Partial<ScoreElement>,
    };
  }
  if (item.kind === "accidental") {
    const bare = item.value.replace(/(Secondary|Tertiary)$/, "");
    if (name === "Hyporoe" && slot === "secondary"
      && bare.startsWith("Yfesis")) {
      return {
        field: "accidental",
        patch: {
          accidental: el.accidental === bare ? undefined : bare,
        },
      };
    }
    const suffix = slot === "secondary" ? "Secondary" : "Tertiary";
    const value = `${bare}${suffix}`;
    const field = slot === "secondary"
      ? "secondaryAccidental" as const : "tertiaryAccidental" as const;
    return {
      field,
      patch: {
        [field]: el[field] === value ? undefined : value,
      } as Partial<ScoreElement>,
    };
  }
  return {
    blocked: `«${item.label}» nu se scrie pe componenta ${slotLabel} `
      + "în Neanes (doar gorgon, fthora și diesis/yfesis). "
      + "Nu am scris nimic.",
  };
}

// Motivul blocării în paleta contextuală pentru componenta aleasă
// (null = apăsarea scrie semnul pe componentă).
export function componentBlockReason(
  el: ScoreElement,
  item: { kind: string; value: string; label: string },
  slot: InnerNeumeSlot,
): string | null {
  if (slot === "primary") {
    return modifierBlockReason(el.q, item.kind, item.value);
  }
  return componentModifierPatch(el, item, slot).blocked ?? null;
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
    if (isArgonGorgon(next.gorgon)) {
      if (!argonAllowed(next.q)) next.gorgon = undefined;
    } else if (!gorgonAllowed(next.q)) {
      next.gorgon = undefined;
    } else if (g === "gorgon_bottom" && !gorgonBottomAllowed(next.q)) {
      next.gorgon = "Gorgon_Top";
    }
  }
  if (next.vocal && modifierBlockReason(next.q, "vocal", next.vocal)) next.vocal = undefined;
  if (next.vareia && modifierBlockReason(next.q, "flag", "vareia")) next.vareia = false;
  // Semnele pe componenta a doua/a treia rămân doar cât compusa are
  // componenta aceea (ca în Neanes, la schimbarea neumei cantitative
  // semnele fără componentă se scot, nu rămân orfane peste grup).
  // Importul nu trece pe aici: ce vine din fișier se păstrează
  // verbatim chiar înainte de a fi editabil.
  if (!innerComponentQ(next.q, "secondary")) {
    next.secondaryGorgon = undefined;
    next.secondaryFthora = undefined;
    next.secondaryAccidental = undefined;
    next.secondaryChromaticFthoraNote = undefined;
    next.secondaryFthoraCarry = undefined;
    next.secondaryGorgonOffsetX = undefined;
    next.secondaryGorgonOffsetY = undefined;
    next.secondaryFthoraOffsetX = undefined;
    next.secondaryFthoraOffsetY = undefined;
    next.secondaryAccidentalOffsetX = undefined;
    next.secondaryAccidentalOffsetY = undefined;
  }
  if (!innerComponentQ(next.q, "tertiary")) {
    next.tertiaryFthora = undefined;
    next.tertiaryAccidental = undefined;
    next.tertiaryChromaticFthoraNote = undefined;
    next.tertiaryFthoraCarry = undefined;
    next.tertiaryFthoraOffsetX = undefined;
    next.tertiaryFthoraOffsetY = undefined;
    next.tertiaryAccidentalOffsetX = undefined;
    next.tertiaryAccidentalOffsetY = undefined;
  }
  return next;
}

// Forme canonice ale valorilor de semne ajutătoare. Documentele vechi au
// sufixe _Top peste tot (Argon_Top, Apli_Top, Psifiston_Top…), Neanes
// actual scrie altfel (Hapli, Homalon, DiatonicPa_Top, Sharp_2_Left,
// Hemiolion/Diargon pentru diargon/triargon). La încărcare/import totul
// e adus la forma canonică; la export se scrie forma Neanes.
export function canonicalGorgon(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (value === "Gorgon") return "Gorgon_Top";
  // Numele exacte Neanes (inclusiv punctate și Secondary) trec
  // identice. Doar sufixul vechi _Top de pe un nume cunoscut se
  // curăță (Argon_Top → Argon); Gorgon_Top își păstrează poziția.
  // Necunoscutul rămâne brut, neprăbușit. Valorile vechi Kratima
  // ale argonului devin numele Neanes pe aceeași glifă
  // (DiArgon = Hemiolion, TriArgon = Diargon), ca presetarea
  // reglată pe Planșă să prindă și aparițiile vechi din documente.
  if (value === "DiArgon") return "Hemiolion";
  if (value === "TriArgon") return "Diargon";
  if (value in GORGON_GLYPH_BY_VALUE) return value;
  const base = value.replace(/_Top$/, "");
  if (base !== value && base in GORGON_GLYPH_BY_VALUE
    && base !== "Gorgon") return base;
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
  // Variantele cu Shift ale categoriei V, în toate formele scrise:
  // enumul Neanes actual (PsifistonSlanted/HeteronConnectingLong),
  // forma veche vocalExpression cu numele glifei
  // (psifiston.salt01/heteronConnecting.salt01, în fișierele lui
  // Stefan) și camelCase-ul .byztex. Nu se aplatizează în baza lor.
  const lower = v.toLowerCase();
  if (lower === "psifiston.salt01" || lower === "psifistonslanted") {
    return "PsifistonSlanted";
  }
  if (lower === "heteronconnecting.salt01"
    || lower === "heteronconnectinglong") {
    return "HeteronConnectingLong";
  }
  // Numele camelCase .byztex ale semnelor de bază.
  const byztex: Record<string, string> = {
    psifiston: "Psifiston", antikenoma: "Antikenoma",
    omalon: "Omalon", homalon: "Omalon",
    omalonconnecting: "OmalonConnecting",
    homalonconnecting: "OmalonConnecting",
    heteron: "Heteron", heteronconnecting: "HeteronConnecting",
    endofonon: "Endofonon", vareia: "Vareia",
  };
  return byztex[lower] ?? v;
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
  // Fthore generale: forma canonică e chiar numele Neanes .byzx.
  YfesisGeniki: "YfesisGeniki", GeneralFlat: "YfesisGeniki",
  DiesisGeniki: "DiesisGeniki", GeneralSharp: "DiesisGeniki",
};

export function canonicalFthora(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const bottom = /_Bottom/.test(value);
  // Sufixul Secondary/Tertiary e identitatea semnului pe componenta
  // a doua/a treia: se păstrează, nu se aplatizează în fthora
  // principală (DiatonicPa_TopSecondary → FthoraDiatonicPa_TopSecondary).
  const suffix = /Secondary$/.test(value) ? "Secondary"
    : /Tertiary$/.test(value) ? "Tertiary" : "";
  const base = FTHORA_CANONICAL[fthoraBase(value)];
  if (!base) return value;
  return `${base}_${bottom ? "Bottom" : "Top"}${suffix}`;
}

export function canonicalAccidental(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const suffix = /Secondary$/.test(value) ? "Secondary"
    : /Tertiary$/.test(value) ? "Tertiary" : "";
  const neanes = value.match(/^(Sharp|Flat)_(\d)_(Left|Right)/);
  if (neanes) {
    return `${neanes[1] === "Sharp" ? "Diesis" : "Yfesis"}${neanes[2]}${suffix}`;
  }
  return value.replace(/_Top|_Bottom/g, "");
}

// Repoziționarea semnelor deja existente după reguli: gorgonul dedesubt
// urcă deasupra, afară de oligonul fără sprijin dedesubt și kentemata
// singură, unde poate sta sub (cum se vede în partiturile încărcate);
// klasma trece în partea ei (dedesubt pe petasti/compuse înalte și
// descendente, deasupra pe ison/oligon/apostrof…). Digorgonul/
// trigorgonul/argonul rămân cum sunt.
export function repositionElement<T extends ScoreElement>(el: T): T {
  if (el.type !== "note") return el;
  const next = canonicalizeElement(el);
  // Poziția scrisă se păstrează: gorgonul dedesubt scris de Stefan
  // (măsurat pe fișierele lui și pe apostrofos/oligon/ison, nu doar
  // pe kentimata singură și oligonul fără sprijin) nu se urcă automat
  // — altfel randarea dezorganizează exact ce trebuie să învețe
  // modelul din imagini. Regula „gorgon sus" e pornirea la scriere
  // nouă (defaultGorgon/cycleGorgon), nu rescrierea fișierului.
  if (next.time?.startsWith("Klasma")) {
    const placement = klasmaPlacement(next.q);
    if (placement === "none") next.time = undefined;
    else if (placement === "top") next.time = "Klasma_Top";
    else if (placement === "bottom") next.time = "Klasma_Bottom";
    // „either": partea scrisă rămâne (klasma dedesubt pe
    // oligon+kentima deasupra e măsurată în fișierele lui).
  }
  return next;
}

// Numele Neanes ale sunetelor, cu octavă: Thi = δι (Di), Vou = βου
// (Vu), sufixele High/Low păstrate (NiHigh, VouLow → VuLow). În
// Kratima forma canonică e Di/Vu + High/Low; fișierele vechi cu
// Thi/Vou și formele cu primă/virgulă din documentele curente
// (Ni′ = Ni înalt, Pa′ = Pa înalt, Zo, = Zo de sub Ni) se aduc aici,
// altfel socoteala martiriilor deplasează tot și glifa cade pe Pa.
// O valoare necunoscută se păstrează brut (editabilă în Properties).
export function canonicalNoteName(name: string | undefined): string | undefined {
  if (!name) return name;
  const trimmed = name.trim().slice(0, 40);
  if (!trimmed) return undefined;
  const prime = trimmed.match(/^(Ni|Pa|Vu|Vou|Ga|Di|Thi|Ke|Zo)(′|')$/);
  if (prime) {
    const base = prime[1] === "Vou" ? "Vu" : prime[1] === "Thi" ? "Di" : prime[1];
    return `${base}High`;
  }
  const comma = trimmed.match(/^(Ni|Pa|Vu|Vou|Ga|Di|Thi|Ke|Zo),$/);
  if (comma) {
    const base = comma[1] === "Vou" ? "Vu" : comma[1] === "Thi" ? "Di" : comma[1];
    // Zo, e chiar Zo (de sub Ni, treapta −2), nu ZoLow (−9).
    return base === "Zo" ? "Zo" : `${base}Low`;
  }
  return trimmed
    .replace(/^Thi(?=High$|Low$|$)/, "Di")
    .replace(/^Vou(?=High$|Low$|$)/, "Vu");
}

// Nota scrisă în .byzx (numele Neanes: Vou/Thi, cu octavă).
export function noteToByzx(name: string | undefined): string {
  const canonical = canonicalNoteName(name) ?? "Pa";
  return canonical
    .replace(/^Di(?=High$|Low$|$)/, "Thi")
    .replace(/^Vu(?=High$|Low$|$)/, "Vou");
}

export function canonicalizeElement<T extends ScoreElement>(el: T): T {
  if (el.type !== "note") {
    return {
      ...el,
      acceptsLyrics: undefined,
      measureNumber: undefined,
      measureNumberOffsetX: undefined,
      measureNumberOffsetY: undefined,
      note: canonicalNoteName(el.note),
      rootSign: normalizeRootSignName(el.rootSign),
      alignRight: el.type === "martyria" && el.alignRight === true
        ? true : undefined,
      auto: el.type === "martyria" && typeof el.auto === "boolean"
        ? el.auto : undefined,
      martyriaNeume: el.type === "martyria"
        && typeof el.martyriaNeume === "string" && el.martyriaNeume.trim()
        ? neanesQName(el.martyriaNeume.trim().slice(0, 60)) : undefined,
      // Tempo deasupra/lateral al martiriei: forma veche
      // („agogiGorgiAbove”) devine enumul Neanes, necunoscutul
      // rămâne brut. Pe alte elemente câmpurile nu au sens.
      tempo: el.type === "martyria" ? canonicalTempo(el.tempo) : undefined,
      tempoLeft: el.type === "martyria"
        ? canonicalTempo(el.tempoLeft) : undefined,
      tempoRight: el.type === "martyria"
        ? canonicalTempo(el.tempoRight) : undefined,
      // Fthora martiriei/martiriei inițiale (modulația scrisă pe
      // martirie în Neanes) se canonizează ca a neumelor.
      fthora: canonicalFthora(el.fthora),
      // Semnele secundare/terțiare stau doar pe neume compuse.
      secondaryGorgon: undefined,
      secondaryFthora: undefined,
      tertiaryFthora: undefined,
      secondaryAccidental: undefined,
      tertiaryAccidental: undefined,
      secondaryChromaticFthoraNote: undefined,
      tertiaryChromaticFthoraNote: undefined,
      secondaryFthoraCarry: undefined,
      tertiaryFthoraCarry: undefined,
      secondaryGorgonOffsetX: undefined,
      secondaryGorgonOffsetY: undefined,
      secondaryFthoraOffsetX: undefined,
      secondaryFthoraOffsetY: undefined,
      tertiaryFthoraOffsetX: undefined,
      tertiaryFthoraOffsetY: undefined,
      secondaryAccidentalOffsetX: undefined,
      secondaryAccidentalOffsetY: undefined,
      tertiaryAccidentalOffsetX: undefined,
      tertiaryAccidentalOffsetY: undefined,
      offsets: cleanOffsets(el.offsets),
    };
  }
  return {
    ...el,
    // Numele inventate vechi trec la enum-ul Neanes, pe aceeași
    // glifă; schimbul kentemata sus/jos e migrarea cu marcaj de
    // versiune (migrateLegacyQIdentity), nu canonizarea.
    q: el.q ? neanesQName(el.q) : el.q,
    // Doar valorile Neanes rămân; Default/valori străine = fără
    // suprascriere, ca documentele vechi să nu se strice.
    acceptsLyrics: cleanAcceptsLyrics(el.acceptsLyrics),
    measureNumber: cleanMeasureNumber(el.measureNumber),
    measureNumberOffsetX: cleanMeasureOffset(el.measureNumberOffsetX),
    measureNumberOffsetY: cleanMeasureOffset(el.measureNumberOffsetY),
    ison: canonicalNoteName(el.ison),
    gorgon: canonicalGorgon(el.gorgon),
    time: canonicalTime(el.time),
    vocal: canonicalVocal(el.vocal),
    fthora: canonicalFthora(el.fthora),
    accidental: canonicalAccidental(el.accidental),
    // Semnele pe componentele secundară/terțiară, canonizate fără
    // aplatizare: sufixul Secondary/Tertiary și valoarea necunoscută
    // rămân; deplasările se plafonează ca ale numărului de măsură.
    secondaryGorgon: canonicalGorgon(el.secondaryGorgon),
    secondaryFthora: canonicalFthora(el.secondaryFthora),
    tertiaryFthora: canonicalFthora(el.tertiaryFthora),
    secondaryAccidental: canonicalAccidental(el.secondaryAccidental),
    tertiaryAccidental: canonicalAccidental(el.tertiaryAccidental),
    secondaryChromaticFthoraNote:
      canonicalNoteName(el.secondaryChromaticFthoraNote),
    tertiaryChromaticFthoraNote:
      canonicalNoteName(el.tertiaryChromaticFthoraNote),
    secondaryFthoraCarry: canonicalFthora(el.secondaryFthoraCarry),
    tertiaryFthoraCarry: canonicalFthora(el.tertiaryFthoraCarry),
    secondaryGorgonOffsetX: cleanMeasureOffset(el.secondaryGorgonOffsetX),
    secondaryGorgonOffsetY: cleanMeasureOffset(el.secondaryGorgonOffsetY),
    secondaryFthoraOffsetX: cleanMeasureOffset(el.secondaryFthoraOffsetX),
    secondaryFthoraOffsetY: cleanMeasureOffset(el.secondaryFthoraOffsetY),
    tertiaryFthoraOffsetX: cleanMeasureOffset(el.tertiaryFthoraOffsetX),
    tertiaryFthoraOffsetY: cleanMeasureOffset(el.tertiaryFthoraOffsetY),
    secondaryAccidentalOffsetX:
      cleanMeasureOffset(el.secondaryAccidentalOffsetX),
    secondaryAccidentalOffsetY:
      cleanMeasureOffset(el.secondaryAccidentalOffsetY),
    tertiaryAccidentalOffsetX:
      cleanMeasureOffset(el.tertiaryAccidentalOffsetX),
    tertiaryAccidentalOffsetY:
      cleanMeasureOffset(el.tertiaryAccidentalOffsetY),
    alignRight: undefined,
    auto: undefined,
    martyriaNeume: undefined,
    tempo: undefined,
    tempoLeft: undefined,
    tempoRight: undefined,
    offsets: cleanOffsets(el.offsets),
  };
}

// Glasul derivat din conținutul partiturii, nu din titlu și nu din
// prestabilita glas 1: șablonul martiriei inițiale din fișierul
// Neanes (templateId 200 = glas 2, 600 = glas 6/plagal 2…), altfel
// scara + nota martiriei inițiale (SoftChromatic pe Di = glas 2,
// HardChromatic pe Pa = glas 6), altfel ftoralele cromatice
// dominante. La Heruvicul glas 2 ftoralele de Di cromatice moi sunt
// ale glasului 2; cele tari de Di (glas 6) sunt modulații scrise în
// partitură și rămân ca atare — nu schimbă glasul documentului.
const TEMPLATE_VARIANT: Record<number, string> = {
  100: "glas1-argos", 101: "glas1-argos", 102: "glas1-argos",
  200: "glas2-soft", 201: "glas2-soft",
  300: "glas3-nana", 301: "glas3-nana", 302: "glas3-nana",
  303: "glas3-nana", 304: "glas3-nana",
  400: "glas4-agia", 401: "glas4-agia", 402: "glas4-pa",
  403: "glas4-legetos", 404: "glas4-legetos",
  500: "plagal1", 501: "plagal1", 502: "plagal1",
  600: "plagal2-nenano", 601: "plagal2-nenano", 602: "plagal2-nenano",
  700: "varys-enarmonic", 701: "varys-diatonic",
  702: "varys-enarmonic", 703: "varys-diatonic",
  800: "plagal4", 801: "plagal4", 802: "plagal4",
};

export function deriveModeVariantId(
  elements: ScoreElement[],
): string | undefined {
  const modekey = elements.find((el) => el.type === "modekey");
  if (modekey?.templateId && TEMPLATE_VARIANT[modekey.templateId]) {
    return TEMPLATE_VARIANT[modekey.templateId];
  }
  const sign = (modekey?.martyriaSign ?? "").replace(/^ModeSign\./, "");
  if (sign === "SoftChromatic2") return "glas2-soft";
  if (sign === "SoftChromatic6") return "plagal2-nenano";
  if (sign === "Nana") return "glas3-nana";
  if (sign === "Legetos") return "glas4-legetos";
  if (modekey?.scale && modekey.note) {
    const note = canonicalNoteName(modekey.note);
    // Octava contează: Zo (sub Ni) ≠ Zo înalt, Ni ≠ Ni înalt.
    const base = baseNoteName(note);
    if (modekey.scale === "SoftChromatic") return "glas2-soft";
    if (modekey.scale === "HardChromatic") return "plagal2-nenano";
    if (modekey.scale.startsWith("Enharmonic")) {
      return note === "Zo" || modekey.scale === "EnharmonicZo"
        ? "varys-enarmonic" : "glas3-nana";
    }
    if (modekey.scale === "Diatonic") {
      if (base === "Ga") return "glas3-nana";
      if (base === "Di") return "glas4-agia";
      if (base === "Vu") return "glas4-legetos";
      if (note === "Ni") return "plagal4";
      if (note === "Zo") return "varys-diatonic";
      // Pa diatonic e ambiguu (glas 1 / plagal 1 / glas 4 de la Pa):
      // fără șablon nu ghicim peste varianta deja aleasă.
      return modekey.variant;
    }
  }
  if (modekey?.variant) return modekey.variant;
  // Fără martirie inițială: ftoralele cromatice dominante spun genul.
  let soft = 0;
  let hard = 0;
  for (const el of elements) {
    for (const f of [el.fthora, el.secondaryFthora, el.tertiaryFthora]) {
      if (f?.includes("SoftChromatic")) soft += 1;
      if (f?.includes("HardChromatic")) hard += 1;
    }
    if (el.type === "martyria" && el.scale === "SoftChromatic") soft += 1;
    if (el.type === "martyria" && el.scale === "HardChromatic") hard += 1;
  }
  if (soft > 0 && soft >= hard) return "glas2-soft";
  if (hard > 0) return "plagal2-nenano";
  return undefined;
}

// Fthora de deasupra notei martiriei inițiale, din șabloanele Neanes
// văzute în fișierele lui Stefan (glas 1: DiatonicPa, glas 2:
// SoftChromaticThi/Di, glas 3: DiatonicNiLow). Pentru celelalte
// glasuri nu inventăm: rămâne ce e scris în fișier.
export function modekeyFthoraForVariant(
  variantId: string | undefined,
): string | undefined {
  if (variantId === "glas2-soft") return "FthoraSoftChromaticDi_Top";
  if (variantId === "glas1-argos" || variantId === "glas1-gorgon") {
    return "FthoraDiatonicPa_Top";
  }
  if (variantId === "glas3-nana") return "FthoraDiatonicNi_Top";
  return undefined;
}

// Martiriile auto-calculate (auto, ca în Neanes) își iau nota din
// intervalele cumulate de la martiria/martiria inițială dinainte, cu
// octavă (Ni înalt ≠ Ni). Martiria scrisă de mână (auto oprit sau
// lipsă) nu se atinge niciodată. Rădăcina urmează nota doar când
// nota chiar se schimbă; o rădăcină aleasă de Stefan pe aceeași
// notă rămâne. Întoarce același tablou dacă nimic nu s-a schimbat.
export function recalcAutoMartyriae(
  elements: ScoreElement[],
): ScoreElement[] {
  if (!elements.some((el) => el.type === "martyria" && el.auto)) {
    return elements;
  }
  let step = 0; // Pa
  let changed = false;
  const out = elements.map((el) => {
    if (el.type === "note") {
      step += INTERVAL[el.q ?? ""] ?? 0;
      return el;
    }
    if (el.type === "modekey") {
      if (isKnownNoteName(el.note)) step = noteStep(el.note);
      return el;
    }
    if (el.type === "martyria") {
      let next = el;
      if (el.auto) {
        const note = stepName(Math.max(-9, Math.min(11, step)));
        if (note !== el.note) {
          changed = true;
          next = {
            ...el, note,
            // Scară veche/necunoscută: rădăcina scrisă rămâne.
            rootSign: isKnownMartyriaScale(el.scale ?? "Diatonic")
              ? rootSignForScaleNote(el.scale, note) : el.rootSign,
          };
        }
      }
      if (isKnownNoteName(next.note)) step = noteStep(next.note);
      if (next.martyriaNeume) {
        step += INTERVAL[next.martyriaNeume] ?? 0;
      }
      return next;
    }
    return el;
  });
  return changed ? out : elements;
}

// Normalizarea întregii partituri la încărcare/import: formele
// canonice ale semnelor, rădăcinile martiriilor la numele Neanes și
// — cerut de Stefan — stavrosul și respirația separate ca neume de
// sine stătătoare (Cross/Breath, ca în Neanes), nu semne atașate
// neumei dinainte. Reglajul fin al vechiului semn atașat trece ca
// reglaj al bazei noii neume; capătul de rând rămâne pe ultimul semn.
export function normalizeElements(elements: ScoreElement[]): ScoreElement[] {
  const out: ScoreElement[] = [];
  for (const raw of elements) {
    const el = canonicalizeElement(raw);
    if (el.type !== "note" || (!el.stavros && !el.breath)) {
      out.push(el);
      continue;
    }
    const { stavros, breath, lineBreak, offsets, ...rest } = el;
    const baseOffsets = { ...(offsets ?? {}) };
    const stavrosOffset = baseOffsets.stavros;
    const breathOffset = baseOffsets.breath;
    delete baseOffsets.stavros;
    delete baseOffsets.breath;
    out.push({
      ...rest,
      offsets: cleanOffsets(baseOffsets),
    });
    const rests: Array<["Cross" | "Breath", number | undefined]> = [];
    if (breath) rests.push(["Breath", breathOffset]);
    if (stavros) rests.push(["Cross", stavrosOffset]);
    rests.forEach(([q, offset], i) => {
      out.push({
        id: `${el.id}-${q.toLowerCase()}`,
        type: "note",
        q,
        ...(i === rests.length - 1 && lineBreak ? { lineBreak: true } : {}),
        ...(offset ? { offsets: { base: offset } } : {}),
      });
    });
  }
  // Martiria inițială se completează din conținut: varianta derivată
  // (șablon/scară/ftorale) înlocuiește o variantă greșită din titlu,
  // rădăcina și fthora lipsă se pun după glas — altfel glas 2 apărea
  // cu rădăcină alfa diatonică și fără fthora moale de Di. Neumele și
  // semnele scrise de Stefan nu se ating.
  const derivedId = deriveModeVariantId(out);
  const derived = MODE_VARIANTS.find((v) => v.id === derivedId);
  for (const el of out) {
    if (el.type !== "modekey") continue;
    const current = MODE_VARIANTS.find((v) => v.id === el.variant);
    if (derived && (!current
      || current.modeNumber !== derived.modeNumber)) {
      el.variant = derived.id;
    }
    const variant = MODE_VARIANTS.find((v) => v.id === el.variant)
      ?? derived;
    if (!el.rootSign) {
      el.rootSign = variant?.rootSign
        ?? rootSignForScaleNote(el.scale, el.note ?? "Pa");
    }
    if (!el.scale && variant) el.scale = martyriaScaleName(variant);
    if (!el.fthora) el.fthora = modekeyFthoraForVariant(el.variant);
    if (!el.templateId && variant) {
      el.templateId = variant.neanesTemplateId;
    }
    if (!el.martyriaSign && variant) {
      el.martyriaSign = variant.neanesMartyriaSign;
    }
  }
  return recalcAutoMartyriae(out);
}

// Forma scrisă în .byzx (numele din Neanes).
const GORGON_TO_BYZX: Record<string, string> = {
  // Doar valorile vechi Kratima se traduc la export; numele Neanes
  // (punctate, Secondary, Hemiolion, Diargon) și necunoscutele ies
  // identice, ca dus-întorsul să nu piardă varianta scrisă.
  Gorgon: "Gorgon_Top", DiArgon: "Hemiolion", TriArgon: "Diargon",
};
const TIME_TO_BYZX: Record<string, string> = {
  Apli: "Hapli", Dipli: "Dipli", Tripli: "Tripli",
  Tetrapli: "Tetrapli", Koronis: "Koronis",
};
const VOCAL_TO_BYZX: Record<string, string> = {
  Psifiston: "Psifiston", PsifistonSlanted: "PsifistonSlanted",
  Antikenoma: "Antikenoma", Omalon: "Homalon",
  OmalonConnecting: "HomalonConnecting", Heteron: "Heteron",
  HeteronConnecting: "HeteronConnecting",
  HeteronConnectingLong: "HeteronConnectingLong",
  Endofonon: "Endofonon",
  Yfen_Top: "YfenAbove", Yfen_Bottom: "YfenBelow",
};
// Fthora internă → numele Neanes din .byzx, cu sufixul
// Secondary/Tertiary păstrat (DiatonicPa_TopSecondary). Valoarea
// necunoscută iese brută, neprăbușită.
export function fthoraToByzx(value: string): string {
  const suffix = /Secondary$/.test(value) ? "Secondary"
    : /Tertiary$/.test(value) ? "Tertiary" : "";
  const bottom = /_Bottom/.test(value);
  const baseName = FTHORA_TO_BYZX[
    value.replace(/_(Top|Bottom)(Secondary|Tertiary)?$/, "")];
  return baseName
    ? `${baseName}_${bottom ? "Bottom" : "Top"}${suffix}` : value;
}
// Diesis/yfesis intern → Neanes, cu sufixul păstrat
// (Diesis2Secondary → Sharp_2_LeftSecondary).
export function accidentalToByzx(value: string): string {
  const m = value.match(/^(Diesis|Yfesis)(\d)(Secondary|Tertiary)?$/);
  return m
    ? (m[1] === "Diesis" ? `Sharp_${m[2]}_Left` : `Flat_${m[2]}_Right`)
      + (m[3] ?? "")
    : value;
}
const FTHORA_TO_BYZX: Record<string, string> = {
  FthoraDiatonicNi: "DiatonicNiLow", FthoraDiatonicPa: "DiatonicPa",
  FthoraDiatonicVu: "DiatonicVou", FthoraDiatonicGa: "DiatonicGa",
  FthoraDiatonicDi: "DiatonicThi", FthoraDiatonicKe: "DiatonicKe",
  FthoraDiatonicZo: "DiatonicZo", FthoraDiatonicNiHigh: "DiatonicNiHigh",
  FthoraHardChromaticPa: "HardChromaticPa", FthoraHardChromaticDi: "HardChromaticThi",
  FthoraSoftChromaticDi: "SoftChromaticThi", FthoraSoftChromaticKe: "SoftChromaticPa",
  FthoraEnharmonic: "Enharmonic",
  ChroaZygos: "Zygos", ChroaKliton: "Kliton", ChroaSpathi: "Spathi",
  YfesisGeniki: "YfesisGeniki", DiesisGeniki: "DiesisGeniki",
};

// Familia barelor de măsură W, ca în Neanes (docs/guide/keyboard.md,
// „Bar Types"; enum MeasureBar; measureBarKeyboardMap): W+J simplă,
// Shift+W+J simplă scurtă, W+K dublă, Shift+W+K dublă scurtă,
// W+L de teză, Shift+W+L de teză scurtă. Glifele scurte (E213–E215)
// au cerneala în jumătatea de sus a rândului (măsurat în fontul
// livrat: y 589–989 din 1000, față de 4–812 la cele întregi), deci
// se randează scurte la aceeași mărime, fără întindere. Variantele
// Above (E216–E21B) au avans zero și cerneala centrată pe origine:
// în Neanes stau deasupra neumei dinainte; aici rămân element
// separat, distinct, cu originea adusă în centrul căsuței.
export const BARLINE_GLYPH: Record<string, string> = {
  single: cp("E210"), double: cp("E211"), theseos: cp("E212"),
  shortSingle: cp("E213"), shortDouble: cp("E214"),
  shortTheseos: cp("E215"),
  singleAbove: cp("E216"), doubleAbove: cp("E217"),
  theseosAbove: cp("E218"), shortSingleAbove: cp("E219"),
  shortDoubleAbove: cp("E21A"), shortTheseosAbove: cp("E21B"),
};

export const BARLINE_OPTIONS: Array<{
  value: string; label: string; keys?: string;
}> = [
  { value: "single", label: "bară simplă", keys: "W+J" },
  { value: "shortSingle", label: "bară simplă scurtă", keys: "Shift+W+J" },
  { value: "double", label: "bară dublă", keys: "W+K" },
  { value: "shortDouble", label: "bară dublă scurtă", keys: "Shift+W+K" },
  { value: "theseos", label: "bară de teză", keys: "W+L" },
  { value: "shortTheseos", label: "bară de teză scurtă", keys: "Shift+W+L" },
  { value: "singleAbove", label: "bară simplă deasupra" },
  { value: "shortSingleAbove", label: "bară simplă scurtă deasupra" },
  { value: "doubleAbove", label: "bară dublă deasupra" },
  { value: "shortDoubleAbove", label: "bară dublă scurtă deasupra" },
  { value: "theseosAbove", label: "bară de teză deasupra" },
  { value: "shortTheseosAbove", label: "bară de teză scurtă deasupra" },
];

export function barlineLabel(content: string | undefined): string {
  const value = (content ?? "").trim();
  if (!value) return "bară simplă";
  return BARLINE_OPTIONS.find((option) => option.value === value)?.label
    ?? `bară „${value}” (valoare din fișier, păstrată brut)`;
}

export function isBarlineAbove(content: string | undefined): boolean {
  const value = (content ?? "").trim();
  return value.endsWith("Above") && value in BARLINE_GLYPH;
}

// Valoarea internă a unei bare, din orice formă scrisă: internă
// Kratima (single/shortTheseos/…Above — trece identică, dus-întorsul
// .byzx nu-și schimbă înțelesul), camelCase .byztex
// (barlineShortTheseos → shortTheseos, fără prăbușire în varianta
// întreagă) sau enumul Neanes (MeasureBarShortTheseos). Necunoscutul
// trece brut, neprăbușit în „single"; doar lipsa valorii e „single".
export function canonicalBarlineType(raw: unknown): string {
  const value = String(raw ?? "").trim();
  if (!value) return "single";
  if (value in BARLINE_GLYPH) return value;
  const byztex: Record<string, string> = {
    barlineSingle: "single", barlineShortSingle: "shortSingle",
    barlineDouble: "double", barlineShortDouble: "shortDouble",
    barlineTheseos: "theseos", barlineShortTheseos: "shortTheseos",
    barlineSingleAbove: "singleAbove",
    barlineShortSingleAbove: "shortSingleAbove",
    barlineDoubleAbove: "doubleAbove",
    barlineShortDoubleAbove: "shortDoubleAbove",
    barlineTheseosAbove: "theseosAbove",
    barlineShortTheseosAbove: "shortTheseosAbove",
  };
  if (byztex[value]) return byztex[value];
  const neanes: Record<string, string> = {
    MeasureBarRight: "single", MeasureBarTop: "shortSingle",
    MeasureBarDouble: "double", MeasureBarShortDouble: "shortDouble",
    MeasureBarTheseos: "theseos",
    MeasureBarShortTheseos: "shortTheseos",
    MeasureBarRightAbove: "singleAbove",
    MeasureBarTopAbove: "shortSingleAbove",
    MeasureBarDoubleAbove: "doubleAbove",
    MeasureBarShortDoubleAbove: "shortDoubleAbove",
    MeasureBarTheseosAbove: "theseosAbove",
    MeasureBarShortTheseosAbove: "shortTheseosAbove",
  };
  return neanes[value] ?? value;
}

// Ciclul barelor de măsură, semantica Neanes (docs/guide/keyboard.md
// „Bars/Bar Types”, writing-music.md „Add barlines”, cycleBarType /
// cycleBar / toggleBarBefore din sursa locală), adaptată modelului
// Kratima: bara rămâne element separat, cele 12 valori interne nu se
// schimbă. W+J/K/L (Shift = scurtă) și clicul din paleta contextuală
// ciclează pe gazda selectată (neumă/martirie): înainte → după →
// scoasă, selecția rămânând pe gazdă, ca repetarea să cicleze fără
// dublare. Alt tip schimbă bara de după gazdă dacă există, altfel pe
// cea dinainte, păstrând poziția deasupra. Bara scurtă înaintea
// martiriei sau a unei neume cu punct de despărțire (lista Neanes
// measureBarAboveNeumes) se scrie direct varianta *Above, element
// imediat înaintea gazdei, aceeași formă ca la import; pe martirie
// și tipurile întregi înainte se scriu *Above (singleAbove /
// doubleAbove / theseosAbove prin ciclu). O bară *Above imediat după
// gazdă aparține gazdei următoare, nu e bara „de după” a acesteia.
export const MEASURE_BAR_ABOVE_NEUMES: string[] = [
  "Hyporoe", "KentemataPlusOligon", "OligonPlusHyporoePlusKentemata",
  "OligonPlusRunningElaphronPlusKentemata", "OligonPlusHyporoe",
  "PetastiPlusHyporoe", "PetastiPlusRunningElaphron", "RunningElaphron",
];

export function barlineBaseType(content: string | undefined): string {
  const value = (content ?? "").trim() || "single";
  return isBarlineAbove(value) ? value.slice(0, -"Above".length) : value;
}

export function isShortBarlineType(type: string): boolean {
  return type.startsWith("short");
}

function isBarlineHost(el: ScoreElement | undefined): boolean {
  return !!el && (el.type === "note" || el.type === "martyria"
    || el.type === "modekey");
}

// Gazda ține bara deasupra: martiria (și cea inițială) pentru orice
// tip, neuma cu punct de despărțire doar pentru bara scurtă.
function barlineHostHoldsAbove(host: ScoreElement, type: string): boolean {
  if (host.type === "martyria" || host.type === "modekey") return true;
  return host.type === "note" && isShortBarlineType(type)
    && MEASURE_BAR_ABOVE_NEUMES.includes(host.q ?? "");
}

// Gazda pe care bara simplă dinainte se scrie scurtă deasupra
// (Ctrl+Alt+B): martirie sau neumă cu punct de despărțire.
function barlineHostHoldsShortAbove(host: ScoreElement): boolean {
  return host.type === "martyria" || host.type === "modekey"
    || (host.type === "note"
      && MEASURE_BAR_ABOVE_NEUMES.includes(host.q ?? ""));
}

export type HostBarlineState = {
  before?: { content: string; base: string; above: boolean };
  after?: { content: string; base: string; above: boolean };
};

// Bara existentă înainte/după gazda de la index, pentru starea
// apăsată din paleta contextuală.
export function hostBarlineState(
  elements: ScoreElement[], index: number,
): HostBarlineState {
  const state: HostBarlineState = {};
  const before = elements[index - 1];
  if (before?.type === "barline") {
    state.before = {
      content: before.content ?? "single",
      base: barlineBaseType(before.content),
      above: isBarlineAbove(before.content),
    };
  }
  const after = elements[index + 1];
  if (after?.type === "barline" && !isBarlineAbove(after.content)) {
    state.after = {
      content: after.content ?? "single",
      base: barlineBaseType(after.content),
      above: false,
    };
  }
  return state;
}

export type BarlineEntry = "cycle" | "after" | "before";

export type BarlineActionResult = {
  elements: ScoreElement[];
  selectIndex: number;
  message: string;
  changed: boolean;
};

// O apăsare de bară: entry "cycle" = W+J/K/L sau clic în paletă
// (înainte → după → scoasă; pe bara selectată schimbă tipul pe loc,
// același tip o scoate), "after" = Ctrl/Cmd+B / Ctrl+Shift+B (după →
// deasupra pe gazda care o ține → scoasă), "before" = Ctrl+Alt+B /
// Ctrl+Shift+Alt+B (înainte, scurtă deasupra martiriei/gazdei cu
// punct de despărțire; repetarea o scoate). Fără gazdă selectată nu
// se scrie nimic, doar mesajul discret.
export function applyBarlineAction(
  elements: ScoreElement[],
  index: number | null,
  type: string,
  entry: BarlineEntry,
  makeId: () => string,
): BarlineActionResult {
  const unchanged = (message: string): BarlineActionResult => ({
    elements, selectIndex: index ?? -1, message, changed: false,
  });
  const sel = index === null ? undefined : elements[index];
  if (!sel || index === null) {
    return unchanged(
      `${barlineLabel(type)} se pune pe neuma sau martiria selectată: `
      + "atinge mai întâi gazda în partitură, apoi acordul. "
      + "Nu am scris niciun semn.");
  }
  if (sel.type === "barline") {
    if (entry !== "cycle") {
      return unchanged(
        "Selectează neuma sau martiria gazdă pentru Ctrl+B; pe bara "
        + "selectată, W+J/K/L îi schimbă tipul pe loc. "
        + "Nu am scris niciun semn.");
    }
    if (barlineBaseType(sel.content) === type) {
      const next = elements.filter((_, i) => i !== index);
      return {
        elements: next,
        selectIndex: Math.min(index, next.length - 1),
        message: `${barlineLabel(sel.content)} a fost scoasă.`,
        changed: true,
      };
    }
    const content = isBarlineAbove(sel.content) ? `${type}Above` : type;
    return {
      elements: elements.map((el, i) => (i === index
        ? { ...el, content } : el)),
      selectIndex: index,
      message: `Bara selectată e acum ${barlineLabel(content)}.`,
      changed: true,
    };
  }
  if (!isBarlineHost(sel)) {
    return unchanged(
      `${barlineLabel(type)} se pune pe neuma sau martiria selectată: `
      + "atinge mai întâi gazda în partitură, apoi acordul. "
      + "Nu am scris niciun semn.");
  }
  const hostName = sel.type === "note" ? "neuma selectată"
    : "martiria selectată";
  const beforeEl = elements[index - 1]?.type === "barline"
    ? elements[index - 1] : undefined;
  const afterEl = elements[index + 1]?.type === "barline"
    && !isBarlineAbove(elements[index + 1]?.content)
    ? elements[index + 1] : undefined;
  const bar = (content: string): ScoreElement => ({
    id: makeId(), type: "barline", content,
  });

  if (entry === "cycle") {
    if (afterEl) {
      if (barlineBaseType(afterEl.content) === type) {
        return {
          elements: elements.filter((_, i) => i !== index + 1),
          selectIndex: index,
          message: `${barlineLabel(afterEl.content)} de după `
            + `${hostName} a fost scoasă.`,
          changed: true,
        };
      }
      return {
        elements: elements.map((el, i) => (i === index + 1
          ? { ...el, content: type } : el)),
        selectIndex: index,
        message: `Bara de după ${hostName} e acum ${barlineLabel(type)}.`,
        changed: true,
      };
    }
    if (beforeEl) {
      if (barlineBaseType(beforeEl.content) === type) {
        // Înainte → după: același element, mutat după gazdă, tipul
        // întreg/scurt fără varianta de deasupra.
        const next = elements.filter((_, i) => i !== index - 1);
        next.splice(index, 0, { ...beforeEl, content: type });
        return {
          elements: next,
          selectIndex: index - 1,
          message: `${barlineLabel(type)} mutată după ${hostName}; `
            + "repetă acordul ca s-o scoți.",
          changed: true,
        };
      }
      const content = isBarlineAbove(beforeEl.content)
        || barlineHostHoldsAbove(sel, type) ? `${type}Above` : type;
      return {
        elements: elements.map((el, i) => (i === index - 1
          ? { ...el, content } : el)),
        selectIndex: index,
        message: `Bara dinaintea gazdei e acum ${barlineLabel(content)}.`,
        changed: true,
      };
    }
    const content = barlineHostHoldsAbove(sel, type)
      ? `${type}Above` : type;
    const next = [...elements];
    next.splice(index, 0, bar(content));
    return {
      elements: next,
      selectIndex: index + 1,
      message: `${barlineLabel(content)} pusă înaintea gazdei; `
        + "repetă acordul ca s-o muți după, încă o dată ca s-o scoți.",
      changed: true,
    };
  }

  if (entry === "after") {
    if (afterEl) {
      if (barlineBaseType(afterEl.content) !== type) {
        return {
          elements: elements.map((el, i) => (i === index + 1
            ? { ...el, content: type } : el)),
          selectIndex: index,
          message: `Bara de după ${hostName} e acum ${barlineLabel(type)}.`,
          changed: true,
        };
      }
      if (!beforeEl && barlineHostHoldsAbove(sel, type)) {
        const next = elements.filter((_, i) => i !== index + 1);
        next.splice(index, 0, { ...afterEl, content: `${type}Above` });
        return {
          elements: next,
          selectIndex: index + 1,
          message: `${barlineLabel(`${type}Above`)} pe ${hostName}; `
            + "repetă acordul ca s-o scoți.",
          changed: true,
        };
      }
      return {
        elements: elements.filter((_, i) => i !== index + 1),
        selectIndex: index,
        message: `${barlineLabel(afterEl.content)} de după `
          + `${hostName} a fost scoasă.`,
        changed: true,
      };
    }
    if (beforeEl && isBarlineAbove(beforeEl.content)
      && barlineBaseType(beforeEl.content) === type) {
      return {
        elements: elements.filter((_, i) => i !== index - 1),
        selectIndex: index - 1,
        message: `${barlineLabel(beforeEl.content)} a fost scoasă.`,
        changed: true,
      };
    }
    const next = [...elements];
    next.splice(index + 1, 0, bar(type));
    return {
      elements: next,
      selectIndex: index,
      message: `${barlineLabel(type)} pusă după ${hostName}.`,
      changed: true,
    };
  }

  // entry === "before": Ctrl+Alt+B simplă înainte (scurtă deasupra
  // martiriei/gazdei cu punct de despărțire), Ctrl+Shift+Alt+B teză
  // înainte. Repetarea scoate bara dinainte.
  const target = type === "single" && barlineHostHoldsShortAbove(sel)
    ? "shortSingleAbove" : type;
  if (beforeEl) {
    if (barlineBaseType(beforeEl.content) === type
      || beforeEl.content === target) {
      return {
        elements: elements.filter((_, i) => i !== index - 1),
        selectIndex: index - 1,
        message: `${barlineLabel(beforeEl.content)} dinaintea gazdei `
          + "a fost scoasă.",
        changed: true,
      };
    }
    const content = target === "shortSingleAbove" ? target
      : isBarlineAbove(beforeEl.content) ? `${type}Above` : type;
    return {
      elements: elements.map((el, i) => (i === index - 1
        ? { ...el, content } : el)),
      selectIndex: index,
      message: `Bara dinaintea gazdei e acum ${barlineLabel(content)}.`,
      changed: true,
    };
  }
  const next = [...elements];
  next.splice(index, 0, bar(target));
  return {
    elements: next,
    selectIndex: index + 1,
    message: `${barlineLabel(target)} pusă înaintea gazdei; `
      + "repetă acordul ca s-o scoți.",
    changed: true,
  };
}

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

// Tempo, enumul Neanes TempoSign complet: de sine stătător
// (VerySlow…VeryQuick, glifele agogi* U+E120–E127, categoria X) și
// deasupra martiriei (VerySlowAbove…VeryQuickAbove, glifele
// agogi*Above U+E128–E12F cu avans zero, Shift+X pe martiria
// selectată). Verificat în cmap/hmtx/CFF al Neanes.otf încorporat
// (28 dec 2026): toate cele 8 glife Above există, avans 0, ancore
// GPOS pe bazele de martirie (clasa de ancoră a tempo-ului).
export const TEMPO_GLYPH: Record<string, string> = {
  VerySlow: cp("E120"), Slower: cp("E121"), Slow: cp("E122"),
  Moderate: cp("E123"), Medium: cp("E124"), Quick: cp("E125"),
  Quicker: cp("E126"), VeryQuick: cp("E127"),
  VerySlowAbove: cp("E128"), SlowerAbove: cp("E129"),
  SlowAbove: cp("E12A"), ModerateAbove: cp("E12B"),
  MediumAbove: cp("E12C"), QuickAbove: cp("E12D"),
  QuickerAbove: cp("E12E"), VeryQuickAbove: cp("E12F"),
};

// Avansurile reale (hmtx) ale glifelor tempo de sine stătătoare,
// pentru tempoLeft/tempoRight din fișier; cele Above au avans 0.
export const TEMPO_ADVANCE_EM: Record<string, number> = {
  VerySlow: 0.766, Slower: 0.766, Slow: 0.766, Moderate: 0.608,
  Medium: 0.709, Quick: 0.618, Quicker: 0.826, VeryQuick: 1.02,
};

export const TEMPO_LABEL_RO: Record<string, string> = {
  VerySlow: "agogi foarte rar", Slower: "agogi mai rar",
  Slow: "agogi rar", Moderate: "agogi potrivit",
  Medium: "agogi mijlociu", Quick: "agogi iute",
  Quicker: "agogi mai iute", VeryQuick: "agogi foarte iute",
  VerySlowAbove: "agogi foarte rar deasupra martiriei",
  SlowerAbove: "agogi mai rar deasupra martiriei",
  SlowAbove: "agogi rar deasupra martiriei",
  ModerateAbove: "agogi potrivit deasupra martiriei",
  MediumAbove: "agogi mijlociu deasupra martiriei",
  QuickAbove: "agogi iute deasupra martiriei",
  QuickerAbove: "agogi mai iute deasupra martiriei",
  VeryQuickAbove: "agogi foarte iute deasupra martiriei",
};

// Cele 8 tempo deasupra martiriei, în ordinea tastelor Neanes
// (Shift+X+J/K/L/;/N/M/,/.), pentru rândul contextual al paletei
// când e selectată o martirie și pentru Properties.
export const TEMPO_ABOVE_OPTIONS: Array<{
  value: string; glyph: string; label: string; keys: string;
}> = [
  { value: "MediumAbove", glyph: cp("E12C"), label: TEMPO_LABEL_RO.MediumAbove!, keys: "Shift+X+J" },
  { value: "QuickAbove", glyph: cp("E12D"), label: TEMPO_LABEL_RO.QuickAbove!, keys: "Shift+X+K" },
  { value: "QuickerAbove", glyph: cp("E12E"), label: TEMPO_LABEL_RO.QuickerAbove!, keys: "Shift+X+L" },
  { value: "VeryQuickAbove", glyph: cp("E12F"), label: TEMPO_LABEL_RO.VeryQuickAbove!, keys: "Shift+X+;" },
  { value: "ModerateAbove", glyph: cp("E12B"), label: TEMPO_LABEL_RO.ModerateAbove!, keys: "Shift+X+N" },
  { value: "SlowAbove", glyph: cp("E12A"), label: TEMPO_LABEL_RO.SlowAbove!, keys: "Shift+X+M" },
  { value: "SlowerAbove", glyph: cp("E129"), label: TEMPO_LABEL_RO.SlowerAbove!, keys: "Shift+X+," },
  { value: "VerySlowAbove", glyph: cp("E128"), label: TEMPO_LABEL_RO.VerySlowAbove!, keys: "Shift+X+." },
];

// Tempo lateral (tempoLeft/tempoRight din fișier), pentru Properties.
export const TEMPO_SIDE_OPTIONS: Array<{
  value: string; glyph: string; label: string;
}> = [
  "VerySlow", "Slower", "Slow", "Moderate",
  "Medium", "Quick", "Quicker", "VeryQuick",
].map((value) => ({
  value, glyph: TEMPO_GLYPH[value]!, label: TEMPO_LABEL_RO[value]!,
}));

// Forma veche din fișierele Neanes ale lui Stefan: numele glifei
// SBMuFL pe câmpul tempo al martiriei („agogiGorgiAbove” etc.),
// plus forma .byztex camelCase. Se mapează la enumul Neanes actual;
// necunoscutul se păstrează brut, neprăbușit în alt tempo.
const TEMPO_LEGACY_TO_ENUM: Record<string, string> = {
  agogiPoliArgi: "VerySlow", agogiArgoteri: "Slower",
  agogiArgi: "Slow", agogiMetria: "Moderate",
  agogiMesi: "Medium", agogiGorgi: "Quick",
  agogiGorgoteri: "Quicker", agogiPoliGorgi: "VeryQuick",
  agogiPoliArgiAbove: "VerySlowAbove",
  agogiArgoteriAbove: "SlowerAbove", agogiArgiAbove: "SlowAbove",
  agogiMetriaAbove: "ModerateAbove", agogiMesiAbove: "MediumAbove",
  agogiGorgiAbove: "QuickAbove",
  agogiGorgoteriAbove: "QuickerAbove",
  agogiPoliGorgiAbove: "VeryQuickAbove",
};

export function canonicalTempo(
  value: string | undefined | null,
): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().replace(/^TempoSign\./, "").slice(0, 60);
  if (!trimmed) return undefined;
  return TEMPO_LEGACY_TO_ENUM[trimmed] ?? trimmed;
}

export function tempoGlyph(value: string | undefined): string {
  const canonical = canonicalTempo(value);
  return canonical ? TEMPO_GLYPH[canonical] ?? "" : "";
}

export function tempoLabelRo(value: string | undefined): string {
  const canonical = canonicalTempo(value);
  if (!canonical) return "";
  return TEMPO_LABEL_RO[canonical] ?? `tempo „${canonical}”`;
}

export const ISON_GLYPH: Record<string, string> = {
  DiLow: cp("E261"), KeLow: cp("E262"), Zo: cp("E263"),
  Ni: cp("E264"), Pa: cp("E265"), Vu: cp("E266"), Ga: cp("E267"),
  Di: cp("E268"), Ke: cp("E269"), ZoHigh: cp("E26A"),
  GaLow: cp("E26B"), Thi: cp("E268"), Vou: cp("E266"),
};

// Notele martiriei cu octavă, ca în Neanes (ScaleNote/Note):
// Zo jos…Ke jos, Zo…Ke, Zo înalt…Ke înalt. Treapta e relativă la
// Pa=0: Zo=−2 (sub Ni), Ni=−1, Pa=0, Vu=1, Ga=2, Di=3, Ke=4,
// Zo înalt=5, Ni înalt=6 … Ke înalt=11; Ke jos=−3 … Zo jos=−9.
export const MARTYRIA_NOTES = [
  "ZoLow", "NiLow", "PaLow", "VuLow", "GaLow", "DiLow", "KeLow",
  "Zo", "Ni", "Pa", "Vu", "Ga", "Di", "Ke",
  "ZoHigh", "NiHigh", "PaHigh", "VuHigh", "GaHigh", "DiHigh", "KeHigh",
] as const;

export const NOTE_STEP: Record<string, number> = Object.fromEntries(
  MARTYRIA_NOTES.map((note, i) => [note, i - 9]),
);

export function isKnownNoteName(name: string | undefined): boolean {
  return !!name && canonicalNoteName(name) !== undefined
    && (canonicalNoteName(name) ?? "") in NOTE_STEP;
}

// Nota de bază, fără octavă (NiHigh/VuLow → Ni/Vu); valoarea brută
// necunoscută rămâne ca atare.
export function baseNoteName(name: string | undefined): string {
  const canonical = canonicalNoteName(name) ?? "Pa";
  return canonical.replace(/(High|Low)$/, "");
}

// Eticheta românească: „Ni înalt”, „Vu jos”; necunoscutul brut.
export function noteLabelRo(name: string | undefined): string {
  const canonical = canonicalNoteName(name);
  if (!canonical || !isKnownNoteName(canonical)) return name ?? "Pa";
  if (canonical.endsWith("High")) return `${baseNoteName(canonical)} înalt`;
  if (canonical.endsWith("Low")) return `${baseNoteName(canonical)} jos`;
  return canonical;
}

// Glifele reale din fontul Neanes încorporat (cmap verificat):
// note joase E130–E136 (cerneala sub linia de bază), note E137–E13D,
// note înalte E13E–E144 (cu semnul de octavă în glifă, avans
// +0,148em). Rădăcina implicită diatonică după tabelul Neanes pe
// trepte: sub Ke jos rădăcinile sunt variantele Above (E170–E17B,
// ancorate deasupra notei joase), în rest Below (E150–E15B).
export const MARTYRIA_GLYPH: Record<string, { note: string; root: string }> = {
  ZoLow: { note: cp("E130"), root: cp("E174") },
  NiLow: { note: cp("E131"), root: cp("E171") },
  PaLow: { note: cp("E132"), root: cp("E172") },
  VuLow: { note: cp("E133"), root: cp("E173") },
  GaLow: { note: cp("E134"), root: cp("E174") },
  DiLow: { note: cp("E135"), root: cp("E171") },
  KeLow: { note: cp("E136"), root: cp("E172") },
  Zo: { note: cp("E137"), root: cp("E150") },
  Ni: { note: cp("E138"), root: cp("E151") },
  Pa: { note: cp("E139"), root: cp("E152") },
  Vu: { note: cp("E13A"), root: cp("E153") },
  Ga: { note: cp("E13B"), root: cp("E154") },
  Di: { note: cp("E13C"), root: cp("E155") },
  Ke: { note: cp("E13D"), root: cp("E156") },
  ZoHigh: { note: cp("E13E"), root: cp("E153") },
  NiHigh: { note: cp("E13F"), root: cp("E154") },
  PaHigh: { note: cp("E140"), root: cp("E152") },
  VuHigh: { note: cp("E141"), root: cp("E153") },
  GaHigh: { note: cp("E142"), root: cp("E154") },
  DiHigh: { note: cp("E143"), root: cp("E155") },
  KeHigh: { note: cp("E144"), root: cp("E156") },
  Thi: { note: cp("E13C"), root: cp("E155") },
  Vou: { note: cp("E13A"), root: cp("E153") },
};

export const NOTE_NAMES = ["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"];
export const NOTE_GREEK: Record<string, string> = {
  ZoLow: "ζω,", NiLow: "νη,", PaLow: "πα,", VuLow: "βου,", GaLow: "γα,",
  DiLow: "δι,", KeLow: "κε,",
  Zo: "ζω", Ni: "νη", Pa: "πα", Vu: "βου", Ga: "γα", Di: "δι", Ke: "κε",
  ZoHigh: "ζω′", NiHigh: "νη′", PaHigh: "πα′", VuHigh: "βου′",
  GaHigh: "γα′", DiHigh: "δι′", KeHigh: "κε′",
  Thi: "δι", Vou: "βου",
};

// Treapta (relativ la Pa=0) a unei note numite, cu octavă.
// Necunoscutul cade pe Pa doar ca rezervă de calcul; verificarea
// martiriilor îl sare explicit (isKnownNoteName), fără galben fals.
export function noteStep(name: string | undefined): number {
  const canonical = canonicalNoteName(name);
  return canonical !== undefined && canonical in NOTE_STEP
    ? (NOTE_STEP[canonical] ?? 0) : 0;
}

export function stepName(step: number): string {
  const exact = MARTYRIA_NOTES[step + 9];
  if (exact) return exact;
  // În afara domeniului Neanes (−9…11): doar etichetă de afișare.
  const names = ["Zo", "Ni", "Pa", "Vu", "Ga", "Di", "Ke"];
  const idx = ((step + 2) % 7 + 7) % 7;
  const octave = Math.floor((step + 2) / 7);
  const base = names[idx] ?? "Pa";
  return octave === 0 ? base
    : `${base}${octave > 0 ? "′".repeat(octave) : ",".repeat(-octave)}`;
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
  paletteGroup("Compuse — oligon", [
    "OligonPlusKentima", "OligonPlusKentimaBelow", "OligonPlusKentimaAbove",
    "OligonPlusHypsiliRight", "OligonPlusHypsiliLeft",
    "OligonPlusHypsiliPlusKentimaHorizontal",
    "OligonPlusHypsiliPlusKentimaVertical",
    "OligonPlusDoubleHypsili", "OligonPlusKentemataPlusDoubleHypsili",
    "OligonPlusKentimaPlusDoubleHypsiliRight", "OligonPlusKentimaPlusDoubleHypsiliLeft",
    "OligonPlusTripleHypsili", "OligonPlusKentemataPlusTripleHypsili",
    "OligonPlusKentimaPlusTripleHypsili",
    "OligonPlusIson", "OligonPlusApostrophos", "OligonPlusHyporoe",
    "OligonPlusElaphron", "OligonPlusElaphronPlusApostrophos", "OligonPlusHamili",
  ]),
  paletteGroup("Compuse — petasti ↑", [
    "PetastiWithIson", "PetastiPlusOligon", "PetastiPlusKentimaAbove",
    "PetastiPlusHypsiliRight", "PetastiPlusHypsiliLeft",
    "PetastiPlusHypsiliPlusKentimaHorizontal",
    "PetastiPlusHypsiliPlusKentimaVertical",
    "PetastiPlusDoubleHypsili", "PetastiPlusKentemataPlusDoubleHypsili",
    "PetastiPlusKentimaPlusDoubleHypsiliRight", "PetastiPlusKentimaPlusDoubleHypsiliLeft",
    "PetastiPlusTripleHypsili", "PetastiPlusKentemataPlusTripleHypsili",
    "PetastiPlusKentimaPlusTripleHypsili",
  ]),
  paletteGroup("Compuse — descendente", [
    "IsonPlusApostrophos", "ElaphronPlusApostrophos",
    "HamiliPlusApostrophos", "HamiliPlusElaphron", "HamiliPlusElaphronPlusApostrophos",
    "DoubleHamili", "DoubleHamiliPlusApostrophos", "DoubleHamiliPlusElaphron",
    "DoubleHamiliPlusElaphronPlusApostrophos", "TripleHamili",
  ]),
  paletteGroup("Compuse — petasti ↓", [
    "PetastiPlusApostrophos", "PetastiPlusHyporoe", "PetastiPlusElaphron",
    "PetastiPlusRunningElaphron", "PetastiPlusElaphronPlusApostrophos",
    "PetastiHamili", "PetastiPlusHamiliPlusApostrophos",
    "PetastiPlusHamiliPlusElaphron", "PetastiPlusHamiliPlusElaphronPlusApostrophos",
    "PetastiPlusDoubleHamili", "PetastiPlusDoubleHamiliPlusApostrophos",
  ]),
  paletteGroup("Compuse — kentemata", [
    "OligonPlusKentemata", "KentemataPlusOligon",
    "OligonPlusIsonPlusKentemata",
    "OligonKentimaMiddleKentimata",
    "OligonPlusKentemataPlusHypsiliRight",
    "OligonPlusKentemataPlusHypsiliLeft",
    "OligonPlusApostrophosPlusKentemata", "OligonPlusHyporoePlusKentemata",
    "OligonPlusElaphronPlusKentemata", "OligonPlusRunningElaphronPlusKentemata",
    "OligonPlusElaphronPlusApostrophosPlusKentemata", "OligonPlusHamiliPlusKentemata",
  ]),
  // Stavros și respirație: neume separate (ca în Neanes), cu căsuța lor;
  // închid fraza, fără silabă și fără interval.
  paletteGroup("Stavros / respirație (neume separate)", ["Cross", "Breath"]),
];

export type ModifierKind = "gorgon" | "time" | "vocal" | "fthora" | "accidental" | "flag";
export type ModifierItem = {
  kind: ModifierKind;
  value: string;
  label: string;
  glyph: string;
  rubric?: boolean;
};

// Semne ajutătoare: se aplică neumei selectate. Gorgonul stă deasupra
// (la oligonul fără sprijin dedesubt poate sta și sub — apasă din nou);
// klasma își alege partea după neuma de bază. Fthora comută sus → jos →
// scos, ifenul jos → sus → scos. Restul: apasă din nou ca să-l scoți.
export const MODIFIER_PALETTE: Array<{ category: string; items: ModifierItem[] }> = [
  {
    category: "Temporale — gorgon / argon",
    items: [
      { kind: "gorgon", value: "Gorgon", label: "gorgon deasupra (la oligon fără sprijin dedesubt poate sta și sub; apasă din nou)", glyph: MODIFIER_GLYPH.gorgon, rubric: true },
      { kind: "gorgon", value: "GorgonDottedLeft", label: "gorgon punct stânga", glyph: MODIFIER_GLYPH.gorgonDottedLeft, rubric: true },
      { kind: "gorgon", value: "GorgonDottedRight", label: "gorgon punct dreapta", glyph: MODIFIER_GLYPH.gorgonDottedRight, rubric: true },
      { kind: "gorgon", value: "Digorgon", label: "digorgon (deasupra)", glyph: MODIFIER_GLYPH.digorgon, rubric: true },
      { kind: "gorgon", value: "DigorgonDottedLeft1", label: "digorgon punct stânga 1", glyph: MODIFIER_GLYPH.digorgonDottedLeft1, rubric: true },
      { kind: "gorgon", value: "DigorgonDottedLeft2", label: "digorgon punct stânga 2", glyph: MODIFIER_GLYPH.digorgonDottedLeft2, rubric: true },
      { kind: "gorgon", value: "DigorgonDottedRight", label: "digorgon punct dreapta", glyph: MODIFIER_GLYPH.digorgonDottedRight, rubric: true },
      { kind: "gorgon", value: "Trigorgon", label: "trigorgon (deasupra)", glyph: MODIFIER_GLYPH.trigorgon, rubric: true },
      { kind: "gorgon", value: "TrigorgonDottedLeft1", label: "trigorgon punct stânga 1", glyph: MODIFIER_GLYPH.trigorgonDottedLeft1, rubric: true },
      { kind: "gorgon", value: "TrigorgonDottedLeft2", label: "trigorgon punct stânga 2", glyph: MODIFIER_GLYPH.trigorgonDottedLeft2, rubric: true },
      { kind: "gorgon", value: "TrigorgonDottedRight", label: "trigorgon punct dreapta", glyph: MODIFIER_GLYPH.trigorgonDottedRight, rubric: true },
      { kind: "gorgon", value: "Argon", label: "argon (oligon cu kentemata dedesubt)", glyph: MODIFIER_GLYPH.argon, rubric: true },
      { kind: "gorgon", value: "Hemiolion", label: "hemiolion (oligon cu kentemata dedesubt)", glyph: MODIFIER_GLYPH.hemiolion, rubric: true },
      { kind: "gorgon", value: "Diargon", label: "diargon (oligon cu kentemata dedesubt)", glyph: MODIFIER_GLYPH.diargon, rubric: true },
    ],
  },
  {
    category: "Temporale — timp (klasma, apli…)",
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
    category: "Auxiliare — expresie vocală",
    items: [
      { kind: "flag", value: "vareia", label: "vareia (înaintea neumei)", glyph: MODIFIER_GLYPH.vareia },
      { kind: "vocal", value: "Psifiston", label: "psifiston", glyph: MODIFIER_GLYPH.psifiston },
      { kind: "vocal", value: "PsifistonSlanted", label: "psifiston înclinat (Shift+V+K)", glyph: MODIFIER_GLYPH.psifistonSlanted },
      { kind: "vocal", value: "Antikenoma", label: "antikenoma (dedesubt)", glyph: MODIFIER_GLYPH.antikenoma },
      { kind: "vocal", value: "Omalon", label: "omalon (dedesubt)", glyph: MODIFIER_GLYPH.omalon },
      { kind: "vocal", value: "OmalonConnecting", label: "omalon legat (dedesubt)", glyph: MODIFIER_GLYPH.omalonConnecting },
      { kind: "vocal", value: "Heteron", label: "heteron (dedesubt, doar ison/oligon)", glyph: MODIFIER_GLYPH.heteron },
      { kind: "vocal", value: "HeteronConnecting", label: "heteron legat (dedesubt)", glyph: MODIFIER_GLYPH.heteronConnecting },
      { kind: "vocal", value: "HeteronConnectingLong", label: "heteron legat lung (Shift+V+M)", glyph: MODIFIER_GLYPH.heteronConnectingLong },
      { kind: "vocal", value: "Endofonon", label: "endofonon (dedesubt)", glyph: MODIFIER_GLYPH.endofonon },
      { kind: "vocal", value: "Yfen", label: "ifen (jos → sus → scos)", glyph: MODIFIER_GLYPH.yfenBelow },
      { kind: "flag", value: "stavros", label: "stavros + — neumă separată după aceasta (apasă din nou ca să-l scoți)", glyph: MODIFIER_GLYPH.stavros },
      { kind: "flag", value: "breath", label: "respirație — neumă separată după aceasta (apasă din nou ca s-o scoți)", glyph: MODIFIER_GLYPH.breath },
    ],
  },
  {
    category: "Auxiliare — fthore (sus → jos → scos)",
    items: [
      { kind: "fthora", value: "FthoraDiatonicNi_Top", label: "fthora diatonică Ni", glyph: cp("E190"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicPa_Top", label: "fthora diatonică Pa", glyph: cp("E191"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicVu_Top", label: "fthora diatonică Vu", glyph: cp("E192"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicGa_Top", label: "fthora diatonică Ga", glyph: cp("E193"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicDi_Top", label: "fthora diatonică Di", glyph: cp("E194"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicKe_Top", label: "fthora diatonică Ke", glyph: cp("E195"), rubric: true },
      { kind: "fthora", value: "FthoraDiatonicZo_Top", label: "fthora diatonică Zo", glyph: cp("E196"), rubric: true },
      { kind: "fthora", value: "FthoraHardChromaticPa_Top", label: "fthora cromatică tare Pa (glas 6 / plagal 2)", glyph: cp("E198"), rubric: true },
      { kind: "fthora", value: "FthoraHardChromaticDi_Top", label: "fthora cromatică tare Di (glas 6 / plagal 2)", glyph: cp("E199"), rubric: true },
      { kind: "fthora", value: "FthoraSoftChromaticDi_Top", label: "fthora cromatică moale Di (glas 2)", glyph: cp("E19A"), rubric: true },
      { kind: "fthora", value: "FthoraSoftChromaticKe_Top", label: "fthora cromatică moale Ke (glas 2)", glyph: cp("E19B"), rubric: true },
      { kind: "fthora", value: "FthoraEnharmonic_Top", label: "fthora enarmonică", glyph: cp("E19C"), rubric: true },
      { kind: "fthora", value: "ChroaZygos_Top", label: "hroa zigos", glyph: cp("E19D"), rubric: true },
      { kind: "fthora", value: "ChroaKliton_Top", label: "hroa kliton", glyph: cp("E19E"), rubric: true },
      { kind: "fthora", value: "ChroaSpathi_Top", label: "hroa spathi", glyph: cp("E19F"), rubric: true },
      { kind: "fthora", value: "YfesisGeniki_Top", label: "fthora generală yfesis (general flat)", glyph: cp("E204"), rubric: true },
      { kind: "fthora", value: "DiesisGeniki_Top", label: "fthora generală diesis (general sharp)", glyph: cp("E1F4"), rubric: true },
    ],
  },
  {
    category: "Auxiliare — diesis (stânga) / yfesis (dreapta)",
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
  { kind: "gorgon", value: "Gorgon_Top", label: "gorgon deasupra", glyph: MODIFIER_GLYPH.gorgon, rubric: true },
  { kind: "gorgon", value: "Gorgon_Bottom", label: "gorgon dedesubt (oligon fără sprijin dedesubt / kentemata)", glyph: MODIFIER_GLYPH.gorgonBelow, rubric: true },
  ...(MODIFIER_PALETTE[0]?.items ?? []).slice(1),
  // Variantele Secondary din Neanes: glifele lor distincte
  // (U+E100–E10A), identitate separată în fișier — alegibile din
  // Properties (în spate), fără butoane noi în paleta din față.
  ...[
    "GorgonSecondary", "GorgonDottedLeftSecondary",
    "GorgonDottedRightSecondary", "DigorgonSecondary",
    "DigorgonDottedLeft1Secondary", "DigorgonDottedLeft2Secondary",
    "DigorgonDottedRightSecondary", "TrigorgonSecondary",
    "TrigorgonDottedLeft1Secondary", "TrigorgonDottedLeft2Secondary",
    "TrigorgonDottedRightSecondary",
  ].map((value): ModifierItem => ({
    kind: "gorgon", value, label: gorgonLabel(value),
    glyph: gorgonGlyph(value), rubric: true,
  })),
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
// Fthora diatonică Ni înalt (E197 sus / E1C7 jos) e variantă
// distinctă de Ni (E190), scrisă în fișierele lui Stefan: intră în
// opțiuni cu glifa ei, nu prăbușită în Ni.
FTHORA_OPTIONS.push(
  {
    kind: "fthora", value: "FthoraDiatonicNiHigh_Top",
    label: "fthora diatonică Ni înalt deasupra",
    glyph: fthoraGlyph("FthoraDiatonicNiHigh_Top"), rubric: true,
  },
  {
    kind: "fthora", value: "FthoraDiatonicNiHigh_Bottom",
    label: "fthora diatonică Ni înalt dedesubt",
    glyph: fthoraGlyph("FthoraDiatonicNiHigh_Bottom"), rubric: true,
  },
);
export const ACCIDENTAL_OPTIONS = MODIFIER_PALETTE[4]?.items ?? [];
// Opțiunile semnelor pe componentele secundară/terțiară, doar pentru
// Properties (în spate): paleta din față nu primește butoane noi.
// Gorgonul secundar e deja în GORGON_OPTIONS (variantele Secondary);
// fthora/diesis-yfesis secundare și terțiare se generează din cele
// de deasupra, cu glifele lor distincte.
export const SECONDARY_GORGON_OPTIONS: ModifierItem[] =
  GORGON_OPTIONS.filter((o) => o.value.endsWith("Secondary"));
const fthoraSlotOptions = (suffix: "Secondary" | "Tertiary"): ModifierItem[] =>
  FTHORA_OPTIONS.filter((o) => o.value.endsWith("_Top")).map((o) => ({
    ...o,
    value: `${o.value}${suffix}`,
    label: `${o.label.replace(/ deasupra$/, "")} ${
      suffix === "Secondary" ? "secundară" : "terțiară"}`,
    glyph: fthoraGlyph(`${o.value}${suffix}`),
  }));
export const SECONDARY_FTHORA_OPTIONS = fthoraSlotOptions("Secondary");
export const TERTIARY_FTHORA_OPTIONS = fthoraSlotOptions("Tertiary");
const accidentalSlotOptions = (
  suffix: "Secondary" | "Tertiary",
): ModifierItem[] => ACCIDENTAL_OPTIONS.map((o) => ({
  ...o,
  value: `${o.value}${suffix}`,
  label: `${o.label} ${suffix === "Secondary" ? "secundar" : "terțiar"}`,
  glyph: accidentalGlyph(`${o.value}${suffix}`),
}));
export const SECONDARY_ACCIDENTAL_OPTIONS = accidentalSlotOptions("Secondary");
export const TERTIARY_ACCIDENTAL_OPTIONS = accidentalSlotOptions("Tertiary");

// ---- Setări de pagină (editare pagină, coloane, justify, paginație) ----
// Spațierea laterală dintre neume: standard sub 0 mm, strânsă ca în
// Neanes (cererea lui Stefan, 26 dec 2026; înlocuiește vechiul
// standard de 2 mm, care împrăștia neumele). Valoarea e spațiul
// dintre căsuțele elementelor: negativ înseamnă căsuțe ușor
// suprapuse — glifele au aer în avansul lor, deci nu se ating.
// Reglabilă din cursorul din Setări, uniform pe ecran, la tipărire
// și în .byzx (neumeDefaultSpacing, cu compensarea căsuței).
export const NEUME_GAP_STANDARD_MM = -0.75;
export const NEUME_GAP_MIN_MM = -2;
export const NEUME_GAP_MAX_MM = 4;
// Căsuța Kratima adaugă padding+chenar (~1,25 mm la mărimea uzuală)
// peste avansul glifei, pe care Neanes nu-l are: la import/export
// spațierea Neanes se convertește cu acest offset, ca așezarea
// vizuală să fie aceeași în ambele aplicații (fișierul Heruvic
// glas 2 are neumeDefaultSpacing 0,96 px = 0,25 mm → −1 mm aici).
export const NEANES_SPACING_OFFSET_MM = 1.25;
export function clampNeumeGapMm(value: number): number {
  return Math.min(NEUME_GAP_MAX_MM, Math.max(NEUME_GAP_MIN_MM, value));
}
export function formatGapMm(value: number): string {
  return value.toLocaleString("ro-RO", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).replace("-", "−");
}
export type PageSetup = {
  pageSize: "A4" | "A5" | "Letter";
  orientation: "portrait" | "landscape";
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  columns: number;
  columnGap: number;
  // Spațiul de la o neumă la alta, în mm pe pagină, între căsuțe:
  // standard −0,75 mm (sub 0, strâns ca în Neanes). Cu justify
  // pornit, spațiul crește egal pe rândurile complete, dar cu plafon,
  // ca rândul să nu se împrăștie.
  neumeGapMm: number;
  // Spațierea a fost aleasă explicit de Stefan din cursor: atunci se
  // păstrează ca atare, inclusiv pozitivă. Fără marcaj, vechile
  // valori ≥ 0 (standardul vechi de 2 mm impus peste tot) trec la
  // noul standard sub 0 mm.
  gapChosen?: boolean;
  // Căsuța proprie a fiecărui element, vizibilă discret doar în editor:
  // fiecare neumă compusă, martirie, bară sau text stă în celula ei, cu
  // părțile așezate înăuntru și spațierea laterală între căsuțe.
  // La tipărire/PDF căsuțele nu se văd niciodată (clean sheet).
  showElementBoxes: boolean;
  // Căsuțele au fost pornite explicit de Stefan după curățarea ca în
  // Neanes; vechiul implicit „pornit” nu mai acoperă partitura.
  boxesChosen?: boolean;
  justify: boolean;
  lineHeight: number;
  neumeSize: number;
  // Mărimea a fost aleasă explicit de Stefan (Mic/Mediu/Mare sau
  // cursorul din Setări): atunci și 30 pt (Mare) se păstrează ca atare.
  neumeSizeChosen?: boolean;
  lyricsSize: number;
  showPageNumbers: boolean;
  // Paginație „clean sheet”: pagină curată, fără elemente inutile —
  // fără antet/subsol/notă de sursă, doar titlul, martiria inițială,
  // rândurile curate și numărul de pagină discret, centrat jos.
  // Spațierea strânsă sub 0 mm între neume se păstrează.
  cleanSheet: boolean;
  headerText: string;
  footerText: string;
  // Marcaj că valorile sunt deja în mm/pt (import corect sau reparat):
  // fără el, valorile fracționare din documentele importate cu unitatea
  // greșită (px citiți ca pt) se readuc o singură dată la scara Neanes.
  unitsMm?: boolean;
  // Marcajul identității kentemata: 2 = q-urile sunt în sensul
  // Neanes (OligonPlusKentemata sus E083, KentemataPlusOligon jos
  // E082). Lipsa lui = document salvat cu sensul vechi, care se
  // convertește o singură dată la încărcare
  // (migrateLegacyQIdentity) și se salvează cu marcajul.
  qIdentityVersion?: number;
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
  neumeGapMm: NEUME_GAP_STANDARD_MM,
  showElementBoxes: false,
  // Justify real, implicit pornit: fiecare rând complet se întinde
  // uniform până la marginea dreaptă a coloanei (spațiul dintre căsuțe
  // crește egal peste neumeGapMm, cu plafon anti-împrăștiere);
  // ultimul rând scurt al frazei/paginii rămâne natural. Silabele
  // rămân centrate sub neumă.
  justify: true,
  lineHeight: 15,
  // Neume mai mici, ca în partiturile reale: mai multe pe rând, cu
  // spațierea strânsă sub 0 mm. Reglaj simplu Mic / Mediu / Mare în
  // toolbar (NEUME_SIZE_PRESETS); cursorul fin rămâne în Setări.
  neumeSize: 24,
  lyricsSize: 12,
  showPageNumbers: true,
  cleanSheet: false,
  headerText: "",
  footerText: "",
  qIdentityVersion: Q_IDENTITY_VERSION,
};

// Mărimile simple ale neumelor (pt), pentru reglajul Mic / Mediu / Mare
// din toolbar și din Setări. Mediu e mărimea implicită, mai mică decât
// vechea prestabilită (30 pt), ca în partiturile reale.
export const NEUME_SIZE_PRESETS = [
  { id: "foarte-mic", label: "Foarte mic", size: 14 },
  { id: "mic", label: "Mic", size: 18 },
  { id: "mediu", label: "Mediu", size: 24 },
  { id: "mare", label: "Mare", size: 30 },
] as const;
// Limitele mărimii neumelor (pt): de la 12 pt, pentru partituri dense
// ca cele tipărite, până la 48 pt.
export const NEUME_SIZE_MIN = 12;
export const NEUME_SIZE_MAX = 48;

export const PAGE_SIZE_MM: Record<PageSetup["pageSize"], [number, number]> = {
  A4: [210, 297],
  A5: [148, 210],
  Letter: [216, 279],
};

export function pageDimensionsMm(setup: PageSetup): { width: number; height: number } {
  const [w, h] = PAGE_SIZE_MM[setup.pageSize];
  return setup.orientation === "landscape" ? { width: h, height: w } : { width: w, height: h };
}

// Spațiul dintre neume ca procent din lățimea coloanei, ca să măsoare
// exact milimetri pe pagină la orice mărime de ecran/print. Poate fi
// negativ (standardul sub 0 mm): randarea îl aplică ca margine
// negativă a căsuței, fiindcă gap-ul CSS nu acceptă valori negative.
export function neumeGapPercent(setup: PageSetup, gapMm?: number): number {
  const dims = pageDimensionsMm(setup);
  const contentMm = dims.width - setup.marginLeft - setup.marginRight;
  const columnMm = (contentMm - (setup.columns - 1) * setup.columnGap) / setup.columns;
  const gap = clampNeumeGapMm(gapMm ?? setup.neumeGapMm);
  return columnMm > 0 ? (gap / columnMm) * 100 : 0;
}

// Câte căsuțe încap pe un rând, din geometria paginii Neanes: lățimea
// utilă a coloanei (format − margini − spațiul dintre coloane) împărțită
// la lățimea unei căsuțe + spațierea strânsă sub 0 mm. Căsuța randată are
// min-width 1,3em (vezi .note-cell), iar glifa cu silaba o lărgește în
// medie spre ~1,5em (măsurat pe pagina randată); em-ul pe pagină vine din formula de randare
// (--neume-size = neumeSize × 1,15 / 7,6 cqw, pagina de referință
// 760 px). Estimarea veche nu se potrivea cu randarea: rândul se rupea
// vizual în două, iar justify împrăștia restul pe lățimea paginii.
// Avansurile reale ale glifelor din fontul Neanes încorporat (em),
// măsurate din tabelul hmtx al Neanes.otf. Paginația împachetează
// rândurile după lățimea reală a fiecărei neume, ca Neanes (glue pe
// lățimi), nu după un număr fix de căsuțe: isonul/oligonul au avans
// ~1,52em, apostroful 0,70em, respirația 0,21em — un număr fix rupe
// rândurile pe dinăuntru și împrăștie restul justify.
export const GLYPH_ADVANCE_EM: Record<string, number> = {
  Ison: 1.524, Oligon: 1.515, OligonPlusKentima: 1.794, OligonPlusKentimaBelow: 1.515,
  OligonPlusKentimaAbove: 1.515, OligonPlusHypsiliRight: 1.515, OligonPlusHypsiliLeft: 1.515,
  OligonPlusHypsiliPlusKentimaHorizontal: 1.515,
  OligonPlusHypsiliPlusKentimaVertical: 1.515, OligonPlusDoubleHypsili: 1.515, OligonPlusKentemataPlusDoubleHypsili: 1.596, OligonPlusKentimaPlusDoubleHypsiliRight: 1.577,
  OligonPlusKentimaPlusDoubleHypsiliLeft: 1.517, OligonPlusTripleHypsili: 1.58, OligonPlusKentemataPlusTripleHypsili: 1.58, OligonPlusKentimaPlusTripleHypsili: 1.58,
  OligonPlusIson: 1.515, OligonPlusApostrophos: 1.515, OligonPlusHyporoe: 1.515, OligonPlusElaphron: 1.519,
  OligonPlusElaphronPlusApostrophos: 1.515, OligonPlusHamili: 1.515, IsonPlusApostrophos: 1.277, Apostrophos: 0.703,
  DoubleApostrophos: 1.177, Hyporoe: 0.4, Elaphron: 1.243, RunningElaphron: 1.752,
  ElaphronPlusApostrophos: 1.243, Hamili: 1.113, HamiliPlusApostrophos: 1.113, HamiliPlusElaphron: 1.24,
  HamiliPlusElaphronPlusApostrophos: 1.243, DoubleHamili: 1.107, DoubleHamiliPlusApostrophos: 1.107, DoubleHamiliPlusElaphron: 1.174,
  DoubleHamiliPlusElaphronPlusApostrophos: 1.174, TripleHamili: 1.006, PetastiWithIson: 1.318, Petasti: 1.243,
  PetastiPlusOligon: 1.367, PetastiPlusKentimaAbove: 1.236, PetastiPlusHypsiliRight: 1.236, PetastiPlusHypsiliLeft: 1.236,
  PetastiPlusHypsiliPlusKentimaHorizontal: 1.234,
  PetastiPlusHypsiliPlusKentimaVertical: 1.236, PetastiPlusDoubleHypsili: 1.232, PetastiPlusKentemataPlusDoubleHypsili: 1.439,
  PetastiPlusKentimaPlusDoubleHypsiliRight: 1.313, PetastiPlusKentimaPlusDoubleHypsiliLeft: 1.236, PetastiPlusTripleHypsili: 1.36, PetastiPlusKentemataPlusTripleHypsili: 1.439,
  PetastiPlusKentimaPlusTripleHypsili: 1.439, PetastiPlusApostrophos: 1.236, PetastiPlusHyporoe: 1.164, PetastiPlusElaphron: 1.242,
  PetastiPlusRunningElaphron: 1.514, PetastiPlusElaphronPlusApostrophos: 1.243, PetastiHamili: 1.236, PetastiPlusHamiliPlusApostrophos: 1.236,
  PetastiPlusHamiliPlusElaphron: 1.236, PetastiPlusHamiliPlusElaphronPlusApostrophos: 1.236, PetastiPlusDoubleHamili: 1.236, PetastiPlusDoubleHamiliPlusApostrophos: 1.236,
  Kentima: 0.279, Kentemata: 0.738, OligonPlusKentemata: 1.465,
  KentemataPlusOligon: 1.515, OligonPlusKentemataBelow: 1.515,
  OligonPlusIsonPlusKentemata: 1.964, OligonKentimaMiddleKentimata: 1.744,
  OligonPlusKentemataPlusHypsiliRight: 1.532,
  OligonPlusKentemataPlusHypsiliLeft: 1.515,
  OligonPlusApostrophosPlusKentemata: 1.627, OligonPlusHyporoePlusKentemata: 1.627, OligonPlusElaphronPlusKentemata: 2.077, OligonPlusRunningElaphronPlusKentemata: 2.201,
  OligonPlusElaphronPlusApostrophosPlusKentemata: 2.077, OligonPlusHamiliPlusKentemata: 1.995, Cross: 0.457, Breath: 0.214,
  PetastiPlusIson: 1.318, PetastiPlusHamili: 1.236, PetastiPlusKentima: 1.236,
  OligonPlusKentimaPlusHypsiliRight: 1.515,
  OligonPlusKentimaPlusHypsiliMiddle: 1.515,
  PetastiPlusKentimaPlusHypsiliRight: 1.234,
  PetastiPlusKentimaPlusHypsiliMiddle: 1.236,
  OligonPlusKentimaPlusKentemata: 1.744,
  OligonPlusHypsiliRightPlusKentemata: 1.532,
  OligonPlusHypsiliLeftPlusKentemata: 1.515,
  ApostrophosPlusSyndesmos: 1.177,
  Leimma1: 0.61, Leimma2: 0.781, Leimma3: 0.976, Leimma4: 1.166,
  VareiaDotted: 0.781, VareiaDotted2: 0.976, VareiaDotted3: 1.166,
  VareiaDotted4: 1.399,
};

// Lățimea căsuței unui element, în em de neumă: avansul glifei +
// rezerva de cerneală a părților ancorate + silaba de sub neumă.
// Randarea primește aceeași lățime explicită (vezi ScoreCell).
export function elementWidthEm(el: ScoreElement): number {
  if (el.type === "note") {
    const advance = GLYPH_ADVANCE_EM[el.q ?? ""] ?? 1.3;
    if (isRestNeume(el)) return Math.max(advance + 0.12, 0.5);
    // Lățimea celulei = avansul glifei + rezerva de cerneală a
    // părților (vareia stânga, fthora lată, yfesis dreapta…) + o
    // respirație mică. Aceeași lățime în paginație, justify și
    // randare (celula primește lățimea explicită), ca rândul să nu
    // se suprapună sau să se împrăștie din estimări diferite.
    // Spațierea standard −0,75 mm compensează marginile interne ale
    // glifelor: golul real dintre cerneluri rămâne ~1,15 mm
    // (mediana măsurată în fișierele Neanes ale lui Stefan, niciodată
    // negativ acolo).
    const place = signPlacement(el);
    const syllable = (el.lyrics ?? "").length * 0.3
      + (el.hyphen && el.lyrics ? 0.12 : 0);
    const measureText = el.measureNumber
      && !measureNumberGlyph(el.measureNumber)
      ? measureNumberText(el.measureNumber).length * 0.22 + 0.3 : 0;
    return Math.max(
      advance + place.leftReserveEm + place.rightReserveEm + 0.14,
      0.82, syllable, measureText,
    );
  }
  if (el.type === "martyria") {
    const rootGlyph = el.rootSign
      ? MARTYRIA_ROOT_GLYPH[normalizeRootSignName(el.rootSign) ?? "Alpha"]
      : MARTYRIA_GLYPH[canonicalNoteName(el.note) ?? "Pa"]?.root;
    const place = martyriaPlacement(el.note, rootGlyph, el.fthora, el.tempo);
    // Neuma atașată martiriei aliniate la dreapta stă în aceeași
    // căsuță, în stânga martiriei: lățimea ei reală intră în rând.
    // La fel tempo lateral din fișier (tempoLeft/tempoRight, glife
    // cu avans real); tempo deasupra are avans 0 și nu lărgește
    // căsuța decât cu rezerva plafonată din martyriaPlacement.
    const sideTempo = [el.tempoLeft, el.tempoRight]
      .reduce((sum, value) => {
        const canonical = canonicalTempo(value);
        return sum + (canonical
          ? (TEMPO_ADVANCE_EM[canonical] ?? 0.74) + 0.06 : 0);
      }, 0);
    const attached = (el.martyriaNeume
      ? (GLYPH_ADVANCE_EM[el.martyriaNeume] ?? 1.3) + 0.1 : 0)
      + sideTempo;
    const rawLabel = isKnownNoteName(el.note)
      ? 0 : (el.note ?? "").length * 0.24 + 0.3;
    return Math.max(
      attached + place.advanceEm + place.leftReserveEm
        + place.rightReserveEm + 0.08,
      rawLabel,
    );
  }
  if (el.type === "barline") return 0.44;
  if (el.type === "symbol") return 0.74;
  if (el.type === "dropcap") return 1.05;
  if (el.type === "pagebreak") return 0.9;
  return 1.05;
}

// Lățimea utilă a rândului și spațiul dintre căsuțe, în em de neumă,
// din setările paginii fișierului (format, margini, coloane, mărimea
// neumelor, spațierea strânsă sub 0 mm). emMm = câți mm măsoară 1 em
// de neumă pe pagină, pentru conversiile rândului (justify/shrink).
export function lineWidthEm(setup: PageSetup): {
  lineEm: number; gapEm: number; emMm: number;
} {
  const dims = pageDimensionsMm(setup);
  const contentMm = (dims.width - setup.marginLeft - setup.marginRight
    - (setup.columns - 1) * setup.columnGap) / setup.columns;
  const emMm = setup.neumeSize * 1.15 / 760 * dims.width;
  return {
    lineEm: (contentMm / emMm) * 0.99,
    gapEm: clampNeumeGapMm(setup.neumeGapMm) / emMm,
    emMm,
  };
}

export function lineCapacityCells(setup: PageSetup): number {
  const dims = pageDimensionsMm(setup);
  const contentMm = (dims.width - setup.marginLeft - setup.marginRight
    - (setup.columns - 1) * setup.columnGap) / setup.columns;
  const emMm = setup.neumeSize * 1.15 / 760 * dims.width;
  const cellMm = emMm * 1.5;
  const gapMm = clampNeumeGapMm(setup.neumeGapMm);
  return Math.max(4, Math.floor((contentMm + gapMm) / (cellMm + gapMm)));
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
  // Repararea documentelor importate înainte de corecția de unități:
  // Neanes scrie setările de pagină în pixeli la 96 dpi (Unit.fromInch =
  // inch × 96), dar importul vechi le citea ca puncte (72 dpi), deci
  // marginile, înălțimea rândului și mărimea neumelor au ieșit cu 4/3
  // mai mari — neume împrăștiate, pagini în plus. Valorile din Setări
  // sunt întregi (pas 1); cele fracționare vin din conversia greșită și
  // se readuc la scara Neanes (× 72/96). Mărimea neumelor întreagă se
  // repară doar dacă documentul e din importul vechi și Stefan n-a
  // ales-o explicit din reglajul Mic/Mediu/Mare.
  const repairUnits = raw.unitsMm !== true;
  const fractional = (value: unknown) => repairUnits && typeof value === "number"
    && Number.isFinite(value) && Math.abs(value - Math.round(value)) > 0.02;
  const pxDocument = fractional(raw.marginTop) || fractional(raw.marginBottom)
    || fractional(raw.marginLeft) || fractional(raw.marginRight)
    || fractional(raw.lineHeight);
  const repaired = (value: unknown, force = false) =>
    typeof value === "number" && (force || fractional(value))
      ? value * 72 / 96 : value;
  return {
    pageSize: raw.pageSize === "A5" || raw.pageSize === "Letter" ? raw.pageSize : "A4",
    orientation: raw.orientation === "landscape" ? "landscape" : "portrait",
    marginTop: clampNum(repaired(raw.marginTop), 5, 60, d.marginTop),
    marginBottom: clampNum(repaired(raw.marginBottom), 5, 60, d.marginBottom),
    marginLeft: clampNum(repaired(raw.marginLeft), 5, 60, d.marginLeft),
    marginRight: clampNum(repaired(raw.marginRight), 5, 60, d.marginRight),
    columns: Math.round(clampNum(raw.columns, 1, 3, d.columns)),
    columnGap: clampNum(repaired(raw.columnGap), 2, 30, d.columnGap),
    // Regula lui Stefan (26 dec 2026): spațiere strânsă sub 0 mm.
    // Documentele vechi, fără alegere explicită, au valoarea impusă
    // de vechiul standard (2 mm) sau spațierea din fișier ≥ 0: trec
    // la noul standard. Alegerea explicită din cursor se păstrează.
    neumeGapMm: raw.gapChosen === true
      ? clampNum(raw.neumeGapMm, NEUME_GAP_MIN_MM, NEUME_GAP_MAX_MM,
        d.neumeGapMm)
      : typeof raw.neumeGapMm === "number" && raw.neumeGapMm < 0
        ? clampNeumeGapMm(raw.neumeGapMm)
        : d.neumeGapMm,
    gapChosen: raw.gapChosen === true,
    // Randare curată ca în Neanes: căsuțele vechi, pornite implicit,
    // se sting; rămân doar dacă Stefan le pornește explicit din Setări.
    showElementBoxes: raw.boxesChosen === true
      && typeof raw.showElementBoxes === "boolean"
      ? raw.showElementBoxes : false,
    boxesChosen: raw.boxesChosen === true,
    justify: typeof raw.justify === "boolean" ? raw.justify : d.justify,
    lineHeight: clampNum(repaired(raw.lineHeight), 8, 30, d.lineHeight),
    // Vechea prestabilită (30 pt) trece la noua mărime, mai mică
    // (24 pt, Mediu): partiturile deschise arată din prima ca cele
    // reale, mai multe neume pe rând. „Mare” din toolbar readuce 30.
    // Mărimea din fișierul Neanes (px citiți ca pt, ex. 29,33 pentru
    // 22 pt) se repară la scara din fișier, nu la prestabilită.
    neumeSize: raw.neumeSize === 30 && raw.neumeSizeChosen !== true && !pxDocument
      ? d.neumeSize
      : clampNum(
        repaired(raw.neumeSize, pxDocument && raw.neumeSizeChosen !== true),
        NEUME_SIZE_MIN, NEUME_SIZE_MAX, d.neumeSize),
    neumeSizeChosen: raw.neumeSizeChosen === true,
    lyricsSize: clampNum(repaired(raw.lyricsSize), 8, 24, d.lyricsSize),
    showPageNumbers: typeof raw.showPageNumbers === "boolean" ? raw.showPageNumbers : d.showPageNumbers,
    cleanSheet: typeof raw.cleanSheet === "boolean" ? raw.cleanSheet : d.cleanSheet,
    headerText: typeof raw.headerText === "string" ? raw.headerText.slice(0, 160) : "",
    footerText: typeof raw.footerText === "string" ? raw.footerText.slice(0, 160) : "",
    unitsMm: true,
    qIdentityVersion: typeof raw.qIdentityVersion === "number"
      ? raw.qIdentityVersion : undefined,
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
  let notesSinceMartyria = 0;
  elements.forEach((el, index) => {
    if (el.type === "note") {
      step += INTERVAL[el.q ?? ""] ?? 0;
      if (el.lyrics) phraseLyrics += el.lyrics;
      if (!isRestNeume(el)) notesSinceMartyria += 1;
    } else if (el.type === "martyria" && el.note) {
      const written = canonicalNoteName(el.note) ?? el.note;
      if (!isKnownNoteName(written)) {
        // Valoare brută necunoscută: păstrată, dar neverificabilă —
        // fără sugestie galbenă falsă și fără resetarea socotelii.
        phraseLyrics = "";
        notesSinceMartyria = 0;
        return;
      }
      const writtenStep = noteStep(written);
      // Martirie de început (după titlu/cheie, fără neume de la ultima
      // martirie): arată de unde se pornește, nu confirmă o frază —
      // nu se verifică împotriva frazei dinainte.
      if (notesSinceMartyria > 0) {
        // Octava contează: Ni înalt ≠ Ni. Martiria scrisă cu octavă
        // (High/Low) trebuie să cadă exact pe treapta calculată;
        // martiria de bază din transcrierile vechi, fără octavă
        // scrisă, se compară pe clasă, ca să nu apară galben fals
        // pe martiriile corecte ale lui Stefan.
        const ok = step === writtenStep
          || (!/(High|Low)$/.test(written)
            && ((step - writtenStep) % 7 + 7) % 7 === 0);
        checks.push({
          elementIndex: index,
          written,
          computed: stepName(step),
          ok,
          phraseLyrics: phraseLyrics.slice(-42),
        });
      }
      step = writtenStep;
      if (el.martyriaNeume) step += INTERVAL[el.martyriaNeume] ?? 0;
      phraseLyrics = "";
      notesSinceMartyria = 0;
    } else if (el.type === "modekey") {
      if (isKnownNoteName(el.note)) step = noteStep(el.note);
      phraseLyrics = "";
      notesSinceMartyria = 0;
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

// Numărul de glas (1-8) al unei variante din selector, pentru câmpul
// `mode` din .byzx (plagalii: 5=pl.1, 6=pl.2, 7=varys, 8=pl.4).
const VARIANT_MODE_NUMBER: Record<string, number> = {
  "glas1-argos": 1, "glas1-gorgon": 1, "glas2-soft": 2, "glas3-nana": 3,
  "glas4-legetos": 4, "glas4-agia": 4, "glas4-pa": 4,
  "plagal1": 5, "plagal1-mixt": 5, "plagal2-nenano": 6, "plagal2-mixt": 6,
  "varys-enarmonic": 7, "varys-diatonic": 7, "plagal4": 8,
};
export function modeNumberOfVariant(variant: string): number {
  return VARIANT_MODE_NUMBER[variant] ?? 1;
}

// Șabloanele martiriei inițiale din Neanes (src/models/ModeKeys.ts),
// primul al fiecărui glas, pentru exportul .byzx.
export const MODE_KEY_TEMPLATES: Record<number, {
  templateId: number; martyriaSign: string; note: string;
}> = {
  1: { templateId: 100, martyriaSign: "AlphaWithDeltaHat", note: "Pa" },
  2: { templateId: 200, martyriaSign: "SoftChromatic2", note: "Thi" },
  3: { templateId: 300, martyriaSign: "Nana", note: "Ga" },
  4: { templateId: 400, martyriaSign: "DeltaWithDeltaHat", note: "Thi" },
  5: { templateId: 500, martyriaSign: "Alpha", note: "Pa" },
  6: { templateId: 600, martyriaSign: "SoftChromatic6", note: "Pa" },
  7: { templateId: 700, martyriaSign: "VarysZo", note: "Ga" },
  8: { templateId: 800, martyriaSign: "Delta", note: "Ni" },
};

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
  // Stavrosul/respirația călătoresc ca neume separate (Cross/Breath),
  // ca în Neanes; rădăcinile martiriilor cu numele Neanes.
  const normalized = normalizeElements(elements);
  normalized.forEach((el) => {
    // Capetele manuale de rând/pagină se scriu ca în Neanes: lineBreak
    // pe elementul după care rândul se închide, pageBreak pe ultimul
    // element al paginii. Fără ele, Neanes își calculează singur
    // rândurile din setările de pagină (justify, ultimul rând natural).
    if (el.type === "pagebreak") {
      const last = staffElements[staffElements.length - 1];
      if (last) {
        last.pageBreak = true;
        last.lineBreak = true;
      } else {
        pendingPageBreak = true;
      }
      return;
    }
    const base: Record<string, unknown> = {};
    if (el.manualBreak) base.lineBreak = true;
    // Reglajul fin vertical (sus/jos) călătorește în .byzx ca extensie
    // Kratima: Neanes ignoră câmpul necunoscut, Kratima îl recitește la
    // import, deci așezarea învățată nu se pierde la dus-întors.
    const cleanedOffsets = cleanOffsets(el.offsets);
    if (cleanedOffsets) base.kratimaOffsets = cleanedOffsets;
    if (pendingPageBreak) {
      base.pageBreakBefore = true;
      pendingPageBreak = false;
    }
    if (el.type === "note") {
      base.elementType = "Note";
      // Doar enum-ul Neanes exact; numele inventate vechi (inclusiv
      // varianta below) se traduc pe aceeași glifă, fără kratimaQ.
      base.quantitativeNeume = neanesQName(el.q);
      if (el.lyrics) base.lyrics = el.lyrics;
      if (el.melisma) base.isMelisma = true;
      if (el.hyphen) base.isHyphen = true;
      // Acceptarea silabei, câmpul Neanes: se scrie doar suprascrierea
      // (Yes/MelismaOnly/No); Default lipsește, ca în Neanes.
      if (el.acceptsLyrics) base.acceptsLyrics = el.acceptsLyrics;
      // Numărul de măsură, câmpurile Neanes exacte pe Note.
      if (el.measureNumber) base.measureNumber = el.measureNumber;
      if (el.measureNumberOffsetX !== undefined) {
        base.measureNumberOffsetX = el.measureNumberOffsetX;
      }
      if (el.measureNumberOffsetY !== undefined) {
        base.measureNumberOffsetY = el.measureNumberOffsetY;
      }
      if (el.ison) base.ison = `Ison.${noteToByzx(el.ison)}`;
      if (el.gorgon) base.gorgonNeume = GORGON_TO_BYZX[el.gorgon] ?? el.gorgon;
      if (el.time) base.timeNeume = TIME_TO_BYZX[el.time] ?? el.time;
      if (el.fthora) base.fthora = fthoraToByzx(el.fthora);
      if (el.vocal) {
        // Ifenul e „tie” în Neanes, nu expresie vocală.
        if (el.vocal === "Yfen_Top" || el.vocal === "Yfen_Bottom") {
          base.tie = VOCAL_TO_BYZX[el.vocal];
        } else {
          base.vocalExpressionNeume = VOCAL_TO_BYZX[el.vocal] ?? el.vocal;
        }
      }
      if (el.accidental) base.accidental = accidentalToByzx(el.accidental);
      // Semnele pe componentele secundară/terțiară, câmpurile Neanes
      // exacte: dus-întorsul nu pierde niciun semn și nu-l
      // aplatizează în forma principală.
      if (el.secondaryGorgon) {
        base.secondaryGorgonNeume =
          GORGON_TO_BYZX[el.secondaryGorgon] ?? el.secondaryGorgon;
      }
      if (el.secondaryFthora) {
        base.secondaryFthora = fthoraToByzx(el.secondaryFthora);
      }
      if (el.tertiaryFthora) {
        base.tertiaryFthora = fthoraToByzx(el.tertiaryFthora);
      }
      if (el.secondaryAccidental) {
        base.secondaryAccidental = accidentalToByzx(el.secondaryAccidental);
      }
      if (el.tertiaryAccidental) {
        base.tertiaryAccidental = accidentalToByzx(el.tertiaryAccidental);
      }
      if (el.secondaryChromaticFthoraNote) {
        base.secondaryChromaticFthoraNote =
          noteToByzx(el.secondaryChromaticFthoraNote);
      }
      if (el.tertiaryChromaticFthoraNote) {
        base.tertiaryChromaticFthoraNote =
          noteToByzx(el.tertiaryChromaticFthoraNote);
      }
      if (el.secondaryFthoraCarry) {
        base.secondaryFthoraCarry = fthoraToByzx(el.secondaryFthoraCarry);
      }
      if (el.tertiaryFthoraCarry) {
        base.tertiaryFthoraCarry = fthoraToByzx(el.tertiaryFthoraCarry);
      }
      const slotOffsets: Array<[string, number | undefined]> = [
        ["secondaryGorgonNeumeOffsetX", el.secondaryGorgonOffsetX],
        ["secondaryGorgonNeumeOffsetY", el.secondaryGorgonOffsetY],
        ["secondaryFthoraOffsetX", el.secondaryFthoraOffsetX],
        ["secondaryFthoraOffsetY", el.secondaryFthoraOffsetY],
        ["tertiaryFthoraOffsetX", el.tertiaryFthoraOffsetX],
        ["tertiaryFthoraOffsetY", el.tertiaryFthoraOffsetY],
        ["secondaryAccidentalOffsetX", el.secondaryAccidentalOffsetX],
        ["secondaryAccidentalOffsetY", el.secondaryAccidentalOffsetY],
        ["tertiaryAccidentalOffsetX", el.tertiaryAccidentalOffsetX],
        ["tertiaryAccidentalOffsetY", el.tertiaryAccidentalOffsetY],
      ];
      for (const [key, value] of slotOffsets) {
        if (value !== undefined) base[key] = value;
      }
      if (el.vareia) base.vareia = true;
    } else if (el.type === "martyria") {
      base.elementType = "Martyria";
      // Nota cu octavă, în numele Neanes (NiHigh, VouLow, ThiHigh);
      // valoarea brută necunoscută călătorește ca atare.
      base.note = noteToByzx(el.note);
      // RootSign.Zo se scrie „Varys” în Neanes, ZoLow „VarysLow”.
      const root = normalizeRootSignName(el.rootSign) ?? "Alpha";
      base.rootSign = root === "Zo" ? "Varys"
        : root === "ZoLow" ? "VarysLow" : root;
      base.scale = el.scale ?? "Diatonic";
      if (el.alignRight) base.alignRight = true;
      // auto se scrie explicit și false: în Neanes implicitul e
      // true, iar martiria scrisă de mână nu trebuie recalculată
      // peste nota lui Stefan la deschiderea în Neanes.
      if (typeof el.auto === "boolean") base.auto = el.auto;
      if (el.martyriaNeume) base.quantitativeNeume = neanesQName(el.martyriaNeume);
      // Tempo deasupra/lateral al martiriei, câmpurile Neanes
      // actuale cu valorile enumului TempoSign (forma veche
      // „agogiGorgiAbove” a fost canonizată la import).
      if (el.tempo) base.tempo = canonicalTempo(el.tempo);
      if (el.tempoLeft) base.tempoLeft = canonicalTempo(el.tempoLeft);
      if (el.tempoRight) base.tempoRight = canonicalTempo(el.tempoRight);
      // Fthora scrisă pe martirie (modulația) călătorește înapoi în
      // Neanes, cum a venit din fișier.
      if (el.fthora) base.fthora = fthoraToByzx(el.fthora);
    } else if (el.type === "dropcap") {
      base.elementType = "DropCap";
      base.content = el.content ?? "";
      base.fontSize = 42;
    } else if (el.type === "modekey") {
      base.elementType = "ModeKey";
      const modeNumber = el.variant ? modeNumberOfVariant(el.variant) : 1;
      // Șablonul martiriei inițiale din Neanes (ModeKeys.ts), primul
      // al fiecărui glas: 100/200/300/400/500/600/700/800.
      const template = MODE_KEY_TEMPLATES[modeNumber] ?? MODE_KEY_TEMPLATES[1]!;
      // Șablonul din fișierul sursă se păstrează când e al aceluiași
      // glas (ex. 303 la Heruvicul glas 3, 200 la glas 2).
      base.templateId = el.templateId
        && Math.floor(el.templateId / 100) === modeNumber
        ? el.templateId : template.templateId;
      base.alignment = "center";
      base.mode = modeNumber;
      base.scale = el.scale ?? "Diatonic";
      base.scaleNote = noteToByzx(el.note);
      const modeRoot = normalizeRootSignName(el.rootSign) ?? "Alpha";
      base.rootSign = modeRoot === "Zo" ? "Varys"
        : modeRoot === "ZoLow" ? "VarysLow" : modeRoot;
      base.martyria = `ModeSign.${el.martyriaSign ?? template.martyriaSign}`;
      base.note = `ModeSign.${noteToByzx(el.note)}`;
      if (el.fthora) {
        const bottom = /_Bottom$/.test(el.fthora);
        const fthoraName = fthoraToByzx(el.fthora);
        if (bottom) base.fthoraBelowNote = fthoraName;
        else base.fthoraAboveNote = fthoraName;
      }
      base.content = el.content ?? "";
      if (el.variant) base.kratimaModeVariant = el.variant;
    } else if (el.type === "barline") {
      base.elementType = "Barline";
      // Valoarea internă exactă (shortTheseos, variantele Above și
      // necunoscutele păstrate brut); doar lipsa ei devine „single".
      base.barlineType = el.content?.trim() ? el.content : "single";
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
  });
  const dims = pageDimensionsMm(pageSetup);
  // Neanes scrie setările de pagină în pixeli la 96 dpi (Unit.fromInch
  // = inch × 96, Unit.fromPt = pt × 96/72): dimensiune, margini,
  // înălțime de rând și mărimi de font sunt toate px în fișier.
  const mmToPx = 96 / 25.4;
  const ptToPx = 96 / 72;
  return JSON.stringify({
    version: "1.1",
    appVersion: "0.5.61",
    documentProperties: { title, author },
    pageSetup: {
      pageSize: pageSetup.pageSize,
      landscape: pageSetup.orientation === "landscape",
      pageWidth: Math.round(dims.width * mmToPx * 10) / 10,
      pageHeight: Math.round(dims.height * mmToPx * 10) / 10,
      topMargin: Math.round(pageSetup.marginTop * mmToPx * 10) / 10,
      bottomMargin: Math.round(pageSetup.marginBottom * mmToPx * 10) / 10,
      leftMargin: Math.round(pageSetup.marginLeft * mmToPx * 10) / 10,
      rightMargin: Math.round(pageSetup.marginRight * mmToPx * 10) / 10,
      columns: pageSetup.columns,
      columnGap: Math.round(pageSetup.columnGap * mmToPx * 10) / 10,
      justify: pageSetup.justify,
      lineHeight: Math.round(pageSetup.lineHeight * mmToPx * 10) / 10,
      neumeDefaultFontFamily: "Neanes",
      neumeDefaultFontSize: Math.round(pageSetup.neumeSize * ptToPx * 100) / 100,
      // Spațierea Neanes = spațiul dintre căsuțe + compensarea
      // căsuței Kratima, ca așezarea să arate la fel în Neanes
      // (standardul −0,75 mm → 0,5 mm = 1,9 px, aproape de 0,96 px
      // din fișierele lui Stefan, nu 7,6 px cât dădea vechiul 2 mm).
      neumeDefaultSpacing: Math.round(
        (clampNeumeGapMm(pageSetup.neumeGapMm)
          + NEANES_SPACING_OFFSET_MM) * mmToPx * 10) / 10,
      kratimaNeumeGapMm: clampNeumeGapMm(pageSetup.neumeGapMm),
      kratimaGapChosen: pageSetup.gapChosen === true,
      lyricsDefaultFontSize: Math.round(pageSetup.lyricsSize * ptToPx * 100) / 100,
      showPageNumbers: pageSetup.showPageNumbers,
      kratimaCleanSheet: pageSetup.cleanSheet,
      kratimaElementBoxes: pageSetup.showElementBoxes,
      headerText: pageSetup.headerText,
      footerText: pageSetup.footerText,
      martyriaDefaultColor: "#ED0000", isonDefaultColor: "#ED0000",
      gorgonDefaultColor: "#ED0000", fthoraDefaultColor: "#ED0000",
    },
    staff: { elements: staffElements.map((el, i) => ({ ...el, id: i + 1 })) },
  }, null, 2);
}


// .byztex (exportul de layout Neanes 0.5.x, schemaVersion 3):
// sections[].lines[].elements[] cu nume camelCase. Se transformă în
// forma staff a .byzx, ca restul parserului să rămână același.
function byztexToStaff(data: Record<string, unknown>): {
  title: string; author: string; elements: Array<Record<string, unknown>>;
} {
  const Q: Record<string, string> = {
    ison: "Ison", oligon: "Oligon", petasti: "Petasti",
    apostrofos: "Apostrophos", yporroi: "Hyporoe", chamili: "Hamili",
    kentimata: "Kentemata", kentima: "Kentima",
    oligonKentimaBelow: "OligonPlusKentimaBelow",
    oligonKentimaAbove: "OligonPlusKentimaAbove",
    oligonKentimataBelow: "KentemataPlusOligon",
    oligonKentimataAbove: "OligonPlusKentemata",
    oligonApostrofosKentimata: "OligonPlusApostrophosPlusKentemata",
    oligonIsonKentimata: "OligonPlusIsonPlusKentemata",
    petastiOligon: "PetastiPlusOligon",
    oligonYporroiKentimata: "OligonPlusHyporoePlusKentemata",
    elafron: "Elaphron", elafronApostrofos: "ElaphronPlusApostrophos",
    oligonKentimaMiddleKentimata: "OligonKentimaMiddleKentimata",
    oligonKentimaMiddle: "OligonPlusKentima",
    oligonYpsiliRight: "OligonPlusHypsiliRight",
    oligonYpsiliRightKentimata: "OligonPlusKentemataPlusHypsiliRight",
    oligonYpsiliLeftKentimata: "OligonPlusKentemataPlusHypsiliLeft",
    oligonKentimaYpsiliRight: "OligonPlusHypsiliPlusKentimaHorizontal",
    oligonKentimaYpsiliMiddle: "OligonPlusHypsiliPlusKentimaVertical",
    petastiKentimaYpsiliRight: "PetastiPlusHypsiliPlusKentimaHorizontal",
    petastiKentimaYpsiliMiddle: "PetastiPlusHypsiliPlusKentimaVertical",
    petastiKentima: "PetastiPlusKentima",
    petastiApostrofos: "PetastiPlusApostrophos",
    oligonRunningElafronKentimata: "OligonPlusElaphronPlusKentemata",
  };
  const pascal = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
  // Octava se păstrează: martyriaNoteNiHigh → NiHigh, VouLow rămâne
  // VouLow (canonizarea de mai jos îl face VuLow). Valoarea brută
  // necunoscută trece ca atare, editabilă în Properties.
  const noteName = (v: unknown) => String(v ?? "Pa").trim().slice(0, 40)
    .replace(/^martyriaNote/, "").replace(/^mode/, "");
  // Rădăcina .byztex: martyriaAlphaBelow → Alpha; varianta Above e
  // rădăcina notei joase → AlphaLow (VarysAbove → VarysLow).
  const rootName = (v: unknown) => {
    const rawRoot = String(v ?? "Alpha").replace(/^martyria/, "");
    if (/Above$/.test(rawRoot)) {
      return `${rawRoot.replace(/Above$/, "")}Low`;
    }
    return rawRoot.replace(/Below$/, "");
  };
  const out: Array<Record<string, unknown>> = [];
  let title = "";
  let author = "";
  const sections = Array.isArray(data.sections) ? data.sections : [];
  // Lista plată, pentru bara de după element (measureBarRight):
  // când elementul următor poartă aceeași bară la stânga
  // (measureBarLeft), e aceeași bară scrisă de două ori de Neanes
  // (adesea cu measureBarRightIsTransferred) și intră o singură
  // dată; altfel bara din dreapta e o bară reală și nu se pierde.
  const flatRaw: Array<Record<string, unknown>> = [];
  for (const section of sections as Array<Record<string, unknown>>) {
    const lines = Array.isArray(section.lines) ? section.lines : [];
    for (const line of lines as Array<Record<string, unknown>>) {
      const els = Array.isArray(line.elements) ? line.elements : [];
      for (const raw of els as Array<Record<string, unknown>>) {
        flatRaw.push(raw);
      }
    }
  }
  let rawIndex = 0;
  const pushBar = (value: unknown) => {
    out.push({
      elementType: "Barline",
      barlineType: canonicalBarlineType(value),
    });
  };
  const pushRightBar = (
    raw: Record<string, unknown>,
    nextRaw: Record<string, unknown> | undefined,
  ) => {
    const right = String(raw.measureBarRight ?? "");
    if (!right) return;
    if (String(nextRaw?.measureBarLeft ?? "") === right) return;
    pushBar(right);
  };
  for (const section of sections as Array<Record<string, unknown>>) {
    const lines = Array.isArray(section.lines) ? section.lines : [];
    for (const line of lines as Array<Record<string, unknown>>) {
      const els = Array.isArray(line.elements) ? line.elements : [];
      for (const raw of els as Array<Record<string, unknown>>) {
        const nextRaw = flatRaw[rawIndex + 1];
        rawIndex += 1;
        const type = String(raw.type ?? "");
        if (type === "textbox") {
          const content = String(raw.content ?? "").trim();
          if (!title && content) { title = content.split("\n")[0] ?? content; continue; }
          if (!author && content) {
            author = content.split("\n").filter(Boolean).join(" · ");
            continue;
          }
          if (content) out.push({ elementType: "TextBox", content });
        } else if (type === "modekey") {
          out.push({
            elementType: "ModeKey",
            scaleNote: noteName(raw.scaleNote ?? raw.note),
            rootSign: raw.rootSign !== undefined
              ? rootName(raw.rootSign) : undefined,
            scale: typeof raw.scale === "string" ? raw.scale : undefined,
            content: "",
          });
        } else if (type === "tempo") {
          out.push({ elementType: "Symbol", symbol: String(raw.neume ?? "") });
        } else if (type === "dropcap") {
          out.push({ elementType: "DropCap", content: String(raw.content ?? "") });
        } else if (type === "martyria") {
          // Bara dinaintea martiriei (measureBarLeft, adesea varianta
          // scurtă deasupra) nu se mai pierde la import.
          if (String(raw.measureBarLeft ?? "")) {
            pushBar(raw.measureBarLeft);
          }
          out.push({
            elementType: "Martyria", note: noteName(raw.note),
            rootSign: rootName(raw.rootSign),
            scale: typeof raw.scale === "string" ? raw.scale : undefined,
            alignRight: raw.alignRight === true ? true : undefined,
            auto: typeof raw.auto === "boolean" ? raw.auto : undefined,
            quantitativeNeume: typeof raw.quantitativeNeume === "string"
              ? pascal(raw.quantitativeNeume) : undefined,
            // Tempo deasupra/lateral, forma veche cu numele glifei
            // („agogiGorgiAbove”) sau enumul nou — canonizarea din
            // parseByzx le aduce la TempoSign.
            tempo: typeof raw.tempo === "string" ? raw.tempo : undefined,
            tempoLeft: typeof raw.tempoLeft === "string"
              ? raw.tempoLeft : undefined,
            tempoRight: typeof raw.tempoRight === "string"
              ? raw.tempoRight : undefined,
            fthora: typeof raw.fthora === "string"
              ? `${pascal(raw.fthora.replace(/Above$|Below$/, ""))}_${/Below$/.test(raw.fthora) ? "Bottom" : "Top"}`
              : undefined,
          });
          pushRightBar(raw, nextRaw);
        } else if (type === "note") {
          // Bara dinaintea neumei, fidel: scurtă rămâne scurtă,
          // deasupra rămâne deasupra (canonicalBarlineType).
          if (String(raw.measureBarLeft ?? "")) {
            pushBar(raw.measureBarLeft);
          }
          const el: Record<string, unknown> = {
            elementType: "Note",
            quantitativeNeume: Q[String(raw.quantitativeNeume ?? "ison")]
              ?? pascal(String(raw.quantitativeNeume ?? "ison")),
          };
          const lyrics = typeof raw.lyrics === "string" ? raw.lyrics : "";
          if (lyrics) el.lyrics = lyrics;
          else el.isMelisma = true;
          const accepts = cleanAcceptsLyrics(raw.acceptsLyrics);
          if (accepts) el.acceptsLyrics = accepts;
          const measure = cleanMeasureNumber(raw.measureNumber);
          if (measure) el.measureNumber = measure;
          // Numele de glifă camelCase din .byztex → numele exacte
          // Neanes, inclusiv punctatele și Secondary; argonul vechi
          // diargon/triargon e Hemiolion/Diargon. Punctul stânga la
          // digorgon/trigorgon se numește în glifă Below (varianta 1)
          // / Above ori simplu (varianta 2), ca în maparea SBMuFL
          // Neanes (digorgonDottedLeftBelowSecondary =
          // DigorgonDottedLeft1Secondary, digorgonDottedLeftSecondary
          // = DigorgonDottedLeft2Secondary). Necunoscutul trece
          // PascalCase, neprăbușit în varianta simplă.
          const GORGON_BYZTEX: Record<string, string> = {
            gorgon: "Gorgon_Top", gorgonAbove: "Gorgon_Top",
            gorgonBelow: "Gorgon_Bottom",
            gorgonDottedLeft: "GorgonDottedLeft",
            gorgonDottedRight: "GorgonDottedRight",
            digorgon: "Digorgon",
            digorgonDottedLeft1: "DigorgonDottedLeft1",
            digorgonDottedLeftBelow: "DigorgonDottedLeft1",
            digorgonDottedLeft2: "DigorgonDottedLeft2",
            digorgonDottedLeftAbove: "DigorgonDottedLeft2",
            digorgonDottedRight: "DigorgonDottedRight",
            trigorgon: "Trigorgon",
            trigorgonDottedLeft1: "TrigorgonDottedLeft1",
            trigorgonDottedLeftBelow: "TrigorgonDottedLeft1",
            trigorgonDottedLeft2: "TrigorgonDottedLeft2",
            trigorgonDottedLeftAbove: "TrigorgonDottedLeft2",
            trigorgonDottedRight: "TrigorgonDottedRight",
            gorgonSecondary: "GorgonSecondary",
            gorgonDottedLeftSecondary: "GorgonDottedLeftSecondary",
            gorgonDottedRightSecondary: "GorgonDottedRightSecondary",
            digorgonSecondary: "DigorgonSecondary",
            digorgonDottedLeft1Secondary: "DigorgonDottedLeft1Secondary",
            digorgonDottedLeftBelowSecondary: "DigorgonDottedLeft1Secondary",
            digorgonDottedLeft2Secondary: "DigorgonDottedLeft2Secondary",
            digorgonDottedLeftSecondary: "DigorgonDottedLeft2Secondary",
            digorgonDottedRightSecondary: "DigorgonDottedRightSecondary",
            trigorgonSecondary: "TrigorgonSecondary",
            trigorgonDottedLeft1Secondary: "TrigorgonDottedLeft1Secondary",
            trigorgonDottedLeftBelowSecondary:
              "TrigorgonDottedLeft1Secondary",
            trigorgonDottedLeft2Secondary: "TrigorgonDottedLeft2Secondary",
            trigorgonDottedLeftSecondary: "TrigorgonDottedLeft2Secondary",
            trigorgonDottedRightSecondary: "TrigorgonDottedRightSecondary",
            argon: "Argon", hemiolion: "Hemiolion",
            diargon: "Hemiolion", triargon: "Diargon",
          };
          const gorgon = String(raw.gorgon ?? "");
          if (gorgon) {
            el.gorgonNeume = GORGON_BYZTEX[gorgon] ?? pascal(gorgon);
          }
          const time = String(raw.time ?? "");
          if (time) {
            el.timeNeume = /^klasmaBelow/.test(time) ? "Klasma_Bottom"
              : /^klasma/.test(time) ? "Klasma_Top" : pascal(time);
          }
          const fthora = String(raw.fthora ?? "");
          if (fthora) {
            const bottom = /Below$/.test(fthora);
            el.fthora = `${pascal(fthora.replace(/Above$|Below$/, ""))}_${bottom ? "Bottom" : "Top"}`;
          }
          if (typeof raw.accidental === "string") {
            el.accidental = pascal(raw.accidental);
          }
          // Semnele pe componentele secundară/terțiară din .byztex:
          // câmpurile exportului de layout Neanes sunt
          // gorgonSecondary / fthoraSecondary / fthoraTertiary /
          // accidentalSecondary / accidentalTertiary (numele glifei,
          // camelCase), cu deplasările gorgonSecondaryOffset etc.
          // (măsurat pe fișierele lui Stefan: gorgonSecondary ×26 și
          // fthoraSecondary ×1 în cele două .byztex, pierdute tăcut
          // cât timp importul căuta secondaryGorgon/secondaryFthora;
          // forma aceea veche rămâne acceptată ca alias). Trec în
          // câmpurile Neanes ale staff-ului, ca parseByzx să le
          // păstreze verbatim, nu să le piardă sau să le aplatizeze.
          const secondaryGorgon = String(
            raw.gorgonSecondary ?? raw.secondaryGorgon ?? "");
          if (secondaryGorgon) {
            el.secondaryGorgonNeume = GORGON_BYZTEX[secondaryGorgon]
              ?? pascal(secondaryGorgon);
          }
          for (const [slot, byztexField] of [
            ["secondaryFthora", "fthoraSecondary"],
            ["tertiaryFthora", "fthoraTertiary"],
          ] as const) {
            const slotFthora = String(
              raw[byztexField] ?? raw[slot] ?? "");
            if (slotFthora) {
              const suffix = slot === "secondaryFthora"
                ? "Secondary" : "Tertiary";
              const bare = slotFthora
                .replace(new RegExp(`${suffix}$`), "")
                .replace(/Above$|Below$/, "");
              el[slot] = `${pascal(bare)}_Top${suffix}`;
            }
          }
          for (const [slot, byztexField] of [
            ["secondaryAccidental", "accidentalSecondary"],
            ["tertiaryAccidental", "accidentalTertiary"],
          ] as const) {
            const value = raw[byztexField] ?? raw[slot];
            if (typeof value === "string" && value) {
              el[slot] = pascal(value);
            }
          }
          // Deplasările manuale ale semnelor secundare/terțiare
          // călătoresc cu semnul (em, ca în .byzx).
          for (const [byztexField, xField, yField] of [
            ["gorgonSecondaryOffset",
              "secondaryGorgonNeumeOffsetX", "secondaryGorgonNeumeOffsetY"],
            ["fthoraSecondaryOffset",
              "secondaryFthoraOffsetX", "secondaryFthoraOffsetY"],
            ["fthoraTertiaryOffset",
              "tertiaryFthoraOffsetX", "tertiaryFthoraOffsetY"],
            ["accidentalSecondaryOffset",
              "secondaryAccidentalOffsetX", "secondaryAccidentalOffsetY"],
            ["accidentalTertiaryOffset",
              "tertiaryAccidentalOffsetX", "tertiaryAccidentalOffsetY"],
          ] as const) {
            const offset = raw[byztexField];
            if (offset && typeof offset === "object") {
              const { x, y } = offset as { x?: unknown; y?: unknown };
              if (typeof x === "number") el[xField] = x;
              if (typeof y === "number") el[yField] = y;
            }
          }
          if (typeof raw.ison === "string") {
            el.ison = raw.ison.replace(/^isonIndicator/, "");
          }
          if (typeof raw.vocalExpression === "string") {
            // Brut, nu PascalCase: „psifiston.salt01” și
            // „heteronConnecting.salt01” trebuie să ajungă întregi
            // la canonicalVocal, care le mapează la variantele cu
            // Shift (PsifistonSlanted/HeteronConnectingLong).
            el.vocalExpressionNeume = raw.vocalExpression;
          }
          if (raw.vareia) el.vareia = true;
          if (raw.koronis && !el.vocalExpressionNeume) {
            el.vocalExpressionNeume = "Koronis";
          }
          out.push(el);
          pushRightBar(raw, nextRaw);
        }
      }
      const last = out[out.length - 1];
      if (last && line.paragraphEnd) last.lineBreak = true;
    }
  }
  return { title: title || "Document Neanes", author, elements: out };
}

export function parseByzx(text: string): {
  title: string; author: string; elements: ScoreElement[]; pageSetup: PageSetup;
} {
  const data = JSON.parse(text) as {
    documentProperties?: { title?: string; author?: string };
    pageSetup?: Record<string, unknown>;
    staff?: { elements?: Array<Record<string, unknown>> };
  };
  // Neanes scrie setările de pagină în pixeli la 96 dpi (sursa Neanes,
  // utils/Unit.ts: fromInch = inch × 96, fromPt = pt × 96/72), nu în
  // puncte: marginea de 96 e 1 inch = 25,4 mm, lineHeight 72,96 e
  // 19,3 mm, neumeDefaultFontSize 29,33 e 22 pt. Citite ca puncte,
  // toate ieșeau cu 4/3 mai mari și neumele se împrăștiau pe pagină.
  const pxToMm = 25.4 / 96;
  const pxToPt = 72 / 96;
  const ps = data.pageSetup ?? {};
  const num = (value: unknown) => (typeof value === "number" ? value : undefined);
  const byztex = Array.isArray((data as Record<string, unknown>).sections)
    ? byztexToStaff(data as Record<string, unknown>) : null;
  // .byztex nu poartă format/margini: se folosesc prestabilitele Neanes
  // (Letter, margini 1 inch), iar fontSizes.neume e în pt și
  // lineHeight în px, ca în exportul de layout Neanes.
  const fontSizes = (ps.fontSizes && typeof ps.fontSizes === "object"
    ? ps.fontSizes : {}) as Record<string, unknown>;
  const pageWidthPx = num(ps.pageWidth);
  const pageSizeFromWidth = pageWidthPx === undefined ? undefined
    : Math.abs(pageWidthPx - 816) < 4 || Math.abs(pageWidthPx - 1056) < 4
      ? "Letter"
      : Math.abs(pageWidthPx - 559) < 4 || Math.abs(pageWidthPx - 794) < 4
        ? "A5" : "A4";
  const pageSetup = parsePageSetup(JSON.stringify({
    pageSize: typeof ps.pageSize === "string" ? ps.pageSize
      : pageSizeFromWidth ?? (byztex ? "Letter" : undefined),
    orientation: typeof ps.orientation === "string" ? ps.orientation
      : ps.landscape === true ? "landscape" : undefined,
    marginTop: num(ps.topMargin) !== undefined ? (num(ps.topMargin) ?? 0) * pxToMm
      : byztex ? 25.4 : undefined,
    marginBottom: num(ps.bottomMargin) !== undefined ? (num(ps.bottomMargin) ?? 0) * pxToMm
      : byztex ? 25.4 : undefined,
    marginLeft: num(ps.leftMargin) !== undefined ? (num(ps.leftMargin) ?? 0) * pxToMm
      : byztex ? 25.4 : undefined,
    marginRight: num(ps.rightMargin) !== undefined ? (num(ps.rightMargin) ?? 0) * pxToMm
      : byztex ? 25.4 : undefined,
    columns: num(ps.columns),
    columnGap: num(ps.columnGap) !== undefined ? (num(ps.columnGap) ?? 0) * pxToMm : undefined,
    justify: typeof ps.justify === "boolean" ? ps.justify : undefined,
    lineHeight: num(ps.lineHeight) !== undefined ? (num(ps.lineHeight) ?? 0) * pxToMm : undefined,
    neumeSize: num(ps.neumeDefaultFontSize) !== undefined
      ? (num(ps.neumeDefaultFontSize) ?? 0) * pxToPt
      : num(fontSizes.neume),
    neumeSizeChosen: true,
    // Spațierea din fișier (0 sau 0,96 px la Stefan) devine spațiu
    // între căsuțe sub 0 mm, cu compensarea căsuței Kratima.
    neumeGapMm: num(ps.kratimaNeumeGapMm) !== undefined
      ? num(ps.kratimaNeumeGapMm)
      : num(ps.neumeDefaultSpacing) !== undefined
        ? (num(ps.neumeDefaultSpacing) ?? 0) * pxToMm
          - NEANES_SPACING_OFFSET_MM
        : undefined,
    gapChosen: typeof ps.kratimaGapChosen === "boolean"
      ? ps.kratimaGapChosen
      : num(ps.neumeDefaultSpacing) !== undefined ? true : undefined,
    lyricsSize: num(ps.lyricsDefaultFontSize) !== undefined
      ? (num(ps.lyricsDefaultFontSize) ?? 0) * pxToPt : undefined,
    showPageNumbers: typeof ps.showPageNumbers === "boolean" ? ps.showPageNumbers : undefined,
    cleanSheet: typeof ps.kratimaCleanSheet === "boolean" ? ps.kratimaCleanSheet : undefined,
    showElementBoxes: typeof ps.kratimaElementBoxes === "boolean" ? ps.kratimaElementBoxes : undefined,
    headerText: typeof ps.headerText === "string" ? ps.headerText : undefined,
    footerText: typeof ps.footerText === "string" ? ps.footerText : undefined,
    unitsMm: true,
  }));
  // Importul din Neanes are deja identitatea corectă: marcajul
  // oprește migrarea documentelor vechi să-l întoarcă a doua oară.
  pageSetup.qIdentityVersion = Q_IDENTITY_VERSION;
  const raw = byztex ? byztex.elements : (data.staff?.elements ?? []);
  const elements: ScoreElement[] = [];
  raw.forEach((e, i) => {
    const type = String(e.elementType ?? "");
    if (e.pageBreakBefore && elements.length > 0) {
      elements.push({ id: `imp-pb-${i}`, type: "pagebreak" });
    }
    const el: ScoreElement = { id: `imp-${i}`, type: "note" };
    if (e.lineBreak) {
      el.lineBreak = true;
      el.manualBreak = true;
    }
    if (e.kratimaOffsets && typeof e.kratimaOffsets === "object") {
      el.offsets = cleanOffsets(
        e.kratimaOffsets as ScoreElement["offsets"]);
    }
    if (type === "Note") {
      el.type = "note";
      // Numele cantitative din Neanes actual → numele din catalogul nostru.
      const Q_FROM_BYZX: Record<string, string> = {
        // Numele inventate vechi din documente/exporturi Kratima
        // vechi → enum-ul Neanes, pe aceeași glifă.
        ...LEGACY_Q_TO_NEANES,
        OligonKentimataDoubleYpsili: "OligonPlusKentemataPlusDoubleHypsili",
        OligonKentimaDoubleYpsiliRight: "OligonPlusKentimaPlusDoubleHypsiliRight",
        OligonKentimaDoubleYpsiliLeft: "OligonPlusKentimaPlusDoubleHypsiliLeft",
        OligonTripleYpsili: "OligonPlusTripleHypsili",
        OligonKentimataTripleYpsili: "OligonPlusKentemataPlusTripleHypsili",
        OligonKentimaTripleYpsili: "OligonPlusKentimaPlusTripleHypsili",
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
      };
      const rawQ = String(e.quantitativeNeume ?? "Ison");
      // Exportul vechi scria varianta below ca OligonPlusKentemata
      // + kratimaQ separat: kratimaQ spune forma desenată (jos) și
      // câștigă, tradus la KentemataPlusOligon.
      el.q = typeof e.kratimaQ === "string" && e.kratimaQ
        ? neanesQName(e.kratimaQ) : Q_FROM_BYZX[rawQ] ?? rawQ;
      if (typeof e.lyrics === "string" && e.lyrics) el.lyrics = e.lyrics;
      if (typeof e.ison === "string") {
        el.ison = canonicalNoteName(e.ison.replace(/^Ison\./, ""));
      }
      if (typeof e.gorgonNeume === "string") el.gorgon = canonicalGorgon(e.gorgonNeume);
      if (typeof e.timeNeume === "string") el.time = canonicalTime(e.timeNeume);
      if (typeof e.fthora === "string") el.fthora = canonicalFthora(e.fthora);
      if (typeof e.vocalExpressionNeume === "string") {
        if (e.vocalExpressionNeume === "Cross_Top") el.stavros = true;
        else el.vocal = canonicalVocal(e.vocalExpressionNeume);
      } else if (typeof e.vocalExpression === "string") {
        // Forma veche: „psifiston.salt01” (1 apariție în fișierele
        // lui Stefan) → PsifistonSlanted, nu psifiston obișnuit.
        el.vocal = canonicalVocal(e.vocalExpression);
      }
      if (typeof e.tie === "string") el.vocal = canonicalVocal(e.tie);
      if (typeof e.accidental === "string") el.accidental = canonicalAccidental(e.accidental);
      // Semnele pe componentele secundară/terțiară ale compusei
      // (secondaryGorgonNeume ×29 și secondaryFthora ×1 în
      // documentele lui Stefan, pierdute tăcut la import înainte):
      // se păstrează verbatim, cu nota cromatică, carry-ul și
      // deplasările lor, chiar dacă paleta nu le scrie încă.
      if (typeof e.secondaryGorgonNeume === "string") {
        el.secondaryGorgon = canonicalGorgon(e.secondaryGorgonNeume);
      }
      if (typeof e.secondaryFthora === "string") {
        el.secondaryFthora = canonicalFthora(e.secondaryFthora);
      }
      if (typeof e.tertiaryFthora === "string") {
        el.tertiaryFthora = canonicalFthora(e.tertiaryFthora);
      }
      if (typeof e.secondaryAccidental === "string") {
        el.secondaryAccidental = canonicalAccidental(e.secondaryAccidental);
      }
      if (typeof e.tertiaryAccidental === "string") {
        el.tertiaryAccidental = canonicalAccidental(e.tertiaryAccidental);
      }
      if (typeof e.secondaryChromaticFthoraNote === "string") {
        el.secondaryChromaticFthoraNote =
          canonicalNoteName(e.secondaryChromaticFthoraNote);
      }
      if (typeof e.tertiaryChromaticFthoraNote === "string") {
        el.tertiaryChromaticFthoraNote =
          canonicalNoteName(e.tertiaryChromaticFthoraNote);
      }
      if (typeof e.secondaryFthoraCarry === "string") {
        el.secondaryFthoraCarry = canonicalFthora(e.secondaryFthoraCarry);
      }
      if (typeof e.tertiaryFthoraCarry === "string") {
        el.tertiaryFthoraCarry = canonicalFthora(e.tertiaryFthoraCarry);
      }
      el.secondaryGorgonOffsetX = cleanMeasureOffset(e.secondaryGorgonNeumeOffsetX);
      el.secondaryGorgonOffsetY = cleanMeasureOffset(e.secondaryGorgonNeumeOffsetY);
      el.secondaryFthoraOffsetX = cleanMeasureOffset(e.secondaryFthoraOffsetX);
      el.secondaryFthoraOffsetY = cleanMeasureOffset(e.secondaryFthoraOffsetY);
      el.tertiaryFthoraOffsetX = cleanMeasureOffset(e.tertiaryFthoraOffsetX);
      el.tertiaryFthoraOffsetY = cleanMeasureOffset(e.tertiaryFthoraOffsetY);
      el.secondaryAccidentalOffsetX = cleanMeasureOffset(e.secondaryAccidentalOffsetX);
      el.secondaryAccidentalOffsetY = cleanMeasureOffset(e.secondaryAccidentalOffsetY);
      el.tertiaryAccidentalOffsetX = cleanMeasureOffset(e.tertiaryAccidentalOffsetX);
      el.tertiaryAccidentalOffsetY = cleanMeasureOffset(e.tertiaryAccidentalOffsetY);
      if (e.vareia) el.vareia = true;
      if (e.stavros) el.stavros = true;
      if (e.breath) el.breath = true;
      if (e.isMelisma) el.melisma = true;
      if (e.isHyphen) el.hyphen = true;
      // Suprascrierea acceptării silabei din fișier (Yes/MelismaOnly/
      // No); Default sau lipsa ei = comportamentul implicit.
      el.acceptsLyrics = cleanAcceptsLyrics(e.acceptsLyrics);
      // Numărul de măsură din fișier (Two…Twelve sau brut necunoscut,
      // păstrat ca să nu se piardă), cu deplasările lui Neanes.
      el.measureNumber = cleanMeasureNumber(e.measureNumber);
      el.measureNumberOffsetX = cleanMeasureOffset(e.measureNumberOffsetX);
      el.measureNumberOffsetY = cleanMeasureOffset(e.measureNumberOffsetY);
    } else if (type === "Martyria") {
      el.type = "martyria";
      // Octava din fișier se păstrează (NiHigh, VouLow → VuLow);
      // valoarea brută necunoscută rămâne, editabilă în Properties.
      el.note = canonicalNoteName(String(e.note ?? "Pa"));
      el.rootSign = normalizeRootSignName(String(e.rootSign ?? "Alpha"));
      if (typeof e.scale === "string") el.scale = e.scale;
      if (e.alignRight === true) el.alignRight = true;
      if (typeof e.auto === "boolean") el.auto = e.auto;
      if (typeof e.quantitativeNeume === "string"
        && e.quantitativeNeume.trim()) {
        el.martyriaNeume = neanesQName(
          e.quantitativeNeume.trim().slice(0, 60));
      }
      // Fthora martiriei (modulația) nu se mai pierde la import:
      // la Heruvicul glas 2 sunt 5 (tare Pa ×2, moale Di, diatonică
      // Pa ×2) și ele spun unde se schimbă genul.
      if (typeof e.fthora === "string") el.fthora = canonicalFthora(e.fthora);
      // Tempo deasupra martiriei nu se mai pierde la import: în
      // cele 7 fișiere Neanes ale lui Stefan sunt 9 martirii cu
      // câmp tempo în forma veche („agogiGorgiAbove” ×3,
      // „agogiGorgoteriAbove” ×4, „agogiMesiAbove”,
      // „agogiMetriaAbove”), mapate la enumul Neanes actual;
      // tempoLeft/tempoRight se păstrează cum au venit.
      el.tempo = canonicalTempo(
        typeof e.tempo === "string" ? e.tempo : undefined);
      el.tempoLeft = canonicalTempo(
        typeof e.tempoLeft === "string" ? e.tempoLeft : undefined);
      el.tempoRight = canonicalTempo(
        typeof e.tempoRight === "string" ? e.tempoRight : undefined);
    } else if (type === "DropCap") {
      el.type = "dropcap";
      el.content = String(e.content ?? "");
    } else if (type === "ModeKey") {
      el.type = "modekey";
      el.note = canonicalNoteName(String(e.scaleNote ?? "Pa"));
      if (typeof e.rootSign === "string") {
        el.rootSign = normalizeRootSignName(e.rootSign);
      }
      if (typeof e.scale === "string") el.scale = e.scale;
      if (typeof e.kratimaModeVariant === "string") el.variant = e.kratimaModeVariant;
      // Glasul din conținut: șablonul, semnul de glas și fthora de
      // deasupra notei, cum sunt scrise în fișier (Heruvic glas 2:
      // templateId 200, SoftChromatic2, SoftChromaticThi_Top).
      if (typeof e.templateId === "number") el.templateId = e.templateId;
      if (typeof e.martyria === "string") {
        el.martyriaSign = e.martyria.replace(/^ModeSign\./, "");
      }
      const modeFthora = typeof e.fthoraAboveNote === "string"
        ? e.fthoraAboveNote
        : typeof e.fthoraBelowNote === "string" ? e.fthoraBelowNote
        : typeof e.fthora === "string" ? e.fthora : undefined;
      if (modeFthora) el.fthora = canonicalFthora(modeFthora);
      el.content = typeof e.content === "string" && e.content
        ? e.content
        : `Ἦχος — ${NOTE_GREEK[el.note ?? "Pa"] ?? el.note}`;
    } else if (type === "Barline") {
      el.type = "barline";
      // Dus-întors identic pentru valorile interne; formele .byztex /
      // enum Neanes se canonizează, necunoscutul trece brut.
      el.content = canonicalBarlineType(e.barlineType ?? "single");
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
  const titleText = (byztex?.title ?? data.documentProperties?.title ?? "").toLowerCase();
  const authorText = (byztex?.author ?? data.documentProperties?.author ?? "").toLowerCase();
  const deduped = elements.filter((el, i) => {
    if (el.type !== "text" || i > 3) return true;
    const content = (el.content ?? "").toLowerCase();
    const words = content.split(/[^\p{L}]+/u).filter((w) => w.length > 3);
    const inTitle = words.some((w) => titleText.includes(w));
    const inAuthor = words.some((w) => authorText.includes(w));
    return !(inTitle || inAuthor);
  });
  return {
    title: byztex?.title ?? data.documentProperties?.title ?? "Document importat",
    author: byztex?.author ?? data.documentProperties?.author ?? "",
    // Stavrosul/respirația din fișier (atașate sau Cross_Top) devin
    // neume separate, ca în Neanes.
    elements: normalizeElements(deduped),
    pageSetup,
  };
}

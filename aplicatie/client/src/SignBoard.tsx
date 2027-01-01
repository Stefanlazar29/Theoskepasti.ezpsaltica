// Planșa Diez: fiecare semn în parte se antrenează manual.
// Forma se selectează direct cu mouse-ul (sau degetul), se evidențiază
// și se rânduiește liber pe planșă prin tragere; părțile compuse se
// selectează la fel și se trag pe ancora lor. Fără butoane de
// direcție nicăieri în planșă. Compunerea aleasă se salvează ca
// presetare, se aplică întregii partituri dintr-o apăsare și devine
// exemplu de antrenare + lecție în memoria activă. Alături, modelul
// structural prestabilit „Diez”: 10 reguli presetate cu surse citate
// și căutabile, scor de îngrijire % și corecții galbene aplicate
// doar cu confirmarea lui Stefan.
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, Check, Copy, Loader2, Plus, Search, ShieldCheck,
  Trash2, Undo2, X,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import {
  ACCIDENTAL_OPTIONS, BARLINE_GLYPH, FTHORA_OPTIONS, GLYPH, GORGON_OPTIONS,
  SECONDARY_ACCIDENTAL_OPTIONS, SECONDARY_FTHORA_OPTIONS,
  SECONDARY_GORGON_OPTIONS, TERTIARY_ACCIDENTAL_OPTIONS,
  TERTIARY_FTHORA_OPTIONS,
  ISON_GLYPH, MARTYRIA_GLYPH, MARTYRIA_NOTES, MODIFIER_GLYPH,
  NEUME_GAP_MAX_MM, NEUME_GAP_MIN_MM, NOTE_GREEK, OFFSET_TARGETS,
  PALETTE, SYMBOL_GLYPH, TEMPO_ABOVE_OPTIONS, TEMPO_SIDE_OPTIONS,
  TIME_OPTIONS, VOCAL_OPTIONS, accidentalGlyph, barlineLabel,
  clampNeumeGapMm,
  clampOffset, formatGapMm, fthoraGlyph, gorgonGlyph, gorgonLabel,
  isArgonGorgon, martyriaPlacement, modekeyFthoraForVariant,
  modifierBlockReason, neumeName, noteLabelRo, offsetComboKey,
  signPlacement, tempoGlyph, timeGlyph, vocalGlyph,
  type OffsetTarget, type PageSetup, type ScoreElement,
} from "./neumes";
import {
  MARTYRIA_ROOT_GLYPH, MODE_VARIANTS, ROOT_SIGN_LABEL_RO,
  martyriaScaleFor, martyriaeForVariant, normalizeRootSignName,
  rootSignForScaleNote,
} from "./modes";
import {
  DIEZ_RULES, checkDiez, compositionElement, compositionFromElement,
  compositionLabel,
  compositionWarnings, sideForPart,
  type CompositionPart, type DiezCheck, type SignComposition,
} from "./diez";

export type BoardPreset = {
  id: number; comboKey: string; baseQ: string; signKind: string;
  signValue: string; side: string; offsetSteps: number;
  samples: number; status: string; source: string; updatedAt: string;
};

type Token = {
  id: string;
  /** Gazda compunerii: q, Martyria:Di, ModeKey:200:Di:…,
   *  Symbol:agogiGorgi sau "*" (simbol reglat ca semn în sine). */
  baseQ: string;
  label: string;
  host?: Partial<ScoreElement>;
  /** Poziția liberă pe planșă, în procente din suprafață. */
  x: number;
  y: number;
  parts: CompositionPart[];
  /** Forma încărcată din partitură: poziția elementului selectat și
   *  compunerea lui inițială, față de care se socotește modificarea
   *  aplicată înapoi pe selecție. Nu se păstrează în rânduirea
   *  amintită — la redeschidere se încarcă din partitura curentă. */
  sourceIndex?: number;
  sourceComposition?: SignComposition;
};

let tokenSeq = 0;
const nextTokenId = () => `token-${++tokenSeq}-${Date.now()}`;

const part = (
  target: OffsetTarget, value: string, offsetSteps = 0,
): CompositionPart => ({
  target, value, side: sideForPart(target, value), offsetSteps,
});

/** O formă din catalogul planșei: sistemul bazic, martiria
 *  (inițială cu șablon, mediană/finală, orice notă cu octavă),
 *  rădăcina, fthora, semnul temporal — fiecare variantă cu glifa
 *  ei distinctă, selectabilă și reglabilă prin tragere. */
type BoardEntry = {
  key: string;
  category: string;
  label: string;
  baseQ: string;
  host?: Partial<ScoreElement>;
  parts: CompositionPart[];
};

function boardCatalog(): BoardEntry[] {
  const entries: BoardEntry[] = [];
  // Sistemele bazice, ca până acum.
  for (const group of PALETTE) {
    for (const item of group.items) {
      entries.push({
        key: `note:${item.q}`, category: group.category,
        label: item.label, baseQ: item.q,
        host: { type: "note", q: item.q },
        parts: [part("base", item.q)],
      });
    }
  }
  // Martiriile inițiale, cu șablonul și fthora fiecărui glas.
  for (const variant of MODE_VARIANTS) {
    const baseQ = `ModeKey:${variant.neanesTemplateId}:${
      variant.initialNote}:${variant.rootSign}:${
      variant.neanesMartyriaSign}`;
    const fthora = modekeyFthoraForVariant(variant.id);
    entries.push({
      key: `modekey:${variant.id}`,
      category: "Martirii inițiale — șabloane de glas",
      label: `Martirie inițială ${variant.label} — ${
        noteLabelRo(variant.initialNote)}, șablon ${
        variant.neanesTemplateId} (${variant.neanesMartyriaSign})`,
      baseQ,
      host: {
        type: "modekey", note: variant.initialNote,
        rootSign: variant.rootSign, scale: martyriaScaleFor(variant),
        variant: variant.id, templateId: variant.neanesTemplateId,
        martyriaSign: variant.neanesMartyriaSign, fthora,
        content: variant.greek,
      },
      parts: [
        part("base", baseQ),
        part("root", variant.rootSign),
        ...(fthora ? [part("fthora", fthora)] : []),
      ],
    });
  }
  // Martiriile mediane și finale ale fiecărui glas, cu rădăcina lui.
  for (const variant of MODE_VARIANTS) {
    for (const martyria of martyriaeForVariant(variant)) {
      if (martyria.kind === "inițială") continue;
      entries.push({
        key: `martyria:${variant.id}:${martyria.kind}:${martyria.note}`,
        category: "Martirii mediane / finale — pe glasuri",
        label: `Martirie ${martyria.kind} ${noteLabelRo(martyria.note)}`
          + ` — ${variant.label}`,
        baseQ: `Martyria:${martyria.note}`,
        host: {
          type: "martyria", note: martyria.note,
          rootSign: martyria.rootSign, scale: martyriaScaleFor(variant),
        },
        parts: [
          part("base", `Martyria:${martyria.note}`),
          part("root", martyria.rootSign),
        ],
      });
    }
  }
  // Toate notele martiriei, ambele octave (jos / bază / înalt);
  // rădăcina, fthora și tempo-ul se aleg din lista de părți.
  for (const note of MARTYRIA_NOTES) {
    const root = rootSignForScaleNote("Diatonic", note);
    entries.push({
      key: `martyria-note:${note}`,
      category: "Martirii — toate notele, ambele octave",
      label: `Martirie ${noteLabelRo(note)} (${NOTE_GREEK[note] ?? note})`,
      baseQ: `Martyria:${note}`,
      host: { type: "martyria", note, rootSign: root, scale: "Diatonic" },
      parts: [part("base", `Martyria:${note}`), part("root", root)],
    });
  }
  // Rădăcinile (semnele de glas) ca semne în sine, pe orice martirie.
  for (const root of Object.keys(MARTYRIA_ROOT_GLYPH)) {
    const carrierNote = root.endsWith("Low") ? "PaLow" : "Pa";
    entries.push({
      key: `root:${root}`,
      category: "Martirii — rădăcini (semne de glas)",
      label: `Rădăcină ${ROOT_SIGN_LABEL_RO[root] ?? root} (${root})`
        + " — pe orice martirie",
      baseQ: "*",
      host: { type: "martyria", note: carrierNote, rootSign: root },
      parts: [part("root", root)],
    });
  }
  // Fthorele, inclusiv cele generale, ca semne în sine: reglarea
  // prinde varianta exactă pe orice purtătoare (neumă sau martirie).
  for (const option of FTHORA_OPTIONS) {
    entries.push({
      key: `fthora:${option.value}`,
      category: "Fthore — simboluri de glas",
      label: `${option.label} — pe orice purtătoare`,
      baseQ: "*",
      host: { type: "note", q: "Oligon" },
      parts: [part("fthora", option.value)],
    });
  }
  // Familia gorgon întreagă: gorgon/digorgon/trigorgon, punctate,
  // Secondary, argon/hemiolion/diargon — fiecare cu glifa ei.
  for (const option of GORGON_OPTIONS) {
    // Gorgonul secundar stă pe componenta a doua a compusei:
    // purtătoarea de pe planșă e compusa cu ancoră secundară din
    // fișierele lui Stefan (oligon + iporoi + kentimata).
    const secondary = option.value.endsWith("Secondary");
    const carrier = secondary ? "OligonPlusHyporoePlusKentemata"
      : option.value === "Gorgon_Bottom" ? "Kentemata"
      : isArgonGorgon(option.value) ? "OligonPlusKentemata" : "Oligon";
    entries.push({
      key: `gorgon:${option.value}`,
      category: "Temporale — gorgon / argon",
      label: `${gorgonLabel(option.value)} (${option.value})`
        + " — pe orice purtătoare",
      baseQ: "*",
      host: { type: "note", q: carrier },
      parts: [part(secondary ? "secondaryGorgon" : "gorgon", option.value)],
    });
  }
  // Semnele de timp: klasma sus/jos, apli, dipli, tripli, tetrapli,
  // koronis.
  for (const option of TIME_OPTIONS) {
    const carrier = option.value === "Klasma_Top"
      || option.value === "Koronis" ? "Oligon" : "Petasti";
    entries.push({
      key: `time:${option.value}`,
      category: "Temporale — timp (klasma, apli…)",
      label: `${option.label} (${option.value}) — pe orice purtătoare`,
      baseQ: "*",
      host: { type: "note", q: carrier },
      parts: [part("time", option.value)],
    });
  }
  // Agogi/tempo: deasupra martiriei și lateral, toate cele 16.
  for (const option of [...TEMPO_ABOVE_OPTIONS, ...TEMPO_SIDE_OPTIONS]) {
    entries.push({
      key: `tempo:${option.value}`,
      category: "Temporale — agogi / tempo",
      label: `${option.label} (${option.value}) — pe orice martirie`,
      baseQ: "*",
      host: { type: "martyria", note: "Pa", rootSign: "Alpha" },
      parts: [part("tempo", option.value)],
    });
  }
  // Semnele de sine stătătoare: agogi și leima, cu căsuța lor.
  for (const [content, symbol] of Object.entries(SYMBOL_GLYPH)) {
    entries.push({
      key: `symbol:${content}`,
      category: "Temporale — agogi / tempo",
      label: `${symbol.label} — semn de sine stătător`,
      baseQ: `Symbol:${content}`,
      host: { type: "symbol", content },
      parts: [part("base", `Symbol:${content}`)],
    });
  }
  return entries;
}

const BOARD_CATALOG = boardCatalog();
const BOARD_CATEGORIES = [...new Set(BOARD_CATALOG.map((e) => e.category))];

const PART_ADD: Array<{ target: OffsetTarget; label: string; value: string }> = [
  { target: "gorgon", label: "gorgon", value: "Gorgon_Top" },
  { target: "time", label: "klasma / timp", value: "Klasma_Bottom" },
  { target: "vocal", label: "expresie vocală", value: "Psifiston" },
  { target: "fthora", label: "fthora", value: "FthoraSoftChromaticDi_Top" },
  { target: "accidental", label: "diesis / yfesis", value: "Diesis4" },
  { target: "ison", label: "indicator de ison", value: "Pa" },
  { target: "vareia", label: "vareia", value: "Vareia" },
  { target: "stavros", label: "stavros", value: "Stavros" },
  { target: "breath", label: "respirație", value: "Breath" },
  { target: "root", label: "rădăcina martiriei", value: "Alpha" },
  { target: "tempo", label: "tempo / agogi", value: "QuickAbove" },
  { target: "secondaryGorgon", label: "gorgon secundar", value: "GorgonSecondary" },
  { target: "secondaryFthora", label: "fthora secundară",
    value: "FthoraSoftChromaticDi_TopSecondary" },
  { target: "tertiaryFthora", label: "fthora terțiară",
    value: "FthoraSoftChromaticDi_TopTertiary" },
  { target: "secondaryAccidental", label: "diesis / yfesis secundar",
    value: "Diesis4Secondary" },
  { target: "tertiaryAccidental", label: "diesis / yfesis terțiar",
    value: "Diesis4Tertiary" },
];

function partGlyph(partValue: CompositionPart): string {
  switch (partValue.target) {
    case "gorgon": return gorgonGlyph(partValue.value);
    case "time": return timeGlyph(partValue.value);
    case "vocal": return vocalGlyph(partValue.value);
    case "fthora": return fthoraGlyph(partValue.value);
    case "accidental": return accidentalGlyph(partValue.value);
    case "secondaryGorgon": return gorgonGlyph(partValue.value);
    case "secondaryFthora": return fthoraGlyph(partValue.value);
    case "tertiaryFthora": return fthoraGlyph(partValue.value);
    case "secondaryAccidental": return accidentalGlyph(partValue.value);
    case "tertiaryAccidental": return accidentalGlyph(partValue.value);
    case "ison": return ISON_GLYPH[partValue.value] ?? "";
    case "vareia": return MODIFIER_GLYPH.vareia;
    case "stavros": return MODIFIER_GLYPH.stavros;
    case "breath": return MODIFIER_GLYPH.breath;
    case "root": return MARTYRIA_ROOT_GLYPH[partValue.value] ?? "";
    case "tempo": return tempoGlyph(partValue.value);
    default: return "";
  }
}

function partOptions(target: OffsetTarget): Array<{ value: string; label: string }> {
  switch (target) {
    case "gorgon": return GORGON_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "time": return TIME_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "vocal": return VOCAL_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "fthora": return FTHORA_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "accidental": return ACCIDENTAL_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "secondaryGorgon":
      return SECONDARY_GORGON_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "secondaryFthora":
      return SECONDARY_FTHORA_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "tertiaryFthora":
      return TERTIARY_FTHORA_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "secondaryAccidental":
      return SECONDARY_ACCIDENTAL_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "tertiaryAccidental":
      return TERTIARY_ACCIDENTAL_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    case "ison": return Object.keys(ISON_GLYPH).map((note) => ({ value: note, label: `ison ${note}` }));
    case "root": return Object.keys(MARTYRIA_ROOT_GLYPH).map((root) => ({
      value: root, label: `${ROOT_SIGN_LABEL_RO[root] ?? root} (${root})`,
    }));
    case "tempo": return [...TEMPO_ABOVE_OPTIONS, ...TEMPO_SIDE_OPTIONS]
      .map((o) => ({ value: o.value, label: o.label }));
    default: return [];
  }
}

function partLabel(partValue: CompositionPart): string {
  const target = OFFSET_TARGETS.find((t) => t.key === partValue.target)?.label
    ?? partValue.target;
  return partValue.target === "base"
    ? target : `${target} ${partValue.value}`;
}

/** Glifele unei forme de pe planșă, parte cu parte pe ancorele
 *  fontului — aceeași așezare ca în partitură. Purtătoarea unui
 *  simbol reglat ca semn în sine ("*") e context palid, nu se
 *  reglează ea; semnul reglat stă roșu și se trage pe ancora lui. */
function GlyphStack({ composition, size, selectedPart, onPartPointerDown }: {
  composition: SignComposition;
  size: number;
  selectedPart?: OffsetTarget | null;
  onPartPointerDown?: (
    event: PointerEvent, partValue: CompositionPart) => void;
}) {
  const el = compositionElement(composition);
  const isMartyria = el.type === "martyria" || el.type === "modekey";
  const rootGlyph = isMartyria
    ? MARTYRIA_ROOT_GLYPH[normalizeRootSignName(el.rootSign) ?? "Alpha"]
    : undefined;
  const notePlace = el.type === "note" ? signPlacement(el) : null;
  const martyriaPlace = isMartyria
    ? martyriaPlacement(el.note, rootGlyph, el.fthora, el.tempo) : null;
  const advanceEm = notePlace?.advanceEm ?? martyriaPlace?.advanceEm ?? 0.8;
  const leftReserveEm = notePlace?.leftReserveEm
    ?? martyriaPlace?.leftReserveEm ?? 0;
  const baseGlyph = el.type === "note" ? GLYPH[el.q ?? ""] ?? "?"
    : isMartyria ? MARTYRIA_GLYPH[el.note ?? "Pa"]?.note ?? "?"
    : el.type === "symbol" ? SYMBOL_GLYPH[el.content ?? ""]?.glyph ?? "?"
    : "?";
  const basePart = composition.parts.find((p) => p.target === "base");
  const carrierFaint = composition.baseQ === "*";
  const anchorOf = (partValue: CompositionPart) => {
    const target = partValue.target;
    if (martyriaPlace) {
      // Tempo lateral stă în stânga martiriei, ca în partitură.
      if (target === "tempo" && !partValue.value.endsWith("Above")) {
        return { xEm: -0.38, yEm: 0 };
      }
      return target === "root" ? martyriaPlace.root
        : target === "fthora" ? martyriaPlace.fthora
        : target === "tempo" ? martyriaPlace.tempo : undefined;
    }
    if (notePlace) {
      return target === "gorgon" ? notePlace.gorgon
        : target === "secondaryGorgon" ? notePlace.secondaryGorgon
        : target === "secondaryFthora" ? notePlace.secondaryFthora
        : target === "tertiaryFthora" ? notePlace.tertiaryFthora
        : target === "secondaryAccidental" ? notePlace.secondaryAccidental
        : target === "tertiaryAccidental" ? notePlace.tertiaryAccidental
        : target === "time" ? notePlace.time
        : target === "fthora" ? notePlace.fthora
        : target === "vocal" ? notePlace.vocal
        : target === "accidental" ? notePlace.accidental
        : target === "ison" ? notePlace.ison
        : target === "vareia" ? { xEm: notePlace.vareiaXEm, yEm: 0 }
        : target === "breath" ? { xEm: notePlace.breathXEm, yEm: 0 }
        : target === "stavros" ? { xEm: notePlace.stavrosXEm, yEm: 0 }
        : undefined;
    }
    return undefined;
  };
  const rubricTargets: OffsetTarget[] = [
    "gorgon", "time", "fthora", "accidental", "ison", "root", "tempo",
    "secondaryGorgon", "secondaryFthora", "tertiaryFthora",
    "secondaryAccidental", "tertiaryAccidental",
  ];
  return (
    <span aria-hidden className="absolute inset-0">
      <span
        className={`font-neanes absolute leading-none ${
          isMartyria || el.type === "symbol"
            ? "text-[var(--rubric)]" : "text-[var(--paper-ink)]"} ${
          carrierFaint ? "opacity-30" : ""} ${
          selectedPart === "base"
            ? "rounded bg-[rgba(250,204,21,0.45)]" : ""}`}
        style={{
          fontSize: size,
          left: `calc(50% - ${((advanceEm / 2 - leftReserveEm) * size).toFixed(1)}px)`,
          top: "30%",
          transform: `translateY(${(basePart?.offsetSteps ?? 0) * 2}px)`,
          cursor: basePart && onPartPointerDown ? "grab" : undefined,
          touchAction: "none",
        }}
        onPointerDown={basePart && onPartPointerDown
          ? (event) => onPartPointerDown(event, basePart) : undefined}>
        {baseGlyph}
      </span>
      {carrierFaint && isMartyria && rootGlyph && martyriaPlace && (
        <span className="font-neanes absolute leading-none text-[var(--rubric)] opacity-30"
          style={{
            fontSize: size,
            left: `calc(50% + ${((martyriaPlace.root.xEm - advanceEm / 2) * size).toFixed(1)}px)`,
            top: `calc(30% - ${(martyriaPlace.root.yEm * size).toFixed(1)}px)`,
            transform: "translateX(-50%)",
          }}>
          {rootGlyph}
        </span>
      )}
      {composition.parts.filter((p) => p.target !== "base").map((partValue) => {
        const anchor = anchorOf(partValue);
        const partSelected = selectedPart === partValue.target;
        return (
          <span key={partValue.target}
            title={`${partLabel(partValue)} — trage pe ancoră`}
            onPointerDown={onPartPointerDown
              ? (event) => onPartPointerDown(event, partValue) : undefined}
            className={`font-neanes absolute leading-none ${
              rubricTargets.includes(partValue.target)
                ? "text-[var(--rubric)]" : "text-[var(--paper-ink)]"} ${
              partSelected
                ? "rounded bg-[rgba(250,204,21,0.5)] outline-2 outline-[#d9a400]"
                : ""}`}
            style={{
              fontSize: size,
              left: `calc(50% + ${(((anchor?.xEm ?? 0.5) - advanceEm / 2) * size).toFixed(1)}px)`,
              top: `calc(30% - ${((anchor?.yEm ?? 0) * size).toFixed(1)}px + ${partValue.offsetSteps * 2}px)`,
              transform: "translateX(-50%)",
              cursor: onPartPointerDown ? "grab" : undefined,
              touchAction: "none",
            }}>
            {partGlyph(partValue)}
          </span>
        );
      })}
    </span>
  );
}

/** Eticheta românească a unui element din partitură, pentru banda
 *  de selecție a planșei: fiecare neumă își spune numele și silaba. */
function scoreElementLabel(el: ScoreElement): string {
  switch (el.type) {
    case "note":
      return `${neumeName(el.q)}${el.lyrics ? ` „${el.lyrics}”` : ""}`
        + `${el.gorgon ? ` + ${gorgonLabel(el.gorgon)}` : ""}`
        + `${el.time ? ` + ${el.time}` : ""}`
        + `${el.fthora ? ` + ${el.fthora}` : ""}`;
    case "martyria":
      return `martirie ${noteLabelRo(el.note ?? "Pa")}`;
    case "modekey":
      return `martirie inițială ${noteLabelRo(el.note ?? "Pa")}`;
    case "symbol":
      return SYMBOL_GLYPH[el.content ?? ""]?.label ?? el.content ?? "semn";
    case "barline":
      return barlineLabel(el.content);
    case "pagebreak":
      return "sfârșit de pagină";
    case "dropcap":
      return `inițială „${el.content ?? ""}”`;
    default:
      return el.content ?? "text";
  }
}

/** Elementul se poate modifica pe planșă (neumă, martirie, semn de
 *  sine stătător)? Textul, bara și inițiala se selectează, dar nu
 *  au compunere de semne. */
function boardEditable(el: ScoreElement): boolean {
  return el.type === "note" || el.type === "martyria"
    || el.type === "modekey" || el.type === "symbol";
}

export type SignBoardProps = {
  elements: ScoreElement[];
  pageSetup: PageSetup;
  presets: BoardPreset[];
  documentId: number;
  documentTitle: string;
  modeLabel: string;
  /** Varianta de glas a documentului deschis: prima deschidere a
   *  planșei pornește cu martiria inițială a glasului partiturii,
   *  nu cu una fixă (glas 2 rămânea „blocată” pe orice partitură). */
  modeVariantId?: string;
  suggestionsOpen: boolean;
  /** Selecția curentă din editor (o neumă sau un interval), ca
   *  planșa să pornească pe ea și s-o poată schimba. */
  selection: { start: number; end: number } | null;
  onApplyComposition: (composition: SignComposition) => string;
  /** Modificarea de pe planșă, aplicată înapoi pe selecția din
   *  partitură (diferența față de compunerea inițială). */
  onApplyToSelection: (
    indices: number[], original: SignComposition,
    composition: SignComposition) => string;
  onApplyDiezFixes: (ruleIds: string[]) => string;
  onSelectElement: (index: number) => void;
  onSelectRange: (start: number, end: number) => void;
  onNotice: (notice: string) => void;
};

export function SignBoard({ onClose, ...props }: SignBoardProps & {
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"plansa" | "diez">("plansa");
  return (
    <div className="no-print fixed inset-0 z-30 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog" aria-modal="true" aria-label="Planșa Diez: antrenarea manuală a semnelor și modelul structural">
      <div className="flex max-h-[96dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:rounded-2xl">
        <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2">
          <h2 className="font-ui text-base font-bold">Planșă</h2>
          <div className="flex gap-1" role="tablist" aria-label="Planșă sau modelul Diez">
            <button type="button" role="tab" aria-selected={tab === "plansa"}
              onClick={() => setTab("plansa")}
              className={`rounded-full px-3 py-1.5 font-ui text-xs font-semibold ${tab === "plansa" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
              Semne, rânduire liberă
            </button>
            <button type="button" role="tab" aria-selected={tab === "diez"}
              onClick={() => setTab("diez")}
              className={`rounded-full px-3 py-1.5 font-ui text-xs font-semibold ${tab === "diez" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
              Modelul Diez · îngrijire
            </button>
          </div>
          <span className="flex-1" />
          <button type="button" onClick={onClose} aria-label="Închide planșa"
            className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-ui text-xs font-medium">
            <X size={14} aria-hidden /> Închide
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {tab === "plansa"
            ? <BoardCanvas {...props} />
            : <DiezPanel {...props} onSelectElement={(index) => {
                props.onSelectElement(index);
                onClose();
              }} />}
        </div>
      </div>
    </div>
  );
}

function BoardCanvas(props: SignBoardProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(
    BOARD_CATEGORIES.find((c) => c.startsWith("Martirii inițiale"))
      ?? BOARD_CATEGORIES[0] ?? "");
  const [gapMm, setGapMm] = useState(() =>
    clampNeumeGapMm(props.pageSetup.neumeGapMm));
  // Presetarea confirmată a unei părți exacte, dacă există: forma
  // pusă pe planșă pornește de la reglarea salvată a variantei ei.
  const presetSteps = (
    baseQ: string, target: OffsetTarget, value: string,
  ): number => {
    const comboKey = offsetComboKey(
      baseQ, target, value, sideForPart(target, value));
    const preset = props.presets.find((candidate) =>
      candidate.comboKey === comboKey
      && (candidate.status === "confirmat"
        || candidate.status === "corectat"));
    return preset ? clampOffset(preset.offsetSteps) : 0;
  };
  const entryParts = (entry: BoardEntry): CompositionPart[] => {
    const parts = entry.parts.map((partValue) => ({
      ...partValue,
      offsetSteps: presetSteps(entry.baseQ, partValue.target, partValue.value),
    }));
    // Părțile salvate anterior pe aceeași gazdă (ex. gorgonul pe
    // oligon) revin pe planșă odată cu forma.
    for (const preset of props.presets) {
      if (preset.baseQ !== entry.baseQ
        || (preset.status !== "confirmat" && preset.status !== "corectat")) {
        continue;
      }
      const target = preset.signKind as OffsetTarget;
      if (parts.some((partValue) => partValue.target === target
        && partValue.value === preset.signValue)) continue;
      if (parts.some((partValue) => partValue.target === target)) continue;
      parts.push({
        target, value: preset.signValue, side: preset.side,
        offsetSteps: clampOffset(preset.offsetSteps),
      });
    }
    return parts;
  };
  // Planșa își amintește rânduirea per partitură (localStorage):
  // forma ștearsă rămâne ștearsă la redeschidere, nu revine singură.
  // Doar prima deschidere pe o partitură pornește cu martiria
  // inițială a glasului ei (din conținut), gata de rânduit.
  const boardStorageKey = `kratima-plansa-${props.documentId}`;
  // Forma exactă a elementului selectat în partitură, ca token de
  // planșă legat de selecție: modificarea ei se aplică înapoi pe
  // selecție, nu doar ca presetare pentru toată partitura.
  const sourceToken = (index: number): Token | null => {
    const el = props.elements[index];
    if (!el || !boardEditable(el)) return null;
    const composition = compositionFromElement(el, gapMm);
    return {
      id: nextTokenId(), baseQ: composition.baseQ,
      label: `Din partitură, poziția ${index + 1}: ${scoreElementLabel(el)}`,
      host: composition.host, x: 38, y: 8,
      parts: composition.parts,
      sourceIndex: index, sourceComposition: composition,
    };
  };
  const [tokens, setTokens] = useState<Token[]>(() => {
    let remembered: Token[] | null = null;
    try {
      const raw = window.localStorage.getItem(boardStorageKey);
      if (raw !== null) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          remembered = parsed.slice(0, 24).flatMap((item): Token[] => {
            if (!item || typeof item !== "object") return [];
            const t = item as Partial<Token>;
            if (typeof t.baseQ !== "string" || typeof t.label !== "string"
              || !Array.isArray(t.parts)) return [];
            return [{
              id: nextTokenId(), baseQ: t.baseQ, label: t.label,
              host: t.host,
              x: Math.min(88, Math.max(0, Number(t.x) || 0)),
              y: Math.min(76, Math.max(0, Number(t.y) || 0)),
              parts: t.parts,
            }];
          });
        }
      }
    } catch { /* stocare indisponibilă: planșa pornește proaspăt */ }
    if (!remembered) {
      const first = BOARD_CATALOG.find(
        (entry) => entry.key === `modekey:${props.modeVariantId ?? ""}`);
      remembered = first ? [{
        id: nextTokenId(), baseQ: first.baseQ, label: first.label,
        host: first.host, x: 8, y: 10, parts: entryParts(first),
      }] : [];
    }
    // Selecția din editor vine pe planșă prima, gata de modificat:
    // planșa pornește pe neuma selectată în partitură, nu pe catalog.
    const fromScore = props.selection
      ? sourceToken(Math.min(props.selection.start, props.selection.end))
      : null;
    return fromScore ? [fromScore, ...remembered] : remembered;
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(boardStorageKey, JSON.stringify(
        tokens.filter((t) => t.sourceIndex === undefined).map((t) => ({
          baseQ: t.baseQ, label: t.label, host: t.host,
          x: Math.round(t.x * 10) / 10, y: Math.round(t.y * 10) / 10,
          parts: t.parts,
        }))));
    } catch { /* fără stocare, rânduirea trăiește cât fereastra */ }
  }, [tokens, boardStorageKey]);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => tokens[0]?.id ?? null);
  const [selectedPart, setSelectedPart] = useState<OffsetTarget | null>(null);
  const [message, setMessage] = useState("");
  // Selecția din partitură, pe planșă: atingerea unui element îl
  // selectează (și în editor) și îi aduce forma exactă pe planșă;
  // Shift+atingere întinde selecția ca interval de la ancoră.
  const [scoreSelection, setScoreSelection] = useState(props.selection);
  const scoreAnchorRef = useRef<number | null>(
    props.selection
      ? Math.min(props.selection.start, props.selection.end) : null);
  const scoreIndices = scoreSelection
    ? Array.from(
        { length: Math.abs(scoreSelection.end - scoreSelection.start) + 1 },
        (_, i) => Math.min(scoreSelection.start, scoreSelection.end) + i)
    : [];
  const scoreIndexSet = new Set(scoreIndices);
  const selectScoreElement = (index: number, extend: boolean) => {
    const el = props.elements[index];
    if (!el) return;
    if (extend && scoreAnchorRef.current !== null) {
      const anchor = scoreAnchorRef.current;
      const range = {
        start: Math.min(anchor, index), end: Math.max(anchor, index),
      };
      setScoreSelection(range);
      props.onSelectRange(range.start, range.end);
      setMessage(
        `Selecție în partitură: pozițiile ${range.start + 1}–${range.end + 1} `
        + `(${range.end - range.start + 1} elemente). Modificarea formei `
        + "de pe planșă se aplică întregului interval.");
      return;
    }
    scoreAnchorRef.current = index;
    setScoreSelection({ start: index, end: index });
    props.onSelectRange(index, index);
    const token = sourceToken(index);
    setTokens((prev) => [
      ...(token ? [token] : []),
      ...prev.filter((t) => t.sourceIndex === undefined),
    ]);
    if (token) {
      setSelectedId(token.id);
      setSelectedPart(null);
      setMessage(
        `Poziția ${index + 1} din partitură (${scoreElementLabel(el)}) e pe `
        + "planșă cu forma ei exactă. Modifică semnul sau părțile, apoi "
        + "„Aplică selecției” scrie schimbarea înapoi în partitură. "
        + "Shift+atingere pe alt element întinde selecția ca interval.");
    } else {
      setMessage(
        `Poziția ${index + 1} (${scoreElementLabel(el)}) e selectată în `
        + "partitură; nu are compunere de semne de modificat pe planșă.");
    }
  };
  const historyRef = useRef<Array<{ tokens: Token[]; gapMm: number }>>([]);
  const [canUndo, setCanUndo] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    kind: "token" | "part";
    tokenId: string;
    target?: OffsetTarget;
    startX: number; startY: number;
    origX: number; origY: number;
    origSteps: number;
    snapshotTaken: boolean;
  } | null>(null);

  const selected = tokens.find((t) => t.id === selectedId) ?? null;
  const composition: SignComposition | null = selected
    ? {
        baseQ: selected.baseQ, label: selected.label, host: selected.host,
        parts: selected.parts, gapMm,
      } : null;
  const warnings = useMemo(
    () => (composition ? compositionWarnings(composition) : []),
    [composition]);

  const snapshot = () => {
    historyRef.current.push({
      tokens: JSON.parse(JSON.stringify(tokens)) as Token[], gapMm,
    });
    if (historyRef.current.length > 40) historyRef.current.shift();
    setCanUndo(true);
  };
  const undo = () => {
    const previous = historyRef.current.pop();
    if (!previous) return;
    setTokens(previous.tokens);
    setGapMm(previous.gapMm);
    setCanUndo(historyRef.current.length > 0);
    setMessage("Anulat. Planșa a revenit la rânduirea de dinainte.");
  };

  const addToken = (entry: BoardEntry) => {
    snapshot();
    const slot = tokens.length % 6;
    const token: Token = {
      id: nextTokenId(), baseQ: entry.baseQ, label: entry.label,
      host: entry.host,
      x: 6 + slot * 15, y: 8 + Math.floor(tokens.length / 6) * 34,
      parts: entryParts(entry),
    };
    setTokens((prev) => [...prev, token]);
    setSelectedId(token.id);
    setSelectedPart(null);
    setMessage(`${entry.label} e pe planșă. Atinge forma și trage-o liber; partea roșie se trage pe ancora ei.`);
  };

  const updateToken = (id: string, patch: Partial<Token>) => {
    setTokens((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };
  const updatePart = (token: Token, target: OffsetTarget,
    patch: Partial<CompositionPart>) => {
    updateToken(token.id, {
      parts: token.parts.map((partValue) => {
        if (partValue.target !== target) return partValue;
        const next = { ...partValue, ...patch };
        next.side = sideForPart(next.target, next.value);
        next.offsetSteps = clampOffset(next.offsetSteps);
        return next;
      }),
    });
  };

  // Captura se pune pe suprafața planșei: mișcarea ajunge mereu la
  // handlerul planșei, chiar dacă degetul iese de pe formă (pe
  // telefon, captura pe glifa mică pierdea tragerea).
  const captureOnBoard = (event: PointerEvent) => {
    try {
      boardRef.current?.setPointerCapture?.(event.pointerId);
    } catch { /* captura e ajutor, nu condiție */ }
  };
  const onTokenPointerDown = (event: PointerEvent, token: Token) => {
    event.preventDefault();
    setSelectedId(token.id);
    setSelectedPart(null);
    dragRef.current = {
      kind: "token", tokenId: token.id,
      startX: event.clientX, startY: event.clientY,
      origX: token.x, origY: token.y, origSteps: 0, snapshotTaken: false,
    };
    captureOnBoard(event);
  };
  const onPartPointerDown = (event: PointerEvent, token: Token,
    partValue: CompositionPart) => {
    // Semnul mare (partea de bază) e mânerul formei: apucat de el,
    // forma întreagă se trage liber pe planșă. Înainte, tragerea de
    // semn mișca doar deplasarea părții, forma rămânea pe loc —
    // martiria părea blocată. Părțile mici (rădăcină, fthora,
    // gorgon…) se trag în continuare pe ancora lor.
    if (partValue.target === "base") {
      event.stopPropagation();
      onTokenPointerDown(event, token);
      setSelectedPart("base");
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setSelectedId(token.id);
    setSelectedPart(partValue.target);
    dragRef.current = {
      kind: "part", tokenId: token.id, target: partValue.target,
      startX: event.clientX, startY: event.clientY,
      origX: token.x, origY: token.y,
      origSteps: partValue.offsetSteps, snapshotTaken: false,
    };
    captureOnBoard(event);
  };
  const onBoardPointerMove = (event: PointerEvent) => {
    const drag = dragRef.current;
    const board = boardRef.current;
    if (!drag || !board) return;
    const rect = board.getBoundingClientRect();
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.snapshotTaken && Math.hypot(dx, dy) > 3) {
      snapshot();
      drag.snapshotTaken = true;
    }
    if (drag.kind === "token") {
      // Forma (112px) rămâne întreagă în planșă, inclusiv pe telefon:
      // plafonul ține de lățimea reală a suprafeței, nu de un procent
      // fix care o lăsa tăiată la margine.
      const maxX = Math.max(0, 100 - (112 / rect.width) * 100);
      const maxY = Math.max(0, 100 - (112 / rect.height) * 100);
      const x = Math.min(maxX, Math.max(0, drag.origX + (dx / rect.width) * 100));
      const y = Math.min(maxY, Math.max(0, drag.origY + (dy / rect.height) * 100));
      updateToken(drag.tokenId, { x, y });
    } else if (drag.target) {
      const token = tokens.find((t) => t.id === drag.tokenId);
      if (!token) return;
      // Partea se trage pe ancora ei: 6px = o treaptă de reglaj fin.
      const steps = clampOffset(drag.origSteps + Math.round(dy / 6));
      updatePart(token, drag.target, { offsetSteps: steps });
    }
  };
  const onBoardPointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.snapshotTaken) {
      const token = tokens.find((t) => t.id === drag.tokenId);
      if (token) {
        setMessage(drag.kind === "token"
          ? `${token.label} rânduit liber pe planșă. Salvează compunerea ca să devină presetare și exemplu de antrenare.`
          : `Partea selectată e așezată de tine pe ancoră. Salvează compunerea ca antrenare.`);
      }
    }
  };

  const save = useMutation({
    mutationFn: async (applyWhole: boolean) => {
      if (!composition || !selected) throw new Error("Alege o formă de pe planșă.");
      const result = await api.saveSignComposition({
        baseQ: composition.baseQ,
        baseLabel: selected.label,
        gapMm: composition.gapMm,
        parts: composition.parts,
        boardJson: JSON.stringify({
          tokens: tokens.map((t) => ({
            baseQ: t.baseQ, label: t.label, host: t.host,
            x: Math.round(t.x), y: Math.round(t.y), parts: t.parts,
          })),
          selectedBaseQ: selected.baseQ,
        }),
        documentId: props.documentId,
        documentTitle: props.documentTitle,
      });
      return { result, applyWhole };
    },
    onSuccess: ({ result, applyWhole }) => {
      void queryClient.invalidateQueries({ queryKey: ["state"] });
      void queryClient.invalidateQueries({ queryKey: ["learning"] });
      void queryClient.invalidateQueries({ queryKey: ["training"] });
      if (applyWhole && composition) {
        const applied = props.onApplyComposition(composition);
        setMessage(`${result.message} ${applied}`);
        props.onNotice(`${result.message} ${applied}`);
      } else {
        setMessage(result.message);
        props.onNotice(result.message);
      }
    },
    onError: (error) => setMessage(
      error instanceof Error ? error.message
        : "Salvarea compunerii a eșuat; rânduirea rămâne pe planșă."),
  });

  const signs = useMemo(() => {
    const plain = search.trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (plain) {
      return BOARD_CATALOG.filter((entry) => {
        const haystack = `${entry.label} ${entry.category} ${entry.baseQ} ${
          entry.parts.map((p) => p.value).join(" ")}`
          .toLowerCase().normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        return plain.split(/\s+/).every((word) => haystack.includes(word));
      });
    }
    return BOARD_CATALOG.filter((entry) => entry.category === category);
  }, [search, category]);
  const catalogCounts = useMemo(() => {
    const count = (prefix: string) => BOARD_CATALOG
      .filter((entry) => entry.key.startsWith(prefix)).length;
    return {
      initial: count("modekey:"), medianFinal: count("martyria:"),
      notes: count("martyria-note:"), roots: count("root:"),
      fthore: count("fthora:"), gorgon: count("gorgon:"),
      time: count("time:"), tempo: count("tempo:") + count("symbol:"),
    };
  }, []);

  return (
    <div className="flex flex-col gap-2 p-3 font-ui text-sm">
      <p className="text-xs leading-snug text-[var(--dim)]">
        Fiecare neumă din partitură se selectează din banda „Din
        partitură” de mai jos: forma ei exactă vine pe planșă, o
        modifici (semn bazic, părți, așezare) și „Aplică selecției”
        scrie schimbarea înapoi, pe o neumă sau pe tot intervalul
        selectat cu Shift. Sau atinge o formă din catalog ca s-o
        selectezi, apoi trage-o liber pe planșă
        de semnul ei mare (mouse sau deget). Părțile mici (rădăcină,
        fthora, gorgon…) se selectează la fel și se trag pe ancora
        lor. Fără butoane de direcție: așezarea aleasă de tine se
        salvează ca presetare și exemplu de antrenare. Planșa își
        amintește rânduirea acestei partituri: forma ștearsă rămâne
        ștearsă.
        Martiriile, fthorele și semnele temporale se reglează la fel
        ca sistemele bazice; simbolul reglat ca semn în sine prinde
        varianta lui exactă pe orice purtătoare.
      </p>
      <p className="text-[11px] leading-snug text-[var(--dim)]" role="status">
        Catalogul planșei: {catalogCounts.initial} martirii inițiale
        cu șablon, {catalogCounts.medianFinal} mediane/finale pe
        glasuri, {catalogCounts.notes} note de martirie (ambele
        octave), {catalogCounts.roots} rădăcini, {catalogCounts.fthore}{" "}
        fthore (inclusiv generale), {catalogCounts.gorgon} gorgon/argon,{" "}
        {catalogCounts.time} semne de timp, {catalogCounts.tempo}{" "}
        agogi/tempo și semne de sine stătătoare.
      </p>

      <section aria-label="Selecția din partitură: fiecare element, selectabil pe planșă"
        className="rounded-xl border border-[var(--gold)] bg-[var(--surface-2)] p-2">
        <p className="text-xs font-bold">
          Din partitură — fiecare neumă, selectabilă
          {scoreSelection
            ? ` · selecție: poziția ${Math.min(scoreSelection.start, scoreSelection.end) + 1}`
              + (scoreSelection.start !== scoreSelection.end
                ? `–${Math.max(scoreSelection.start, scoreSelection.end) + 1} (${scoreIndices.length} elemente)`
                : "")
            : " · nicio selecție încă"}
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
          Atinge orice element: forma lui exactă vine pe planșă și
          modificarea se aplică înapoi pe selecție. Shift+atingere
          întinde selecția ca interval, de la primul element atins.
        </p>
        <div aria-label="Toate elementele partiturii, în ordine"
          className="mt-1.5 flex max-h-36 flex-wrap gap-1 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--paper)] p-1.5">
          {props.elements.map((el, index) => {
            const inSelection = scoreIndexSet.has(index);
            const label = scoreElementLabel(el);
            return (
              <button key={el.id} type="button"
                aria-pressed={inSelection}
                aria-label={`Selectează din partitură poziția ${index + 1}: ${label}${inSelection ? ", în selecție" : ""}`}
                title={`Poziția ${index + 1}: ${label}`}
                onClick={(event) =>
                  selectScoreElement(index, event.shiftKey)}
                className={`flex w-[52px] flex-col items-center rounded-md border px-0.5 py-0.5 text-[var(--paper-ink)] ${inSelection ? "border-[#d9a400] bg-[#fff3bf] outline-2 outline-[#d9a400]" : "border-[var(--border)] bg-[var(--paper)]"}`}>
                {boardEditable(el) ? (
                  <span className="relative block h-10 w-full" aria-hidden>
                    <GlyphStack size={24}
                      composition={compositionFromElement(el, gapMm)} />
                  </span>
                ) : (
                  <span aria-hidden
                    className="flex h-10 items-center justify-center text-center text-[13px] font-semibold leading-tight">
                    {el.type === "barline"
                      ? <span className="font-neanes text-[24px] leading-none text-[var(--rubric)]">
                          {BARLINE_GLYPH[el.content ?? "single"] ?? ""}
                        </span>
                      : el.type === "pagebreak" ? "↵"
                      : (el.content ?? "").slice(0, 3)}
                  </span>
                )}
                <span className="w-full truncate text-center text-[9px] leading-tight text-neutral-600">
                  {index + 1}{el.lyrics ? ` · ${el.lyrics}` : ""}
                </span>
              </button>
            );
          })}
          {props.elements.length === 0 && (
            <p className="px-1 py-2 text-xs text-neutral-500">
              Partitura e goală: scrie prima neumă, apoi o poți
              selecta și modifica aici.
            </p>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-1.5">
        <label className="flex min-w-40 flex-1 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2">
          <Search size={14} aria-hidden />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            aria-label="Caută semnul pe planșă" placeholder="Caută: martirie Di, digorgon punct, fthora moale, agogi…"
            className="min-h-0 w-full bg-transparent py-1.5 text-sm outline-none" />
        </label>
        <select value={category} aria-label="Categoria de semne"
          onChange={(e) => setCategory(e.target.value)}
          className="max-w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-sm">
          {BOARD_CATEGORIES.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
        <button type="button" onClick={undo} disabled={!canUndo}
          aria-label="Anulează ultima rânduire pe planșă (Undo)"
          className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45">
          <Undo2 size={14} aria-hidden /> Undo
        </button>
      </div>

      <div aria-label="Semne de pus pe planșă"
        className="flex max-h-32 flex-wrap gap-1 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-1.5">
        {signs.map((entry) => (
          <button key={entry.key} type="button" onClick={() => addToken(entry)}
            aria-label={`Pune pe planșă: ${entry.label}`}
            title={entry.label}
            className="flex w-[76px] flex-col items-center rounded-md border border-[var(--border)] bg-[var(--paper)] px-1 py-0.5 text-[var(--paper-ink)]">
            <span className="relative block h-11 w-full" aria-hidden>
              <GlyphStack size={26} composition={{
                baseQ: entry.baseQ, label: entry.label, host: entry.host,
                parts: entry.parts, gapMm,
              }} />
            </span>
            <span className="line-clamp-2 min-h-6 text-center text-[9px] leading-tight">
              {entry.label}
            </span>
          </button>
        ))}
        {signs.length === 0 && (
          <p className="px-1 py-2 text-xs text-[var(--dim)]">
            Niciun semn cu numele acesta.
          </p>
        )}
      </div>

      <div ref={boardRef}
        aria-label="Suprafața planșei: trage formele liber"
        onPointerMove={onBoardPointerMove}
        onPointerUp={onBoardPointerUp}
        onPointerCancel={onBoardPointerUp}
        className="relative h-[46dvh] min-h-72 touch-none overflow-hidden rounded-xl border border-[var(--gold)] bg-[var(--paper)]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(169,126,18,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(169,126,18,0.10) 1px, transparent 1px)",
          backgroundSize: "34px 34px",
        }}>
        {tokens.map((token) => {
          const isSelected = token.id === selectedId;
          return (
            <div key={token.id}
              role="button" tabIndex={0}
              aria-label={`Forma ${token.label}${isSelected ? ", selectată" : ""}. Trage liber pe planșă.`}
              aria-pressed={isSelected}
              onPointerDown={(event) => onTokenPointerDown(event, token)}
              onClick={() => { setSelectedId(token.id); setSelectedPart(null); }}
              className={`absolute h-28 w-28 cursor-grab touch-none select-none rounded-lg ${isSelected ? "outline-2 outline-[var(--gold)] bg-[rgba(250,204,21,0.14)]" : "outline-1 outline-transparent"}`}
              style={{ left: `${token.x}%`, top: `${token.y}%` }}>
              <GlyphStack size={42}
                composition={{
                  baseQ: token.baseQ, label: token.label, host: token.host,
                  parts: token.parts, gapMm,
                }}
                selectedPart={isSelected ? selectedPart : null}
                onPartPointerDown={(event, partValue) =>
                  onPartPointerDown(event, token, partValue)} />
              <span className="absolute inset-x-0 bottom-0 line-clamp-2 px-0.5 text-center text-[10px] font-medium leading-tight text-neutral-600">
                {token.label}
              </span>
            </div>
          );
        })}
        {tokens.length === 0 && (
          <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-neutral-500">
            Planșa e goală. Alege un semn de deasupra și rânduiește-l liber.
          </p>
        )}
      </div>

      {selected && composition ? (
        <section aria-label={`Compunerea formei selectate: ${selected.label}`}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="min-w-0 text-sm font-bold">
              {selected.label}
              <span className="ml-1 block text-xs font-normal text-[var(--dim)]">
                {compositionLabel(composition)}
              </span>
            </p>
            <span className="flex-1" />
            <button type="button" aria-label="Dublează forma selectată pe planșă"
              onClick={() => {
                snapshot();
                const copy: Token = {
                  ...JSON.parse(JSON.stringify(selected)) as Token,
                  id: nextTokenId(),
                  x: Math.min(88, selected.x + 14), y: selected.y,
                };
                setTokens((prev) => [...prev, copy]);
                setSelectedId(copy.id);
              }}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-xs font-medium">
              <Copy size={13} aria-hidden /> Dublează
            </button>
            <button type="button" aria-label="Șterge forma selectată de pe planșă"
              onClick={() => {
                snapshot();
                setTokens((prev) => prev.filter((t) => t.id !== selected.id));
                setSelectedId(null);
                setSelectedPart(null);
              }}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-xs font-medium">
              <Trash2 size={13} aria-hidden /> Șterge forma
            </button>
          </div>

          <p className="mt-1 text-[11px] leading-snug text-[var(--dim)]">
            Selectează partea cu mouse-ul/degetul, apoi trage-o pe
            planșă pe ancora ei. Valoarea semnului se alege din listă
            (fiecare variantă cu glifa ei; reglarea salvată a variantei
            se încarcă singură); așezarea rămâne a ta.
            {selected.baseQ === "*"
              ? " Purtătoarea palidă e doar context: presetarea prinde varianta exactă pe orice purtătoare."
              : ""}
          </p>
          <div className="mt-1.5 flex flex-col gap-1">
            {selected.parts.map((partValue) => {
              // Semnul bazic însuși se poate schimba din listă:
              // neuma cantitativă, nota martiriei sau semnul de
              // sine stătător — așa se modifică selecția din
              // partitură, nu doar părțile ei. Martiria inițială
              // își păstrează șablonul (identitatea glasului).
              const options = partValue.target === "base"
                ? selected.host?.type === "note"
                  ? [...new Map(PALETTE.flatMap((group) =>
                      group.items.map((item) => [item.q, {
                        value: item.q, label: item.label,
                      }] as const))).values()]
                  : selected.host?.type === "martyria"
                    ? MARTYRIA_NOTES.map((note) => ({
                        value: `Martyria:${note}`,
                        label: `martirie ${noteLabelRo(note)}`,
                      }))
                    : selected.host?.type === "symbol"
                      ? Object.entries(SYMBOL_GLYPH).map(
                          ([content, symbol]) => ({
                            value: `Symbol:${content}`,
                            label: symbol.label,
                          }))
                      : []
                : partOptions(partValue.target);
              const blocked = selected.host?.type === "note"
                && partValue.target !== "base"
                && partValue.target !== "ison"
                && partValue.target !== "vareia"
                && partValue.target !== "stavros"
                && partValue.target !== "breath"
                ? modifierBlockReason(
                    selected.host.q, partValue.target, partValue.value)
                : null;
              return (
                <div key={partValue.target}
                  className={`flex flex-wrap items-center gap-1.5 rounded-lg border px-2 py-1 ${selectedPart === partValue.target ? "border-[#d9a400] bg-[#fff7cc] text-[#5c4300]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
                  <button type="button"
                    aria-pressed={selectedPart === partValue.target}
                    aria-label={`Selectează partea: ${partLabel(partValue)}`}
                    onClick={() => setSelectedPart(partValue.target)}
                    className="flex items-center gap-1.5 text-left text-xs font-semibold">
                    <span className="font-neanes text-[24px] leading-none" aria-hidden>
                      {partValue.target === "base"
                        ? partGlyph({ ...partValue, target: "base" })
                          || (selected.host?.type === "note"
                            ? GLYPH[selected.host.q ?? ""] ?? "?"
                            : selected.host?.type === "symbol"
                              ? SYMBOL_GLYPH[selected.host.content ?? ""]?.glyph ?? "?"
                              : MARTYRIA_GLYPH[selected.host?.note ?? "Pa"]?.note ?? "?")
                        : partGlyph(partValue)}
                    </span>
                    {partLabel(partValue)} · {partValue.side} ·{" "}
                    {partValue.offsetSteps > 0 ? "+" : ""}{partValue.offsetSteps} trepte
                  </button>
                  {options.length > 0 && (
                    <select value={partValue.value}
                      aria-label={`Valoarea părții ${partLabel(partValue)}`}
                      onChange={(e) => {
                        snapshot();
                        const value = e.target.value;
                        if (partValue.target === "base") {
                          // Gazda nouă: aceeași formă, alt semn
                          // bazic; părțile și așezarea rămân ale
                          // tale (cele interzise pe noua gazdă se
                          // semnalează galben, nu se scriu).
                          const host = { ...(selected.host ?? {}) };
                          if (host.type === "note") host.q = value;
                          else if (host.type === "martyria") {
                            host.note = value.slice("Martyria:".length);
                          } else if (host.type === "symbol") {
                            host.content = value.slice("Symbol:".length);
                          }
                          updateToken(selected.id, {
                            baseQ: value, host,
                            label: selected.sourceIndex === undefined
                              ? options.find((o) => o.value === value)
                                  ?.label ?? selected.label
                              : selected.label,
                            parts: selected.parts.map((p) =>
                              p.target === "base"
                                ? { ...p, value } : p),
                          });
                          return;
                        }
                        updatePart(selected, partValue.target, {
                          value,
                          // Varianta nouă pornește de la reglarea ei
                          // salvată (0 = poziția automată), nu o
                          // moștenește pe a variantei anterioare.
                          offsetSteps: presetSteps(
                            selected.baseQ, partValue.target, value),
                        });
                        if (partValue.target === "root"
                          && selected.host) {
                          updateToken(selected.id, {
                            host: { ...selected.host, rootSign: value },
                          });
                        }
                      }}
                      className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-xs">
                      {options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                      {!options.some((o) => o.value === partValue.value) && (
                        <option value={partValue.value}>
                          {partValue.value} (valoare din fișier)
                        </option>
                      )}
                    </select>
                  )}
                  {partValue.target !== "base"
                    && selected.baseQ !== "*" && (
                    <button type="button"
                      aria-label={`Scoate partea ${partLabel(partValue)} din compunere`}
                      onClick={() => {
                        snapshot();
                        updateToken(selected.id, {
                          parts: selected.parts.filter(
                            (p) => p.target !== partValue.target),
                        });
                        setSelectedPart(null);
                      }}
                      className="rounded-md border border-[var(--border)] px-1.5 py-1 text-xs">
                      <X size={13} aria-hidden />
                    </button>
                  )}
                  {blocked && (
                    <span className="w-full text-[11px] font-medium text-[#92400e]">
                      {blocked}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-1.5 flex flex-wrap gap-1" aria-label="Adaugă parte în compunere">
            {PART_ADD.filter((add) =>
              !selected.parts.some((p) => p.target === add.target)
              && (selected.host?.type === "martyria"
                || selected.host?.type === "modekey"
                ? ["root", "fthora", "tempo"].includes(add.target)
                : selected.host?.type === "note"
                  && selected.baseQ !== "*"
                  ? !["root", "tempo"].includes(add.target)
                  : false))
              .map((add) => (
                <button key={add.target} type="button"
                  aria-label={`Adaugă ${add.label} în compunere`}
                  onClick={() => {
                    snapshot();
                    updateToken(selected.id, {
                      parts: [...selected.parts, {
                        target: add.target, value: add.value,
                        side: sideForPart(add.target, add.value),
                        offsetSteps: presetSteps(
                          selected.baseQ, add.target, add.value),
                      }],
                    });
                    setSelectedPart(add.target);
                  }}
                  className="flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium">
                  <Plus size={11} aria-hidden /> {add.label}
                </button>
              ))}
          </div>

          <label className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium">
            Spațierea compunerii: {formatGapMm(gapMm)} mm
            <input type="range" min={NEUME_GAP_MIN_MM} max={NEUME_GAP_MAX_MM}
              step={0.25} value={gapMm}
              aria-label="Spațierea laterală a compunerii, în milimetri"
              onChange={(e) => setGapMm(clampNeumeGapMm(Number(e.target.value)))}
              className="min-w-36 flex-1" />
            <span className="text-[var(--dim)]">
              standard −0,75 mm, sub 0 ca în Neanes
            </span>
          </label>

          {warnings.length > 0 && (
            <div role="status" aria-label="Avertismente de dezordine"
              className="suggestion-yellow mt-2 rounded-lg border px-2.5 py-1.5 text-xs leading-snug">
              <p className="font-bold">Dezordine de prevenit:</p>
              <ul className="list-disc pl-4">
                {warnings.map((warning) => <li key={warning}>{warning}</li>)}
              </ul>
            </div>
          )}

          <div className="mt-2 flex flex-wrap gap-1.5">
            {selected.sourceComposition && scoreIndices.length > 0 && (
              <button type="button"
                aria-label={`Aplică modificarea de pe planșă selecției din partitură (${scoreIndices.length} ${scoreIndices.length === 1 ? "element" : "elemente"})`}
                onClick={() => {
                  const original = selected.sourceComposition;
                  if (!original) return;
                  const applied = props.onApplyToSelection(
                    scoreIndices, original, composition);
                  // Compunerea aplicată devine noua stare de
                  // plecare: o a doua modificare se socotește
                  // față de ea, nu față de forma inițială.
                  updateToken(selected.id, {
                    sourceComposition: JSON.parse(
                      JSON.stringify(composition)) as SignComposition,
                  });
                  setMessage(applied);
                  props.onNotice(applied);
                }}
                className="flex items-center gap-1 rounded-lg bg-[var(--gold)] px-3 py-2 text-xs font-bold text-[#2a1f00]">
                <Check size={14} aria-hidden />
                Aplică selecției din partitură ({scoreIndices.length})
              </button>
            )}
            <button type="button" disabled={save.isPending}
              onClick={() => save.mutate(false)}
              aria-label="Salvează compunerea ca presetare și exemplu de antrenare"
              className="flex items-center gap-1 rounded-lg border border-[var(--gold)] px-3 py-2 text-xs font-bold disabled:opacity-45">
              {save.isPending
                ? <Loader2 size={14} className="animate-spin" aria-hidden />
                : <Check size={14} aria-hidden />}
              Salvează compunerea (presetare + antrenare)
            </button>
            <button type="button" disabled={save.isPending}
              onClick={() => save.mutate(true)}
              aria-label="Salvează și aplică compunerea întregii partituri dintr-o apăsare"
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--on-accent)] disabled:opacity-45">
              {save.isPending
                ? <Loader2 size={14} className="animate-spin" aria-hidden />
                : <ShieldCheck size={14} aria-hidden />}
              Aplică întregii partituri
            </button>
          </div>
        </section>
      ) : (
        <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-xs">
          Selectează o formă de pe planșă ca să-i antrenezi compunerea.
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-1.5 text-xs leading-snug">
          {message}
        </p>
      )}
    </div>
  );
}

export function DiezPanel(props: SignBoardProps & {
  onOpenBoard?: () => void;
}) {
  const queryClient = useQueryClient();
  const [check, setCheck] = useState<DiezCheck | null>(null);
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [sourceResults, setSourceResults] = useState<Array<{
    kind: string; title: string; body: string; citation: string;
  }>>([]);
  const [searching, setSearching] = useState(false);

  const runCheck = () => {
    const result = checkDiez(props.elements, props.pageSetup, {
      modeLabel: props.modeLabel,
      suggestionsOpen: props.suggestionsOpen,
    });
    setCheck(result);
    setConfirmed(new Set());
    const summary = `Diez: scor de îngrijire ${result.scorePercent}% pe „${props.documentTitle}” (${result.notes} neume); `
      + result.results.map((r) => `${r.rule.title} ${r.points}/10`).join(", ")
      + ". Corecțiile se aplică doar cu confirmarea lui Stefan.";
    setMessage(summary);
    void api.recordDiezCheck({
      scorePercent: result.scorePercent,
      summary: summary.slice(0, 600),
      detailJson: JSON.stringify(result.results.map((r) => ({
        id: r.rule.id, points: r.points, detail: r.detail,
        indices: r.indices, fixable: r.fixable,
      }))).slice(0, 6000),
      documentId: props.documentId,
      documentTitle: props.documentTitle,
    }).then(() => {
      void queryClient.invalidateQueries({ queryKey: ["learning"] });
      void queryClient.invalidateQueries({ queryKey: ["training"] });
    }).catch(() => undefined);
  };

  const searchSources = async (text: string) => {
    const clean = text.trim();
    if (!clean || searching) return;
    setSearching(true);
    try {
      const result = await api.searchDiezSources({ query: clean, limit: 12 });
      setSourceResults(result.results);
      if (result.results.length === 0) {
        setMessage(`Diez a căutat „${clean}” în surse: nimic găsit în corpusul instalat.`);
      }
    } catch {
      setMessage("Căutarea în surse a eșuat acum; corpusul rămâne în Dezvoltator.");
    } finally {
      setSearching(false);
    }
  };

  const fixable = check?.results.filter((r) => r.fixable) ?? [];
  // Antrenarea autonomă Diez, vizibilă în Dezvoltator: lecții,
  // memorie, compuneri, scor, cod în coadă, librării învățate.
  const diezStatus = useQuery({
    queryKey: ["diez-status"],
    queryFn: () => api.getDiezStatus({}),
  });

  return (
    <section aria-label="Modelul structural prestabilit Diez"
      className="flex flex-col gap-2 p-3 font-ui text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-xs leading-snug text-[var(--dim)]">
          <strong className="text-[var(--text)]">Diez</strong> — model
          structural prestabilit: 10 reguli presetate de îngrijire,
          fiecare cu sursa ei din corpus. Verifică partitura, raportează
          scorul de îngrijire și propune corecții galbene; aplică doar
          cu confirmarea ta.
        </p>
        {props.onOpenBoard && (
          <button type="button" onClick={props.onOpenBoard}
            aria-label="Deschide planșa de antrenare a semnelor"
            className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--on-accent)]">
            Planșă
          </button>
        )}
        <button type="button" onClick={runCheck}
          aria-label="Verifică partitura cu modelul Diez și arată scorul de îngrijire"
          className="flex items-center gap-1 rounded-lg border border-[var(--gold)] px-3 py-2 text-xs font-bold">
          <ShieldCheck size={14} aria-hidden /> Verifică partitura
        </button>
      </div>


      {diezStatus.data && (
        <section aria-label="Antrenarea autonomă Diez și librăriile învățate"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
          <h3 className="text-[13px] font-bold">
            Antrenare autonomă Diez · în spate
          </h3>
          <p className="mt-0.5 text-xs leading-snug">
            {diezStatus.data.lessons} lecții Diez · {diezStatus.data.memories}{" "}
            memorii active · {diezStatus.data.compositions} compuneri
            presetate de pe planșă · ultimul scor de îngrijire{" "}
            {diezStatus.data.lastCareScore === null
              ? "nemăsurat încă" : `${diezStatus.data.lastCareScore}%`} ·{" "}
            {diezStatus.data.codeProposalsQueued} propuneri de cod în
            coadă · {diezStatus.data.trainingAgents} subagenți ·{" "}
            {diezStatus.data.trainingSources} surse ·{" "}
            {diezStatus.data.theoryRules.toLocaleString("ro-RO")} reguli
            Theoreticon.
          </p>
          <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
            {diezStatus.data.autonomy}
          </p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Librării din care învață singur
          </p>
          <ul className="mt-0.5 list-disc pl-4 text-xs leading-snug">
            {diezStatus.data.libraries.map((library) => (
              <li key={library}>{library}</li>
            ))}
          </ul>
          {diezStatus.data.recent.length > 0 && (
            <>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
                Ultimele lecții Diez
              </p>
              <ul className="mt-0.5 space-y-0.5 text-xs leading-snug">
                {diezStatus.data.recent.map((lesson, index) => (
                  <li key={`${lesson.title}-${index}`}>
                    {new Date(lesson.createdAt).toLocaleDateString("ro-RO")}
                    {" — "}{lesson.title}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
            În chat: „diez scrie cod: …” — codul apare vizibil ca model
            de creare, cu diff/test/scor în coada Administratorului;
            aplicarea cere acordul tău de creator.
          </p>
        </section>
      )}
      {check && (
        <div role="status" aria-label={`Scor de îngrijire Diez: ${check.scorePercent}%`}
          className="flex items-center gap-3 rounded-xl border border-[var(--gold)] bg-[var(--surface-2)] px-3 py-2">
          <span className="text-3xl font-bold">{check.scorePercent}%</span>
          <span className="min-w-0 flex-1">
            <span className="block h-2 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
              <span className="progress-fill block h-full rounded-full bg-[var(--gold)]"
                style={{ width: `${check.scorePercent}%` }} />
            </span>
            <span className="mt-1 block text-xs text-[var(--dim)]">
              scor de îngrijire · {check.notes} neume · 10 reguli Diez
            </span>
          </span>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        {(check?.results ?? DIEZ_RULES.map((rule) => ({
          rule, points: -1, status: "bine" as const, detail: rule.rule,
          indices: [] as number[], fixable: false, fixLabel: "",
        }))).map((result) => (
          <article key={result.rule.id}
            className={`rounded-lg border px-2.5 py-2 ${result.points >= 0 && result.status !== "bine" ? "border-[#d9a400] bg-[#fffdf0] text-[#422006]" : "border-[var(--border)] bg-[var(--surface-2)]"}`}>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h3 className="text-[13px] font-bold">{result.rule.title}</h3>
              {result.points >= 0 && (
                <span className="text-xs font-semibold">
                  {result.points}/10 · {result.status === "bine"
                    ? "bine" : result.status === "atentie"
                      ? "atenție" : "de corectat"}
                </span>
              )}
              <span className="flex-1" />
              <button type="button"
                aria-label={`Caută sursa regulii: ${result.rule.title}`}
                onClick={() => {
                  setQuery(result.rule.query);
                  void searchSources(result.rule.query);
                }}
                className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold">
                <BookOpen size={11} aria-hidden /> Caută sursa
              </button>
            </div>
            <p className="mt-0.5 text-xs leading-snug">
              {check ? result.detail : result.rule.rule}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug opacity-75">
              Sursă: {result.rule.source}
            </p>
            {result.indices.length > 0 && (
              <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
                <span className="suggestion-flag rounded px-1 font-bold">
                  sugestie galbenă
                </span>
                {result.indices.slice(0, 8).map((index) => (
                  <button key={index} type="button"
                    aria-label={`Selectează în partitură poziția ${index + 1} semnalată de regula ${result.rule.title}`}
                    onClick={() => props.onSelectElement(index)}
                    className="rounded-full border border-[#d9a400] bg-[#fff7cc] px-1.5 py-0.5 font-semibold text-[#5c4300]">
                    poziția {index + 1}
                  </button>
                ))}
              </p>
            )}
            {result.fixable && (
              <label className="mt-1.5 flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox"
                  checked={confirmed.has(result.rule.id)}
                  aria-label={`Confirm corecția Diez: ${result.fixLabel}`}
                  onChange={(e) => setConfirmed((prev) => {
                    const next = new Set(prev);
                    if (e.target.checked) next.add(result.rule.id);
                    else next.delete(result.rule.id);
                    return next;
                  })} />
                Confirm: {result.fixLabel}
              </label>
            )}
          </article>
        ))}
      </div>

      {check && fixable.length > 0 && (
        <button type="button" disabled={confirmed.size === 0}
          aria-label="Aplică corecțiile Diez confirmate de tine"
          onClick={() => {
            const applied = props.onApplyDiezFixes([...confirmed]);
            setMessage(applied);
            props.onNotice(applied);
            setConfirmed(new Set());
            setCheck(checkDiez(props.elements, props.pageSetup, {
              modeLabel: props.modeLabel,
              suggestionsOpen: props.suggestionsOpen,
            }));
          }}
          className="flex items-center justify-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--on-accent)] disabled:opacity-45">
          <Check size={14} aria-hidden />
          Aplică corecțiile confirmate ({confirmed.size})
        </button>
      )}

      <form className="flex gap-1.5"
        onSubmit={(e) => { e.preventDefault(); void searchSources(query); }}>
        <label className="flex min-w-0 flex-1 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2">
          <Search size={14} aria-hidden />
          <input {...FIELDS.searchDiezSources.query}
            value={query} onChange={(e) => setQuery(e.target.value)}
            aria-label="Diez caută în surse: Theoreticon, Ionașcu, Konstantinou, Neanes"
            placeholder="Diez caută în surse…"
            className="min-h-0 w-full bg-transparent py-1.5 text-sm outline-none" />
        </label>
        <button type="submit" disabled={searching || !query.trim()}
          aria-label="Caută în sursele Diez"
          className="flex items-center gap-1 rounded-lg border border-[var(--gold)] px-3 py-1.5 text-xs font-bold disabled:opacity-45">
          {searching
            ? <Loader2 size={14} className="animate-spin" aria-hidden />
            : <Search size={14} aria-hidden />}
          Caută
        </button>
      </form>
      {sourceResults.length > 0 && (
        <div aria-label="Rezultate din surse, cu citare"
          className="flex flex-col gap-1.5">
          {sourceResults.map((result, index) => (
            <article key={`${result.citation}-${index}`}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
                {result.kind}
              </p>
              <h3 className="text-[13px] font-bold">{result.title}</h3>
              <p className="mt-0.5 text-xs leading-snug">{result.body}</p>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--dim)]">
                [{result.citation}]
              </p>
            </article>
          ))}
        </div>
      )}
      {message && (
        <p role="status" className="rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-1.5 text-xs leading-snug">
          {message}
        </p>
      )}
    </section>
  );
}

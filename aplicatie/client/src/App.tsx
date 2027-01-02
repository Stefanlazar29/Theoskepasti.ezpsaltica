import { memo, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  AlignJustify, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Brain,
  Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ClipboardPaste,
  ClipboardType, Copy, Download, Flag,
  FileUp, FolderDown, GraduationCap, History, Library, Loader2,
  Images, LayoutGrid, ListMusic, ListTodo, MessageSquare, MoveHorizontal, MoveVertical, Music, Pin, Play, Plus, RotateCcw, Save, Scale,
  Redo2, Search, Send, Settings, ShieldCheck, Sparkles, Square, Trash2, TriangleAlert, Undo2, Upload, Wrench, X
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { buildWorkspaceZip } from "./localWorkspace";
import { CATEGORY_KEYS, keyboardAction } from "./neanesKeyboard";
import { canonNeumeQ, measuredNext } from "./syntaxSuggest";
import { axionReportIssues, AXION_REPORT_SUMMARY } from "./axionReport";
import { TheoryPanel } from "./TheoryPanel";
import { TrainingPanel } from "./TrainingPanel";
import { TaskSidebar } from "./TaskSidebar";
import { DiezPanel, SignBoard } from "./SignBoard";
import {
  applyCompositionDiffToSelection, applyCompositionToElements,
  applyDiezFixes, checkDiez,
  compositionLabel, type SignComposition,
} from "./diez";
import { FigurinesPanel, MartyriaGlyph, ScalePanel } from "./ModesPanel";
import {
  MARTYRIA_ROOT_GLYPH, MARTYRIA_SCALES, MODE_VARIANTS,
  ROOT_SIGN_LABEL_RO, isKnownMartyriaScale, martyriaRootFor,
  martyriaScaleFor, martyriaScaleLabelRo, modeVariantById,
  normalizeRootSignName, rootSignForScaleNote,
  type ModeVariant,
} from "./modes";
import {
  corpusPlacementReport, placeAccordingToCorpus,
} from "./corpusPlacement";
import {
  applyMartyriaProposals,
  ANALYSIS_AGENTS,
  auditMartyriae, buildAnalysisSuggestions, buildVideoSteps,
  correctScoreAdmin, correctTextAdmin, findScoreIssues, fixForIssue,
  issueExplanation, loadAdminPermissions, loadModelProfile, mergeIssues,
  modelProfileLabel, modelProfilePromptText, runAnalysis,
  saveAdminPermissions, saveModelProfile,
  type AdminPermissions, type AnalysisAgentId, type AnalysisId,
  type AnalysisSuggestion, type ModelProfile, type MartyriaProposal,
  type ScoreIssue, type VideoStep,
} from "./aiAdmin";
import {
  CHAT_PROGRESS_STAGES, DIORTOSIS_PROGRESS_STAGES,
  EVOLUTION_PROGRESS_STAGES, ProgressBubble, TRANSCRIBE_PROGRESS_STAGES,
  useStagedProgress,
} from "./progress";
import {
  ACCIDENTAL_OPTIONS, BARLINE_GLYPH, BARLINE_OPTIONS, FTHORA_OPTIONS,
  SECONDARY_ACCIDENTAL_OPTIONS, SECONDARY_FTHORA_OPTIONS,
  SECONDARY_GORGON_OPTIONS, TERTIARY_ACCIDENTAL_OPTIONS,
  TERTIARY_FTHORA_OPTIONS,
  GLYPH, GORGON_OPTIONS, applyBarlineAction, barlineLabel,
  hostBarlineState, isBarlineAbove,
  ISON_GLYPH, MARTYRIA_GLYPH, MODIFIER_GLYPH, MODIFIER_PALETTE, NOTE_GREEK,
  OFFSET_TARGETS, PALETTE, SYMBOL_GLYPH, TIME_OPTIONS, VOCAL_OPTIONS,
  accidentalGlyph, isRestNeume,
  clampOffset, cycleGorgon, cycleKlasma, defaultGorgon, elementsToByzx, fthoraGlyph,
  klasmaPlacement, componentBlockReason, componentModifierPatch,
  hasInnerComponent, innerComponentQ, type InnerNeumeSlot,
  elementBaseKey, elementWidthEm, gorgonGlyph, gorgonLabel, lineWidthEm, modifierBlockReason, neumeName,
  normalizeElements, normalizeNoteModifiers, offsetComboKey, offsetSide,
  migrateLegacyQIdentity, Q_IDENTITY_VERSION,
  offsetSignValue, offsetTransform, pageDimensionsMm, parseByzx,
  parsePageSetup, NEUME_SIZE_MAX, NEUME_SIZE_MIN, NEUME_SIZE_PRESETS,
  NEUME_GAP_STANDARD_MM, NEUME_GAP_MIN_MM, NEUME_GAP_MAX_MM,
  deriveModeVariantId, formatGapMm, modekeyFthoraForVariant,
  presentOffsetTargets, signPlacement, martyriaPlacement,
  stepFrequency, timeGlyph, vocalGlyph, INTERVAL, noteStep,
  MARTYRIA_NOTES, canonicalNoteName, isKnownNoteName,
  noteLabelRo, recalcAutoMartyriae, stepName,
  ACCEPTS_LYRICS_LABEL, effectiveAcceptsLyrics, nextSyllableIndex,
  MEASURE_NUMBERS, measureNumberGlyph, measureNumberLabel,
  measureNumberText, nextMeasureNumber,
  TEMPO_ABOVE_OPTIONS, TEMPO_SIDE_OPTIONS, tempoGlyph, tempoLabelRo,
  type AcceptsLyrics, type BarlineEntry,
  type ModifierItem, type OffsetTarget, type PageSetup, type ScoreElement,
} from "./neumes";
import { diffNeanesVersions } from "./neanesDiff";
import { scoreToPdf } from "./pdfExport";

const FIELDS = actionFields<typeof Actions>();
// Fonturile (Neanes pentru neume, GFS Didot pentru textul grecesc) sunt
// încorporate ca data URI în fonts.css — vezi comentariul de acolo. Nu se
// încarcă din fișiere externe: dacă încărcarea eșua, neumele dispăreau.
type State = ApiResponse<typeof api, "getState">;
type DocData = ApiResponse<typeof api, "getDocument">;
type CorpusProposal = ApiResponse<typeof api, "extractCorpusImage">;

function readFileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.includes(",") ? result.split(",")[1] ?? "" : result);
    };
    reader.onerror = () => reject(new Error("Fișierul nu a putut fi citit."));
    reader.readAsDataURL(file);
  });
}

function downloadText(filename: string, text: string, mime = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

let uidCounter = 0;
function uid(prefix = "el"): string {
  uidCounter += 1;
  return `${prefix}-${Date.now()}-${uidCounter}`;
}

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [documentId, setDocumentId] = useState<number | null>(null);
  const seededRef = useRef(false);
  const theoryRef = useRef(false);

  const populate = useMutation({
    mutationFn: () => api.populateInitial({}),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["state"] });
      if (result.documentId) setDocumentId(result.documentId);
    },
    onError: () => {},
  });

  const installTheory = useMutation({
    mutationFn: () => api.installTheoryCorpus({}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["state"] });
      void queryClient.invalidateQueries({ queryKey: ["theory-stats"] });
    },
    onError: () => {},
  });

  useEffect(() => {
    if (!state.data || theoryRef.current) return;
    if (state.data.theoryRules < 1664 || state.data.theoryTerms < 794) {
      theoryRef.current = true;
      installTheory.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.data]);

  useEffect(() => {
    if (!state.data || seededRef.current) return;
    if (state.data.documents.length === 0) {
      seededRef.current = true;
      populate.mutate();
    } else if (documentId === null) {
      setDocumentId(state.data.documents[0]?.id ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.data]);

  const docQuery = useQuery({
    queryKey: ["document", documentId],
    queryFn: () => api.getDocument({ id: documentId ?? 0 }),
    enabled: documentId !== null,
  });

  if (state.isPending) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <p className="flex items-center gap-2 px-4 py-10 font-ui text-sm">
          <Loader2 className="animate-spin" size={18} /> Se deschide Kratima…
        </p>
      </div>
    );
  }
  if (state.error || !state.data) {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-4 py-10 text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <p role="alert" className="font-ui text-sm">Aplicația nu a putut încărca datele. Reîncearcă.</p>
        <button type="button" className="mt-3 rounded-lg bg-[var(--accent)] px-4 py-2 font-ui text-sm text-[var(--on-accent)]"
          onClick={() => void state.refetch()}>
          Reîncearcă
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {docQuery.data && documentId !== null ? (
        <Editor
          key={documentId}
          state={state.data}
          docData={docQuery.data}
          onSelectDocument={setDocumentId}
        />
      ) : (
        <div className="px-4 py-10">
          <p className="flex items-center gap-2 font-ui text-sm">
            <Loader2 className="animate-spin" size={18} />
            {populate.isPending ? "Se încarcă Axionul lui Stanitsas și glosarul de pornire…" : "Se deschide partitura…"}
          </p>
          {state.data.documents.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {state.data.documents.map((d) => (
                <button key={d.id} type="button" onClick={() => setDocumentId(d.id)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-ui text-sm">
                  {d.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

type Proposal = {
  syllables: Record<number, string>;
  romanianText: string;
  explanation: string;
  greekText: string;
};

// ---- Istoricul de învățare (client) ----
// Fiecare editare trece prin updateElements, care compară starea de
// dinainte cu cea de după și transformă diferența în evenimente de
// învățare: unde a fost mișcată neuma (poziție, rând, vecini, silabă),
// cum a fost așezată (semn bazic, semne temporale sus/jos, reglaj fin
// vertical) — plus cererile către AI, înregistrate pe server.
type LearningEventInput = {
  clientEventId: string;
  kind: string;
  summary: string;
  detailJson?: string;
  beforeJson?: string;
  afterJson?: string;
  elementId?: string;
  elementIndex?: number | null;
  selectionLabel?: string;
  coalesceKey?: string;
};
type PlacementPreset = State["placementPresets"][number];

// Propagarea unei prestabilite confirmate la toate neumele de același
// tip/categorie: descriptorul combinației, cererea de propagare și
// schimbarea completă (pentru Undo/Redo: neume + preset).
type PresetDescriptor = {
  baseQ: string;
  signKind: OffsetTarget;
  signValue: string;
  side: string;
};
type PresetPropagationRequest = {
  descriptor: PresetDescriptor;
  offsetSteps: number;
  label: string;
  selectedElementId?: string;
};
type PresetChange = {
  presetId: number;
  descriptor: PresetDescriptor;
  before: { existed: boolean; offsetSteps: number; status: string };
  after: { existed: boolean; offsetSteps: number; status: string };
  documentsBefore: Array<{ id: number; elementsJson: string }>;
  documentsAfter: Array<{ id: number; elementsJson: string }>;
};
type HistoryEntry = {
  elements: string;
  presetChange?: PresetChange;
  // Așezarea conform corpusului poate readuce și spațierea la standardul sub 0 mm;
  // Undo/Redo readuc atunci și setările paginii de dinainte/după.
  pageSetup?: string;
};

function presetDescriptorFor(
  el: ScoreElement, target: OffsetTarget,
): PresetDescriptor {
  const signValue = offsetSignValue(el, target);
  const baseQ = elementBaseKey(el);
  return {
    baseQ, signKind: target, signValue,
    side: offsetSide(target, signValue),
  };
}

function elementLabel(el: ScoreElement | undefined): string {
  if (!el) return "—";
  if (el.type === "note") {
    return `${neumeName(el.q)}${el.lyrics ? ` «${el.lyrics}»` : ""}${el.measureNumber ? ` (${measureNumberLabel(el.measureNumber)})` : ""}`;
  }
  if (el.type === "martyria") {
    const tempo = el.tempo ?? el.tempoLeft ?? el.tempoRight;
    return `martirie ${noteLabelRo(el.note)}${tempo ? `, ${tempoLabelRo(tempo)}` : ""}${el.alignRight ? " (aliniată la dreapta)" : ""}${el.auto ? " (auto)" : ""}`;
  }
  if (el.type === "modekey") return `martirie inițială ${el.content ?? ""}`;
  if (el.type === "text") return `text «${(el.content ?? "").slice(0, 40)}»`;
  if (el.type === "dropcap") return `inițială ${el.content ?? ""}`;
  if (el.type === "barline") return barlineLabel(el.content);
  if (el.type === "pagebreak") return "rupere de pagină";
  if (el.type === "symbol") return SYMBOL_GLYPH[el.content ?? ""]?.label ?? "semn";
  return el.type;
}

function positionInfo(elements: ScoreElement[], index: number) {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < index && i < elements.length; i += 1) {
    const el = elements[i];
    if (el && (el.lineBreak || el.type === "text" || el.type === "modekey" ||
      el.type === "pagebreak")) {
      line += 1;
      lineStart = i + 1;
    }
  }
  const lineLyrics = elements.slice(lineStart, index + 6)
    .filter((el) => el.type === "note")
    .map((el) => el.lyrics ?? "")
    .join("")
    .slice(0, 60);
  return {
    index,
    position: index + 1,
    line,
    positionInLine: index - lineStart + 1,
    previous: elementLabel(elements[index - 1]),
    next: elementLabel(elements[index + 1]),
    lineLyrics,
  };
}

function positionText(elements: ScoreElement[], index: number): string {
  const info = positionInfo(elements, index);
  return `poziția ${info.position}, rândul ${info.line} (al ${info.positionInLine}-lea semn), între ${info.previous} și ${info.next}`;
}

const FIELD_LABELS: Record<string, string> = {
  q: "neuma", lyrics: "silaba", ison: "isonul", gorgon: "gorgonul",
  time: "timpul", fthora: "fthora", vocal: "expresia vocală",
  accidental: "diesis/yfesis", vareia: "vareia", stavros: "stavrosul",
  breath: "respirația", lineBreak: "capătul de rând", melisma: "melisma",
  hyphen: "cratima", uncertain: "marcajul nesigur", note: "nota",
  acceptsLyrics: "acceptarea silabei",
  measureNumber: "numărul de măsură",
  content: "conținutul", rootSign: "semnul de rădăcină",
  alignRight: "alinierea la dreapta a martiriei",
  auto: "martiria auto-calculată",
  martyriaNeume: "neuma atașată martiriei",
  tempo: "tempo deasupra martiriei",
  tempoLeft: "tempo în stânga martiriei",
  tempoRight: "tempo în dreapta martiriei",
  secondaryGorgon: "gorgonul secundar",
  secondaryFthora: "fthora secundară",
  tertiaryFthora: "fthora terțiară",
  secondaryAccidental: "diesis/yfesis secundar",
  tertiaryAccidental: "diesis/yfesis terțiar",
};
const SIGN_FIELDS = new Set([
  "ison", "gorgon", "time", "fthora", "vocal", "accidental",
  "vareia", "stavros", "breath",
  "secondaryGorgon", "secondaryFthora", "tertiaryFthora",
  "secondaryAccidental", "tertiaryAccidental",
]);

function fieldValueText(field: string, value: unknown): string {
  if (field === "acceptsLyrics"
    && (value === undefined || value === null)) return "implicit";
  if (value === undefined || value === null || value === "" || value === false) {
    return "—";
  }
  if (value === true) return "pus";
  if (field === "q") return neumeName(String(value));
  if (field === "acceptsLyrics") {
    return ACCEPTS_LYRICS_LABEL[value as AcceptsLyrics] ?? String(value);
  }
  if (field === "measureNumber") {
    return measureNumberText(String(value));
  }
  if (field === "note" || field === "ison") {
    return noteLabelRo(String(value));
  }
  if (field === "martyriaNeume") return neumeName(String(value));
  return String(value);
}

function offsetStepsText(steps: number): string {
  if (steps === 0) return "poziția automată (0 trepte)";
  return `${Math.abs(steps)} ${Math.abs(steps) === 1 ? "treaptă" : "trepte"} mai ${steps < 0 ? "sus" : "jos"} (${steps > 0 ? "+" : ""}${steps})`;
}

// Diferența dintre două stări ale partiturii, ca evenimente de învățare.
function diffElements(
  before: ScoreElement[], after: ScoreElement[],
  options: { kindOverride?: string; suppressOffsetLearning?: boolean } = {},
): LearningEventInput[] {
  const events: LearningEventInput[] = [];
  const beforeById = new Map(before.map((el, i) => [el.id, { el, index: i }]));
  const afterById = new Map(after.map((el, i) => [el.id, { el, index: i }]));
  const push = (event: Omit<LearningEventInput, "clientEventId">) => {
    events.push({
      ...event,
      kind: options.kindOverride ?? event.kind,
      clientEventId: uid("learn"),
    });
  };

  for (const [id, { el, index }] of afterById) {
    if (beforeById.has(id)) continue;
    push({
      kind: el.type === "note" ? "neuma_inserata" : "element_inserat",
      summary: `${el.type === "note" ? "Neumă inserată" : "Element inserat"}: ${elementLabel(el)} la ${positionText(after, index)}`,
      detailJson: JSON.stringify({
        element: el, ...positionInfo(after, index),
      }),
      afterJson: JSON.stringify(el),
      elementId: id, elementIndex: index,
    });
  }
  for (const [id, { el, index }] of beforeById) {
    if (afterById.has(id)) continue;
    push({
      kind: el.type === "note" ? "neuma_stearsa" : "element_sters",
      summary: `${el.type === "note" ? "Neumă ștearsă" : "Element șters"}: ${elementLabel(el)} de la ${positionText(before, index)}`,
      detailJson: JSON.stringify({
        element: el, ...positionInfo(before, index),
      }),
      beforeJson: JSON.stringify(el),
      elementId: id, elementIndex: index,
    });
  }

  // Reordonare: ordinea relativă a elementelor comune s-a schimbat.
  const commonBefore = before.filter((el) => afterById.has(el.id)).map((el) => el.id);
  const commonAfter = after.filter((el) => beforeById.has(el.id)).map((el) => el.id);
  if (commonBefore.join("|") !== commonAfter.join("|")) {
    const moved = commonAfter.filter(
      (id, i) => commonBefore[i] !== id).slice(0, 6);
    const movedLabels = moved.map((id) => {
      const from = beforeById.get(id);
      const to = afterById.get(id);
      return `${elementLabel(to?.el)}: poziția ${(from?.index ?? 0) + 1} → ${(to?.index ?? 0) + 1}`;
    });
    push({
      kind: "mutare",
      summary: `Neume mutate în partitură: ${movedLabels.join("; ")}`,
      detailJson: JSON.stringify({ moved: movedLabels }),
      elementId: moved[0] ?? "",
      elementIndex: moved[0] ? afterById.get(moved[0])?.index ?? null : null,
    });
  }

  const changed: Array<{ before: ScoreElement; after: ScoreElement; index: number }> = [];
  for (const [id, { el: afterEl, index }] of afterById) {
    const prev = beforeById.get(id);
    if (!prev) continue;
    if (JSON.stringify(prev.el) !== JSON.stringify(afterEl)) {
      changed.push({ before: prev.el, after: afterEl, index });
    }
  }
  if (changed.length > 14) {
    push({
      kind: "editare_bloc",
      summary: `Editare în bloc: ${changed.length} elemente modificate (ex. ${changed.slice(0, 3).map((c) => elementLabel(c.after)).join(", ")})`,
      detailJson: JSON.stringify({
        changedCount: changed.length,
        sample: changed.slice(0, 12).map((c) => ({
          before: c.before, after: c.after, index: c.index,
        })),
      }),
    });
    return events.slice(0, 60);
  }

  for (const { before: prevEl, after: nextEl, index } of changed) {
    const fields = Object.keys(FIELD_LABELS).filter(
      (field) => JSON.stringify(
        (prevEl as Record<string, unknown>)[field]) !== JSON.stringify(
        (nextEl as Record<string, unknown>)[field]));
    for (const field of fields) {
      const from = (prevEl as Record<string, unknown>)[field];
      const to = (nextEl as Record<string, unknown>)[field];
      const kind = field === "q" ? "neuma_inlocuita"
        : SIGN_FIELDS.has(field) ? "semn_asezat"
          : field === "lyrics" ? "silaba"
            : field === "lineBreak" ? "rand" : "editare";
      push({
        kind,
        summary: `${FIELD_LABELS[field]}: ${fieldValueText(field, from)} → ${fieldValueText(field, to)} pe ${elementLabel(nextEl)} la ${positionText(after, index)}`,
        detailJson: JSON.stringify({
          field, from: from ?? null, to: to ?? null,
          baseQ: nextEl.q ?? nextEl.type,
          element: nextEl, ...positionInfo(after, index),
        }),
        beforeJson: JSON.stringify(prevEl),
        afterJson: JSON.stringify(nextEl),
        elementId: nextEl.id, elementIndex: index,
        coalesceKey: field === "lyrics" || field === "content"
          ? `${nextEl.id}:${field}` : undefined,
      });
    }
    // Reglajul fin vertical, pe fiecare semn în parte, cu combinația
    // exactă din care se învață preseturile de așezare.
    if (!options.suppressOffsetLearning) {
      const targets = new Set<OffsetTarget>([
        ...presentOffsetTargets(prevEl),
        ...presentOffsetTargets(nextEl),
        ...(Object.keys(prevEl.offsets ?? {}) as OffsetTarget[]),
        ...(Object.keys(nextEl.offsets ?? {}) as OffsetTarget[]),
      ]);
      for (const target of targets) {
        const fromSteps = prevEl.offsets?.[target] ?? 0;
        const toSteps = nextEl.offsets?.[target] ?? 0;
        if (fromSteps === toSteps) continue;
        const signValue = offsetSignValue(nextEl, target) ||
          offsetSignValue(prevEl, target);
        const side = offsetSide(target, signValue);
        const baseQ = elementBaseKey(nextEl);
        const targetLabel = OFFSET_TARGETS.find((t) => t.key === target)?.label ?? target;
        push({
          kind: "reglaj_vertical",
          summary: `Mutat ${toSteps < fromSteps ? "mai sus" : "mai jos"}: ${targetLabel}${signValue && target !== "base" ? ` ${signValue}` : ""} (${side}) pe ${elementLabel(nextEl)} → ${offsetStepsText(toSteps)}, la ${positionText(after, index)}`,
          detailJson: JSON.stringify({
            target, baseQ, signValue, side,
            comboKey: offsetComboKey(baseQ, target, signValue, side),
            fromSteps, offsetSteps: toSteps,
            element: nextEl, ...positionInfo(after, index),
          }),
          beforeJson: JSON.stringify(prevEl),
          afterJson: JSON.stringify(nextEl),
          elementId: nextEl.id, elementIndex: index,
          coalesceKey: `offset:${nextEl.id}:${target}`,
        });
      }
    }
  }
  return events.slice(0, 60);
}

function descriptorLabel(descriptor: PresetDescriptor): string {
  const base = descriptor.baseQ === "*"
    ? "simbolul reglat ca semn în sine (pe orice purtătoare)"
    : descriptor.baseQ.startsWith("Martyria:")
      ? `martirie ${noteLabelRo(descriptor.baseQ.slice("Martyria:".length))}`
      : descriptor.baseQ.startsWith("ModeKey:")
        ? `martirie inițială (șablon ${descriptor.baseQ.split(":")[1] ?? ""})`
        : descriptor.baseQ.startsWith("Symbol:")
          ? (SYMBOL_GLYPH[descriptor.baseQ.slice("Symbol:".length)]?.label
            ?? descriptor.baseQ.slice("Symbol:".length))
          : neumeName(descriptor.baseQ);
  const targetLabel = OFFSET_TARGETS.find(
    (t) => t.key === descriptor.signKind)?.label ?? descriptor.signKind;
  return descriptor.signKind === "base"
    ? `${base} (semnul bazic)`
    : `${base} + ${targetLabel}${descriptor.signValue ? ` ${descriptor.signValue}` : ""} (${descriptor.side})`;
}

function presetLabel(preset: PlacementPreset): string {
  return descriptorLabel({
    baseQ: preset.baseQ,
    signKind: preset.signKind as OffsetTarget,
    signValue: preset.signValue,
    side: preset.side,
  });
}

function Editor({ state, docData, onSelectDocument }: {
  state: State;
  docData: DocData;
  onSelectDocument: (id: number | null) => void;
}) {
  const queryClient = useQueryClient();
  const doc = docData.document;
  const [title, setTitle] = useState(doc.title);
  const [author, setAuthor] = useState(doc.author);
  // Identitatea kentemata: documentul salvat cu sensul vechi (fără
  // marcajul qIdentityVersion) se convertește o singură dată la
  // încărcare, păstrând forma desenată; marcajul se salvează cu
  // documentul, ca importurile noi să nu fie întoarse a doua oară.
  const initialSetup = parsePageSetup(doc.pageSetupJson);
  const needsQMigration =
    (initialSetup.qIdentityVersion ?? 0) < Q_IDENTITY_VERSION;
  const loadStoredElements = (elementsJson: string): ScoreElement[] => {
    const parsed = JSON.parse(elementsJson) as ScoreElement[];
    return normalizeElements(needsQMigration
      ? migrateLegacyQIdentity(parsed) : parsed);
  };
  const [mode, setMode] = useState(() => {
    if (doc.mode) return doc.mode;
    // Glasul afișat vine din conținutul partiturii (martiria
    // inițială/scară/ftorale), nu rămâne gol sau din titlu.
    try {
      const els = loadStoredElements(doc.elementsJson);
      const derivedId = deriveModeVariantId(els);
      return MODE_VARIANTS.find((v) => v.id === derivedId)?.label ?? "";
    } catch { return ""; }
  });
  const [language, setLanguage] = useState(doc.language);
  const [status, setStatus] = useState(doc.status);
  const [elements, setElements] = useState<ScoreElement[]>(() => {
    try {
      // Valorile vechi ale semnelor ajutătoare sunt aduse la forma
      // canonică, rădăcinile martiriilor la numele Neanes, iar
      // stavrosul/respirația sunt separate ca neume de sine stătătoare.
      return loadStoredElements(doc.elementsJson);
    } catch { return []; }
  });
  const [pageSetup, setPageSetup] = useState<PageSetup>(() => ({
    ...initialSetup, qIdentityVersion: Q_IDENTITY_VERSION,
  }));
  const [offsetTarget, setOffsetTarget] = useState<OffsetTarget>("base");
  // Varianta de glas curentă: derivată din conținutul partiturii
  // (șablonul/scară/ftoralele martiriei inițiale), nu din titlu —
  // selectorul și scara arată glasul real (Heruvic: glas 2 moale,
  // ftoralele tari de Di sunt modulații de glas 6 scrise în el).
  const modeVariant: ModeVariant = modeVariantById(
    deriveModeVariantId(elements)
    ?? elements.find((el) => el.type === "modekey")?.variant);
  const [paletteSearch, setPaletteSearch] = useState("");
  // Pe telefon căutarea de semne stă ascunsă în antetul paletei (o
  // deschide lupa), ca banda de scriere să arate neumele, nu căutarea.
  const [showPaletteSearch, setShowPaletteSearch] = useState(false);
  // Meniul cu note, ca în VS Code: apăsarea pe grilă/pin îl fixează
  // permanent (implicit fixat); doar nefixat și închis de Stefan se
  // reduce la un simplu buton „Neume” de redeschidere.
  const [palettePinned, setPalettePinned] = useState<boolean>(() => {
    try { return window.localStorage.getItem("kratima-palette-pinned") !== "0"; }
    catch { return true; }
  });
  const [paletteOpen, setPaletteOpen] = useState(true);
  const togglePalettePinned = () => {
    setPalettePinned((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("kratima-palette-pinned", next ? "1" : "0"); } catch { /* rămâne în sesiune */ }
      if (next) setPaletteOpen(true);
      return next;
    });
  };
  const [exportingPdf, setExportingPdf] = useState(false);
  // Silaba fluentă sub neuma selectată: scrii, Enter/Tab trece la
  // următoarea neumă — fără drum prin Instrumente/Proprietăți.
  const [syllableDraft, setSyllableDraft] = useState("");
  const syllableForRef = useRef<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const scoreScrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Array<HTMLElement | null>>([]);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  // Componenta compusei pe care se scriu semnele următoare, ca
  // selectorul de componentă din Neanes (principală / a doua / a
  // treia). Legată de elementul selectat: la altă neumă revine
  // singură la principală, fără butoane permanente noi în față.
  const [innerSlotState, setInnerSlotState] = useState<{
    elementId: string; slot: InnerNeumeSlot;
  } | null>(null);
  const [extendMode, setExtendMode] = useState(false);
  const [paletteMode, setPaletteMode] = useState<"auto" | "insert" | "single">("auto");
  // Chip-urile de predicție (top-3 măsurat pe fișierele lui Stefan)
  // apar doar după inserarea unei neume și rămân legate de ea: la
  // selecție manuală în altă parte dispar, ca să nu inducă în eroare.
  const [predictionAnchorId, setPredictionAnchorId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<"scara" | "figurine" | "proprietati" | "glosar" | "corpus" | "teorie" | "invatare">("scara");
  const [figurineId, setFigurineId] = useState("scara-diatonica");
  const [showSettings, setShowSettings] = useState(false);
  // Planșa Diez: un singur buton vizibil deschide rânduirea liberă
  // a semnelor cu mouse-ul/degetul; fața rămâne minimalistă.
  const [showBoard, setShowBoard] = useState(false);
  // Sidebar-ul de sarcini: un singur buton îl deschide peste
  // partitură (sheet-uri din chatul de cod + dezvoltare autonomă
  // Diez); fața — partitură, paletă, chat — rămâne neaglomerată.
  const [showTaskSidebar, setShowTaskSidebar] = useState(false);
  const [showTools, setShowTools] = useState(false);
  // Chatul: pe desktop coloană înaltă în dreapta, pe toată înălțimea
  // ecranului; pe telefon jos, mai înalt și extensibil dintr-o apăsare.
  const [chatExpanded, setChatExpanded] = useState(false);
  const [showWorkspace, setShowWorkspace] = useState(false);
  const [pendingWorkspaceImport, setPendingWorkspaceImport] =
    useState<{ name: string; text: string } | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [notice, setNotice] = useState("");
  const [presetDialog, setPresetDialog] =
    useState<PresetPropagationRequest | null>(null);
  const [dirty, setDirty] = useState(needsQMigration);
  const PAGE_SETUP_LABELS: Partial<Record<keyof PageSetup, string>> = {
    pageSize: "formatul paginii", orientation: "orientarea",
    marginTop: "marginea sus (mm)", marginBottom: "marginea jos (mm)",
    marginLeft: "marginea stânga (mm)", marginRight: "marginea dreapta (mm)",
    columns: "coloanele", columnGap: "spațiul dintre coloane (mm)",
    neumeGapMm: "spațiul dintre neume (mm)",
    showElementBoxes: "căsuțele elementelor", justify: "justify",
    lineHeight: "înălțimea rândului (mm)", neumeSize: "mărimea neumelor",
    lyricsSize: "mărimea textului", showPageNumbers: "numerele de pagină",
    cleanSheet: "pagina curată",
    headerText: "antetul", footerText: "subsolul",
  };
  const updatePageSetup = (patch: Partial<PageSetup>) => {
    const events: LearningEventInput[] = [];
    for (const [key, value] of Object.entries(patch)) {
      const from = pageSetup[key as keyof PageSetup];
      if (JSON.stringify(from) === JSON.stringify(value)) continue;
      events.push({
        clientEventId: uid("learn"),
        kind: "asezare_pagina",
        summary: `Așezare pagină: ${PAGE_SETUP_LABELS[key as keyof PageSetup] ?? key} ${String(from)} → ${String(value)}`,
        detailJson: JSON.stringify({ field: key, from, to: value }),
        coalesceKey: `page:${key}`,
      });
    }
    if (events.length > 0) queueLearningEvents(events);
    setPageSetup((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const [martyriaReport, setMartyriaReport] = useState<string[]>([]);
  // Profilul de administrator al modelului AI: permisiuni simple,
  // comutabile în Setări > Modelul AI, păstrate pe acest dispozitiv.
  // Stefan rămâne stăpân: corecțiile se raportează în chat, se anulează
  // cu Undo, nesigurul se propune, martiriile se corectează doar cu
  // confirmarea lui.
  const [adminPerms, setAdminPerms] = useState<AdminPermissions>(
    () => loadAdminPermissions());
  const updateAdminPerms = (patch: Partial<AdminPermissions>) => {
    setAdminPerms((prev) => {
      const next = { ...prev, ...patch };
      saveAdminPermissions(next);
      return next;
    });
  };
  // Profilul modelului (Administrator / Student), setat din secțiunea
  // de setări a chatului (rotița din antetul chatului) și păstrat pe
  // dispozitiv. Studentul nu aplică singur corecții: verifică, explică
  // și așteaptă confirmarea lui Stefan („Aplică totuși”).
  const [modelProfile, setModelProfile] = useState<ModelProfile>(
    () => loadModelProfile());
  const updateModelProfile = (profile: ModelProfile) => {
    setModelProfile(profile);
    saveModelProfile(profile);
  };
  const [showChatSettings, setShowChatSettings] = useState(false);
  const [pendingStudent, setPendingStudent] = useState<{
    kind: "partitura" | "text" | "corpus" | "justify" | "toate" | "formatare";
    label: string;
  } | null>(null);
  const [martyriaBadIndices, setMartyriaBadIndices] = useState<number[]>([]);
  const [martyriaProposals, setMartyriaProposals] =
    useState<MartyriaProposal[]>([]);
  // Selector pe neumă: neuma se selectează automat (aurie) și Kratima
  // întreabă „Capăt de rând?” cu Da/Nu și numărătoare de 3 secunde.
  // Fără răspuns și fără paragraf nou selectat, rândurile se leagă
  // automat (curgere continuă), cu mesaj discret și Undo. Orice altă
  // apăsare oprește numărătoarea.
  const [lineEndPrompt, setLineEndPrompt] = useState<{
    index: number; secondsLeft: number | null;
  } | null>(null);
  const lineEndTimerRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  // Greșelile selectate pe rând: toate încadrate roșu, navigare
  // Următoarea/Anterioara, explicația în chat.
  const [issuesActive, setIssuesActive] = useState(false);
  const [issueCursor, setIssueCursor] = useState(0);
  // Analiza video: corectura redată animat, pas cu pas, în partitură
  // (selecția se mișcă element cu element, înainte → după corecție,
  // Play/Pauză și progres %). Previzualizare: nimic nu se salvează
  // până nu apeși Aplică pe sugestie.
  const [video, setVideo] = useState<{
    steps: VideoStep[]; cursor: number;
    phase: "before" | "after"; playing: boolean;
  } | null>(null);
  // Mesaj de pus în conversația chatului din afara lui (greșeli,
  // capăt de rând legat automat).
  const [chatNotice, setChatNotice] = useState<{ seq: number; content: string } | null>(null);
  const pushChatNotice = (content: string) =>
    setChatNotice((prev) => ({ seq: (prev?.seq ?? 0) + 1, content }));
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  // Punctul de inserare când nimic nu e selectat, ca în Neanes:
  // „începutul partiturii” pune înaintea primului element, „sfârșitul”
  // adaugă după ultimul. Selecția rămâne punctul de scriere principal.
  const [entryPoint, setEntryPoint] = useState<"start" | "end">("end");
  const clipboardRef = useRef<ScoreElement[]>([]);
  const heldCategoryRef = useRef<string | null>(null);
  const heldUsedRef = useRef(false);
  const writingDockRef = useRef<HTMLElement | null>(null);
  const chatDockRef = useRef<HTMLElement | null>(null);
  const [dockHeights, setDockHeights] = useState({ writing: 0, chat: 0 });
  useEffect(() => {
    const measure = () => setDockHeights((prev) => {
      const writing = writingDockRef.current?.offsetHeight ?? 0;
      const chat = chatDockRef.current?.offsetHeight ?? 0;
      return prev.writing === writing && prev.chat === chat
        ? prev : { writing, chat };
    });
    measure();
    const observer = new ResizeObserver(measure);
    if (writingDockRef.current) observer.observe(writingDockRef.current);
    if (chatDockRef.current) observer.observe(chatDockRef.current);
    return () => observer.disconnect();
  }, []);
  const [playing, setPlaying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const audioRef = useRef<{ ctx: AudioContext; timers: number[]; drone?: OscillatorNode } | null>(null);
  const transcribeInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const workspaceImportRef = useRef<HTMLInputElement>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["state"] });
    void queryClient.invalidateQueries({ queryKey: ["document", doc.id] });
  };

  const save = useMutation({
    mutationFn: () => api.saveDocument({
      id: doc.id, title, author, mode, language, status,
      elementsJson: JSON.stringify(elements),
      pageSetupJson: JSON.stringify(pageSetup),
      sourceLabel: doc.sourceLabel,
    }),
    onSuccess: () => { setDirty(false); invalidate(); },
    onError: () => setNotice("Salvarea a eșuat. Modificările rămân pe pagină; reîncearcă cu butonul Salvează."),
  });

  // Workspace local: pachetul .zip pentru desktopul Windows (editor
  // offline + date + partituri .byzx + cod sursă), generat din datele
  // reale, și importul înapoi al editărilor făcute local (date.json).
  const downloadWorkspace = useMutation({
    mutationFn: () => api.exportWorkspace({}),
    onSuccess: (data) => {
      const { filename, blob } = buildWorkspaceZip({
        ...data,
        pipeline: data.pipeline ? {
          version: data.pipeline.version,
          updatedAt: data.pipeline.updatedAt,
          history: data.pipeline.history,
          lastEvaluation: data.pipeline.lastEvaluation,
          snapshots: [],
        } : undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(
        `Workspace-ul local s-a descărcat (${filename}): ${data.documents.length} documente, ` +
        `${data.glossary.length} intrări de glosar, ${data.phrases.length} fraze. ` +
        "Dezarhivează-l pe Desktop și deschide DESCHIDE-KRATIMA.bat.");
    },
    onError: () => setNotice("Pachetul local nu a putut fi generat. Reîncearcă."),
  });

  const importWorkspaceData = useMutation({
    mutationFn: (dataJson: string) => api.importWorkspace({ dataJson }),
    onSuccess: async (result) => {
      setPendingWorkspaceImport(null);
      void queryClient.invalidateQueries({ queryKey: ["state"] });
      // Reîncarcă documentul deschis, ca editările locale să se vadă.
      try {
        const fresh = await api.getDocument({ id: doc.id });
        setTitle(fresh.document.title);
        setAuthor(fresh.document.author);
        setMode(fresh.document.mode);
        setLanguage(fresh.document.language);
        setStatus(fresh.document.status);
        const freshSetup = parsePageSetup(fresh.document.pageSetupJson);
        const freshParsed = JSON.parse(
          fresh.document.elementsJson) as ScoreElement[];
        setElements(normalizeElements(
          (freshSetup.qIdentityVersion ?? 0) < Q_IDENTITY_VERSION
            ? migrateLegacyQIdentity(freshParsed) : freshParsed));
        setPageSetup({
          ...freshSetup, qIdentityVersion: Q_IDENTITY_VERSION,
        });
        setDirty((freshSetup.qIdentityVersion ?? 0) < Q_IDENTITY_VERSION);
      } catch { /* documentul rămâne cum era pe pagină */ }
      setNotice(
        `Import din workspace-ul local gata: ${result.documentsUpdated} documente actualizate, ` +
        `${result.documentsAdded} adăugate, ${result.glossaryAdded} intrări noi de glosar, ` +
        `${result.phrasesAdded} fraze noi, ${result.corpusAdded} surse noi în corpus, ` +
        `${result.learningAdded} evenimente de învățare și ${result.presetsAdded} preseturi aduse în istoric.`);
    },
    onError: (error) => setNotice(
      error instanceof Error ? error.message
        : "Importul din workspace-ul local a eșuat."),
  });

  const onWorkspaceImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { documents?: unknown };
      if (!Array.isArray(parsed.documents)) {
        setNotice("Fișierul ales nu este un date.json din workspace-ul local.");
        return;
      }
      setPendingWorkspaceImport({ name: file.name, text });
    } catch {
      setNotice("Fișierul ales nu a putut fi citit ca date.json.");
    }
  };

  // Salvare automată, la scurt timp după editare.
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => save.mutate(), 1400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, elements, title, author, mode, status, language, pageSetup]);

  const recordCorrection = useMutation({
    mutationFn: (args: { kind: string; beforeText: string; afterText: string; context: string }) =>
      api.recordCorrection({ documentId: doc.id, ...args }),
    onError: () => {},
  });

  // Coada de evenimente de învățare: se trimit în lot, la scurt timp
  // după editare; ajustările repetate pe același semn (reglaj sus/jos,
  // tastarea silabei, glisoarele de pagină) se contopesc într-un singur
  // eveniment cu valoarea finală, ca istoricul să rămână citibil.
  const learningQueueRef = useRef<LearningEventInput[]>([]);
  const learningTimerRef = useRef<number | null>(null);
  const flushLearningEvents = () => {
    if (learningTimerRef.current !== null) {
      window.clearTimeout(learningTimerRef.current);
      learningTimerRef.current = null;
    }
    const queued = learningQueueRef.current;
    if (queued.length === 0) return;
    learningQueueRef.current = [];
    void api.recordLearningEvents({
      documentId: doc.id,
      documentTitle: title,
      events: queued.map(({ coalesceKey: _coalesceKey, ...event }) => event),
    }).then(() => {
      void queryClient.invalidateQueries({ queryKey: ["learning"] });
      void queryClient.invalidateQueries({ queryKey: ["state"] });
    }).catch(() => {
      // Istoricul nu blochează editarea; evenimentele pierdute la o
      // eroare de rețea nu se mai recuperează.
    });
  };
  const queueLearningEvents = (events: LearningEventInput[]) => {
    for (const event of events) {
      if (event.coalesceKey) {
        const existingIndex = learningQueueRef.current.findIndex(
          (queued) => queued.coalesceKey === event.coalesceKey);
        if (existingIndex >= 0) {
          const existing = learningQueueRef.current[existingIndex];
          if (existing) {
            learningQueueRef.current[existingIndex] = {
              ...event,
              clientEventId: existing.clientEventId,
              beforeJson: existing.beforeJson,
            };
            continue;
          }
        }
      }
      learningQueueRef.current.push(event);
    }
    if (learningTimerRef.current !== null) {
      window.clearTimeout(learningTimerRef.current);
    }
    learningTimerRef.current = window.setTimeout(flushLearningEvents, 900);
  };
  useEffect(() => () => {
    if (learningTimerRef.current !== null) {
      window.clearTimeout(learningTimerRef.current);
    }
    const queued = learningQueueRef.current;
    if (queued.length > 0) {
      void api.recordLearningEvents({
        documentId: doc.id,
        documentTitle: title,
        events: queued.map(({ coalesceKey: _coalesceKey, ...event }) => event),
      }).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Istoricul undo/redo: fiecare pas ține elementele dinainte; pașii de
  // propagare a unei prestabilite țin și schimbarea de preset + copiile
  // documentelor atinse, ca Undo să readucă și neumele, și presetul.
  const historyRef = useRef<{ past: HistoryEntry[]; future: HistoryEntry[] }>(
    { past: [], future: [] });
  const updateElements = (
    rawNext: ScoreElement[],
    options: {
      history?: boolean;
      explicit?: LearningEventInput[];
      kindOverride?: string;
      suppressOffsetLearning?: boolean;
      presetChange?: PresetChange;
      nextPageSetup?: PageSetup;
    } = {},
  ) => {
    // Martiriile auto-calculate urmează intervalele la fiecare
    // editare, cu octavă; cele scrise de mână nu se ating.
    const next = recalcAutoMartyriae(rawNext);
    if (options.history !== false) {
      historyRef.current.past.push({
        elements: JSON.stringify(elements),
        presetChange: options.presetChange,
        pageSetup: options.nextPageSetup
          ? JSON.stringify(pageSetup) : undefined,
      });
      if (historyRef.current.past.length > 60) historyRef.current.past.shift();
      historyRef.current.future = [];
      setCanUndo(true);
      setCanRedo(false);
    }
    const events = options.explicit ?? diffElements(elements, next, {
      kindOverride: options.kindOverride,
      suppressOffsetLearning: options.suppressOffsetLearning,
    });
    if (events.length > 0) queueLearningEvents(events);
    setElements(next);
    if (options.nextPageSetup) setPageSetup(options.nextPageSetup);
    setDirty(true);
  };
  const restorePresetChange = (
    change: PresetChange, direction: "anulare" | "refacere",
  ) => {
    void api.restorePresetPropagation({
      presetId: change.presetId,
      descriptor: change.descriptor,
      preset: direction === "anulare" ? change.before : change.after,
      documents: direction === "anulare"
        ? change.documentsBefore : change.documentsAfter,
      direction,
    }).then(() => {
      void queryClient.invalidateQueries({ queryKey: ["state"] });
      void queryClient.invalidateQueries({ queryKey: ["learning"] });
    }).catch(() => {
      setNotice("Neumele au revenit, dar presetul nu a putut fi restaurat pe server. Verifică-l în fila Învățare.");
    });
  };
  const undo = () => {
    const previous = historyRef.current.past.pop();
    if (!previous) { setCanUndo(false); return; }
    setCanUndo(historyRef.current.past.length > 0);
    setCanRedo(true);
    historyRef.current.future.push({
      elements: JSON.stringify(elements),
      presetChange: previous.presetChange,
      pageSetup: previous.pageSetup
        ? JSON.stringify(pageSetup) : undefined,
    });
    const restored = JSON.parse(previous.elements) as ScoreElement[];
    if (previous.pageSetup) {
      setPageSetup(parsePageSetup(previous.pageSetup));
      setNotice("Așezarea conform corpusului a fost anulată: căsuțele și spațierea au revenit la starea dinainte.");
    }
    if (previous.presetChange) {
      restorePresetChange(previous.presetChange, "anulare");
      setNotice("Propagarea prestabilitei a fost anulată: neumele și presetul au revenit la starea dinainte.");
    } else {
      const events = diffElements(elements, restored, { kindOverride: "anulare" });
      if (events.length > 0) queueLearningEvents(events);
      if (!previous.pageSetup) {
        setNotice("Ultima schimbare a fost anulată (Undo): partitura a revenit la starea dinainte.");
      }
    }
    setElements(restored);
    setDirty(true);
    return "Am anulat ultima schimbare (Undo): partitura a revenit la starea dinainte.";
  };
  const redo = () => {
    const next = historyRef.current.future.pop();
    if (!next) return;
    setCanUndo(true);
    setCanRedo(historyRef.current.future.length > 0);
    historyRef.current.past.push({
      elements: JSON.stringify(elements),
      presetChange: next.presetChange,
      pageSetup: next.pageSetup ? JSON.stringify(pageSetup) : undefined,
    });
    const restored = JSON.parse(next.elements) as ScoreElement[];
    if (next.pageSetup) setPageSetup(parsePageSetup(next.pageSetup));
    if (next.presetChange) {
      restorePresetChange(next.presetChange, "refacere");
      setNotice("Propagarea prestabilitei a fost refăcută: neumele și presetul sunt din nou la regula confirmată.");
    } else {
      const events = diffElements(elements, restored, { kindOverride: "refacere" });
      if (events.length > 0) queueLearningEvents(events);
    }
    setElements(restored);
    setDirty(true);
  };

  // Preseturile de așezare învățate: cele confirmate/corectate de
  // Stefan se aplică automat la inserări și la punerea semnelor; cele
  // propuse/în observare se arată în toolbar, spre confirmare.
  const confirmedPresets = useMemo(
    () => new Map(state.placementPresets
      .filter((preset) => preset.status === "confirmat" || preset.status === "corectat")
      .map((preset) => [preset.comboKey, preset])),
    [state.placementPresets],
  );
  const presetFor = (
    el: ScoreElement, target: OffsetTarget, onlyConfirmed: boolean,
  ): PlacementPreset | undefined => {
    const signValue = offsetSignValue(el, target);
    if (target !== "base" && !signValue) return undefined;
    const side = offsetSide(target, signValue);
    const comboKey = offsetComboKey(
      elementBaseKey(el), target, signValue, side);
    // Presetarea exactă a purtătoarei câștigă; altfel, presetarea
    // simbolului reglat ca semn în sine pe Planșă ("*") — aceeași
    // variantă exactă, pe orice purtătoare.
    const signComboKey = target === "base" ? comboKey
      : offsetComboKey("*", target, signValue, side);
    if (onlyConfirmed) {
      return confirmedPresets.get(comboKey)
        ?? confirmedPresets.get(signComboKey);
    }
    return state.placementPresets.find((preset) => preset.comboKey === comboKey)
      ?? state.placementPresets.find(
        (preset) => preset.comboKey === signComboKey);
  };
  const withConfirmedPresets = (
    el: ScoreElement,
  ): { element: ScoreElement; applied: PlacementPreset[] } => {
    const offsets = { ...(el.offsets ?? {}) };
    const applied: PlacementPreset[] = [];
    for (const target of presentOffsetTargets(el)) {
      if (offsets[target] !== undefined) continue;
      const preset = presetFor(el, target, true);
      if (preset && preset.offsetSteps !== 0) {
        offsets[target] = preset.offsetSteps;
        applied.push(preset);
      }
    }
    return {
      element: applied.length > 0 ? { ...el, offsets } : el,
      applied,
    };
  };
  const noticePresetsApplied = (applied: PlacementPreset[]) => {
    if (applied.length === 0) return;
    setNotice(
      `Preset de așezare aplicat din istoricul tău: ${applied.map(
        (preset) => `${presetLabel(preset)} → ${offsetStepsText(preset.offsetSteps)}`,
      ).join("; ")}. Îl poți corecta cu Mai sus / Mai jos sau din panoul Învățare.`);
  };

  const selectedIndices = useMemo(() => {
    if (!selection) return [] as number[];
    const [a, b] = [Math.min(selection.start, selection.end), Math.max(selection.start, selection.end)];
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }, [selection]);
  const selectedNotes = selectedIndices
    .map((i) => ({ index: i, el: elements[i] }))
    .filter((x): x is { index: number; el: ScoreElement } => !!x.el && x.el.type === "note");
  const selectionLyrics = selectedNotes.map(({ el }) => el.lyrics ?? "").join("");
  // Acceptarea silabei, discret, doar pentru neuma selectată și doar
  // când e suprascrisă (Shift+7/8/0): partitura rămâne curată, fără
  // butoane noi; implicitul nu se anunță.
  const singleAccepts = selection && selection.start === selection.end
    ? elements[selection.start]?.acceptsLyrics : undefined;
  const singleMeasure = selection && selection.start === selection.end
    ? elements[selection.start]?.measureNumber : undefined;
  const selectionLabel = selection
    ? `Selecție: ${selectedNotes.length} neume${selectionLyrics ? ` — «${selectionLyrics}»` : ""}${singleAccepts ? ` · silabă: ${ACCEPTS_LYRICS_LABEL[singleAccepts]}` : ""}${singleMeasure ? ` · ${measureNumberLabel(singleMeasure)}` : ""}`
    : "";
  const selectionDetail = selectedNotes
    .map(({ el }) => `${neumeName(el.q)}${el.lyrics ? `:${el.lyrics}` : ""}${el.ison ? ` (ison ${el.ison})` : ""}${el.gorgon ? ` +${gorgonLabel(el.gorgon)}` : ""}${el.time ? " +klasma" : ""}${el.uncertain ? " [nesigur]" : ""}`)
    .join(" | ");

  const uncertainCount = elements.filter((e) => e.uncertain).length;
  const noteCount = elements.filter((e) => e.type === "note").length;

  // Greșelile partiturii, recalculate la fiecare schimbare: combinații
  // interzise, martirii neconforme, silabe nealiniate, așezare
  // neconformă, neume nesigure. Cifra intră în sugestia de analiză;
  // încadrarea roșie și navigarea pornesc de la butonul „Greșeli”.
  const scoreIssues = useMemo<ScoreIssue[]>(() => findScoreIssues(elements, {
    variant: modeVariant,
    strictMartyriae: adminPerms.strictMartyriae,
    presets: state.placementPresets,
    glossary: state.glossary,
    phrases: state.phrases,
  }), [elements, modeVariant, adminPerms.strictMartyriae,
    state.placementPresets, state.glossary, state.phrases]);
  const issueIndices = useMemo(
    () => new Set(scoreIssues.map((issue) => issue.index)), [scoreIssues]);
  // O singură listă de greșeli, o intrare per element: raportul Axion
  // și verificarea curentă se contopesc, nu se dublează. Fiecare
  // intrare știe dacă se poate corecta automat (schimbare reală în
  // partitură) sau e doar de verificat pe original (fără buton).
  // Intrările din raport deja rezolvate (cratime puse, martirie
  // inserată, pagină setată) dispar din listă.
  const buildIssues = (
    els: ScoreElement[],
    setup: { justify: boolean; neumeGapMm: number },
  ): ScoreIssue[] => {
    const merged = mergeIssues([
      axionReportIssues(els, title),
      findScoreIssues(els, {
        variant: modeVariant,
        strictMartyriae: adminPerms.strictMartyriae,
        presets: state.placementPresets,
        glossary: state.glossary,
        phrases: state.phrases,
      }),
    ]);
    const out: ScoreIssue[] = [];
    for (const issue of merged) {
      const fix = fixForIssue(els, issue, {
        variant: modeVariant,
        strictMartyriae: adminPerms.strictMartyriae,
        presets: state.placementPresets,
        glossary: state.glossary, phrases: state.phrases,
        pageSetup: setup,
      });
      const reportKind = issue.reportFix?.kind;
      const resolvedReport = !fix && issue.source === "raport-axion"
        && (reportKind === "patch" || reportKind === "settings"
          || reportKind === "insert-martyria");
      if (resolvedReport) continue;
      out.push({ ...issue, fixable: !!fix });
    }
    return out;
  };
  const reportIssues = useMemo<ScoreIssue[]>(
    () => axionReportIssues(elements, title), [elements, title]);
  const correctionSuggestions = useMemo<ScoreIssue[]>(
    () => buildIssues(elements, pageSetup),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [elements, title, modeVariant, adminPerms.strictMartyriae,
      state.placementPresets, state.glossary, state.phrases,
      pageSetup.justify, pageSetup.neumeGapMm]);
  // Stegulețele roșii din partitură: fiecare element cu o greșeală de
  // corectat e semnalat mereu, nu doar în modul „Greșeli”. Selectarea
  // lui deschide opțiunile de corectare în chat.
  const flaggedIndices = useMemo(
    () => new Set(correctionSuggestions.map((issue) => issue.index)),
    [correctionSuggestions]);
  const currentIssue = issuesActive && correctionSuggestions.length > 0
    ? correctionSuggestions[Math.min(issueCursor, correctionSuggestions.length - 1)] : undefined;

  // Sugestiile de analiză, generate din partitura deschisă și selecție.
  const analysisSuggestions = useMemo<AnalysisSuggestion[]>(
    () => buildAnalysisSuggestions(elements, {
      variant: modeVariant,
      selectionCount: selectedNotes.length,
      selectionLyrics,
      issueCount: correctionSuggestions.length,
      corpusCount: state.corpus.length,
    }),
    [elements, modeVariant, selectedNotes.length, selectionLyrics,
      correctionSuggestions.length, state.corpus.length]);

  const runAnalysisById = (id: AnalysisId): string => {
    if (id === "greseli") {
      return runAnalysis(id, elements, {
        variant: modeVariant,
        strictMartyriae: adminPerms.strictMartyriae,
        presets: state.placementPresets,
        corpusTitles: state.corpus.map((source) => source.title),
        glossary: state.glossary, phrases: state.phrases,
        gapMm: pageSetup.neumeGapMm, selection, profile: modelProfile,
      });
    }
    queueLearningEvents([{
      clientEventId: uid("learn"),
      kind: "analiza_sugerata",
      summary: `Analiză sugerată rulată: ${id} (${title})`,
      detailJson: JSON.stringify({ analysis: id, variant: modeVariant.id }),
      selectionLabel,
    }]);
    return runAnalysis(id, elements, {
      variant: modeVariant,
      strictMartyriae: adminPerms.strictMartyriae,
      presets: state.placementPresets,
      corpusTitles: state.corpus.map((source) => source.title),
      glossary: state.glossary, phrases: state.phrases,
      gapMm: pageSetup.neumeGapMm, selection, profile: modelProfile,
    });
  };

  const scrollToElement = (index: number) => {
    // După inserare, elementul nou și benzile redimensionate (rândul de
    // selecție din paletă) trebuie să fie deja în DOM: programăm prin
    // rAF și, ca rezervă, prin temporizator (rAF poate întârzia mult
    // când pagina nu se compune continuu, ex. în fundal).
    const run = () => {
        const el = document.querySelector(`[data-score-index="${index}"]`);
        if (!el) return;
        // Pe telefon cursorul se centrează în zona de partitură vizibilă
        // deasupra benzii de scriere + chatului, nu în centrul ecranului
        // (care ar cădea sub paletă). Dacă e deja vizibil acolo, nu mișcăm
        // pagina sub degetul lui Stefan.
        if (window.innerWidth < 1024) {
          const bringIntoStrip = () => {
            const node = document.querySelector(`[data-score-index="${index}"]`);
            if (!node) return;
            const rect = node.getBoundingClientRect();
            const center = rect.top + rect.height / 2;
            const writing = writingDockRef.current?.offsetHeight
              ?? dockHeights.writing;
            const chat = chatDockRef.current?.offsetHeight
              ?? dockHeights.chat;
            const visibleBottom = window.innerHeight - writing - chat - 12;
            if (center > 56 && center < visibleBottom) return;
            const target = (48 + Math.max(visibleBottom, 160)) / 2;
            const delta = center - target;
            // Salt lung (ex. adăugare la sfârșitul partiturii): instant,
            // altfel derularea lină se pierde pe drum; aproape: lin.
            // scrollIntoView mișcă toți strămoșii derulabili (fereastra
            // și containerul partiturii), apoi corectăm spre ținta din
            // fâșia liberă, deasupra benzilor fixe.
            const behavior = Math.abs(delta) > window.innerHeight
              ? "auto" as const : "smooth" as const;
            node.scrollIntoView({ block: "center", behavior });
            const after = node.getBoundingClientRect();
            const correction = after.top + after.height / 2 - target;
            if (Math.abs(correction) > 4) {
              window.scrollBy({ top: correction, behavior: "auto" });
              scoreScrollRef.current?.scrollBy({ top: correction, behavior: "auto" });
            }
          };
          bringIntoStrip();
          // O a doua verificare după ce benzile și salvarea s-au așezat:
          // dacă rândul a rămas sub benzi, îl aducem în fâșia liberă.
          window.setTimeout(bringIntoStrip, 380);
          return;
        }
        el.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    window.requestAnimationFrame(() => window.requestAnimationFrame(run));
    window.setTimeout(run, 90);
  };

  // La deschiderea documentului pe telefon, rândul cu primele neume
  // intră în fâșia liberă de deasupra benzilor (dacă titlul e înalt,
  // pagina derulează puțin; dacă rândurile se văd deja, nu mișcăm nimic).
  const openedDocRef = useRef<number | null>(null);
  useEffect(() => {
    if (openedDocRef.current === doc.id) return;
    openedDocRef.current = doc.id;
    if (window.innerWidth >= 1024) return;
    const firstNote = elements.findIndex((el) => el.type === "note");
    if (firstNote < 0) return;
    const timer = window.setTimeout(() => scrollToElement(firstNote), 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  // „Greșeli”: selectează automat, pe rând, elementele cu probleme.
  const openIssues = () => {
    stopLineEndCountdown();
    setLineEndPrompt(null);
    if (correctionSuggestions.length === 0) {
      setIssuesActive(false);
      setNotice("Am verificat sugestiile: nimic de sugerat — combinațiile, martiriile, silabele și așezarea sunt conforme.");
      return;
    }
    setIssuesActive(true);
    setIssueCursor(0);
    const first = correctionSuggestions[0];
    if (first) {
      setSelection({ start: first.index, end: first.index });
      scrollToElement(first.index);
    }
    queueLearningEvents([{
      clientEventId: uid("learn"),
      kind: "greseli_selectate",
      summary: `Sugestii galbene deschise: ${correctionSuggestions.length} elemente de verificat (${title})`,
      detailJson: JSON.stringify({
        issues: correctionSuggestions.map((issue) => ({
          index: issue.index, label: issue.label, severity: issue.severity,
        })),
      }),
      selectionLabel,
    }]);
  };
  const goToIssue = (cursor: number) => {
    if (correctionSuggestions.length === 0) return;
    const next = ((cursor % correctionSuggestions.length) + correctionSuggestions.length)
      % correctionSuggestions.length;
    setIssueCursor(next);
    const issue = correctionSuggestions[next];
    if (!issue) return;
    setSelection({ start: issue.index, end: issue.index });
    scrollToElement(issue.index);
    pushChatNotice(issueExplanation(issue, next + 1, correctionSuggestions.length, modelProfile));
  };
  // „Corectează toate”: o singură trecere, pe aceeași stare, în ordine
  // — așezare, text, apoi fiecare corecție sigură rămasă, recalculată
  // după fiecare aplicare. Un singur pas de Undo pentru tot. Ce nu se
  // poate corecta sigur rămâne „de verificat pe original”, fără buton.
  // (Înainte, trei funcții porneau din aceeași stare veche și ultima
  // o suprascria pe prima — de aceea partitura nu se corecta.)
  const correctIssues = (confirmed = false): string => {
    const before = buildIssues(elements, pageSetup);
    const fixableBefore = before.filter((issue) => issue.fixable).length;
    if (modelProfile === "student" && !confirmed) {
      if (fixableBefore > 0) {
        setPendingStudent({ kind: "toate", label: "corecțiile sigure" });
      }
      return `Am verificat: ${fixableBefore} ${fixableBefore === 1 ? "lucru se poate corecta" : "lucruri se pot corecta"} sigur, `
        + `${before.length - fixableBefore} rămân de verificat pe original. `
        + "Sunt student, nu aplic nimic singur — scrie „aplică totuși” dacă ești de acord.";
    }
    setPendingStudent(null);
    let next = elements;
    let setup: { justify: boolean; neumeGapMm: number; gapChosen?: boolean } =
      { justify: pageSetup.justify, neumeGapMm: pageSetup.neumeGapMm, gapChosen: pageSetup.gapChosen };
    const done: string[] = [];
    if (adminPerms.canCorrectScore) {
      const placed = placeAccordingToCorpus(next, {
        presets: state.placementPresets, variant: modeVariant,
      });
      if (placed.changes.length > 0) {
        next = placed.elements;
        done.push(`așezarea a ${placed.changes.length} ${placed.changes.length === 1 ? "căsuțe" : "căsuțe"}`);
      }
      if (setup.neumeGapMm !== NEUME_GAP_STANDARD_MM) {
        setup = { ...setup, neumeGapMm: NEUME_GAP_STANDARD_MM, gapChosen: false };
        done.push(`spațierea la ${formatGapMm(NEUME_GAP_STANDARD_MM)} mm`);
      }
    }
    if (adminPerms.canCorrectText) {
      const text = correctTextAdmin(next, {
        glossary: state.glossary, phrases: state.phrases,
      });
      if (text.changes.length > 0) {
        next = text.elements;
        const spots = new Set(text.changes.map((change) => change.index)).size;
        done.push(`textul în ${spots} ${spots === 1 ? "loc" : "locuri"}`);
      }
    }
    // Corecțiile sigure rămase (cratime din raport, martirie lipsă,
    // combinații interzise…), câte una, cu recalculare după fiecare.
    for (let guard = 0; guard < 80; guard += 1) {
      const issues = buildIssues(next, setup);
      const issue = issues.find((item) => item.fixable);
      if (!issue) break;
      if (!adminPerms.canCorrectScore && issue.agent !== "text") break;
      if (!adminPerms.canCorrectText && issue.agent === "text") break;
      const fix = fixForIssue(next, issue, {
        variant: modeVariant,
        strictMartyriae: adminPerms.strictMartyriae,
        presets: state.placementPresets,
        glossary: state.glossary, phrases: state.phrases,
        pageSetup: setup,
      });
      if (!fix) break;
      if (fix.settings) setup = { ...setup, ...fix.settings };
      next = fix.elements ?? (fix.insertAfter
        ? [...next.slice(0, issue.index + 1),
            { ...fix.insertAfter, id: uid("mart") },
            ...next.slice(issue.index + 1)]
        : next.map((el, i) => (i === issue.index && fix.corrected
            ? fix.corrected : el)));
      done.push(issue.label);
    }
    const remaining = buildIssues(next, setup);
    // Doar schimbări vizibile: scara/varianta martiriilor e metadată.
    const stripMeta = (item: ScoreElement) => {
      const { scale: _scale, variant: _variant, ...rest } = item;
      return JSON.stringify(rest);
    };
    const changedElements = next.filter((el) => {
      const old = elements.find((item) => item.id === el.id);
      return !old || stripMeta(old) !== stripMeta(el);
    }).length;
    const setupChanged = setup.justify !== pageSetup.justify
      || setup.neumeGapMm !== pageSetup.neumeGapMm;
    if (changedElements === 0 && !setupChanged) {
      return before.length === 0
        ? "Am verificat: nicio greșeală. Partitura e curată."
        : `Nimic de corectat automat. Rămân ${remaining.length} de verificat pe original — le vezi în lista de mai sus.`;
    }
    updateElements(next, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "corectie_toate",
        summary: `Corectează toate: ${changedElements} elemente schimbate (${done.join("; ")}); rămân ${remaining.length} de verificat pe original`,
        detailJson: JSON.stringify({ done, remaining: remaining.length }),
        selectionLabel,
      }],
      nextPageSetup: setupChanged
        ? { ...pageSetup, justify: setup.justify, neumeGapMm: setup.neumeGapMm }
        : undefined,
    });
    const audit = auditMartyriae(next, modeVariant, adminPerms.strictMartyriae);
    setMartyriaBadIndices(audit.badIndices);
    setMartyriaProposals([]);
    setNotice(`Am corectat ${changedElements} ${changedElements === 1 ? "element" : "elemente"}. Undo anulează tot.`);
    return `**Am corectat ${changedElements} ${changedElements === 1 ? "element" : "elemente"}**: ${done.join("; ")}.\n`
      + (remaining.length > 0
        ? `Rămân ${remaining.length} de verificat pe original (în lista de mai sus) — pe acelea nu le schimb singur. `
        : "Nu mai rămâne nicio greșeală. ")
      + "Undo anulează tot, dintr-o apăsare.";
  };

  // O singură corecție din listă. Fără corecție sigură = fără buton în
  // interfață; aici răspundem doar „de verificat pe original”.
  const applySuggestion = (issue: ScoreIssue): string => {
    setSelection({
      start: issue.rangeStart ?? issue.index,
      end: issue.rangeEnd ?? issue.index,
    });
    scrollToElement(issue.index);
    const fix = fixForIssue(elements, issue, {
      variant: modeVariant,
      strictMartyriae: adminPerms.strictMartyriae,
      presets: state.placementPresets,
      glossary: state.glossary, phrases: state.phrases,
      pageSetup,
    });
    if (!fix) {
      return `**De verificat pe original** — ${issue.label}.\n${issue.messages[0] ?? ""}`
        + (issue.proposal ? `\n${issue.proposal}` : "");
    }
    if (modelProfile === "student") {
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "sugestie_student",
        summary: `Corecție propusă de student, neaplicată: ${issue.label}`,
        detailJson: JSON.stringify({ index: issue.index, agent: issue.agent }),
        selectionLabel,
      }]);
      return `**Propunere** — ${issue.label}.\nÎnainte: ${fix.beforeLabel}. După: ${fix.afterLabel}.\n`
        + "Sunt student: nu aplic singur. Scrie „aplică totuși” sau comută pe Administrator.";
    }
    const next = fix.elements ?? (fix.insertAfter
      ? [...elements.slice(0, issue.index + 1),
          { ...fix.insertAfter, id: uid("mart") },
          ...elements.slice(issue.index + 1)]
      : elements.map((el, i) => (i === issue.index && fix.corrected
          ? fix.corrected : el)));
    const setup = fix.settings
      ? { justify: fix.settings.justify, neumeGapMm: fix.settings.neumeGapMm }
      : pageSetup;
    if (JSON.stringify(next) === JSON.stringify(elements) && !fix.settings) {
      return `**${issue.label}** — era deja corect, nu am schimbat nimic.`;
    }
    updateElements(next, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "sugestie_aplicata",
        summary: `Corecție aplicată: ${issue.label}: ${fix.beforeLabel} → ${fix.afterLabel}`,
        detailJson: JSON.stringify({ index: issue.index, agent: issue.agent }),
        elementId: elements[issue.index]?.id ?? "",
        elementIndex: issue.index, selectionLabel,
      }],
      nextPageSetup: fix.settings
        ? { ...pageSetup, justify: setup.justify, neumeGapMm: setup.neumeGapMm }
        : undefined,
    });
    const remaining = buildIssues(next, setup).length;
    setNotice(`Am corectat: ${issue.label}. Undo anulează.`);
    return `**Am corectat** — ${issue.label}.\nÎnainte: ${fix.beforeLabel}. După: ${fix.afterLabel}.\n`
      + (remaining > 0
        ? `Rămân ${remaining} de verificat. `
        : "Nu mai rămâne nicio greșeală. ")
      + "Undo anulează.";
  };

  // Analiza video: pașii corecturilor, redați animat în partitură.
  const startVideo = (fromIssue?: ScoreIssue) => {
    // Din raport: cele 24, în ordine numerotată, pornind de la
    // sugestia apăsată. Din greșeli: corecturile partiturii.
    const issues = fromIssue?.source === "raport-axion"
      ? reportIssues
      : fromIssue ? scoreIssues
      : reportIssues.length > 0 ? reportIssues : scoreIssues;
    const steps = buildVideoSteps(elements, issues, {
      variant: modeVariant,
      strictMartyriae: adminPerms.strictMartyriae,
      presets: state.placementPresets,
      glossary: state.glossary, phrases: state.phrases,
      startIndex: fromIssue?.index,
      startId: fromIssue?.id,
    });
    if (steps.length === 0) {
      setNotice("Analiza video: nicio corectură de redat — partitura nu are sugestii corectabile acum.");
      pushChatNotice("**Analiză video** — nicio corectură de redat: partitura nu are sugestii corectabile acum.");
      return;
    }
    stopLineEndCountdown();
    setLineEndPrompt(null);
    setIssuesActive(true);
    setVideo({ steps, cursor: 0, phase: "before", playing: true });
    const first = steps[0];
    if (first) {
      setSelection({
        start: first.rangeStart ?? first.index,
        end: first.rangeEnd ?? first.index,
      });
      scrollToElement(first.index);
    }
    queueLearningEvents([{
      clientEventId: uid("learn"),
      kind: "analiza_video",
      summary: `Analiză video pornită: ${steps.length} corecturi pas cu pas (${title})`,
      detailJson: JSON.stringify({ steps: steps.length, startId: fromIssue?.id, startIndex: fromIssue?.index }),
      selectionLabel,
    }]);
  };
  useEffect(() => {
    if (!video || !video.playing) return;
    const timer = window.setTimeout(() => {
      setVideo((prev) => {
        if (!prev || !prev.playing) return prev;
        if (prev.phase === "before") return { ...prev, phase: "after" };
        if (prev.cursor >= prev.steps.length - 1) {
          return { ...prev, playing: false };
        }
        const cursor = prev.cursor + 1;
        const step = prev.steps[cursor];
        if (step) {
          setSelection({
            start: step.rangeStart ?? step.index,
            end: step.rangeEnd ?? step.index,
          });
          scrollToElement(step.index);
        }
        return { ...prev, cursor, phase: "before" };
      });
    }, video.phase === "before" ? 750 : 1150);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video?.playing, video?.cursor, video?.phase]);
  // Previzualizarea video: la faza „după”, elementul curent se arată
  // corectat (și martiria de cadență inserată), fără salvare.
  const renderElements = useMemo<ScoreElement[]>(() => {
    if (!video || video.phase !== "after") return elements;
    const step = video.steps[video.cursor];
    if (!step) return elements;
    if (step.insertAfter) {
      return [...elements.slice(0, step.index + 1),
        { ...step.insertAfter, id: "video-preview" },
        ...elements.slice(step.index + 1)];
    }
    if (step.corrected) {
      return elements.map((el, i) => (i === step.index ? step.corrected! : el));
    }
    return elements;
  }, [elements, video]);

  // ---- Capăt de rând? ----
  const stopLineEndCountdown = () => {
    if (lineEndTimerRef.current !== null) {
      window.clearInterval(lineEndTimerRef.current);
      lineEndTimerRef.current = null;
    }
  };
  // Leagă rândurile la neuma dată: scoate capătul de rând, curgerea
  // continuă. Cu istoric (Undo) și mesaj discret.
  const linkRowsAt = (index: number, automatic: boolean) => {
    const el = elements[index];
    stopLineEndCountdown();
    setLineEndPrompt(null);
    if (!el?.lineBreak) {
      if (!automatic) {
        setNotice("Nu e capăt de rând aici: rândurile rămân legate, curgerea continuă.");
      }
      return;
    }
    updateElements(elements.map((item, i) => (i === index
      ? { ...item, lineBreak: undefined, manualBreak: undefined } : item)), {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "rand",
        summary: automatic
          ? `Rânduri legate automat după 3 secunde fără paragraf nou, la ${elementLabel(el)} (poziția ${index + 1})`
          : `Rânduri legate de Stefan la ${elementLabel(el)} (poziția ${index + 1}): nu e capăt de rând`,
        detailJson: JSON.stringify({ index, automatic, lineBreak: false }),
        elementId: el.id, elementIndex: index, selectionLabel,
      }],
    });
    const message = automatic
      ? "Am legat rândurile automat (3 secunde fără paragraf nou): curgerea continuă de aici. Undo le desface."
      : "Am legat rândurile: curgerea continuă de aici. Undo desface.";
    setNotice(message);
    if (automatic) pushChatNotice(message);
  };
  const markLineEndAt = (index: number) => {
    const el = elements[index];
    stopLineEndCountdown();
    setLineEndPrompt(null);
    if (!el) return;
    if (el.manualBreak) {
      setNotice("E deja capăt de rând aici: paragraful nou începe pe rândul următor.");
      return;
    }
    updateElements(elements.map((item, i) => (i === index
      ? { ...item, lineBreak: true, manualBreak: true } : item)), {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "rand",
        summary: `Capăt de rând marcat de Stefan la ${elementLabel(el)} (poziția ${index + 1})`,
        detailJson: JSON.stringify({ index, lineBreak: true }),
        elementId: el.id, elementIndex: index, selectionLabel,
      }],
    });
    setNotice("Capăt de rând marcat: paragraful nou începe pe rândul următor. Undo anulează.");
  };
  // Selector pus pe o neumă: selectează automat (aurie). Întrebarea
  // „Capăt de rând?” apare doar înaintea unei majuscule decorative —
  // în rest nu e capăt și nu sunt întreruperi în partitură, deci
  // întrebarea nu-l mai oprește pe Stefan la fiecare neumă.
  const startLineEndPrompt = (index: number) => {
    const el = elements[index];
    if (!el || el.type !== "note"
      || elements[index + 1]?.type !== "dropcap") {
      stopLineEndCountdown();
      setLineEndPrompt(null);
      return;
    }
    stopLineEndCountdown();
    setLineEndPrompt({ index, secondsLeft: 3 });
    let left = 3;
    lineEndTimerRef.current = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        stopLineEndCountdown();
        linkRowsAtRef.current(index, true);
        return;
      }
      setLineEndPrompt((prev) => (prev && prev.index === index
        ? { index, secondsLeft: left } : prev));
    }, 1000);
  };
  const linkRowsAtRef = useRef(linkRowsAt);
  linkRowsAtRef.current = linkRowsAt;
  const startLineEndPromptRef = useRef(startLineEndPrompt);
  startLineEndPromptRef.current = startLineEndPrompt;
  // Orice altă apăsare oprește numărătoarea (întrebarea rămâne, fără
  // legare automată). Apăsarea pe o neumă pornește întrebarea ei.
  useEffect(() => {
    if (!lineEndPrompt || lineEndPrompt.secondsLeft === null) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-line-end-prompt]")) return;
      if (target?.closest("[data-score-index]")) return;
      stopLineEndCountdown();
      setLineEndPrompt((prev) => (prev ? { ...prev, secondsLeft: null } : prev));
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineEndPrompt?.index, lineEndPrompt?.secondsLeft === null]);
  useEffect(() => () => {
    stopLineEndCountdown();
    if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const extendModeRef = useRef(extendMode);
  extendModeRef.current = extendMode;
  const handleNoteTap = useCallback((index: number, shiftKey: boolean) => {
    const current = selectionRef.current;
    if ((shiftKey || extendModeRef.current) && current) {
      // Paragraf/frază nouă selectată: întrebarea de capăt de rând și
      // numărătoarea se opresc.
      setSelection({ start: current.start, end: index });
      setExtendMode(false);
      setLineEndPrompt(null);
      if (lineEndTimerRef.current !== null) {
        window.clearInterval(lineEndTimerRef.current);
        lineEndTimerRef.current = null;
      }
    } else {
      // Selector pe neumă: selectează automat și întreabă „Capăt de
      // rând?” cu numărătoare de 3 secunde.
      setSelection({ start: index, end: index });
      startLineEndPromptRef.current(index);
    }
  }, []);
  // Hover cu mouse-ul: selectorul pus pe neumă o selectează automat
  // (după o clipă de staționare, ca trecerea peste partitură să nu
  // schimbe selecția) și întreabă „Capăt de rând?”.
  const elementsRef = useRef(elements);
  elementsRef.current = elements;
  const handleNoteHover = useCallback((index: number) => {
    if (extendModeRef.current) return;
    if (elementsRef.current[index]?.type !== "note") return;
    if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      const current = selectionRef.current;
      if (current && current.start === index && current.end === index) return;
      setSelection({ start: index, end: index });
      startLineEndPromptRef.current(index);
    }, 450);
  }, []);
  const handleNoteHoverEnd = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const applyPalette = (q: string) => {
    // Stavrosul și respirația: neume separate de pauză (Cross/Breath),
    // se inserează după selecție, nu înlocuiesc neuma următoare și nu
    // poartă silabă/melismă.
    if (q === "Cross" || q === "Breath") {
      setPredictionAnchorId(null);
      insertElement({ id: uid(q.toLowerCase()), type: "note", q });
      setNotice(q === "Cross"
        ? "Stavros + inserat ca neumă separată, cu căsuța lui — închide fraza."
        : "Respirație inserată ca neumă separată, cu căsuța ei — închide fraza.");
      return;
    }
    const rawNote: ScoreElement = { id: uid("note"), type: "note", q, melisma: true };
    const { element: newNote, applied } = withConfirmedPresets(rawNote);
    if (!selection) {
      // Fără selecție, punctul de inserare decide, ca în Neanes:
      // începutul pune înaintea primului element, sfârșitul adaugă.
      const at = entryPoint === "start" ? 0 : elements.length;
      const next = [...elements];
      next.splice(at, 0, newNote);
      updateElements(next, { suppressOffsetLearning: true });
      setSelection({ start: at, end: at });
      setPredictionAnchorId(newNote.id);
      noticePresetsApplied(applied);
      scrollToElement(at);
      return;
    }
    const at = Math.max(selection.start, selection.end);
    if (paletteMode === "single") {
      if (elements[selection.start]?.type !== "note") {
        setNotice("În modul Înlocuiește (Single) selectează o neumă ca s-o schimbi; pe martirie/text folosește Adaugă (Insert).");
        return;
      }
      const before = elements[selection.start];
      let appliedHere: PlacementPreset[] = [];
      updateElements(elements.map((el, i) => {
        if (i !== selection.start) return el;
        const replaced = normalizeNoteModifiers({ ...el, q, uncertain: false });
        const enriched = withConfirmedPresets(replaced);
        appliedHere = enriched.applied;
        return enriched.element;
      }), { suppressOffsetLearning: true });
      setPredictionAnchorId(before?.id ?? null);
      noticePresetsApplied(appliedHere);
      recordCorrection.mutate({
        kind: "neumă înlocuită (Single)",
        beforeText: neumeName(before?.q), afterText: neumeName(q),
        context: `${title} — silaba «${before?.lyrics ?? ""}»`,
      });
      return;
    }
    if (paletteMode === "auto" && elements[at + 1]?.type === "note") {
      // Auto (ca în Neanes): avansează la poziția următoare și o înlocuiește.
      let appliedHere: PlacementPreset[] = [];
      updateElements(elements.map((el, i) => {
        if (i !== at + 1) return el;
        const replaced = normalizeNoteModifiers({ ...el, q, uncertain: false });
        const enriched = withConfirmedPresets(replaced);
        appliedHere = enriched.applied;
        return enriched.element;
      }), { suppressOffsetLearning: true });
      setSelection({ start: at + 1, end: at + 1 });
      setPredictionAnchorId(elements[at + 1]?.id ?? null);
      noticePresetsApplied(appliedHere);
      scrollToElement(at + 1);
      return;
    }
    const next = [...elements];
    next.splice(at + 1, 0, newNote);
    updateElements(next, { suppressOffsetLearning: true });
    setSelection({ start: at + 1, end: at + 1 });
    setPredictionAnchorId(newNote.id);
    noticePresetsApplied(applied);
    scrollToElement(at + 1);
  };

  // Mutarea selecției în partitură (stânga/dreapta), înregistrată în
  // istoricul de învățare cu pozițiile de plecare și de sosire.
  const moveSelection = (direction: -1 | 1) => {
    if (!selection) return;
    const start = Math.min(selection.start, selection.end);
    const end = Math.max(selection.start, selection.end);
    const target = direction < 0 ? start - 1 : end + 1;
    if (target < 0 || target >= elements.length) return;
    const block = elements.slice(start, end + 1);
    const neighbor = elements[target];
    if (!neighbor) return;
    const next = [...elements];
    if (direction < 0) {
      next.splice(start - 1, block.length + 1, ...block, neighbor);
    } else {
      next.splice(start, block.length + 1, neighbor, ...block);
    }
    const newStart = start + direction;
    updateElements(next, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "mutare",
        summary: `Mutat ${direction < 0 ? "la stânga" : "la dreapta"}: ${block.map(elementLabel).join(", ")} de la poziția ${start + 1} la poziția ${newStart + 1}, ${positionText(next, newStart)}`,
        detailJson: JSON.stringify({
          direction, fromIndex: start, toIndex: newStart,
          block: block.map(elementLabel),
          ...positionInfo(next, newStart),
        }),
        elementId: block[0]?.id ?? "",
        elementIndex: newStart,
        selectionLabel,
      }],
    });
    setSelection({ start: newStart, end: newStart + block.length - 1 });
  };

  // Reglajul fin vertical al semnului selectat: mai sus / mai jos, în
  // trepte mici, cu resetare la poziția automată. Fiecare mutare intră
  // în istoric cu combinația exactă; din repetări se învață presetul.
  const adjustOffset = (delta: number | "reset"): string => {
    if (!selection || selection.start !== selection.end) {
      return "Selectează mai întâi o singură neumă din partitură.";
    }
    const index = selection.start;
    const el = elements[index];
    if (!el) return "Selecția nu mai există în partitură.";
    const targets = presentOffsetTargets(el);
    const target = targets.includes(offsetTarget) ? offsetTarget : "base";
    const current = el.offsets?.[target] ?? 0;
    const nextSteps = delta === "reset" ? 0 : clampOffset(current + delta);
    if (nextSteps === current) {
      const message = delta === "reset"
        ? "Semnul e deja pe poziția automată."
        : "Ai ajuns la limita reglajului fin pentru acest semn.";
      setNotice(message);
      return message;
    }
    const offsets = { ...(el.offsets ?? {}) };
    if (nextSteps === 0) delete offsets[target];
    else offsets[target] = nextSteps;
    updateElements(elements.map((item, i) => (i === index
      ? { ...item, offsets: Object.keys(offsets).length > 0 ? offsets : undefined }
      : item)));
    const targetLabel = OFFSET_TARGETS.find((t) => t.key === target)?.label ?? target;
    const message =
      `${targetLabel} pe ${elementLabel(el)}: ${offsetStepsText(nextSteps)}. ` +
      "Mutarea s-a înregistrat în istoricul de învățare; la repetări pe aceeași combinație, Kratima îți propune presetul de așezare.";
    setNotice(message);
    return message;
  };

  const patchSelected = (patch: Partial<ScoreElement>) => {
    if (!selection) return;
    const index = selection.start;
    updateElements(elements.map((el, i) => {
      if (i !== index) return el;
      const merged = { ...el, ...patch };
      // Neumă nouă → semnele ajutătoare sunt repoziționate după reguli.
      return patch.q ? normalizeNoteModifiers(merged) : merged;
    }));
  };

  // Acceptarea silabei pe neuma selectată, ca în Neanes (Neume
  // Keyboard, Lyric acceptance): Shift+7 = Yes, Shift+8 = MelismaOnly,
  // Shift+9 = Default (șterge suprascrierea), Shift+0 = No. Editare
  // normală: intră în Undo/Redo, se salvează în document și călătorește
  // în .byzx (acceptsLyrics). Setarea controlează doar silabele noi:
  // o silabă deja scrisă pe neumă nu se șterge, ca în Neanes.
  const applyAcceptsLyrics = (value: AcceptsLyrics | undefined) => {
    if (!selection || selection.start !== selection.end
      || elements[selection.start]?.type !== "note") {
      setNotice("Selectează mai întâi o singură neumă, apoi Shift+7 (acceptă silaba), Shift+8 (doar melismă), Shift+9 (implicit) sau Shift+0 (fără silabă).");
      return;
    }
    const index = selection.start;
    const el = elements[index];
    if (!el) return;
    if (el.acceptsLyrics === value) {
      setNotice(value
        ? `Neuma e deja setată: ${ACCEPTS_LYRICS_LABEL[value]}.`
        : "Neuma e deja pe implicit (fără suprascriere).");
      return;
    }
    updateElements(elements.map((item, i) => i === index
      ? { ...item, acceptsLyrics: value } : item));
    setNotice(value === "Yes"
      ? "Neuma acceptă silaba (Shift+7) — fluxul silabelor se oprește pe ea, chiar dacă implicitul n-ar accepta. Undo anulează."
      : value === "MelismaOnly"
        ? "Neuma primește doar melismă (Shift+8) — fluxul silabelor o sare pentru silaba nouă și o lasă continuare (‾). Undo anulează."
        : value === "No"
          ? "Neuma nu acceptă silabă (Shift+0) — fluxul silabelor o sare. Undo anulează."
          : "Acceptarea silabei a revenit la implicit (Shift+9). Undo anulează.");
  };

  // Numărul de măsură pe neuma selectată, ca în Neanes: cifra simplă
  // 2–9 pune numărul deasupra neumei, aceeași cifră îl scoate, altă
  // cifră îl înlocuiește; 1 ciclează 10→11→12→scos. Editare normală:
  // Undo/Redo, salvare în document, .byzx (measureNumber), PDF și
  // copia locală. Fără butoane noi în față: din Properties (în spate)
  // se alege/scoate și se reglează deplasarea.
  const applyMeasureNumber = (digit: string) => {
    if (!selection || selection.start !== selection.end
      || elements[selection.start]?.type !== "note") {
      setNotice("Selectează mai întâi o singură neumă, apoi apasă cifra 2–9 pentru numărul de măsură deasupra ei (1 pentru 10/11/12; aceeași cifră îl scoate).");
      return;
    }
    const index = selection.start;
    const el = elements[index];
    if (!el) return;
    const next = nextMeasureNumber(el.measureNumber, digit);
    updateElements(elements.map((item, i) => i === index
      ? { ...item, measureNumber: next } : item));
    setNotice(next
      ? `${measureNumberLabel(next)[0]?.toUpperCase()}${measureNumberLabel(next).slice(1)} deasupra neumei selectate. Aceeași cifră îl scoate; Undo anulează.`
      : "Numărul de măsură a fost scos. Undo îl aduce înapoi.");
  };

  // Ștergerea, ca în Neanes: Delete/butonul Șterge scot elementul (sau
  // fraza) selectat și cursorul rămâne pe locul lui; Backspace scoate
  // elementul dinaintea cursorului, poziția de scriere nu se mișcă.
  const deleteSelection = () => {
    if (!selection) {
      setNotice("Selectează mai întâi o neumă din partitură, apoi apasă Șterge.");
      return;
    }
    const removed = new Set(selectedIndices);
    const next = elements.filter((_, i) => !removed.has(i));
    updateElements(next);
    setProposal(null);
    if (next.length === 0) {
      setSelection(null);
      setEntryPoint("end");
    } else {
      const at = Math.min(Math.min(selection.start, selection.end), next.length - 1);
      setSelection({ start: at, end: at });
    }
    setNotice("Am șters selecția. Undo o aduce înapoi.");
  };
  const deleteBeforeSelection = () => {
    if (!selection) {
      if (entryPoint === "end" && elements.length > 0) {
        const at = elements.length - 1;
        updateElements(elements.slice(0, at));
        setSelection(at > 0 ? { start: at - 1, end: at - 1 } : null);
        if (at === 0) setEntryPoint("end");
        setNotice("Am șters ultimul element. Undo îl aduce înapoi.");
      }
      return;
    }
    const start = Math.min(selection.start, selection.end);
    if (start === 0) {
      setNotice("Nu e nimic înaintea cursorului de șters.");
      return;
    }
    const next = elements.filter((_, i) => i !== start - 1);
    updateElements(next);
    setSelection({ start: start - 1, end: start - 1 });
    setNotice("Am șters elementul dinaintea cursorului. Undo îl aduce înapoi.");
  };
  // Copiere/tăiere/lipire, ca în Neanes: lipirea urmează modul activ
  // (Auto înlocuiește următoarele, Insert adaugă după selecție, Single
  // înlocuiește de la selecție); lipirea obișnuită nu aduce silabele,
  // „Lipește cu silabe” (Ctrl+Shift+V) le aduce.
  const copySelection = (cut: boolean) => {
    if (!selection) {
      setNotice("Selectează mai întâi neumele de copiat.");
      return;
    }
    const items = selectedIndices
      .map((i) => elements[i])
      .filter((el): el is ScoreElement => !!el)
      .map((el) => ({ ...el }));
    if (items.length === 0) return;
    clipboardRef.current = items;
    void navigator.clipboard?.writeText(
      JSON.stringify({ kratimaElements: items })).catch(() => undefined);
    if (cut) {
      const removed = new Set(selectedIndices);
      const next = elements.filter((_, i) => !removed.has(i));
      updateElements(next);
      if (next.length === 0) { setSelection(null); setEntryPoint("end"); }
      else {
        const at = Math.min(Math.min(selection.start, selection.end), next.length - 1);
        setSelection({ start: at, end: at });
      }
      setNotice(`Am tăiat ${items.length} elemente. Lipește cu Ctrl+V; Undo anulează tăierea.`);
    } else {
      setNotice(`Am copiat ${items.length} elemente. Lipește cu Ctrl+V (cu silabe: Ctrl+Shift+V).`);
    }
  };
  const pasteClipboard = (withLyrics: boolean) => {
    const source = clipboardRef.current;
    if (source.length === 0) {
      setNotice("Nu e nimic copiat încă. Selectează neume și apasă Copiază (Ctrl+C).");
      return;
    }
    const items = source.map((el) => {
      const copy: ScoreElement = { ...el, id: uid("paste") };
      if (!withLyrics) {
        copy.lyrics = undefined;
        copy.melisma = el.type === "note" ? true : undefined;
        copy.hyphen = undefined;
      }
      return normalizeNoteModifiers(copy);
    });
    let next: ScoreElement[];
    let selectAt: number;
    if (!selection) {
      const at = entryPoint === "start" ? 0 : elements.length;
      next = [...elements.slice(0, at), ...items, ...elements.slice(at)];
      selectAt = at + items.length - 1;
    } else if (paletteMode === "insert") {
      const at = Math.max(selection.start, selection.end) + 1;
      next = [...elements.slice(0, at), ...items, ...elements.slice(at)];
      selectAt = at + items.length - 1;
    } else {
      const at = paletteMode === "auto"
        ? Math.max(selection.start, selection.end) + 1
        : Math.min(selection.start, selection.end);
      next = [...elements.slice(0, at), ...items,
        ...elements.slice(at + items.length)];
      selectAt = at + items.length - 1;
    }
    updateElements(next, { suppressOffsetLearning: true });
    setSelection({ start: selectAt, end: selectAt });
    scrollToElement(selectAt);
    setNotice(`Am lipit ${items.length} elemente${withLyrics ? " cu silabe" : ""} în modul ${paletteMode === "auto" ? "Pe rând (Auto)" : paletteMode === "insert" ? "Adaugă (Insert)" : "Înlocuiește (Single)"}. Undo anulează.`);
  };

  // Cursorul de scriere: săgețile/botoanele mișcă selecția element cu
  // element; dincolo de capete ajungi la începutul/sfârșitul partiturii
  // (punct de inserare), ca în Neanes.
  const moveCursor = (dir: -1 | 1, extend = false) => {
    if (elements.length === 0) return;
    if (!selection) {
      const at = entryPoint === "start" ? 0 : elements.length - 1;
      setSelection({ start: at, end: at });
      scrollToElement(at);
      return;
    }
    if (extend) {
      const end = Math.min(elements.length - 1, Math.max(0, selection.end + dir));
      setSelection({ start: selection.start, end });
      scrollToElement(end);
      return;
    }
    const next = selection.end + dir;
    if (next < 0) {
      setSelection(null); setEntryPoint("start");
      setNotice("Punct de scriere: începutul partiturii — neumele noi intră înaintea primului element.");
    } else if (next >= elements.length) {
      setSelection(null); setEntryPoint("end");
      setNotice("Punct de scriere: sfârșitul partiturii — neumele noi se adaugă la final.");
    } else {
      setSelection({ start: next, end: next });
      scrollToElement(next);
    }
  };

  const insertMartyria = (
    note: string,
    rootSign?: string,
    options: { alignRight?: boolean; auto?: boolean } = {},
  ) => {
    const insertAt = selection
      ? Math.max(selection.start, selection.end) + 1
      : entryPoint === "start" ? 0 : elements.length;
    const next = [...elements];
    const { element: martyria, applied } = withConfirmedPresets({
      id: uid("mart"), type: "martyria", note,
      rootSign: rootSign ?? martyriaRootFor(modeVariant, note),
      scale: martyriaScaleFor(modeVariant),
      // Nota scrisă de mână (C+tastă, paletă) e auto:false, ca în
      // Neanes; Y/butonul Martirie inserează auto-calculată.
      auto: options.auto ?? false,
      ...(options.alignRight ? { alignRight: true } : {}),
    });
    next.splice(insertAt, 0, martyria);
    updateElements(next, { suppressOffsetLearning: true });
    noticePresetsApplied(applied);
    setSelection({ start: insertAt, end: insertAt });
    setNotice(`Martirie ${noteLabelRo(note)} (${NOTE_GREEK[note] ?? note}) inserată, roșie, `
      + `cu rădăcina genului ${modeVariant.genus}`
      + `${options.alignRight ? ", aliniată la dreapta" : ""}`
      + `${options.auto ? ", auto-calculată (C+H o oprește)" : ""}. `
      + "Verific-o contra sunetului calculat cu butonul „Verifică martiriile”.");
    scrollToElement(insertAt);
  };

  // C+Y / C+H pe martiria selectată, ca în Neanes.
  const toggleMartyriaOption = (option: "alignRight" | "auto") => {
    const index = selection ? Math.max(selection.start, selection.end) : -1;
    const el = elements[index];
    if (!el || el.type !== "martyria") {
      setNotice(option === "alignRight"
        ? "C+Y: selectează mai întâi o martirie, ca să-i comut alinierea la dreapta."
        : "C+H: selectează mai întâi o martirie, ca să-i comut auto-calculatul.");
      return;
    }
    const next = elements.map((item, i) => i === index
      ? {
        ...item,
        [option]: option === "alignRight"
          ? (item.alignRight ? undefined : true)
          : !item.auto,
      }
      : item);
    updateElements(next, { suppressOffsetLearning: true });
    setNotice(option === "alignRight"
      ? `Martiria ${noteLabelRo(el.note)} ${el.alignRight ? "nu mai e aliniată la dreapta" : "e acum aliniată la dreapta"} (C+Y).`
      : `Martiria ${noteLabelRo(el.note)} ${el.auto ? "nu mai e auto-calculată; nota rămâne cum e scrisă" : "e acum auto-calculată din intervale, cu octavă"} (C+H).`);
  };

  // Selector de glasuri: setează scara, martiria inițială, isonul și
  // verificarea, din corpusul Theoreticon Mega (panoul Scară).
  const applyModeVariant = (variant: ModeVariant) => {
    const modekey: ScoreElement = {
      id: uid("mode"), type: "modekey", note: variant.initialNote,
      rootSign: variant.rootSign, scale: martyriaScaleFor(variant),
      variant: variant.id, content: variant.greek, lineBreak: true,
      templateId: variant.neanesTemplateId,
      martyriaSign: variant.neanesMartyriaSign,
      fthora: modekeyFthoraForVariant(variant.id),
    };
    const withoutOld = elements.filter((el) => el.type !== "modekey");
    let isonSet = false;
    const next = [modekey, ...withoutOld.map((el) => {
      if (!isonSet && el.type === "note") {
        isonSet = true;
        return { ...el, ison: variant.ison };
      }
      return el;
    })];
    updateElements(next, { suppressOffsetLearning: true });
    setMode(variant.label);
    setDirty(true);
    setSelection({ start: 0, end: 0 });
    setFigurineId(variant.figurineId);
    setNotice(`Glas setat: ${variant.label}. Martiria inițială `
      + `${variant.initialNote} (${NOTE_GREEK[variant.initialNote]}), ison `
      + `${variant.ison}, scară ${variant.genus} (${variant.system}). `
      + (variant.verifyNote ? "Varianta e marcată de verificat psaltic. " : "")
      + "Figurina scării e în fila Figurine.");
  };

  // Semne ajutătoare (gorgon, timp, expresie, fthora, diesis/yfesis):
  // se aplică neumei selectate, cu așezarea din partiturile încărcate —
  // gorgonul deasupra (la oligonul fără sprijin dedesubt poate sta și
  // sub), klasma dedesubt pe petasti/compusele înalte/descendente și
  // deasupra pe ison/oligon/apostrof…. Apăsarea repetată comută partea,
  // apoi scoate semnul. Combinațiile interzise sunt refuzate cu
  // explicație, nu puse greșit.
  // Stavrosul și respirația sunt neume separate (Cross/Breath, ca în
  // Neanes): apăsarea le inserează după neuma selectată, apăsarea din
  // nou le scoate. Nu se mai atașează neumei dinainte.
  const toggleRestNeume = (index: number, q: "Cross" | "Breath"): string => {
    const next = elements[index + 1];
    if (next?.type === "note" && next.q === q) {
      updateElements(elements.filter((_, i) => i !== index + 1));
      const message = q === "Cross"
        ? "Stavrosul separat a fost scos." : "Respirația separată a fost scoasă.";
      setNotice(message);
      return message;
    }
    const rest: ScoreElement = { id: uid(q.toLowerCase()), type: "note", q };
    const updated = [...elements];
    updated.splice(index + 1, 0, rest);
    updateElements(updated, { suppressOffsetLearning: true });
    setSelection({ start: index + 1, end: index + 1 });
    const message = q === "Cross"
      ? "Stavros + pus ca neumă separată după neuma selectată, cu căsuța lui."
      : "Respirație pusă ca neumă separată după neuma selectată, cu căsuța ei.";
    setNotice(message);
    return message;
  };

  const applyModifier = (item: ModifierItem) => {
    const target = selection ? elements[selection.start] : undefined;
    if (!selection || target?.type !== "note") {
      setNotice(`Selectează mai întâi o neumă din partitură, apoi apasă semnul «${item.label}».`);
      return;
    }
    // Componenta aleasă a compusei (selectorul din cutia
    // contextuală, ca în Neanes): gorgonul, fthora și diesis/yfesis
    // se scriu pe componenta a doua/a treia dintr-o apăsare, din
    // paleta contextuală și din tastatură deopotrivă; combinația
    // nesuportată nu scrie nimic, nu forma de bază.
    const innerSlot: InnerNeumeSlot =
      innerSlotState?.elementId === target.id
        ? innerSlotState.slot : "primary";
    let componentField: OffsetTarget | undefined;
    let componentPatch: Partial<ScoreElement> | undefined;
    if (innerSlot !== "primary") {
      const result = componentModifierPatch(target, item, innerSlot);
      if (result.blocked || !result.patch) {
        setNotice(result.blocked ?? "Nu am scris nimic.");
        return;
      }
      componentPatch = result.patch;
      componentField = result.field;
    }
    if (!componentPatch && item.kind === "flag" && (item.value === "stavros" || item.value === "breath")) {
      if (isRestNeume(target)) {
        setNotice("Stavrosul și respirația sunt deja neume separate; selectează neuma dinaintea lor.");
        return;
      }
      toggleRestNeume(selection.start, item.value === "stavros" ? "Cross" : "Breath");
      return;
    }
    const blocked = componentPatch ? null
      : modifierBlockReason(target.q, item.kind, item.value);
    if (blocked) {
      setNotice(blocked);
      return;
    }
    let patch: Partial<ScoreElement>;
    if (componentPatch) {
      patch = componentPatch;
    } else if (item.kind === "accidental" && target.q === "Hyporoe"
      && item.value.startsWith("Yfesis")) {
      // Ca în Neanes: yfesisul scris pe iporoi merge pe componenta
      // a doua (apostrofosul de dedesubt), nu pe principală.
      const value = `${item.value}Secondary`;
      patch = {
        secondaryAccidental: target.secondaryAccidental === value
          ? undefined : value,
      };
      componentField = "secondaryAccidental";
    } else if (item.kind === "flag") {
      patch = { vareia: !target.vareia };
    } else if (item.kind === "gorgon" && item.value === "Gorgon") {
      const result = cycleGorgon(target.q, target.gorgon);
      if (result.blocked) { setNotice(result.blocked); return; }
      patch = { gorgon: result.value };
    } else if (item.kind === "time" && item.value === "Klasma") {
      const result = cycleKlasma(target.q, target.time);
      if (result.blocked) { setNotice(result.blocked); return; }
      patch = { time: result.value };
    } else if (item.kind === "fthora") {
      // Aceeași fthora: deasupra → dedesubt → scoasă.
      const bottomValue = item.value.replace(/_Top$/, "_Bottom");
      patch = {
        fthora: target.fthora === item.value ? bottomValue
          : target.fthora === bottomValue ? undefined : item.value,
      };
    } else if (item.kind === "vocal" && item.value === "Yfen") {
      patch = {
        vocal: target.vocal === "Yfen_Bottom" ? "Yfen_Top"
          : target.vocal === "Yfen_Top" ? undefined : "Yfen_Bottom",
      };
    } else {
      const field = item.kind;
      patch = {
        [field]: target[field] === item.value ? undefined : item.value,
      } as Partial<ScoreElement>;
    }
    // Presetul confirmat al combinației exacte se aplică din prima;
    // dacă semnul a fost scos, deplasarea lui dispare odată cu el.
    const offsetKey = componentField
      ?? (item.kind === "flag" ? item.value : item.kind) as OffsetTarget;
    const merged: ScoreElement = { ...target, ...patch };
    const offsets = { ...(merged.offsets ?? {}) };
    let applied: PlacementPreset[] = [];
    if (presentOffsetTargets(merged).includes(offsetKey)) {
      if (offsets[offsetKey] === undefined) {
        const preset = presetFor(merged, offsetKey, true);
        if (preset && preset.offsetSteps !== 0) {
          offsets[offsetKey] = preset.offsetSteps;
          applied = [preset];
        }
      }
      setOffsetTarget(offsetKey);
    } else {
      delete offsets[offsetKey];
    }
    const index = selection.start;
    updateElements(elements.map((el, i) => (i === index
      ? { ...merged, offsets: Object.keys(offsets).length > 0 ? offsets : undefined }
      : el)), { suppressOffsetLearning: true });
    noticePresetsApplied(applied);
  };

  // Tempo deasupra martiriei (Shift+X+tastă, ca în Neanes): aceeași
  // variantă apăsată din nou o scoate, altă variantă o înlocuiește
  // dintr-o apăsare. Cele trei câmpuri tempo sunt mutual exclusive
  // în Neanes, deci scrierea centrală le golește pe cele laterale.
  // Fără martirie selectată nu se scrie nimic greșit (nici tempo de
  // sine stătător): doar o notă discretă de ce.
  const applyMartyriaTempo = (tempo: string) => {
    const target = selection && selection.start === selection.end
      ? elements[selection.start] : undefined;
    if (!selection || target?.type !== "martyria") {
      setNotice(
        `Tempo deasupra martiriei (${tempoLabelRo(tempo)}) se pune pe `
        + "martiria selectată: atinge mai întâi o martirie din "
        + "partitură, apoi Shift+X+tastă. Nu am scris niciun semn.");
      return;
    }
    const removing = target.tempo === tempo;
    patchSelected({
      tempo: removing ? undefined : tempo,
      tempoLeft: undefined,
      tempoRight: undefined,
    });
    setNotice(removing
      ? `${tempoLabelRo(tempo)} a fost scos de pe martiria ${noteLabelRo(target.note)}.`
      : `${tempoLabelRo(tempo)} pus pe martiria ${noteLabelRo(target.note)} (Shift+X+tastă; aceeași apăsare îl scoate).`);
  };

  // Barele de măsură, ciclul Neanes (applyBarlineAction): W+J/K/L și
  // clicul din paleta contextuală ciclează înainte → după → scoasă
  // pe gazda selectată, Ctrl+B pune după (din nou deasupra pe
  // martirie, apoi scoasă), Ctrl+Alt+B înainte. Selecția rămâne pe
  // gazdă după acțiune (doar pentru bara), ca repetarea să cicleze
  // fără dublare; fără gazdă nu se scrie nimic, doar nota discretă.
  const applyBarline = (type: string, entry: BarlineEntry = "cycle") => {
    if (!selection || selection.start !== selection.end) {
      setNotice(
        `${barlineLabel(type)} se pune pe neuma sau martiria `
        + "selectată: atinge mai întâi gazda în partitură, apoi "
        + "acordul. Nu am scris niciun semn.");
      return;
    }
    const result = applyBarlineAction(
      elements, selection.start, type, entry, () => uid("bar"));
    if (result.changed) {
      updateElements(result.elements, { suppressOffsetLearning: true });
    }
    if (result.selectIndex >= 0) {
      setSelection({ start: result.selectIndex, end: result.selectIndex });
      scrollToElement(result.selectIndex);
    } else {
      setSelection(null);
    }
    setNotice(result.message);
  };

  const insertElement = (el: ScoreElement) => {
    const insertAt = selection
      ? Math.max(selection.start, selection.end) + 1
      : entryPoint === "start" ? 0 : elements.length;
    const { element: enriched, applied } = withConfirmedPresets(el);
    const next = [...elements];
    next.splice(insertAt, 0, enriched);
    updateElements(next, { suppressOffsetLearning: true });
    noticePresetsApplied(applied);
    setSelection({ start: insertAt, end: insertAt });
    scrollToElement(insertAt);
  };

  // Martiriile, strict: fiecare martirie e verificată față de ihosul ei
  // din Theoreticon (inițială/mediană/finală, sunetul calculat la
  // cadență, fthora activă, rădăcina genului, scara). Cele greșite se
  // semnalează roșu în partitură și în chat, cu martiria corectă
  // propusă și citarea; corectarea se aplică doar cu confirmarea lui
  // Stefan (butonul „Aplică corecția martiriilor”), cu Undo.
  const verifyMartyriae = (fromChat = false): string[] => {
    const audit = auditMartyriae(elements, modeVariant, adminPerms.strictMartyriae);
    const lines = audit.report.split("\n");
    setMartyriaReport(lines);
    setMartyriaBadIndices(audit.badIndices);
    setMartyriaProposals(audit.proposals);
    const firstBad = audit.badIndices[0];
    if (firstBad !== undefined) {
      setSelection({ start: firstBad, end: firstBad });
    }
    queueLearningEvents([{
      clientEventId: uid("learn"),
      kind: "verificare_martirii_admin",
      summary: `Verificare martirii (administrator${adminPerms.strictMartyriae ? ", strict Theoreticon" : ""}): ${audit.okCount} din ${audit.total} conforme, ${audit.badIndices.length} de verificat`,
      detailJson: JSON.stringify({
        variant: modeVariant.id, strict: adminPerms.strictMartyriae,
        badIndices: audit.badIndices,
        proposals: audit.proposals.map((proposal) => proposal.label),
      }),
      selectionLabel,
    }]);
    if (!fromChat) setRightTab("invatare");
    if (modelProfile === "student" && fromChat) {
      return [
        "**Verificarea martiriilor** — student. Am verificat fiecare martirie "
        + "față de ihosul ei din Theoreticon și ți le arăt pe cele de verificat "
        + "încadrate roșu în partitură; nu corectez nimic singur — corecția "
        + "propusă se aplică doar cu confirmarea ta.",
        ...lines,
      ];
    }
    return lines;
  };

  const applyMartyriaCorrections = (): string => {
    if (martyriaProposals.length === 0) {
      return "Nu am o corecție de martirii propusă. Apasă întâi „Verifică martiriile”: "
        + "îți arăt raportul complet și martiria corectă propusă, cu citarea din Theoreticon.";
    }
    const applied = martyriaProposals;
    const next = applyMartyriaProposals(elements, applied);
    updateElements(next, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "corectie_martirii_confirmata",
        summary: `Corecție de martirii confirmată de Stefan: ${applied.map((p) => p.label).join("; ")}`,
        detailJson: JSON.stringify({ proposals: applied }),
        selectionLabel,
      }],
    });
    const audit = auditMartyriae(next, modeVariant, adminPerms.strictMartyriae);
    setMartyriaBadIndices(audit.badIndices);
    setMartyriaProposals(audit.proposals);
    setMartyriaReport(audit.report.split("\n"));
    setNotice("Corecția martiriilor a fost aplicată, cu confirmarea ta. Undo o anulează.");
    return `Am aplicat corecția martiriilor confirmată de tine: ${applied.map((p) => p.label).join("; ")}.\n`
      + audit.report
      + "\nUndo anulează corecția.";
  };

  // Capacitățile administratorului: corecția partiturii și corecția
  // textului. Permisiunea oprită în Setări > Modelul AI = doar raport,
  // fără nicio schimbare. Fiecare corecție aplicată se raportează în
  // chat (ce, unde, de ce, citare) și intră în istoric, cu Undo.
  const correctScoreAsAdmin = (confirmed = false): string => {
    if (modelProfile === "student" && !confirmed) {
      const result = correctScoreAdmin(elements, {
        presets: state.placementPresets,
        variant: modeVariant,
        gapMm: pageSetup.neumeGapMm,
        corpusTitles: state.corpus.map((source) => source.title),
        strictMartyriae: adminPerms.strictMartyriae,
        dryRun: true,
      });
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "verificare_partitura_student",
        summary: `Verificare partitură (student): ${result.changed} căsuțe de corectat propuse, neaplicate`,
        detailJson: JSON.stringify({
          variant: modeVariant.id, changed: result.changed,
        }),
        selectionLabel,
      }]);
      if (result.changed > 0 || result.gapChanged) {
        setPendingStudent({ kind: "partitura", label: "corecția partiturii" });
      } else {
        setPendingStudent(null);
      }
      return result.report;
    }
    setPendingStudent(null);
    if (!adminPerms.canCorrectScore) {
      const audit = auditMartyriae(elements, modeVariant, adminPerms.strictMartyriae);
      return "Permisiunea „poate corecta partitura” e oprită în setările chatului (rotița din antet), "
        + "deci nu am schimbat nimic — doar raportez. "
        + `Martiriile: ${audit.okCount} din ${audit.total} conforme. `
        + "Pornește permisiunea dacă vrei să corectez așezarea semnelor, combinațiile "
        + "interzise și spațierea strânsă sub 0 mm conform regulii tale și Theoreticonului.";
    }
    const result = correctScoreAdmin(elements, {
      presets: state.placementPresets,
      variant: modeVariant,
      gapMm: pageSetup.neumeGapMm,
      corpusTitles: state.corpus.map((source) => source.title),
      strictMartyriae: adminPerms.strictMartyriae,
    });
    if (result.changed === 0 && !result.gapChanged) {
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "corectie_partitura_admin",
        summary: "Corecție partitură (administrator): deja conformă, nimic schimbat",
        detailJson: JSON.stringify({ variant: modeVariant.id }),
        selectionLabel,
      }]);
      setNotice("Am verificat partitura ca administrator: era deja conformă, nu am schimbat nimic.");
      return result.report;
    }
    updateElements(result.elements, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "corectie_partitura_admin",
        summary: `Corecție partitură (administrator): ${result.changed} căsuțe corectate${result.gapChanged ? ", spațiere readusă la standardul sub 0 mm" : ""}`,
        detailJson: JSON.stringify({
          variant: modeVariant.id, changed: result.changed,
          gapMmBefore: pageSetup.neumeGapMm,
        }),
        selectionLabel,
      }],
      nextPageSetup: result.gapChanged
        ? { ...pageSetup, neumeGapMm: NEUME_GAP_STANDARD_MM, gapChosen: false } : undefined,
    });
    setNotice(
      `Am corectat ${result.changed} ${result.changed === 1 ? "căsuță" : "căsuțe"} ca administrator`
      + `${result.gapChanged ? " și am readus spațierea la standardul sub 0 mm" : ""}. `
      + "Raportul cu citări e în chat; Undo anulează.");
    return result.report;
  };

  const correctTextAsAdmin = (confirmed = false): string => {
    if (modelProfile === "student" && !confirmed) {
      const result = correctTextAdmin(elements, {
        glossary: state.glossary,
        phrases: state.phrases,
        dryRun: true,
      });
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "verificare_text_student",
        summary: `Verificare text (student): ${result.changes.length} corecții propuse, neaplicate`,
        detailJson: JSON.stringify({ proposals: result.proposals }),
        selectionLabel,
      }]);
      if (result.changes.length > 0) {
        setPendingStudent({ kind: "text", label: "corecția textului" });
      } else {
        setPendingStudent(null);
      }
      return result.report;
    }
    setPendingStudent(null);
    if (!adminPerms.canCorrectText) {
      return "Permisiunea „poate corecta textul” e oprită în setările chatului (rotița din antet), "
        + "deci nu am schimbat nimic. Pornește-o dacă vrei să corectez silabele de sub "
        + "neume, ortografia greacă/română și alinierea silabă–neumă, cu glosarul și "
        + "memoria de fraze.";
    }
    const result = correctTextAdmin(elements, {
      glossary: state.glossary,
      phrases: state.phrases,
    });
    if (result.changes.length === 0) {
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "corectie_text_admin",
        summary: "Corecție text (administrator): nimic de corectat sigur",
        detailJson: JSON.stringify({ proposals: result.proposals }),
        selectionLabel,
      }]);
      setNotice("Am verificat textul ca administrator: nimic de corectat sigur.");
      return result.report;
    }
    updateElements(result.elements, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "corectie_text_admin",
        summary: `Corecție text (administrator): ${result.changes.length} corecții aplicate`,
        detailJson: JSON.stringify({
          changes: result.changes.slice(0, 40),
          proposals: result.proposals,
        }),
        selectionLabel,
      }],
    });
    recordCorrection.mutate({
      kind: "corecție text administrator",
      beforeText: result.changes.slice(0, 6)
        .map((change) => `${change.label}: ${change.before}`).join("; "),
      afterText: result.changes.slice(0, 6)
        .map((change) => `${change.label}: ${change.after}`).join("; "),
      context: `${title} (${mode})`,
    });
    setNotice(
      `Am aplicat ${result.changes.length} ${result.changes.length === 1 ? "corecție" : "corecții"} de text ca administrator. `
      + "Raportul e în chat; Undo anulează.");
    return result.report;
  };

  // „Așază conform corpusului”: AI-ul compară fiecare căsuță cu
  // partiturile-model din corpus, cu imaginile de referință, cu
  // corpusul normativ Theoreticon Mega și cu corecțiile confirmate ale
  // lui Stefan, apoi reașază toată partitura după acele modele.
  // Raportul spune câte căsuțe s-au schimbat și de ce, cu citarea
  // regulii/paginii sau a modelului; schimbarea intră în istoric și
  // se poate anula cu Undo.
  const placeCorpus = (confirmed = false): string => {
    if (modelProfile === "student" && !confirmed) {
      const dry = placeAccordingToCorpus(elements, {
        presets: state.placementPresets,
        variant: modeVariant,
      });
      const dryReport = corpusPlacementReport(dry, {
        corpusTitles: state.corpus.map((source) => source.title),
        gapMmBefore: pageSetup.neumeGapMm,
        dryRun: true,
      });
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "verificare_corpus_student",
        summary: `Verificare conform corpusului (student): ${dry.changes.length} căsuțe de reașezat propuse, neaplicate`,
        detailJson: JSON.stringify({
          checked: dry.checked, changes: dry.changes.length,
        }),
        selectionLabel,
      }]);
      if (dry.changes.length > 0 || pageSetup.neumeGapMm !== NEUME_GAP_STANDARD_MM) {
        setPendingStudent({ kind: "corpus", label: "așezarea conform corpusului" });
      } else {
        setPendingStudent(null);
      }
      return "**Verificarea conform corpusului** — student. Compar fiecare "
        + "căsuță cu partiturile-model, cu Theoreticon Mega și cu corecțiile "
        + "tale confirmate și învăț din ele; nu reașez nimic fără confirmarea ta.\n"
        + dryReport;
    }
    setPendingStudent(null);
    const result = placeAccordingToCorpus(elements, {
      presets: state.placementPresets,
      variant: modeVariant,
    });
    const gapMmBefore = pageSetup.neumeGapMm;
    const report = corpusPlacementReport(result, {
      corpusTitles: state.corpus.map((source) => source.title),
      gapMmBefore,
    });
    const event: LearningEventInput = {
      clientEventId: uid("learn"),
      kind: "asezare_conform_corpusului",
      summary: `Așezare conform corpusului: ${result.checked} căsuțe comparate, ${result.changes.length} reașezate${gapMmBefore !== NEUME_GAP_STANDARD_MM ? `, spațiere ${formatGapMm(gapMmBefore)} mm → ${formatGapMm(NEUME_GAP_STANDARD_MM)} mm` : ""}`,
      detailJson: JSON.stringify({
        checked: result.checked,
        conform: result.conform,
        gapMmBefore,
        corpusTitles: state.corpus.map((source) => source.title),
        theoryRules: state.theoryRules,
        confirmedPresets: result.confirmedPresets,
        changes: result.changes.map((change) => ({
          index: change.index,
          elementId: change.elementId,
          label: change.label,
          reasons: change.reasons,
        })),
        warnings: result.warnings,
      }),
      selectionLabel,
    };
    if (result.changes.length === 0 && gapMmBefore === NEUME_GAP_STANDARD_MM) {
      queueLearningEvents([event]);
      setNotice(
        `Am comparat toate cele ${result.checked} căsuțe cu corpusul: erau deja așezate conform, nu am schimbat nimic.`);
      return report;
    }
    updateElements(result.elements, {
      explicit: [event],
      nextPageSetup: gapMmBefore !== NEUME_GAP_STANDARD_MM
        ? { ...pageSetup, neumeGapMm: NEUME_GAP_STANDARD_MM, gapChosen: false } : undefined,
    });
    setNotice(
      `Am reașezat ${result.changes.length} ${result.changes.length === 1 ? "căsuță" : "căsuțe"} conform corpusului`
      + `${gapMmBefore !== NEUME_GAP_STANDARD_MM ? " și am readus spațierea la standardul sub 0 mm" : ""}. `
      + "Motivul fiecărei schimbări e în chat; Undo o anulează.");
    return report;
  };

  // Confirmarea lui Stefan pentru propunerea studentului: abia acum se
  // aplică, proaspăt recalculată pe partitura curentă, cu raport și Undo.
  const applyStudentProposal = (): string => {
    if (!pendingStudent) {
      return "Nu am o propunere de student în așteptare. Apasă „Corectează "
        + "partitura”, „Corectează textul” sau „Așază conform corpusului” și "
        + "îți arăt întâi ce aș schimba și de ce.";
    }
    const kind = pendingStudent.kind;
    setPendingStudent(null);
    queueLearningEvents([{
      clientEventId: uid("learn"),
      kind: "propunere_student_confirmata",
      summary: `Propunere de student confirmată de Stefan: ${pendingStudent.label}`,
      detailJson: JSON.stringify({ kind }),
      selectionLabel,
    }]);
    if (kind === "partitura") return correctScoreAsAdmin(true);
    if (kind === "text") return correctTextAsAdmin(true);
    if (kind === "justify") return setJustifyFromChat(true);
    if (kind === "formatare") return formatScore(false, true);
    if (kind === "toate") return correctIssues(true);
    return placeCorpus(true);
  };

  // „Pune textul în justify”: acțiune deterministă, executată instant în
  // cod, fără să treacă prin modelul AI (modelul doar explică).
  // Administratorul o aplică direct, cu confirmare în conversație și
  // Undo; studentul o propune și așteaptă confirmarea lui Stefan.
  const setJustifyFromChat = (confirmed = false): string => {
    if (pageSetup.justify) {
      return "Textul e deja în justify: fiecare rând complet se întinde "
        + "uniform până la marginea dreaptă a coloanei, cu minim "
        + `${formatGapMm(pageSetup.neumeGapMm)} mm între căsuțe; `
        + "ultimul rând scurt al frazei rămâne natural, iar silabele stau "
        + "centrate sub neumă. Îl poți opri din toolbar sau din Setări > Pagină.";
    }
    if (modelProfile === "student" && !confirmed) {
      setPendingStudent({ kind: "justify", label: "punerea textului în justify" });
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "propunere_justify_student",
        summary: "Studentul a propus justify pe rânduri, neaplicat",
        detailJson: JSON.stringify({ justify: false }),
        selectionLabel,
      }]);
      return "**Propunere de student** — aș pune textul în justify: fiecare "
        + "rând complet s-ar întinde uniform până la marginea dreaptă a "
        + "coloanei (spațiul dintre căsuțe crește egal, standard −0,75 mm), "
        + "ultimul rând scurt al frazei ar rămâne natural, iar silabele ar "
        + "sta centrate sub neumă. Nu aplic nimic singur: apasă „Aplică "
        + "totuși” dacă ești de acord, sau comută pe Administrator din "
        + "rotița chatului.";
    }
    setPendingStudent(null);
    updateElements(elements, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "justify_pornit",
        summary: "Textul pus în justify pe rânduri (comandă din chat, executată instant în cod)",
        detailJson: JSON.stringify({ justify: true, profile: modelProfile }),
        selectionLabel,
      }],
      nextPageSetup: { ...pageSetup, justify: true },
    });
    setNotice("Textul e în justify: rândurile complete ajung la marginea dreaptă. Undo anulează.");
    return "Gata, am pus textul în justify — instant, în cod, fără model AI. "
      + "Fiecare rând complet se întinde uniform până la marginea dreaptă a "
      + "coloanei (spațiul dintre căsuțe crește egal, standard −0,75 mm), ultimul "
      + "rând scurt al frazei/paginii rămâne natural, iar silabele stau "
      + "centrate sub neumă. Se vede la fel la tipărire și călătorește în "
      + "fișierul .byzx. Undo anulează; comutatorul Justify e în toolbar și "
      + "în Setări > Pagină.";
  };

  // Subagenții de formatare/randare, la cerere în chat: „formatează
  // pagina”, „așază ca în Neanes”, „scoate partitura gata de tipar”.
  // O singură comandă deterministă: paginație Neanes (justify, minim
  // standardul sub 0 mm, setările din fișier), așezare conform corpusului (regula lui
  // Stefan pentru gorgon/temporale), verificare de calitate (glife
  // necunoscute, gorgon jos nepermis, silabe nealiniate, nesigure) cu
  // scor, raport scurt și Undo. Studentul propune, nu aplică singur.
  const formatScore = (forPrint: boolean, confirmed = false): string => {
    const placed = placeAccordingToCorpus(elements, {
      presets: state.placementPresets,
      variant: modeVariant,
    });
    const notes = placed.elements.filter((el) =>
      el.type === "note" && el.q && el.q !== "Cross" && el.q !== "Breath");
    const unknown = notes.filter((el) => !GLYPH[el.q ?? ""]).length;
    const gorgonBad = notes.filter((el) =>
      /bottom/i.test(el.gorgon ?? "")
      && el.q !== "Kentemata" && el.q !== "Oligon").length;
    const unaligned = notes.filter((el) =>
      !el.lyrics && !el.melisma).length;
    const uncertain = notes.filter((el) => el.uncertain).length;
    const penalty = notes.length === 0 ? 0
      : Math.round((unknown * 3 + gorgonBad * 2 + unaligned + uncertain)
        / notes.length * 100);
    const quality = Math.max(0, 100 - penalty);
    const qualityText = `Scor de calitate a randării: **${quality}%** `
      + `(${notes.length} neume; glife necunoscute ${unknown}, gorgon jos `
      + `nepermis ${gorgonBad}, silabe nealiniate ${unaligned}, `
      + `nesigure ${uncertain}).`;
    // Spațierea standard sub 0 mm se aplică doar dacă Stefan nu a
    // ales explicit alta (cursor/Planșă): alegerea lui nu se calcă.
    const gapMm = pageSetup.gapChosen
      ? pageSetup.neumeGapMm : NEUME_GAP_STANDARD_MM;
    const nextSetup = {
      ...pageSetup,
      justify: true,
      neumeGapMm: gapMm,
      gapChosen: pageSetup.gapChosen === true,
      ...(forPrint
        ? { cleanSheet: true, showElementBoxes: false } : {}),
    };
    const care = checkDiez(placed.elements, nextSetup, {
      modeLabel: modeVariant.label, suggestionsOpen: issuesActive,
    });
    const reportText = `Glas din conținut (nu din titlu): `
      + `**${modeVariant.label}**. Spațiere între neume: `
      + `**${formatGapMm(gapMm)} mm**${pageSetup.gapChosen
        ? " (aleasă explicit de tine, păstrată)" : " (standard, sub 0 mm)"}, `
      + `justify pornit. Scor de îngrijire: **${care.scorePercent}%**. `
      + `Pagini înainte: ${pages.length} (numărul de după se vede în `
      + `subsolul partiturii, „pagina 1 din N”).`;
    if (modelProfile === "student" && !confirmed) {
      setPendingStudent({ kind: "formatare", label: "formatarea paginii ca în Neanes" });
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "propunere_formatare_student",
        summary: `Propunere de formatare (student): ${placed.changes.length} căsuțe de reașezat, scor ${quality}%, neaplicată`,
        detailJson: JSON.stringify({ changes: placed.changes.length, quality, forPrint }),
        selectionLabel,
      }]);
      return "**Propunere de student** — aș formata pagina ca în Neanes: "
        + `justify, ${placed.changes.length} căsuțe reașezate `
        + "conform corpusului"
        + (forPrint ? ", foaie curată gata de tipar" : "")
        + `. ${reportText} ${qualityText} Nu aplic singur: apasă „Aplică totuși”.`;
    }
    setPendingStudent(null);
    updateElements(placed.elements, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "formatare_pagina_neanes",
        summary: `Formatare ca în Neanes${forPrint ? " (gata de tipar)" : ""}: ${placed.changes.length} căsuțe reașezate, justify, ${formatGapMm(gapMm)} mm, scor îngrijire ${care.scorePercent}%, scor calitate ${quality}%`,
        detailJson: JSON.stringify({
          changes: placed.changes.length, quality, forPrint, gapMm,
          careScore: care.scorePercent, pagesBefore: pages.length,
          unknown, gorgonBad, unaligned, uncertain,
        }),
        selectionLabel,
      }],
      nextPageSetup: nextSetup,
    });
    setNotice(`Pagina formatată ca în Neanes; scor de îngrijire ${care.scorePercent}%. Undo anulează.`);
    return `Gata — partitura e formatată ca în Neanes${forPrint ? ", gata de tipar (foaie curată, fără căsuțe)" : ""}: `
      + "rânduri pline justify la marginea dreaptă, ultimul "
      + `rând natural, ${placed.changes.length} căsuțe reașezate conform `
      + `corpusului și regulii tale de gorgon. ${reportText} ${qualityText} `
      + "Undo anulează; exportul PDF/.byzx păstrează așezarea.";
  };


  // Planșa Diez + modelul structural prestabilit: compunerea
  // antrenată manual se aplică întregii partituri dintr-o apăsare
  // (cu Undo), corecțiile Diez doar confirmate de Stefan, iar în
  // chat Diez își scrie codul vizibil ca model de creare — în
  // coada Administratorului, cu acordul creatorului la aplicare.
  const applyBoardComposition = (composition: SignComposition): string => {
    const result = applyCompositionToElements(elements, composition);
    const gapChanged = pageSetup.neumeGapMm !== composition.gapMm;
    if (result.changed === 0 && !gapChanged) {
      return result.matched === 0
        ? `Compunerea e salvată ca presetare; în partitura aceasta nu există încă nicio apariție a variantei exacte, deci nimic de reașezat acum. La scrierea ei, presetarea se aplică singură.`
        : `Compunerea e deja aplicată pe cele ${result.matched} apariții ale variantei exacte; nimic de schimbat.`;
    }
    updateElements(result.elements, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "plansa_aplicata_diez",
        summary: `Compunere de pe planșa Diez aplicată întregii partituri: ${compositionLabel(composition)} — ${result.changed} din ${result.matched} apariții reașezate`,
        detailJson: JSON.stringify({ composition, changed: result.changed, matched: result.matched }),
        selectionLabel,
      }],
      nextPageSetup: gapChanged
        ? { ...pageSetup, neumeGapMm: composition.gapMm, gapChosen: true }
        : undefined,
    });
    return `Aplicat întregii partituri: ${result.changed} din ${result.matched} apariții ale variantei exacte reașezate după compunerea ta${gapChanged ? `, spațierea la ${formatGapMm(composition.gapMm)} mm` : ""}. Undo anulează.`;
  };
  // Planșa pe selecția din partitură: fiecare neumă se selectează
  // pe planșă cu forma ei exactă, iar modificarea (semn bazic,
  // părți adăugate/schimbate/scoase, așezare) se scrie înapoi doar
  // pe selecție — o neumă sau intervalul întreg — cu Undo și
  // exemplu de învățare, fără să atingă restul partiturii.
  const applyBoardToSelection = (
    indices: number[], original: SignComposition,
    composition: SignComposition,
  ): string => {
    const result = applyCompositionDiffToSelection(
      elements, indices, original, composition);
    const range = indices.length > 0
      ? `pozițiile ${Math.min(...indices) + 1}–${Math.max(...indices) + 1}`
      : "selecția";
    if (result.changed === 0) {
      return result.matched === 0
        ? `Nimic de modificat pe ${range}: elementele selectate nu sunt de familia formei de pe planșă (${result.skipped} sărite). Selectează o neumă din banda „Din partitură”.`
        : `Modificarea e deja în partitură pe ${range}; nimic de schimbat${result.blocked ? ` (${result.blocked} combinații interzise nu s-au scris)` : ""}.`;
    }
    updateElements(result.elements, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "plansa_modifica_selectie",
        summary: `Planșa a modificat selecția din partitură (${range}): ${compositionLabel(original)} → ${compositionLabel(composition)} — ${result.changed} din ${result.matched} elemente schimbate`,
        detailJson: JSON.stringify({
          indices, original, composition,
          changed: result.changed, matched: result.matched,
          skipped: result.skipped, blocked: result.blocked,
        }),
        selectionLabel,
      }],
    });
    return `Aplicat selecției din partitură (${range}): ${result.changed} din ${result.matched} elemente modificate după forma de pe planșă${result.skipped ? `, ${result.skipped} din altă familie sărite` : ""}${result.blocked ? `, ${result.blocked} combinații interzise nescrise` : ""}. Restul partiturii neatins. Undo anulează.`;
  };
  const applyDiezFixesConfirmed = (ruleIds: string[]): string => {
    const result = applyDiezFixes(elements, pageSetup, ruleIds);
    if (result.changes.length === 0) {
      return "Corecțiile confirmate erau deja aplicate; partitura nu s-a schimbat.";
    }
    updateElements(result.elements, {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "corectie_diez_confirmata",
        summary: `Corecții Diez confirmate de Stefan: ${result.changes.join("; ")}`,
        detailJson: JSON.stringify({ ruleIds, changes: result.changes }),
        selectionLabel,
      }],
      nextPageSetup: JSON.stringify(result.pageSetup) !== JSON.stringify(pageSetup)
        ? result.pageSetup : undefined,
    });
    const after = checkDiez(result.elements, result.pageSetup, {
      modeLabel: modeVariant.label, suggestionsOpen: issuesActive,
    });
    return `**Diez a aplicat corecțiile confirmate de tine**: ${result.changes.join("; ")}. Scor de îngrijire acum **${after.scorePercent}%**. Undo anulează.`;
  };
  const diezChat = async (request: string): Promise<string> => {
    const plain = request.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const check = checkDiez(elements, pageSetup, {
      modeLabel: modeVariant.label, suggestionsOpen: issuesActive,
    });
    if (plain.includes("cod")) {
      const ask = request.replace(/^[^:]*:\s*/, "").trim() || request;
      // Diez își scrie codul vizibil, aici în chat, ca model de
      // creare: diff concret generat din verificarea reală a
      // partiturii, test rulat determinist pe o copie (simulare),
      // scor de îngrijire înainte/după. Aplicarea în producție
      // rămâne cu acordul creatorului; nimic netestat nu intră.
      const fixableIds = check.results.filter((r) => r.fixable)
        .map((r) => r.rule.id);
      const simulated = applyDiezFixes(elements, pageSetup, fixableIds);
      const afterCheck = checkDiez(simulated.elements, simulated.pageSetup, {
        modeLabel: modeVariant.label, suggestionsOpen: issuesActive,
      });
      const weakRules = check.results.filter((r) => r.points < 9.5);
      const diff = [
        "--- a/client/src/diez.ts",
        "+++ b/client/src/diez.ts",
        "@@ model de creare Diez, generat din verificarea partiturii @@",
        `+// Cererea lui Stefan: ${ask.slice(0, 160)}`,
        `+// Document: ${title} · glas din conținut: ${modeVariant.label}`,
        `+// Scor de îngrijire înainte: ${check.scorePercent}% (${check.notes} neume)`,
        "+export const DIEZ_CREATION_MODEL = {",
        `+  request: ${JSON.stringify(ask.slice(0, 160))},`,
        `+  careScoreBefore: ${check.scorePercent},`,
        `+  careScoreAfterSimulated: ${afterCheck.scorePercent},`,
        `+  confirmedFixes: ${JSON.stringify(fixableIds)},`,
        `+  weakRules: ${JSON.stringify(weakRules.map((r) => `${r.rule.id}:${r.points}/10`))},`,
        "+  applyOnlyWithCreatorApproval: true,",
        "+} as const;",
        "+",
        "+// Corecțiile propuse, aplicate doar confirmate de Stefan:",
        ...(simulated.changes.length > 0
          ? simulated.changes.map((change) => `+// - ${change}`)
          : ["+// - nicio corecție automată necesară; partitura e îngrijită"]),
      ].join("\n");
      const testReport = `Test determinist pe copie (simulare, partitura neatinsă): `
        + `${fixableIds.length} reguli cu corecție propusă, `
        + `${simulated.changes.length} schimbări simulate, `
        + `scor de îngrijire ${check.scorePercent}% -> ${afterCheck.scorePercent}%. `
        + "Testele complete (build + audit) rulează la ciclul orar, înainte de commit.";
      try {
        const result = await api.proposeCodePatch({
          title: `Diez: ${ask.slice(0, 200)}`,
          body: `Modelul Diez își scrie codul vizibil în chat, ca model de creare, la cererea lui Stefan: ${ask}. Context: document „${title}”, glas ${modeVariant.label}, scor de îngrijire Diez ${check.scorePercent}% -> ${afterCheck.scorePercent}% (simulat). Aplicarea cere acordul creatorului Stefan, nimic netestat în producție.`,
          diff,
          language: "TypeScript",
          files: ["client/src/diez.ts", "client/src/SignBoard.tsx"],
          testReport,
          scoreBefore: check.scorePercent,
          scoreAfter: afterCheck.scorePercent,
          origin: "diez",
          context: `Document: ${title}; glas: ${modeVariant.label}; ${selectionLabel || "fără selecție"}`,
        });
        void queryClient.invalidateQueries({ queryKey: ["code-proposals"] });
        void queryClient.invalidateQueries({ queryKey: ["diez-status"] });
        if (result.status === "volum_plin") {
          return `**Diez — codul rămâne vizibil aici**\nDiff propus:\n${diff}\n${result.message}`;
        }
        return `**Diez — model de creare, cod scris vizibil în chat** (#${result.id})\n`
          + `Cererea: „${ask.slice(0, 220)}”\n`
          + `Diff propus:\n${diff}\n`
          + `Test: ${testReport}\n`
          + `Scor de îngrijire: **${check.scorePercent}% -> ${afterCheck.scorePercent}%** (după, simulat pe copie).\n`
          + "Propunerea e în coada Administratorului (Dezvoltator), cu diff/test/scor. "
          + "Aplicarea rămâne cu acordul tău de creator (Aprobă/Respinge) — nimic netestat în producție. "
          + "Diez se antrenează autonom în spate (cicluri de 30 de minute + noapte) din librării: Neanes, Theoreticon, Ionașcu, Konstantinou, codul Kratima și cele 10 limbaje.";
      } catch {
        return `**Diez — cod propus (coada nu a răspuns, codul rămâne vizibil aici)**\n${diff}\nTest: ${testReport}`;
      }
    }
    if (plain.includes("antreneaza") || plain.includes("invata singur")
      || plain.includes("autonom")) {
      try {
        const result = await api.runTrainingCycle({
          trigger: "diez_autonom", maxPages: 4,
        });
        void queryClient.invalidateQueries({ queryKey: ["training"] });
        void queryClient.invalidateQueries({ queryKey: ["diez-status"] });
        return `**Diez se antrenează autonom** — ciclu pornit acum, pe lângă ciclurile de 30 de minute și antrenarea de noapte. ${result.message} `
          + "Învață singur din librării: Neanes, Theoreticon Mega, Ionașcu, Konstantinou, cântări liturgice, codul Kratima și cele 10 limbaje de programare. "
          + "Starea, lecțiile și scorul sunt în Dezvoltator, la modelul Diez.";
      } catch {
        return "Ciclul autonom Diez nu a pornit acum; ciclurile de 30 de minute și antrenarea de noapte rămân programate. Starea e în Dezvoltator.";
      }
    }
    if (plain.includes("cauta") || plain.includes("sursa")
      || plain.includes("surse")) {
      const query = request.replace(/^.*?(caută|cauta|în surse|in surse)[:\s]*/i, "").trim()
        || "gorgon klasma martirie glas";
      try {
        const result = await api.searchDiezSources({ query, limit: 6 });
        if (result.results.length === 0) {
          return `**Diez a căutat în surse** „${query}”: nimic găsit în corpusul instalat (Theoreticon, lecții Ionașcu/Konstantinou, memorie activă).`;
        }
        return `**Diez a căutat în surse** „${query}”:\n`
          + result.results.map((item) =>
            `• [${item.kind}] ${item.title}: ${item.body.slice(0, 220)} [${item.citation}]`).join("\n");
      } catch {
        return "Căutarea Diez în surse a eșuat acum; corpusul rămâne căutabil în Dezvoltator.";
      }
    }
    const lines = check.results.map((result) =>
      `• ${result.rule.title}: ${result.points}/10 — ${result.detail} [Sursă: ${result.rule.source}]`);
    return `**Modelul structural Diez** — scor de îngrijire **${check.scorePercent}%** (${check.notes} neume, 10 reguli presetate):\n`
      + `${lines.join("\n")}\n`
      + "Corecțiile sunt sugestii galbene: se aplică doar cu confirmarea ta, din planșă (butonul Planșă) sau din Dezvoltator. "
      + "Comenzi: „diez caută în surse: gorgon”, „diez scrie cod: …”, „antrenează diez”.";
  };

  const stopPlayback = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.timers.forEach((t) => window.clearTimeout(t));
      try { audio.drone?.stop(); } catch { /* deja oprit */ }
      void audio.ctx.close().catch(() => undefined);
      audioRef.current = null;
    }
    setPlaying(false);
  };

  const playSelection = () => {
    if (playing) { stopPlayback(); return; }
    const notes = (selectedNotes.length > 0
      ? selectedNotes.map(({ el }) => el)
      : elements.filter((e) => e.type === "note"));
    if (notes.length === 0) return;
    const ctx = new AudioContext();
    const drone = ctx.createOscillator();
    const droneGain = ctx.createGain();
    drone.frequency.value = stepFrequency(0) / 2;
    drone.type = "sine";
    droneGain.gain.value = 0.035;
    drone.connect(droneGain).connect(ctx.destination);
    drone.start();
    const timers: number[] = [];
    let step = 0;
    let time = ctx.currentTime + 0.08;
    const startIndex = selectedNotes[0]?.index ?? 0;
    // Treapta de pornire: cumulează până la începutul selecției.
    for (let i = 0; i < startIndex; i += 1) {
      const el = elements[i];
      if (el?.type === "note") step += INTERVAL[el.q ?? ""] ?? 0;
      if (el?.type === "martyria" && isKnownNoteName(el.note)) {
        step = noteStep(el.note);
        if (el.martyriaNeume) step += INTERVAL[el.martyriaNeume] ?? 0;
      }
      if (el?.type === "modekey" && isKnownNoteName(el.note)) {
        step = noteStep(el.note);
      }
    }
    notes.slice(0, 160).forEach((el) => {
      step += INTERVAL[el.q ?? ""] ?? 0;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = stepFrequency(step);
      const duration = el.time ? 0.85 : el.gorgon ? 0.24 : 0.46;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.14, time + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(time);
      osc.stop(time + duration + 0.05);
      time += duration;
    });
    const totalMs = (time - ctx.currentTime) * 1000 + 200;
    timers.push(window.setTimeout(stopPlayback, totalMs));
    audioRef.current = { ctx, timers, drone };
    setPlaying(true);
  };

  const newDocument = useMutation({
    mutationFn: () => api.saveDocument({
      id: null, title: "Partitură nouă", author: "", mode: "glas 1",
      language: "el", status: "draft", sourceLabel: "",
      elementsJson: JSON.stringify([
        { id: uid("mode"), type: "modekey", note: "Pa", content: "Ἦχος α΄ — Πα", lineBreak: true },
        { id: uid("note"), type: "note", q: "Ison", ison: "Pa", lyrics: "" },
      ]),
    }),
    onSuccess: (result) => { invalidate(); onSelectDocument(result.id); },
    onError: () => setNotice("Documentul nou nu a putut fi creat."),
  });

  const duplicateDocument = useMutation({
    mutationFn: () => api.saveDocument({
      id: null, title: `${title} (copie)`, author, mode, language, status,
      elementsJson: JSON.stringify(elements),
      pageSetupJson: JSON.stringify(pageSetup),
      sourceLabel: doc.sourceLabel,
    }),
    onSuccess: (result) => { invalidate(); onSelectDocument(result.id); },
    onError: () => setNotice("Copierea a eșuat."),
  });

  const deleteDocument = useMutation({
    mutationFn: () => api.deleteDocument({ id: doc.id }),
    onSuccess: () => {
      invalidate();
      const next = state.documents.find((d) => d.id !== doc.id);
      onSelectDocument(next?.id ?? null);
    },
    onError: () => setNotice("Ștergerea a eșuat."),
  });

  const transcribe = useMutation({
    mutationFn: async (file: File) => {
      const dataBase64 = await readFileBase64(file);
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        return api.transcribePdf({ dataBase64, filename: file.name, maxPages: 3 });
      }
      if (file.type === "image/webp") {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
        const png = canvas.toDataURL("image/png").split(",")[1] ?? "";
        return api.transcribeImage({
          dataBase64: png, mimeType: "image/png", filename: file.name,
        });
      }
      return api.transcribeImage({ dataBase64, mimeType: file.type, filename: file.name });
    },
    onSuccess: (result) => {
      invalidate();
      setNotice(`Transcriere gata: ${result.noteCount} neume. ${result.readingNotes}`);
      onSelectDocument(result.documentId);
    },
    onError: (error) => setNotice(`Transcrierea a eșuat: ${error instanceof Error ? error.message : "eroare necunoscută"}`),
  });

  // Poarta de încărcare: algoritmul de intrare clasifică fișierul
  // (partitură / carte de teorie / tabel / text / Neanes) și îl
  // rutează — nimic nu se respinge fără drum. Teoria și stilul
  // neumelor intră automat în antrenarea subagenților, cu pagina;
  // partitura merge la transcriere; Neanes se importă.
  const intake = useMutation({
    mutationFn: async (file: File) => {
      const dataBase64 = await readFileBase64(file);
      const result = await api.acceptUpload({
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        dataBase64,
      });
      return { file, result };
    },
    onSuccess: ({ file, result }) => {
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["training"] });
      if (result.route === "transcriere") {
        setNotice(`${result.message} Se transcrie cu AI… semnele nesigure vor fi marcate galben.`);
        transcribe.mutate(file);
      } else if (result.route === "import") {
        setNotice(result.message);
        void importByzxFile(file);
      } else {
        setNotice(`${result.message} Subagenții îl citesc pe loturi, în spate (Dezvoltator); articolul documentului e deja creat.`);
        void api.runTrainingCycle({ trigger: "incarcare_noua", maxPages: 4 })
          .then((cycle) => {
            setNotice(cycle.message);
            void queryClient.invalidateQueries({ queryKey: ["training"] });
          })
          .catch(() => undefined);
      }
    },
    onError: (error) => setNotice(
      `Încărcarea nu a fost acceptată: ${error instanceof Error ? error.message : "eroare necunoscută"}`),
  });

  // Pipeline Neanes → Kratima (web): la importul unui .byzx, versiunea
  // nouă se compară cu documentul cu același titlu deja în Kratima;
  // activitatea de scriere (inserări, ștergeri, atașări, martirii,
  // silabe) intră în memoria activă a subagenților, iar diferențele
  // față de regula lui Stefan devin sugestii galbene de aliniere.

  // .byz = arhivă ZIP cu .byzx înăuntru; .byzx/.byztex = JSON direct.
  const readNeanesText = async (file: File): Promise<string> => {
    if (!file.name.toLowerCase().endsWith(".byz")) return file.text();
    const buf = new Uint8Array(await file.arrayBuffer());
    const view = new DataView(buf.buffer);
    let offset = 0;
    while (offset + 30 <= buf.length && view.getUint32(offset, true) === 0x04034b50) {
      const method = view.getUint16(offset + 8, true);
      const compressedSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const name = new TextDecoder().decode(buf.slice(offset + 30, offset + 30 + nameLen));
      const dataStart = offset + 30 + nameLen + extraLen;
      const data = buf.slice(dataStart, dataStart + compressedSize);
      if (name.toLowerCase().endsWith(".byzx")) {
        if (method === 0) return new TextDecoder().decode(data);
        const stream = new Blob([data as BlobPart]).stream()
          .pipeThrough(new DecompressionStream("deflate-raw"));
        return new Response(stream).text();
      }
      offset = dataStart + compressedSize;
    }
    throw new Error("Arhiva .byz nu conține un fișier .byzx.");
  };

  const importNeanesFile = async (file: File) => {
    const text = await readNeanesText(file);
    const parsed = parseByzx(text);
    const previous = state.documents.find((d) => d.title === parsed.title);
    let beforeElements: ScoreElement[] = [];
    if (previous) {
      try {
        const full = await api.getDocument({ id: previous.id });
        const prevSetup = parsePageSetup(full.document.pageSetupJson);
        const prevParsed = JSON.parse(
          full.document.elementsJson) as ScoreElement[];
        beforeElements = (prevSetup.qIdentityVersion ?? 0)
          < Q_IDENTITY_VERSION
          ? migrateLegacyQIdentity(prevParsed) : prevParsed;
      } catch { beforeElements = []; }
    }
    // Fișierele mari (Anastasimatar) se împart pe lucrări, la cheile
    // de glas — niciodată o singură partitură uriașă în față.
    const chunks: ScoreElement[][] = [[]];
    for (const el of parsed.elements) {
      if (el.type === "modekey" && chunks[chunks.length - 1]!.some((e) => e.type === "note")) {
        chunks.push([]);
      }
      chunks[chunks.length - 1]!.push(el);
    }
    let result = { id: 0 };
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i]!;
      const heading = chunk.find((e) => e.type === "text" && e.content?.trim())
        ?.content?.trim().split("\n")[0]?.slice(0, 60);
      result = await api.saveDocument({
        id: null,
        title: chunks.length > 1
          ? `${parsed.title} — lucrarea ${i + 1}${heading ? `: ${heading}` : ""}`
          : parsed.title,
        author: parsed.author,
        mode: (() => {
          const derivedId = deriveModeVariantId(chunk);
          return MODE_VARIANTS.find((v) => v.id === derivedId)?.label ?? "";
        })(),
        language: "el", status: "draft",
        elementsJson: JSON.stringify(chunk),
        pageSetupJson: JSON.stringify(parsed.pageSetup),
        sourceLabel: `Importat din Neanes: ${file.name}${chunks.length > 1 ? ` (lucrarea ${i + 1}/${chunks.length})` : ""}`,
      });
    }
    // Glasul vine din conținut (șablonul/scară/ftoralele martiriei
    // inițiale, vezi deriveModeVariantId), nu din titlu: titlul poate
    // spune altceva decât partitura.
    const diff = diffNeanesVersions(beforeElements, parsed.elements, file.name, parsed.pageSetup);
    const events = [
      { clientEventId: uid("neanes"), kind: "neanes_sesiune", summary: diff.summary.slice(0, 600) },
      ...diff.events.map((e) => ({
        clientEventId: uid("neanes"), kind: e.kind, summary: e.summary.slice(0, 600),
      })),
    ].slice(0, 80);
    await api.recordLearningEvents({
      documentId: result.id, documentTitle: parsed.title, events,
    }).catch(() => undefined);
    invalidate();
    onSelectDocument(result.id);
    setNotice(diff.alignmentSuggestions.length > 0
      ? `${diff.summary} Sugestie galbenă de aliniere: ${diff.alignmentSuggestions[0]}`
      : diff.summary);
  };

  const importByzxFile = async (file: File) => {
    try {
      await importNeanesFile(file);
    } catch {
      setNotice("Fișierul nu a putut fi importat ca .byzx (formatul text Neanes).");
    }
  };

  const onTranscribeFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 45 * 1024 * 1024) {
      setNotice("Fișierul e prea mare pentru o singură încărcare (maxim ~45 MB). Împarte cartea în părți și încarcă-le pe rând — subagenții le leagă în același articol.");
      return;
    }
    setNotice("Algoritmii primesc încărcarea și o clasifică…");
    intake.mutate(file);
  };

  const onImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      await importNeanesFile(file);
    } catch {
      setNotice("Fișierul nu a putut fi importat. Aplicația importă .byzx (formatul text Neanes).");
    }
  };

  const applyProposal = () => {
    if (!proposal) return;
    const before = selectedNotes.map(({ el }) => el.lyrics ?? "").join("");
    updateElements(elements.map((el, i) => {
      const syllable = proposal.syllables[i];
      if (syllable === undefined) return el;
      return { ...el, lyrics: syllable || undefined, melisma: !syllable, uncertain: false };
    }), {
      explicit: [{
        clientEventId: uid("learn"),
        kind: "propunere_confirmata",
        summary: `Propunere AI confirmată și aplicată sub neume: «${proposal.romanianText.slice(0, 200)}»`,
        detailJson: JSON.stringify({
          greekText: proposal.greekText,
          romanianText: proposal.romanianText,
          explanation: proposal.explanation,
        }),
        selectionLabel,
      }],
    });
    setLanguage("ro");
    recordCorrection.mutate({
      kind: "diortosire aplicată",
      beforeText: proposal.greekText || before,
      afterText: proposal.romanianText,
      context: `${title} (${mode})`,
    });
    if (proposal.greekText && proposal.romanianText) {
      void api.savePhrase({
        id: null, greek: proposal.greekText, romanian: proposal.romanianText,
        source: `diortosire confirmată în aplicație — ${title}`,
      }).then(invalidate).catch(() => undefined);
    }
    setProposal(null);
    setNotice("Diortosirea a fost aplicată sub neume și salvată în memoria de fraze.");
  };

  // Paginația ca în Neanes: rândurile se calculează din setările de
  // pagină ale fișierului (format, margini, mărimea neumelor,
  // înălțimea rândului), cu spațierea strânsă sub 0 mm între căsuțe.
  // Rândurile pline sunt justify spre marginea dreaptă (spațiul
  // crește egal, dar cu plafon, fără împrăștiere), ultimul rând al
  // paragrafului rămâne natural. Capetele
  // manuale de rând (lineBreak) și de pagină (pageBreak) din fișier
  // se respectă; titlul și martiria inițială au rând propriu, iar
  // majuscula decorativă începe paragraf nou.
  type ScoreLine = {
    cells: Array<{ el: ScoreElement; index: number }>;
    pageBreakAfter: boolean;
    // Ultimul rând al paragrafului: rămâne natural, fără justify.
    paragraphEnd: boolean;
    header: boolean;
  };
  const lines = useMemo<ScoreLine[]>(() => {
    // Împachetare după lățimea reală a glifelor (avansurile fontului
    // Neanes), ca în Neanes: rândul se umple până la marginea dreaptă
    // cu spațierea strânsă sub 0 mm între căsuțe, fără rupere pe
    // dinăuntru. Lipiciul rândului are și shrink: o neumă care trece
    // puțin peste margine intră pe rând strângând egal spațiile
    // (maxim 0,3 mm pe spațiu), ca în Neanes — altfel rândul rămas
    // scurt s-ar împrăștia la justify.
    const { lineEm, gapEm, emMm } = lineWidthEm(pageSetup);
    const shrinkEmPerGap = 0.3 / emMm;
    const result: ScoreLine[] = [];
    let paragraph: ScoreLine["cells"] = [];
    const flushParagraph = (pageBreakAfter = false) => {
      if (paragraph.length === 0) {
        if (pageBreakAfter && result.length > 0) {
          const last = result[result.length - 1];
          if (last) last.pageBreakAfter = true;
        }
        return;
      }
      // Capetele de rând se aleg împreună (programare dinamică, ca
      // lipiciul TeX din Neanes), nu lacom rând cu rând: fiecare
      // rând plin își întinde spațiile egal spre marginea dreaptă
      // (plafon +1,4 mm), ultimul rămâne natural. Așa niciun rând
      // nu se împrăștie și niciunul nu se înghesuie peste vecini.
      const widths = paragraph.map((cell) => elementWidthEm(cell.el));
      const prefix = [0];
      widths.forEach((w) => prefix.push((prefix[prefix.length - 1] ?? 0) + w));
      const lineCost = (from: number, to: number): number => {
        const n = to - from;
        const natural = (prefix[to] ?? 0) - (prefix[from] ?? 0)
          + gapEm * (n - 1);
        const slack = lineEm - natural;
        const lastCell = paragraph[to - 1]?.el;
        const restEnd = lastCell?.type === "note"
          && (lastCell.q === "Cross" || lastCell.q === "Breath");
        if (n > 1 && slack < -n * shrinkEmPerGap
          && !(restEnd && slack >= -0.7)) return Infinity;
        const isLast = to === paragraph.length;
        if (isLast) {
          if (paragraph.length > 4 && n === 1) return 1000; // orfan
          const ratio = natural / lineEm;
          return paragraph.length > n && ratio < 0.35
            ? (0.35 - ratio) * 40 : 0;
        }
        const stretchMm = (slack * emMm) / Math.max(1, n - 1);
        if (n >= 4 && stretchMm > 1.4) return Infinity;
        let cost = stretchMm * stretchMm * n;
        if (n < 4) cost += 30; // rând scurt în mijlocul paragrafului
        const nextCell = paragraph[to]?.el;
        if (nextCell?.type === "note"
          && (nextCell.q === "Cross" || nextCell.q === "Breath")) {
          cost += 60; // respirația închide rândul dinainte
        }
        if (lastCell?.type === "martyria") cost += 8;
        if (lastCell?.type === "barline" || restEnd) cost -= 1;
        return cost;
      };
      const best = new Array<number>(paragraph.length + 1).fill(Infinity);
      const nextBreak = new Array<number>(paragraph.length + 1).fill(-1);
      best[paragraph.length] = 0;
      for (let from = paragraph.length - 1; from >= 0; from -= 1) {
        for (let to = from + 1; to <= paragraph.length; to += 1) {
          const cost = lineCost(from, to);
          if (!Number.isFinite(cost)) {
            // Rândul prea lung nu se mai scurtează adăugând celule,
            // dar un rând scurt nejustify poate deveni fezabil.
            const natural = (prefix[to] ?? 0) - (prefix[from] ?? 0)
              + gapEm * (to - from - 1);
            if (natural > lineEm + (to - from) * shrinkEmPerGap + 0.7) break;
            continue;
          }
          const total = cost + (best[to] ?? Infinity);
          if (total < (best[from] ?? Infinity)) {
            best[from] = total;
            nextBreak[from] = to;
          }
        }
      }
      const packed: Array<ScoreLine["cells"]> = [];
      if (Number.isFinite(best[0] ?? Infinity)) {
        let from = 0;
        while (from < paragraph.length) {
          const to = nextBreak[from] ?? paragraph.length;
          packed.push(paragraph.slice(from, to));
          from = to;
        }
      } else {
        packed.push(paragraph);
      }
      packed.forEach((cells, i) => {
        const isLast = i === packed.length - 1;
        result.push({
          cells,
          pageBreakAfter: pageBreakAfter && isLast,
          paragraphEnd: isLast,
          header: false,
        });
      });
      paragraph = [];
    };
    renderElements.forEach((el, index) => {
      if (el.type === "text" || el.type === "modekey") {
        flushParagraph();
        result.push({
          cells: [{ el, index }], pageBreakAfter: false,
          paragraphEnd: true, header: true,
        });
        return;
      }
      if (el.type === "pagebreak") {
        // Rupere de pagină ca în Neanes: pagina se închide aici, iar
        // semnul rămâne selectabil ca marcaj mic la începutul paginii
        // următoare (nu se tipărește).
        flushParagraph(true);
        paragraph.push({ el, index });
        return;
      }
      if (el.type === "dropcap") flushParagraph();
      paragraph.push({ el, index });
      // Doar capătul manual (lineBreak din Neanes, paragraphEnd din
      // .byztex, sau marcat de Stefan) închide paragraful aici.
      // Marcajele de frază/rând-sursă (lineBreak din transcriere) nu
      // rup rândul: curgerea continuă, ca în Neanes, altfel frazele
      // scurte s-ar împrăștia justify pe toată lățimea paginii.
      if (el.manualBreak) flushParagraph();
    });
    flushParagraph();
    return result;
  }, [renderElements, pageSetup]);

  // Paginație: câte rânduri încap pe o coloană, din format, margini și
  // înălțimea rândului; prima pagină pierde locul titlului.
  const pages = useMemo<ScoreLine[][]>(() => {
    const dims = pageDimensionsMm(pageSetup);
    const headerMm = pageSetup.headerText ? 8 : 0;
    const footerMm = pageSetup.footerText || pageSetup.showPageNumbers ? 8 : 0;
    const contentMm = dims.height - pageSetup.marginTop - pageSetup.marginBottom - headerMm - footerMm;
    const linesPerColumn = (firstPage: boolean) => Math.max(
      3,
      Math.floor((contentMm - (firstPage
        ? (pageSetup.cleanSheet ? 14 : 20) : 0)) / pageSetup.lineHeight),
    );
    const result: ScoreLine[][] = [];
    let page: ScoreLine[] = [];
    let capacity = linesPerColumn(true) * pageSetup.columns;
    for (const line of lines) {
      if (page.length >= capacity) {
        result.push(page);
        page = [];
        capacity = linesPerColumn(false) * pageSetup.columns;
      }
      page.push(line);
      if (line.pageBreakAfter) {
        result.push(page);
        page = [];
        capacity = linesPerColumn(false) * pageSetup.columns;
      }
    }
    if (page.length > 0 || result.length === 0) result.push(page);
    return result;
  }, [lines, pageSetup]);

  // Agentul Administrator (pe profilul admin existent, în spate):
  // aliniază/paginează (formatScore, cu scor și Undo), imprimă PDF
  // randat din partitura curentă, pornește antrenarea acum (ciclurile
  // simultane de 30 de minute merg automat), raportează starea
  // modelului local (pipeline Qwen: date, LoRA de noapte, evaluare pe
  // test, GGUF/llama.cpp — starea și scorurile în Dezvoltator) și
  // pune propunerile de cod în coadă (ramură → teste → măsurare →
  // commit automat doar după verificare). Fața rămâne minimalistă:
  // partitură, paletă, chat; comenzile sunt simple, în chat.
  const exportPdf = async (): Promise<string> => {
    try {
      const blob = await scoreToPdf(pages, pageSetup, title, author, mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60) || "partitura"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      queueLearningEvents([{
        clientEventId: uid("learn"),
        kind: "export_pdf_administrator",
        summary: `PDF exportat de Administrator: ${pages.length} pagini, ${pageSetup.pageSize}, justify ${pageSetup.justify ? "pornit" : "oprit"}, spațiere ${formatGapMm(pageSetup.neumeGapMm)} mm`,
        detailJson: JSON.stringify({ pages: pages.length }),
        selectionLabel,
      }]);
      return `**PDF gata** — ${pages.length} ${pages.length === 1 ? "pagină" : "pagini"} `
        + `${pageSetup.pageSize}, randate din partitura curentă cu paginația ca în Neanes `
        + `(justify ${pageSetup.justify ? "pornit" : "oprit"}, spațiere ${formatGapMm(pageSetup.neumeGapMm)} mm, `
        + `glas din conținut: ${modeVariant.label}), foaie curată fără căsuțe. `
        + "Fișierul s-a descărcat; îl poți tipări din el.";
    } catch {
      return "Nu am putut genera PDF-ul acum. Partitura nu s-a schimbat; mai încearcă o dată.";
    }
  };
  const trainNow = async (): Promise<string> => {
    try {
      const result = await api.runTrainingCycle({
        trigger: "chat_administrator", maxPages: 4,
      });
      void queryClient.invalidateQueries({ queryKey: ["training"] });
      void queryClient.invalidateQueries({ queryKey: ["state"] });
      return `**Antrenare pornită acum** (ciclurile simultane la 30 de minute merg automat, `
        + `cu memorie activă): ${result.message} Piste aplicate ${result.tracksApplied}, `
        + `parțiale ${result.tracksPartial}, ținute la evaluare ${result.tracksHeld}, `
        + `eșuate ${result.tracksFailed}; lecții noi ${result.lessonsAdded}, `
        + `pagini citite ${result.pagesRead}. Starea și scorurile sunt în Dezvoltator.`;
    } catch {
      return "Ciclul de antrenare nu a pornit acum; cel automat de 30 de minute rămâne programat. Starea e în Dezvoltator.";
    }
  };
  const localModelStatus = (): string => {
    const pipeline = state.pipelineState;
    const evaluation = pipeline?.lastEvaluation;
    return "**Modelul local (Qwen)** — pipeline: date verificate → LoRA de noapte → "
      + "evaluare pe setul-test neatins → GGUF/llama.cpp pe PC, offline după prima descărcare; "
      + "actualizarea e blocată dacă scorul scade. "
      + (pipeline
        ? `Versiunea ${pipeline.version}`
          + (pipeline.updatedAt ? `, actualizată ${pipeline.updatedAt.slice(0, 10)}` : "")
          + (evaluation
            ? `; ultima evaluare obiectivă (${evaluation.testItems} documente-test): `
              + `neume ${evaluation.neumePercent ?? "nemăsurat"}%, martirii `
              + `${evaluation.martyriaPercent ?? "nemăsurat"}%, silabe `
              + `${evaluation.syllablePercent ?? "nemăsurat"}%`
              + (evaluation.blocked ? ` — actualizare blocată: ${evaluation.reason}` : "")
            : "; fără evaluare obiectivă încă")
          + ". "
        : "Fără stare de pipeline încă. ")
      + "Starea și scorurile complete sunt în Dezvoltator; pachetul local se descarcă din toolbar.";
  };
  const proposeCode = async (request: string): Promise<string> => {
    const clean = request.trim();
    if (clean.length < 3) {
      return "Scrie ce să schimbe codul, de pildă: „propune cod: buton de repetare a frazei”. "
        + "Propunerea intră în coada Administratorului cu diff, teste și scor; aplicarea cere acordul creatorului (Aprobă/Respinge în Dezvoltator), nimic nu se aplică singur.";
    }
    try {
      const result = await api.proposeCodePatch({
        title: clean.slice(0, 240), body: clean, origin: "stefan",
        context: `Document: ${title}; glas: ${modeVariant.label}; ${selectionLabel || "fără selecție"}${selectionDetail ? `; selecție: ${selectionDetail.slice(0, 500)}` : ""}`,
      });
      void queryClient.invalidateQueries({ queryKey: ["code-proposals"] });
      if (result.status === "volum_plin") return result.message;
      return `**Cerere de programare înregistrată** (#${result.id}): „${clean.slice(0, 160)}”, cu contextul selecției/partiturii. `
        + "Da, mă conectez la librăria de patch-uri: cererea e în coada Administratorului, așteaptă acordul creatorului în Dezvoltator (diff, teste și scor înainte/după); "
        + "aprobat, ciclul orar corectează codul, testează, măsoară și face commit automat cu raport (SHA) în librărie. "
        + "Întreabă „rezultat cod” pentru starea și rezultatul. Corecțiile pe partitură rămân sugestii galbene cu confirmarea ta.";
    } catch {
      return "Nu am putut pune propunerea de cod în coadă acum; mai încearcă o dată.";
    }
  };
  const adminAgentStatus = async (): Promise<string> => {
    let proposalsText = "";
    try {
      const { proposals } = await api.getCodeProposals({});
      const queued = proposals.filter((item) => item.status === "in_coada" || item.status === "asteapta_acord").length;
      proposalsText = proposals.length
        ? ` Propuneri de cod: ${proposals.length} (${queued} în coadă; ultima: „${proposals[0]?.title}” — ${proposals[0]?.status}).`
        : " Nicio propunere de cod în coadă încă.";
    } catch { proposalsText = ""; }
    return "**Agentul Administrator** lucrează în spate, pe profilul "
      + `${modelProfileLabel(modelProfile)}: propune cod cu diff, teste și scor înainte/după, `
      + "aplicat doar cu acordul creatorului (Aprobă/Respinge în Dezvoltator), aliniază și paginează, imprimă PDF, "
      + "se antrenează (cicluri simultane la 30 de minute, memorie activă) și antrenează "
      + "modelul local Qwen (date, LoRA de noapte, evaluare pe test, GGUF/llama.cpp) și îl învață programare (10 limbaje, subseturi de noapte, exerciții măsurate)."
      + proposalsText
      + " Comenzi simple aici: „aliniază”, „paginează”, „gata de tipar”, „imprimă PDF”, "
      + "„antrenează”, „model local”, „propune cod: …”.";
  };

  const patchLibraryStatus = async (): Promise<string> => {
    try {
      const library = await api.getPatchLibrary({});
      const lines = library.entries.slice(0, 5).map((entry) =>
        `• #${entry.id} „${entry.title.slice(0, 90)}” — ${entry.status}`
        + `${entry.sha ? `, commit ${entry.sha.slice(0, 12)}` : ""}`
        + `${entry.scoreBefore !== null || entry.scoreAfter !== null ? `, scor ${entry.scoreBefore ?? "nemăsurat"}% → ${entry.scoreAfter ?? "nemăsurat"}%` : ""}`
        + `${entry.report ? ` — ${entry.report.slice(0, 160)}` : ""}`);
      return `**${library.summary}**`
        + (lines.length ? `\n${lines.join("\n")}` : "")
        + "\nIstoricul complet (cerere, context, diff, teste, scor, aprobare, SHA) e în Dezvoltator, în librăria de patch-uri.";
    } catch {
      return "Nu am putut citi librăria de patch-uri acum; coada rămâne în Dezvoltator.";
    }
  };
  const scrollScoreBy = (direction: 1 | -1) => {
    const container = scoreScrollRef.current;
    if (container && container.scrollHeight > container.clientHeight + 4) {
      container.scrollBy({ top: direction * container.clientHeight * 0.85, behavior: "smooth" });
    } else {
      window.scrollBy({ top: direction * window.innerHeight * 0.85, behavior: "smooth" });
    }
  };
  const goToPage = (pageNumber: number) => {
    const clamped = Math.min(pages.length, Math.max(1, pageNumber));
    setCurrentPage(clamped);
    pageRefs.current[clamped - 1]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const single = selection && selection.start === selection.end ? elements[selection.start] : undefined;
  // Componenta compusei selectate pe care se scriu semnele
  // următoare (principală implicit; a doua/a treia doar cât rămâne
  // aceeași neumă selectată, ca în Neanes).
  const innerSlot: InnerNeumeSlot = single
    && innerSlotState?.elementId === single.id
    ? innerSlotState.slot : "primary";
  const singleOffsetTargets = single ? presentOffsetTargets(single) : [];
  const activeOffsetTarget: OffsetTarget = singleOffsetTargets.includes(offsetTarget)
    ? offsetTarget : "base";
  const activeOffsetSteps = single?.offsets?.[activeOffsetTarget] ?? 0;
  // Preseturi învățate dar neconfirmate încă, pentru combinațiile
  // semnului selectat: se propun aici, spre aplicare/confirmare.
  const proposedPresets = single
    ? singleOffsetTargets
        .map((target) => ({ target, preset: presetFor(single, target, false) }))
        .filter((entry): entry is { target: OffsetTarget; preset: PlacementPreset } =>
          !!entry.preset &&
          (entry.preset.status === "propus" || entry.preset.status === "observare") &&
          entry.preset.offsetSteps !== (single.offsets?.[entry.target] ?? 0))
    : [];

  // Confirmarea ca prestabilită: dialogul arată câte neume se schimbă
  // (doar aceasta / toate de acest tip / toate din categorie, opțional
  // în toate documentele), apoi propagarea se aplică și creează memorie.
  const openPresetDialogForSelected = () => {
    if (!single) return;
    const descriptor = presetDescriptorFor(single, activeOffsetTarget);
    setPresetDialog({
      descriptor,
      offsetSteps: activeOffsetSteps,
      label: descriptorLabel(descriptor),
      selectedElementId: single.id,
    });
  };
  const onPresetApplied = (
    result: ApiResponse<typeof api, "propagatePreset">,
    request: PresetPropagationRequest,
  ) => {
    let nextElements = elements;
    try {
      nextElements = normalizeElements(
        JSON.parse(result.currentElementsJson) as ScoreElement[]);
    } catch { /* rămâne starea curentă */ }
    updateElements(nextElements, {
      explicit: [],
      presetChange: {
        presetId: result.presetId,
        descriptor: request.descriptor,
        before: result.presetBefore,
        after: { existed: true, ...result.presetAfter },
        documentsBefore: result.documentsBefore,
        documentsAfter: result.documentsAfter,
      },
    });
    setPresetDialog(null);
    setNotice(result.changedCount > 0
      ? `Am modificat ${result.changedCount} ${result.changedCount === 1 ? "neumă" : "neume"} în toată partitura. Regula rămâne și pentru neumele noi. Poți anula cu Undo (Setări > Avansat).`
      : `Regula e deja aplicată la toate cele ${result.matchedCount} neume de acest fel din partitură. Rămâne valabilă și pentru neumele noi.`);
    void queryClient.invalidateQueries({ queryKey: ["state"] });
    void queryClient.invalidateQueries({ queryKey: ["learning"] });
  };

  // Prestabilita, dintr-o apăsare: se aplică imediat tuturor neumelor
  // de același tip/categorie din toată partitura, fără dialog.
  const applyWholeScore = useMutation({
    mutationFn: (request: PresetPropagationRequest) => api.propagatePreset({
      descriptor: request.descriptor,
      offsetSteps: request.offsetSteps,
      scope: "categorie",
      allDocuments: false,
      currentDocumentId: doc.id,
      currentElementsJson: JSON.stringify(elements),
      selectedElementId: request.selectedElementId ?? "",
    }),
    onSuccess: (result, request) => onPresetApplied(result, request),
    onError: () => setNotice(
      "Nu am putut aplica regula acum. Nimic nu s-a schimbat; mai încearcă o dată."),
  });
  const applyToWholeScore = (request: PresetPropagationRequest) => {
    if (!applyWholeScore.isPending) applyWholeScore.mutate(request);
  };
  const applySelectedToWholeScore = () => {
    if (!single) return;
    const descriptor = presetDescriptorFor(single, activeOffsetTarget);
    applyToWholeScore({
      descriptor,
      offsetSteps: activeOffsetSteps,
      label: descriptorLabel(descriptor),
      selectedElementId: single.id,
    });
  };

  // Tastatura de neume completă, după comportamentul Neanes
  // (documentația oficială, citită 26 dec 2026; cod Kratima propriu în
  // neanesKeyboard.ts): mâna dreaptă scrie semnele cantitative, mâna
  // stângă ține tasta de categorie (S/D/F/R/T/E/V/B/G/A/C/X/W/Z).
  // Selecția e punctul de scriere; săgețile trec dincolo de capete la
  // începutul/sfârșitul partiturii; Delete șterge selecția, Backspace
  // elementul dinaintea cursorului; Ctrl+I/Ctrl+U schimbă modul
  // Auto/Insert/Single; Ctrl+C/X/V copiază/taie/lipește (cu silabe:
  // Ctrl+Shift+V); Enter marchează capăt de rând doar unde are sens
  // (înaintea unei inițiale decorative).
  useEffect(() => {
    const codeKey = (event: KeyboardEvent): string => {
      const byCode: Record<string, string> = {
        Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
        Equal: "=", BracketLeft: "[", BracketRight: "]",
        Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4",
        Digit5: "5", Digit6: "6", Digit7: "7", Digit8: "8",
        Digit9: "9", Digit0: "0",
      };
      return byCode[event.code] ?? event.key.toLowerCase();
    };
    const runAction = (action: ReturnType<typeof keyboardAction>) => {
      if (!action) return;
      switch (action.kind) {
        case "neume": applyPalette(action.q); return;
        case "repeat": insertRepeat(); return;
        case "modifier": applyModifier(action.item); return;
        case "martyria":
          insertMartyria(action.note, undefined, {
            alignRight: action.alignRight,
          });
          return;
        case "martyriaAuto":
          insertMartyria(computedNoteName, undefined, { auto: true });
          return;
        case "martyriaAlignRight":
          toggleMartyriaOption("alignRight");
          return;
        case "martyriaAutoToggle":
          toggleMartyriaOption("auto");
          return;
        case "klasma": {
          if (single?.type === "note" && innerSlot !== "primary") {
            // Klasma nu se scrie pe componentă: apăsarea nu scrie
            // nimic, doar spune de ce (nu forma de bază).
            applyModifier({
              kind: "time", value: "Klasma", label: "klasma", glyph: "",
            });
          } else if (single?.type === "note") {
            const result = cycleKlasma(single.q, single.time);
            if (result.blocked) setNotice(result.blocked);
            else patchSelected({ time: result.value });
          } else setNotice("Selectează mai întâi o neumă, apoi apasă H pentru klasma.");
          return;
        }
        case "gorgon": {
          if (single?.type === "note" && innerSlot !== "primary") {
            applyModifier({
              kind: "gorgon", value: "Gorgon", label: "gorgon", glyph: "",
            });
          } else if (single?.type === "note") {
            const result = cycleGorgon(single.q, single.gorgon);
            if (result.blocked) setNotice(result.blocked);
            else patchSelected({ gorgon: result.value });
          } else setNotice("Selectează mai întâi o neumă, apoi apasă G pentru gorgon.");
          return;
        }
        case "measureNumber":
          applyMeasureNumber(action.digit);
          return;
        case "ison":
          if (single?.type === "note") {
            patchSelected({ ison: action.note ?? undefined });
            setNotice(action.note
              ? `Indicator de ison ${noteLabelRo(action.note)} pe neuma selectată.`
              : "Indicatorul de ison a fost scos.");
          } else setNotice("Selectează mai întâi o neumă pentru indicatorul de ison.");
          return;
        case "martyriaTempo":
          applyMartyriaTempo(action.tempo);
          return;
        case "symbol":
          insertElement({ id: uid("sym"), type: "symbol", content: action.content });
          return;
        case "barline":
          applyBarline(action.content);
          return;
        case "martyriaScale":
          if (single?.type === "martyria" || single?.type === "modekey") {
            // Ca în Neanes și ca în Properties: scara nouă își
            // recalculează rădăcina după harta scării, dintr-un
            // singur acord, fără clicuri suplimentare.
            patchSelected({
              scale: action.scale,
              rootSign: rootSignForScaleNote(
                action.scale, canonicalNoteName(single.note) ?? "Pa"),
            });
            setNotice(
              `Scara martiriei selectate: ${martyriaScaleLabelRo(action.scale)} (${action.scale}).`);
          } else setNotice("Selectează mai întâi o martirie pentru scară (Z + tastă).");
          return;
      }
    };
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      // În chat, în câmpul de silabă și în orice câmp de text
      // tastatura scrie text, nu comenzi de partitură.
      if (target && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
        || target.isContentEditable)) return;
      // Cu sidebar-ul de sarcini deschis, tastatura navighează în
      // sertar (Tab, Enter, Escape îl închide din TaskSidebar), nu
      // scrie neume în partitura din spate.
      if (showTaskSidebar) return;
      const key = codeKey(event);
      const mod = event.ctrlKey || event.metaKey;
      // Barele Ctrl+B, interceptate pe poziția fizică KeyB înaintea
      // return-urilor pe mod/Alt de mai jos, ca în Neanes: Ctrl+B
      // simplă după gazdă (ciclu: deasupra → scoasă), Ctrl+Alt+B
      // simplă înainte (scurtă deasupra martiriei/gazdei cu punct de
      // despărțire), Ctrl+Shift+B teză după, +Alt teză înainte.
      // Fără Ctrl, categoria B (apli/dipli) rămâne neatinsă.
      if (mod && event.code === "KeyB") {
        event.preventDefault();
        applyBarline(
          event.shiftKey ? "theseos" : "single",
          event.altKey ? "before" : "after");
        return;
      }
      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo(); else undo();
        return;
      }
      if (mod && key === "y") { event.preventDefault(); redo(); return; }
      if (mod && (key === "i" || key === "u")) {
        event.preventDefault();
        const order = ["auto", "insert", "single"] as const;
        const at = order.indexOf(paletteMode);
        const nextMode = order[(at + (key === "i" ? 1 : order.length - 1)) % order.length] ?? "auto";
        setPaletteMode(nextMode);
        setNotice(`Mod de scriere: ${nextMode === "auto" ? "Pe rând (Auto) — scrie și avansează" : nextMode === "insert" ? "Adaugă (Insert) — pune după cursor" : "Înlocuiește (Single) — schimbă doar selecția"}.`);
        return;
      }
      if (mod && key === "home") {
        event.preventDefault();
        setSelection(null); setEntryPoint("start");
        setNotice("Punct de scriere: începutul partiturii — neumele noi intră înaintea primului element.");
        return;
      }
      if (mod && key === "end") {
        event.preventDefault();
        setSelection(null); setEntryPoint("end");
        setNotice("Punct de scriere: sfârșitul partiturii — neumele noi se adaugă la final.");
        return;
      }
      if (mod && key === "a") {
        event.preventDefault();
        if (elements.length > 0) {
          setSelection({ start: 0, end: elements.length - 1 });
        }
        return;
      }
      if (mod && key === "c") { event.preventDefault(); copySelection(false); return; }
      if (mod && key === "x") { event.preventDefault(); copySelection(true); return; }
      if (mod && key === "v") {
        event.preventDefault();
        pasteClipboard(event.shiftKey);
        return;
      }
      if (mod) return;
      // Acceptarea silabei (Neanes): Shift+7/8/9/0 pe pozițiile fizice
      // ale tastelor (Digit7…Digit0), ca să meargă și pe tastatura
      // românească, unde Shift+7 nu e „&” ca pe cea engleză. Cu o
      // categorie ținută (C+Shift+7 = Di înalt aliniat la dreapta)
      // combinația e a categoriei, nu acceptarea silabei.
      if (event.shiftKey && !event.altKey && !event.isComposing
        && heldCategoryRef.current === null) {
        const acceptsByCode: Record<string, AcceptsLyrics | undefined> = {
          Digit7: "Yes", Digit8: "MelismaOnly",
          Digit9: undefined, Digit0: "No",
        };
        if (event.code in acceptsByCode) {
          event.preventDefault();
          applyAcceptsLyrics(acceptsByCode[event.code]);
          return;
        }
      }
      if (event.key === "Escape") {
        setSelection(null); setExtendMode(false);
        setLineEndPrompt(null); stopLineEndCountdown();
        heldCategoryRef.current = null;
        return;
      }
      if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        adjustOffset(event.key === "ArrowUp" ? -1 : 1);
        return;
      }
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const dir = event.key === "ArrowRight" ? 1 : -1;
        if (event.altKey) { moveSelection(dir as -1 | 1); return; }
        moveCursor(dir as -1 | 1, event.shiftKey);
        return;
      }
      if (event.key === "Delete") {
        event.preventDefault();
        deleteSelection();
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        deleteBeforeSelection();
        return;
      }
      if (event.key === "Enter" && selection && selection.start === selection.end) {
        event.preventDefault();
        const index = selection.start;
        if (elements[index + 1]?.type === "dropcap") {
          if (elements[index]?.lineBreak) linkRowsAt(index, false);
          else markLineEndAt(index);
        } else {
          setNotice("Capăt de rând doar înaintea unei inițiale decorative — în rest rândurile curg legate, cu justify.");
        }
        return;
      }
      if (event.altKey) return;
      // Tasta de categorie ținută cu mâna stângă (ca în Neanes).
      if (CATEGORY_KEYS.has(key) && !event.shiftKey
        && heldCategoryRef.current === null) {
        heldCategoryRef.current = key;
        heldUsedRef.current = false;
        return;
      }
      const category = heldCategoryRef.current;
      if (category && key !== category) {
        const action = keyboardAction(category, key, event.shiftKey);
        if (action) {
          event.preventDefault();
          heldUsedRef.current = true;
          runAction(action);
        }
        return;
      }
      const action = keyboardAction(null, key, event.shiftKey);
      if (action) {
        event.preventDefault();
        runAction(action);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = codeKey(event);
      if (heldCategoryRef.current !== key) return;
      const used = heldUsedRef.current;
      heldCategoryRef.current = null;
      heldUsedRef.current = false;
      // G singur = gorgon, B singur = apli, ca în Neanes.
      if (!used && key === "g") runAction({ kind: "gorgon" });
      if (!used && key === "b") {
        runAction(keyboardAction(null, "b", false));
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  // Nota calculată la selecție (status bar, ca în Neanes).
  const computedStep = (() => {
    let step = 0;
    const until = selection ? Math.max(selection.start, selection.end) : elements.length - 1;
    for (let i = 0; i <= until && i < elements.length; i += 1) {
      const el = elements[i];
      if (!el) continue;
      if (el.type === "note") step += INTERVAL[el.q ?? ""] ?? 0;
      if (el.type === "martyria" && isKnownNoteName(el.note)) {
        step = noteStep(el.note);
        if (el.martyriaNeume) step += INTERVAL[el.martyriaNeume] ?? 0;
      }
      if (el.type === "modekey" && isKnownNoteName(el.note)) {
        step = noteStep(el.note);
      }
    }
    return step;
  })();
  // Cu octavă: Ni înalt ≠ Ni, Vu jos ≠ Vu.
  const computedNoteName = stepName(
    Math.max(-9, Math.min(11, computedStep)));
  const pageDims = pageDimensionsMm(pageSetup);

  // Neumele în prim-plan la scriere: paleta e mereu vizibilă lângă
  // partitură (desktop: coloană permanentă în stânga; telefon: bandă jos,
  // deasupra chatului), cu cursorul, modul Auto/Insert/Single, Șterge,
  // Undo/Redo și semnele auxiliare pe selecție — fără meniuri ascunse și
  // fără butoane noi în chat.
  // Chip-uri de predicție deasupra paletei (nu în Chat): cel mult 3,
  // din tabelul măsurat pe cele 7 fișiere Neanes ale lui Stefan
  // (top-3 prinde 57,2% pe fișier scos din antrenare). Apar doar după
  // inserarea unei neume și dispar la selecție manuală în altă parte.
  const predictionChips = single?.type === "note"
    && predictionAnchorId !== null && single.id === predictionAnchorId
    ? measuredNext(single.q)
    : [];
  // Auxiliarul contextual ordonat după probabilitate pentru neuma
  // tocmai scrisă/selecționată, măsurat pe fișierele lui Stefan:
  // 791 de note (9,0%) au ≥2 auxiliare; combinațiile cele mai dese
  // sunt ison + klasma sus (206) și apostrofos + gorgon sus (136).
  // Aceleași 10 semne ca înainte, doar ordinea se schimbă după
  // neumă și după auxiliarul deja pus (al doilea auxiliar probabil
  // urcă în față; cel pus coboară, marcat apăsat) — fără aglomerare.
  const contextualAuxItems: ModifierItem[] = (() => {
    const gorgonValue = defaultGorgon(single?.q) ?? "Gorgon_Top";
    const items: ModifierItem[] = [
      { kind: "gorgon", value: gorgonValue,
        label: gorgonValue === "Gorgon_Bottom"
          ? "gorgon jos (pe kentimata, ca în fișierele tale)"
          : "gorgon sus",
        glyph: gorgonValue === "Gorgon_Bottom"
          ? MODIFIER_GLYPH.gorgonBelow : MODIFIER_GLYPH.gorgon,
        rubric: true },
      { kind: "time", value: "Klasma_Top", label: "klasma sus", glyph: MODIFIER_GLYPH.klasma },
      { kind: "flag", value: "vareia", label: "vareia", glyph: MODIFIER_GLYPH.vareia },
      { kind: "vocal", value: "Psifiston", label: "psifiston", glyph: MODIFIER_GLYPH.psifiston },
      { kind: "gorgon", value: "Digorgon", label: "digorgon", glyph: MODIFIER_GLYPH.digorgon, rubric: true },
      { kind: "time", value: "Apli", label: "apli", glyph: MODIFIER_GLYPH.apli },
      { kind: "vocal", value: "Antikenoma", label: "antikenoma", glyph: MODIFIER_GLYPH.antikenoma },
      { kind: "vocal", value: "Heteron", label: "heteron", glyph: MODIFIER_GLYPH.heteron },
      { kind: "time", value: "Klasma_Bottom", label: "klasma jos", glyph: MODIFIER_GLYPH.klasmaBelow },
      { kind: "time", value: "Dipli", label: "dipli", glyph: MODIFIER_GLYPH.dipli },
    ];
    if (!single || single.type !== "note") return items;
    const q = single.q ?? "";
    const klasmaSide = klasmaPlacement(q);
    const isActive = (item: ModifierItem): boolean => {
      if (item.kind === "gorgon") return single.gorgon === item.value;
      if (item.kind === "time") return single.time === item.value
        || (item.value.startsWith("Klasma") && !!single.time?.startsWith("Klasma"));
      if (item.kind === "vocal") return single.vocal === item.value;
      if (item.kind === "flag") return item.value === "vareia" && !!single.vareia;
      return false;
    };
    const score = (item: ModifierItem): number => {
      let value = 0;
      const v = item.value;
      // Combinațiile măsurate cele mai dese, primele.
      if (q === "Ison" && v === "Klasma_Top") value += 100;
      if (q === "Apostrophos" && v === "Gorgon_Top") value += 100;
      if (q === "Kentemata" && v === "Gorgon_Bottom") value += 90;
      if (q.startsWith("Petasti") && v === "Klasma_Bottom") value += 90;
      if (q.startsWith("Oligon") && v === "Gorgon_Top") value += 80;
      if (q === "Hyporoe" && v === "Gorgon_Top") value += 80;
      if (q === "Ison" && (v === "Apli" || v === "Dipli")) value += 40;
      if (q === "Apostrophos" && v === "Klasma_Top") value += 45;
      // Klasma în partea ei pentru această neumă urcă; cealaltă coboară.
      if (v === "Klasma_Top") value += klasmaSide === "top" ? 35 : klasmaSide === "bottom" ? -35 : 0;
      if (v === "Klasma_Bottom") value += klasmaSide === "bottom" ? 35 : klasmaSide === "top" ? -35 : 0;
      // Al doilea auxiliar: după klasma vine des gorgonul/vareia,
      // după gorgon vine klasma/apli (9,0% din note au ≥2 auxiliare).
      if (single.time && (item.kind === "gorgon" || v === "vareia")) value += 30;
      if (single.gorgon && item.kind === "time") value += 30;
      if (single.vareia && item.kind !== "flag") value += 10;
      // Cel deja pus coboară la coadă, marcat apăsat.
      if (isActive(item)) value -= 200;
      return value;
    };
    return items
      .map((item, index) => ({ item, index, score: score(item) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map(({ item }) => item);
  })();
  // Modulațiile scrise în partitură, numărate din conținut: la
  // Heruvicul glas 2 ftoralele tari de Di sunt de glas 6 (plagal 2)
  // și apar ca modulații în interiorul glasului 2 moale al
  // documentului — se arată explicit lângă martirii, ca să nu pară
  // glasul documentului greșit.
  const fthoraCounts = (() => {
    let hardDi = 0;
    let hardPa = 0;
    let softDi = 0;
    for (const el of elements) {
      if (el.fthora?.startsWith("FthoraHardChromaticDi")) hardDi += 1;
      if (el.fthora?.startsWith("FthoraHardChromaticPa")) hardPa += 1;
      if (el.fthora?.startsWith("FthoraSoftChromaticDi")) softDi += 1;
    }
    return { hardDi, hardPa, softDi };
  })();
  // Semnul deja pus pe componenta aleasă: apăsarea l-ar scoate.
  const componentSignActive = (item: ModifierItem): boolean => {
    if (!single || single.type !== "note" || innerSlot === "primary") {
      return false;
    }
    const result = componentModifierPatch(single, item, innerSlot);
    if (!result.patch || !result.field) return false;
    const field = result.field as keyof ScoreElement;
    return !!single[field] && result.patch[field] === undefined;
  };
  const contextualAuxActive = (item: ModifierItem): boolean => {
    if (!single || single.type !== "note") return false;
    if (innerSlot !== "primary") return componentSignActive(item);
    if (item.kind === "gorgon") return single.gorgon === item.value;
    if (item.kind === "time") return single.time === item.value;
    if (item.kind === "vocal") return single.vocal === item.value;
    if (item.kind === "flag") return item.value === "vareia" && !!single.vareia;
    return false;
  };
  // Rândul prioritar al paletei, mereu vizibil fără scroll, în ordinea
  // măsurată pe cele 7 fișiere Neanes ale lui Stefan (8.814 note):
  // primele 10 neume = 82,5% din scriere, dintr-o apăsare.
  // Ordinea măsurată: apostrofos, ison, oligon, yporroi,
  // oligon+kentima jos, kentimata, oligon+kentimata SUS
  // (OligonPlusKentemata, E083, 2,76% — varianta jos
  // KentemataPlusOligon, 1,82%, rămâne în paleta completă), petasti,
  // elafron alergător, elafron. Procentele afișate sunt doar cele
  // măsurate (primele trei, chip-ul 7 și totalul rândului, 82,5%).
  const PRIORITY_NEUMES: Array<[string, string]> = [
    ["Apostrophos", "28,6%"], ["Ison", "18,5%"], ["Oligon", "14,9%"],
    ["Hyporoe", ""], ["OligonPlusKentimaBelow", ""],
    ["Kentemata", ""], ["OligonPlusKentemata", "2,8%"],
    ["Petasti", ""], ["RunningElaphron", ""], ["Elaphron", ""],
  ];
  // „Repetă”: inserează aceeași neumă cantitativă ca precedenta
  // (17,1% din tranziții; apostrofos→apostrofos de 743 de ori).
  // Buton + tasta Q (liberă în tastatura Neanes).
  const repeatQ = (() => {
    const upto = selection ? selection.end : elements.length - 1;
    for (let i = Math.min(upto, elements.length - 1); i >= 0; i -= 1) {
      const el = elements[i];
      if (el?.type === "note" && el.q && !isRestNeume(el)
        && el.q !== "Stavros") return canonNeumeQ(el.q);
    }
    return null;
  })();
  const insertRepeat = () => {
    if (!repeatQ) return;
    insertSyntaxSequence([repeatQ], `repetat ${neumeName(repeatQ)}`);
  };
  const insertSyntaxSequence = (sequence: string[], label: string) => {
    if (sequence.length === 0) return;
    const at = selection ? selection.end + 1
      : entryPoint === "start" ? 0 : elements.length;
    const inserted = sequence.map((q) => withConfirmedPresets(
      normalizeNoteModifiers({
        id: uid("note"), type: "note" as const, q, melisma: true,
      })).element);
    updateElements(
      [...elements.slice(0, at), ...inserted, ...elements.slice(at)],
      { explicit: [{
        clientEventId: uid("learn"), kind: "sintaxa_acceptata",
        summary: `Sugestie de sintaxă acceptată la scriere: ${label}`,
        detailJson: JSON.stringify({ sequence }),
        selectionLabel,
      }] });
    setSelection({ start: at + inserted.length - 1, end: at + inserted.length - 1 });
    setPredictionAnchorId(inserted[inserted.length - 1]?.id ?? null);
    setNotice(`Am scris ${label}. Cursorul a avansat; Undo anulează.`);
    scrollToElement(at + inserted.length - 1);
  };
  // Fluxul silabelor (Enter/Space/Tab/Următoarea): silaba se scrie pe
  // neuma selectată, apoi cursorul sare la următoarea neumă care
  // acceptă o silabă nouă. Cele cu No (Shift+0, implicit stavros/
  // respirație) se sar neatins, cele doar-melismă (Shift+8, implicit
  // kentimata și neuma de după ifen) se sar ca continuare de melismă
  // (‾, fără silabă nouă), iar Yes (Shift+7) forțează oprirea chiar
  // unde implicitul ar sări. „_” sau „-” singur = continuare de
  // melismă, ca în Neanes. O singură editare, un singur Undo.
  const commitSyllable = (advance: boolean) => {
    if (!selection || selection.start !== selection.end) return;
    const index = selection.start;
    const el = elements[index];
    if (!el || el.type !== "note") return;
    const raw = syllableDraft.trim();
    const continuation = raw === "_" || raw === "‾" || raw === "-";
    const hyphen = !continuation && raw.endsWith("-");
    const lyrics = continuation ? "" : hyphen ? raw.slice(0, -1) : raw;
    const effective = effectiveAcceptsLyrics(elements, index);
    // Silaba deja scrisă, neschimbată, trece mai departe fără blocare;
    // doar o silabă nouă pe o neumă care n-o acceptă e refuzată.
    if (lyrics && effective !== "Yes" && lyrics !== (el.lyrics ?? "")) {
      setNotice(effective === "No"
        ? "Neuma e setată să nu accepte silabă (Shift+0) — silaba nu s-a scris pe ea. Shift+7 o face să accepte, Shift+9 revine la implicit."
        : "Neuma primește doar melismă (Shift+8 sau implicit) — scrie „_” pentru continuare, ori Shift+7 ca să accepte silaba nouă.");
      return;
    }
    const nextIndex = advance ? nextSyllableIndex(elements, index) : -1;
    const until = advance
      ? (nextIndex >= 0 ? nextIndex : elements.length) : index + 1;
    let skipped = 0;
    let changed = false;
    const next = elements.map((item, i) => {
      if (i === index) {
        const updated = continuation
          ? { ...item, lyrics: undefined, hyphen: false,
              melisma: true, uncertain: false }
          : effective !== "Yes"
            // No / doar-melismă fără silabă nouă: ce e scris rămâne;
            // fără silabă, doar-melismă se marchează continuare.
            ? (item.lyrics || effective === "No" ? item
              : { ...item, hyphen: false, melisma: true })
            : { ...item, lyrics: lyrics || undefined,
                hyphen: hyphen && !!lyrics, melisma: !lyrics,
                uncertain: false };
        if (JSON.stringify(updated) !== JSON.stringify(item)) changed = true;
        return updated;
      }
      if (advance && i > index && i < until && item.type === "note") {
        const kind = effectiveAcceptsLyrics(elements, i);
        if (kind === "MelismaOnly") {
          skipped += 1;
          // Continuarea de melismă se marchează doar unde nu e deja o
          // silabă scrisă — trecerea prin flux nu șterge text.
          if (item.lyrics) return item;
          const updated = { ...item, hyphen: false, melisma: true };
          if (JSON.stringify(updated) !== JSON.stringify(item)) changed = true;
          return updated;
        }
        if (kind === "No" && item.q !== "Cross" && item.q !== "Breath") {
          skipped += 1;
        }
      }
      return item;
    });
    if (changed) updateElements(next);
    if (advance) {
      if (nextIndex >= 0) {
        setSelection({ start: nextIndex, end: nextIndex });
        scrollToElement(nextIndex);
      } else {
        setSelection(null);
        setEntryPoint("end");
      }
      if (skipped > 0) {
        setNotice(`Am sărit peste ${skipped} ${skipped === 1 ? "neumă care nu primește" : "neume care nu primesc"} silabă nouă (doar melismă sau fără silabă) — Shift+7 forțează acceptarea pe neuma selectată.`);
      }
    }
  };
  useEffect(() => {
    const key = single?.id ?? "";
    if (syllableForRef.current !== key) {
      syllableForRef.current = key;
      setSyllableDraft(single?.type === "note"
        ? `${single.lyrics ?? ""}${single.hyphen ? "-" : ""}` : "");
    }
  }, [single?.id, single?.type, single?.lyrics, single?.hyphen]);

  const renderQuantitativeGroups = () => (
    <>
  {PALETTE.map((group) => {
    const items = group.items.filter((item) =>
      !paletteSearch || item.label.toLowerCase().includes(paletteSearch.toLowerCase()));
    if (items.length === 0) return null;
    return (
      <div key={group.category} className="mb-2">
        <h3 className="mb-1 font-ui text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
          {group.category} <span className="normal-case">({items.length})</span>
        </h3>
        <div className="grid grid-cols-6 gap-1 lg:grid-cols-4">
          {items.map((item) => (
            <button key={item.q} type="button" title={item.label} aria-label={`Neuma ${item.label}`}
              onClick={() => applyPalette(item.q)}
              className="rounded-md border border-[var(--border)] bg-[var(--paper)] px-1 py-1 text-[var(--paper-ink)] hover:border-[var(--gold)]">
              <span className="font-neanes text-[26px]">{GLYPH[item.q] ?? "?"}</span>
            </button>
          ))}
        </div>
      </div>
    );
  })}
    </>
  );
  const renderModifierGroups = (contextual: boolean) => (
    <>
  {MODIFIER_PALETTE.map((group) => {
    const items = group.items.filter((item) =>
      (!paletteSearch || item.label.toLowerCase().includes(paletteSearch.toLowerCase()))
      && (!contextual || !single || single.type !== "note"
        || !componentBlockReason(single, item, innerSlot)));
    if (items.length === 0) return null;
    return (
      <div key={group.category} className="mb-2">
        <h3 className="mb-1 font-ui text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
          {group.category} <span className="normal-case">(pe neuma selectată)</span>
        </h3>
        <div className="grid grid-cols-6 gap-1 lg:grid-cols-4">
          {items.map((item) => {
            const active = single?.type === "note" && innerSlot !== "primary"
              ? componentSignActive(item)
              : single?.type === "note" && (
              item.kind === "flag" && item.value !== "vareia"
                ? elements[(selection?.start ?? -1) + 1]?.q
                  === (item.value === "stavros" ? "Cross" : "Breath")
                : item.kind === "flag"
                  ? !!single.vareia
                : item.value === "Gorgon"
                  ? single.gorgon?.startsWith("Gorgon_")
                  : item.value === "Klasma"
                    ? single.time?.startsWith("Klasma_")
                    : item.value === "Yfen"
                      ? single.vocal?.startsWith("Yfen_")
                      : item.kind === "fthora"
                        ? single.fthora?.replace(/_(Top|Bottom)$/, "") ===
                          item.value.replace(/_(Top|Bottom)$/, "")
                        : single[item.kind] === item.value
            );
            const blockedReason = single?.type === "note"
              ? componentBlockReason(single, item, innerSlot) : null;
            return (
              <button key={`${item.kind}-${item.value}`} type="button"
                title={blockedReason ?? item.label}
                aria-label={`Semn ${item.label} pe ${innerSlot === "secondary" ? "componenta a doua a neumei selectate" : innerSlot === "tertiary" ? "componenta a treia a neumei selectate" : "neuma selectată"}`} aria-pressed={active}
                aria-disabled={!!blockedReason}
                onClick={() => applyModifier(item)}
                className={`rounded-md border px-1 py-1 hover:border-[var(--gold)] ${active ? "border-[var(--gold)] bg-[var(--gold-soft)]" : "border-[var(--border)] bg-[var(--paper)]"} ${blockedReason ? "opacity-35" : ""}`}>
                <span className={`font-neanes text-[26px] ${item.rubric ? "text-[var(--rubric)]" : "text-[var(--paper-ink)]"}`}>
                  {item.glyph}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  })}
    </>
  );
  const contextualPalette = !!single && single.type === "note" && !paletteSearch;
  // Rândul contextual de auxiliare stă în antetul lipit al paletei,
  // imediat sub rândul prioritar: gestul cel mai des după scrierea
  // unei neume (49,4% din notele lui Stefan au auxiliar) nu mai cere
  // derulare în banda de scriere pe telefon. Pe telefon rândul ia
  // locul rândului de selecție (eticheta selecției e deja în titlul
  // paletei), cu primele 8 auxiliare în ordinea măsurată plus
  // Extinde/Deselectează la capăt — înălțimea benzii și procentul
  // partiturii rămân neschimbate, silaba rămâne vizibilă în fâșia
  // de sub antet. Chip-urile de predicție rămân pe desktop, în
  // rândul de continuări. Când Stefan extinde selecția sau răspunde
  // la „Capăt de rând?”, rândul de selecție revine pe telefon.
  const lineEndActive = !!(lineEndPrompt && selection
    && selection.start === lineEndPrompt.index
    && selection.end === lineEndPrompt.index);
  const phoneAuxRow = contextualPalette && !extendMode && !lineEndActive;
  // Martirie selectată: rândul contextual arată cele 8 tempo
  // deasupra martiriei (Shift+X+tastă), în locul rândului de
  // selecție pe telefon — niciun buton permanent nou în față.
  const martyriaTempoRow = single?.type === "martyria" && !paletteSearch;
  const phoneTempoRow = martyriaTempoRow && !extendMode && !lineEndActive;
  // Rândul contextual de bare: la selectarea unei neume/martirii, cele
  // 6 tipuri (aceleași butoane ca în „Elemente de pagină”), cu starea
  // apăsată pentru bara existentă înainte/după/deasupra; clicul are
  // aceeași logică de ciclu ca acordul W. Stă în corpul paletei, nu
  // în antet, ca banda de scriere pe telefon să nu crească.
  const barlineHost = !!single && !paletteSearch
    && (single.type === "note" || single.type === "martyria"
      || single.type === "modekey");
  const barlineState = barlineHost && selection
    ? hostBarlineState(elements, selection.start) : {};
  const barlineStateText = barlineState.after
    ? `${barlineLabel(barlineState.after.content)} după`
    : barlineState.before
      ? `${barlineLabel(barlineState.before.content)} `
        + (barlineState.before.above ? "deasupra" : "înainte")
      : "niciuna · înainte → după → scoasă";
  // Pe telefon încap 8 auxiliare: primele în ordinea măsurată, dar
  // semnul deja pus (care coboară la coadă în ordine, ca al doilea
  // auxiliar probabil să urce) rămâne mereu în rând, marcat apăsat,
  // ca să poată fi mutat/scos dintr-o apăsare, fără derulare.
  const phoneAuxItems = (() => {
    const missingActive = contextualAuxItems.slice(8)
      .filter((item) => contextualAuxActive(item));
    if (missingActive.length === 0) return contextualAuxItems.slice(0, 8);
    return [
      ...contextualAuxItems.slice(0, 8 - missingActive.length),
      ...missingActive,
    ];
  })();
  const renderContextualAuxButton = (item: ModifierItem) => {
    const blocked = single?.type === "note"
      ? componentBlockReason(single, item, innerSlot) : null;
    const active = contextualAuxActive(item);
    const measured = single?.q === "Ison" && item.value === "Klasma_Top"
      ? " — combinația cea mai deasă la tine: ison + klasma sus (206)"
      : single?.q === "Apostrophos" && item.value === "Gorgon_Top"
        ? " — combinația a doua ca frecvență la tine: apostrofos + gorgon sus (136)"
        : "";
    return (
      <button key={`${item.kind}-${item.value}`} type="button"
        title={blocked ?? `${item.label}${measured}`}
        aria-label={`Semn ${item.label} pe ${innerSlot === "secondary" ? "componenta a doua a neumei selectate" : innerSlot === "tertiary" ? "componenta a treia a neumei selectate" : "neuma selectată"}${measured}`}
        aria-pressed={active}
        aria-disabled={!!blocked}
        onClick={() => applyModifier(item)}
        className={`flex items-center justify-center overflow-hidden rounded-md border px-0.5 py-1 hover:border-[var(--gold)] ${active ? "border-[var(--gold)] bg-[var(--gold-soft)] shadow-[inset_0_0_0_1px_var(--gold)]" : "border-[var(--gold)] bg-[var(--paper)]"} ${blocked ? "opacity-35" : ""}`}>
        <span className={`font-neanes text-[20px] leading-none lg:text-[22px] ${item.rubric ? "text-[var(--rubric)]" : "text-[var(--paper-ink)]"}`}>
          {item.glyph}
        </span>
      </button>
    );
  };

  // Silaba + reglajul fin al selecției: pe desktop în antetul lipit
  // al paletei, pe telefon în corpul derulabil al benzii de scriere,
  // ca antetul să rămână compact și neumele vizibile simultan cu
  // partitura și chatul. Aceleași controale, aceeași stare.
  const selectionTools = (
    <>
            {single?.type === "note" && (
              <form className="mt-0 flex items-center gap-1.5 lg:mt-2"
                aria-label="Silaba de sub neuma selectată"
                onSubmit={(e) => { e.preventDefault(); commitSyllable(true); }}>
                <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-[var(--gold)] bg-[var(--paper)] px-2 py-0.5 lg:py-1">
                  <span className="shrink-0 text-[11px] font-semibold text-[var(--dim)]">Silabă</span>
                  <input value={syllableDraft}
                    onChange={(e) => setSyllableDraft(e.target.value)}
                    onBlur={() => commitSyllable(false)}
                    onKeyDown={(e) => {
                      if (e.key === "Tab" || e.key === " ") {
                        e.preventDefault(); commitSyllable(true);
                      }
                    }}
                    placeholder="scrie silaba, Enter/Space = următoarea neumă"
                    aria-label="Silaba de sub neuma selectată; Enter sau Space trece la următoarea neumă care acceptă silabă"
                    className="font-greek min-w-0 flex-1 bg-transparent text-[15px] text-[var(--paper-ink)] outline-none" />
                </label>
                <button type="submit"
                  className="shrink-0 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--on-accent)]">
                  Următoarea ↵
                </button>
              </form>
            )}
            <div className="offset-row mt-2 flex flex-wrap items-center gap-1.5">
              {single ? (
                <>
                  <label className="flex items-center gap-1 text-xs">Semn
                    <select aria-label="Semnul pe care îl muți" value={activeOffsetTarget}
                      onChange={(e) => setOffsetTarget(e.target.value as OffsetTarget)}
                      className="max-w-[150px] rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1.5">
                      {singleOffsetTargets.map((target) => (
                        <option key={target} value={target}>
                          {OFFSET_TARGETS.find((t) => t.key === target)?.label ?? target}
                          {single.offsets?.[target]
                            ? ` (${single.offsets[target] > 0 ? "+" : ""}${single.offsets[target]})` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" onClick={() => adjustOffset(-1)}
                    aria-label="Mută semnul mai sus"
                    className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium">
                    <ArrowUp size={14} /> Mai sus
                  </button>
                  <button type="button" onClick={() => adjustOffset(1)}
                    aria-label="Mută semnul mai jos"
                    className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium">
                    <ArrowDown size={14} /> Mai jos
                  </button>
                  <span className="text-xs font-semibold" role="status">
                    {activeOffsetSteps === 0 ? "la locul lui" : `${activeOffsetSteps > 0 ? "+" : ""}${activeOffsetSteps} trepte`}
                  </span>
                  {activeOffsetSteps !== 0 && (
                    <button type="button" onClick={() => adjustOffset("reset")}
                      aria-label="Pune semnul înapoi la locul lui"
                      className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-2 text-xs">
                      <RotateCcw size={14} /> Înapoi
                    </button>
                  )}
                  <button type="button" onClick={applySelectedToWholeScore}
                    disabled={applyWholeScore.isPending}
                    aria-label="Aplică așezarea aceasta la toate neumele de același fel din toată partitura"
                    className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--on-accent)] disabled:opacity-50">
                    {applyWholeScore.isPending
                      ? <Loader2 size={14} className="animate-spin" /> : <Brain size={14} />}
                    Aplică la toată partitura
                  </button>
                </>
              ) : (
                <span className="text-xs text-[var(--dim)]">
                  Frază selectată — cere diortosirea în chat, mai jos.
                </span>
              )}
            </div>
            {proposedPresets.map(({ target, preset }) => (
              <p key={preset.id} role="status"
                className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--gold-soft)] px-2.5 py-1.5 text-xs">
                <Brain size={14} aria-hidden />
                Am învățat o așezare pentru {presetLabel(preset)}: {offsetStepsText(preset.offsetSteps)}.
                <button type="button" disabled={applyWholeScore.isPending}
                  aria-label={`Aplică așezarea învățată pentru ${presetLabel(preset)} la toată partitura`}
                  onClick={() => {
                    if (!single) return;
                    applyToWholeScore({
                      descriptor: {
                        baseQ: preset.baseQ,
                        signKind: target,
                        signValue: preset.signValue,
                        side: preset.side,
                      },
                      offsetSteps: preset.offsetSteps,
                      label: presetLabel(preset),
                      selectedElementId: single.id,
                    });
                  }}
                  className="rounded-md bg-[var(--accent)] px-2 py-1 font-semibold text-[var(--on-accent)] disabled:opacity-50">
                  Aplică la toată partitura
                </button>
              </p>
            ))}
    </>
  );

  const writingDock = !paletteOpen && !palettePinned ? (
    <aside ref={writingDockRef} aria-label="Scriere: paleta de neume închisă"
      className="writing-dock no-print">
      <button type="button" onClick={() => setPaletteOpen(true)}
        aria-label="Deschide meniul cu note (paleta de neume)"
        title="Deschide meniul cu note; fixează-l cu grila ca să rămână permanent"
        className="flex items-center gap-1.5 rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-1.5 font-ui text-xs font-semibold shadow">
        <LayoutGrid size={15} aria-hidden /> Neume
      </button>
    </aside>
  ) : (
    <aside ref={writingDockRef} aria-label="Scriere: paleta de neume"
      className="writing-dock no-print"
      style={{ "--writing-bottom": `${dockHeights.chat + 6}px` } as CSSProperties}>
      <div className="writing-dock-inner palette-scroll rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[0_-8px_30px_rgba(0,0,0,0.28)] lg:rounded-xl lg:shadow-none">
        <div className="palette-head sticky top-0 z-[1] -m-2 mb-2 border-b border-[var(--border)] bg-[var(--surface)] p-2 pb-2">
          <h2 className="flex items-center gap-1.5 font-ui text-sm font-bold lg:gap-2">
            <Music size={16} className="shrink-0 text-[var(--accent)]" />
            <span className="hidden min-[420px]:inline">Scriere</span>
            <span className="min-w-0 flex-1 truncate text-xs font-normal text-[var(--dim)]" role="status">
              {selection
                ? selectionLabel
                : entryPoint === "start"
                  ? "Cursor: începutul partiturii"
                  : "Cursor: sfârșitul partiturii — atinge o neumă ca s-o selectezi"}
            </span>
            {/* Martirie mereu vizibilă în antetul paletei, compactă:
                echivalentul tastei Y — inserează martiria pe sunetul
                calculat la cursor, cu rădăcina glasului curent. */}
            <button type="button"
              onClick={() => insertMartyria(
                computedNoteName, undefined, { auto: true })}
              title={`Inserează martirie auto-calculată pe sunetul calculat (${noteLabelRo(computedNoteName)} ${NOTE_GREEK[computedNoteName] ?? ""}), ca tasta Y`}
              aria-label={`Martirie auto-calculată pe sunetul calculat ${noteLabelRo(computedNoteName)} (tasta Y)`}
              className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--rubric)] bg-[var(--paper)] px-1.5 py-0.5 font-ui text-[11px] font-semibold text-[var(--rubric)]">
              <MartyriaGlyph note={computedNoteName}
                rootSign={martyriaRootFor(modeVariant, computedNoteName)} size={20} />
              Martirie
              <kbd aria-hidden className="hidden rounded border border-[var(--border)] bg-[var(--surface-2)] px-1 text-[10px] font-semibold text-[var(--dim)] lg:inline">Y</kbd>
            </button>
            {/* Pe telefon modurile stau în rândul de titlu, ca banda să
                rămână joasă și partitura să aibă loc; pe desktop au
                rândul lor, ca înainte. */}
            <span className="flex shrink-0 gap-0.5 lg:hidden" role="group"
              aria-label="Modul de scriere Neanes (telefon)">
              {([["auto", "Auto", "Pe rând · Auto"], ["insert", "Insert", "Adaugă · Insert"], ["single", "Single", "Înlocuiește · Single"]] as const).map(([m, short, label]) => (
                <button key={m} type="button" onClick={() => setPaletteMode(m)}
                  aria-pressed={paletteMode === m} aria-label={label}
                  className={`rounded-md px-1.5 py-1 font-ui text-[10px] font-semibold ${paletteMode === m ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                  {short}
                </button>
              ))}
            </span>
            <button type="button" onClick={togglePalettePinned}
              aria-pressed={palettePinned}
              aria-label={palettePinned
                ? "Meniul cu note e fixat permanent (grilă); apasă ca să-l poți închide"
                : "Fixează meniul cu note permanent (grilă)"}
              title={palettePinned
                ? "Fixat permanent: paleta rămâne mereu vizibilă. Apasă ca să-l eliberezi."
                : "Apasă grila ca meniul cu note să rămână permanent"}
              className={`flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 font-ui text-[10px] font-semibold ${palettePinned ? "bg-[var(--gold)] text-black" : "border border-[var(--border)]"}`}>
              <LayoutGrid size={13} aria-hidden />
              <Pin size={11} aria-hidden />
              <span className="hidden min-[520px]:inline">{palettePinned ? "Fixat" : "Fixează"}</span>
            </button>
            {!palettePinned && (
              <button type="button" onClick={() => setPaletteOpen(false)}
                aria-label="Închide meniul cu note (se reduce la butonul Neume)"
                title="Închide meniul cu note; rămâne butonul Neume de redeschidere"
                className="shrink-0 rounded-md border border-[var(--border)] px-1.5 py-1">
                <X size={13} aria-hidden />
              </button>
            )}
            <button type="button" onClick={() => setShowPaletteSearch((v) => !v)}
              aria-expanded={showPaletteSearch}
              aria-label={showPaletteSearch
                ? "Închide căutarea de semne în paletă"
                : "Deschide căutarea de semne în paletă"}
              className={`shrink-0 rounded-md px-2 py-1 lg:hidden ${paletteSearch ? "bg-[var(--gold)] text-black" : "border border-[var(--border)]"}`}>
              <Search size={14} aria-hidden />
            </button>
          </h2>
          {showPaletteSearch && (
            <label className="palette-search mt-1.5 flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 lg:hidden">
              <Search size={14} aria-hidden />
              <span className="sr-only">Caută semn în paletă</span>
              <input value={paletteSearch} onChange={(e) => setPaletteSearch(e.target.value)}
                placeholder="Caută semn…"
                aria-label="Caută semn în paletă"
                className="min-w-0 flex-1 bg-transparent font-ui text-xs outline-none" />
              {paletteSearch && (
                <button type="button" aria-label="Șterge căutarea din paletă" onClick={() => setPaletteSearch("")}>
                  <X size={14} />
                </button>
              )}
            </label>
          )}
          <div className="mt-1 flex items-stretch gap-1 lg:mt-1.5">
            <div aria-label="Neume prioritare, cele mai scrise de tine (82,5% din scriere)"
              className="grid min-w-0 flex-1 grid-cols-10 gap-1">
              {PRIORITY_NEUMES.map(([q, pct]) => (
                <button key={q} type="button"
                  title={pct
                    ? `${neumeName(q)} — ${pct} din scrierea ta (8.814 note Neanes)`
                    : `${neumeName(q)} — în primele 10 neume ale tale (82,5% din scriere, 8.814 note Neanes)`}
                  aria-label={`Neuma prioritară ${neumeName(q)}`}
                  onClick={() => applyPalette(q)}
                  className="flex items-center justify-center overflow-hidden rounded-md border border-[var(--gold)] bg-[var(--paper)] px-0.5 py-1 text-[var(--paper-ink)] hover:bg-[var(--gold-soft)]">
                  <span className="font-neanes text-[17px] leading-none lg:text-[19px]">{GLYPH[q] ?? "?"}</span>
                </button>
              ))}
            </div>
            {/* Repetă (Q) în primul rând, pe telefon; pe desktop stă
                în rândul de continuări, ca înainte. */}
            <button type="button" disabled={!repeatQ}
              onClick={insertRepeat}
              title="Repetă aceeași neumă ca precedenta (17,1% din tranziții; tasta Q)"
              aria-label={repeatQ
                ? `Repetă (Q): ${neumeName(repeatQ)}`
                : "Repetă (Q)"}
              className="flex shrink-0 items-center gap-0.5 rounded-md border border-[var(--gold)] bg-[var(--paper)] px-1.5 py-1 font-ui text-[11px] font-semibold text-[var(--paper-ink)] disabled:opacity-40 lg:hidden">
              <span className="font-neanes text-[16px] leading-none" aria-hidden>
                {repeatQ ? GLYPH[repeatQ] ?? "?" : "↻"}
              </span>
              Q
            </button>
          </div>
          {contextualPalette && (
            <>
              {/* Telefon: primele 8 auxiliare, fără derulare, în locul
                  rândului de selecție; Extinde și Deselectează la capăt. */}
              {phoneAuxRow && (
                <div aria-label={`Auxiliare pentru ${neumeName(single?.q)}, în ordinea probabilității măsurate pe fișierele tale`}
                  className="mt-1 grid grid-cols-10 gap-1 lg:hidden">
                  {phoneAuxItems.map(renderContextualAuxButton)}
                  <button type="button" onClick={() => setExtendMode(true)}
                    aria-pressed={extendMode}
                    aria-label="Extinde selecția"
                    title="Extinde selecția: atinge apoi ultima neumă a frazei"
                    className="flex items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-0.5 py-1">
                    <MoveHorizontal size={15} aria-hidden />
                  </button>
                  <button type="button" aria-label="Deselectează"
                    onClick={() => {
                      setSelection(null); setExtendMode(false);
                      setLineEndPrompt(null); stopLineEndCountdown();
                    }}
                    className="flex items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-0.5 py-1">
                    <X size={15} aria-hidden />
                  </button>
                </div>
              )}
              {/* Desktop: toate cele 10 auxiliare, lipite sub rândul
                  prioritar, vizibile fără derulare în coloana paletei. */}
              <div aria-label={`Auxiliare pentru ${neumeName(single?.q)}, în ordinea probabilității măsurate pe fișierele tale`}
                className="mt-1.5 hidden grid-cols-10 gap-1 lg:grid">
                {contextualAuxItems.map(renderContextualAuxButton)}
              </div>
            </>
          )}
          {martyriaTempoRow && (
            <div aria-label={`Tempo deasupra martiriei ${noteLabelRo(single?.note)} selectate (Shift+X+tastă)`}
              className="mt-1 grid grid-cols-10 gap-1 lg:mt-1.5 lg:grid-cols-8">
              {TEMPO_ABOVE_OPTIONS.map((option) => {
                const active = single?.tempo === option.value;
                return (
                  <button key={option.value} type="button"
                    title={`${option.label} (${option.keys})${active ? " — apăsat; apasă din nou ca să-l scoți" : ""}`}
                    aria-label={`Tempo ${option.label} pe martiria selectată (${option.keys})`}
                    aria-pressed={active}
                    onClick={() => applyMartyriaTempo(option.value)}
                    className={`flex items-center justify-center overflow-hidden rounded-md border px-0.5 py-1 hover:border-[var(--gold)] ${active ? "border-[var(--gold)] bg-[var(--gold-soft)] shadow-[inset_0_0_0_1px_var(--gold)]" : "border-[var(--gold)] bg-[var(--paper)]"}`}>
                    <span className="font-neanes text-[20px] leading-none text-[var(--rubric)] lg:text-[22px]">
                      {option.glyph}
                    </span>
                  </button>
                );
              })}
              {phoneTempoRow && (
                <>
                  <button type="button" onClick={() => setExtendMode(true)}
                    aria-pressed={extendMode}
                    aria-label="Extinde selecția"
                    title="Extinde selecția: atinge apoi ultima neumă a frazei"
                    className="flex items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-0.5 py-1 lg:hidden">
                    <MoveHorizontal size={15} aria-hidden />
                  </button>
                  <button type="button" aria-label="Deselectează"
                    onClick={() => {
                      setSelection(null); setExtendMode(false);
                      setLineEndPrompt(null); stopLineEndCountdown();
                    }}
                    className="flex items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-0.5 py-1 lg:hidden">
                    <X size={15} aria-hidden />
                  </button>
                </>
              )}
            </div>
          )}
          {(
            <div aria-label="Continuări probabile și Repetă" className="mt-1.5 hidden flex-nowrap items-center gap-1 font-ui text-[11px] lg:flex">
              {predictionChips.length > 0 && (
                <>
                  <span className="shrink-0 text-[var(--dim)]">Continuă:</span>
                  {predictionChips.map((q) => (
                    <button key={q} type="button"
                      title={`După ${neumeName(single?.q)} urmează des ${neumeName(q)} în fișierele tale (top-3 prinde 57,2% pe fișier nou)`}
                      aria-label={`Scrie continuarea probabilă: ${neumeName(q)}`}
                      onClick={() => insertSyntaxSequence([q], neumeName(q))}
                      className="flex min-w-0 items-center gap-1 rounded-full border border-[var(--gold)] bg-[var(--paper)] px-2 py-1 text-[var(--paper-ink)]">
                      <span className="font-neanes shrink-0 text-[18px] leading-none">
                        {GLYPH[q] ?? "?"}
                      </span>
                      <span className="hidden truncate sm:inline">{neumeName(q)}</span>
                    </button>
                  ))}
                </>
              )}
            <button type="button" disabled={!repeatQ}
              onClick={insertRepeat}
              title="Repetă aceeași neumă ca precedenta (17,1% din tranziții; tasta Q)"
              aria-label={repeatQ
                ? `Repetă neuma precedentă: ${neumeName(repeatQ)} (tasta Q)`
                : "Repetă neuma precedentă (tasta Q)"}
              className="ml-auto flex shrink-0 items-center gap-1 rounded-full border border-[var(--gold)] bg-[var(--paper)] px-2 py-1 font-semibold text-[var(--paper-ink)] disabled:opacity-40">
              <span className="font-neanes text-[18px] leading-none" aria-hidden>
                {repeatQ ? GLYPH[repeatQ] ?? "?" : "↻"}
              </span>
              Repetă
              <kbd aria-hidden className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-1 text-[10px] font-semibold text-[var(--dim)]">Q</kbd>
            </button>
            </div>
          )}
          <div className="mt-1.5 hidden grid-cols-3 gap-1 font-ui text-[11px] lg:grid" role="group" aria-label="Modul de scriere Neanes: Auto, Insert sau Single">
            {([["auto", "Pe rând · Auto"], ["insert", "Adaugă · Insert"], ["single", "Înlocuiește · Single"]] as const).map(([m, label]) => (
              <button key={m} type="button" onClick={() => setPaletteMode(m)} aria-pressed={paletteMode === m}
                title={m === "auto" ? "Auto: scrie și avansează la următoarea poziție" : m === "insert" ? "Insert: pune semnul nou după cursor, fără să înlocuiască" : "Single: schimbă doar neuma selectată, cursorul nu avansează"}
                className={`rounded-md px-1 py-1.5 ${paletteMode === m ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="palette-actions mt-1 flex flex-wrap items-center gap-1 font-ui text-xs lg:mt-1.5">
            <button type="button" onClick={() => moveCursor(-1)}
              aria-label="Cursorul la elementul anterior"
              className="flex shrink-0 items-center rounded-lg border border-[var(--border)] px-1.5 py-1.5 lg:px-2 lg:py-2">
              <ChevronLeft size={16} />
            </button>
            <button type="button" onClick={() => moveCursor(1)}
              aria-label="Cursorul la elementul următor"
              className="flex shrink-0 items-center rounded-lg border border-[var(--border)] px-1.5 py-1.5 lg:px-2 lg:py-2">
              <ChevronRight size={16} />
            </button>
            <button type="button" onClick={deleteSelection} disabled={!selection}
              aria-label="Șterge elementul selectat"
              className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--rubric)] px-2 py-1.5 text-sm font-semibold text-white disabled:opacity-40 lg:min-w-[104px] lg:px-3 lg:py-2">
              <Trash2 size={16} /> Șterge
            </button>
            <button type="button" onClick={() => undo()} disabled={!canUndo}
              aria-label="Anulează ultima schimbare (Undo)" title="Undo"
              className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-1.5 py-1.5 disabled:opacity-40 lg:px-2 lg:py-2">
              <Undo2 size={15} /> <span className="hidden lg:inline">Undo</span>
            </button>
            <button type="button" onClick={() => redo()} disabled={!canRedo}
              aria-label="Refă schimbarea anulată (Redo)" title="Redo"
              className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-1.5 py-1.5 disabled:opacity-40 lg:px-2 lg:py-2">
              <Redo2 size={15} /> <span className="hidden lg:inline">Redo</span>
            </button>
            <button type="button" onClick={() => copySelection(false)} disabled={!selection}
              aria-label="Copiază selecția" title="Copiază"
              className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--border)] px-1.5 py-1.5 disabled:opacity-40 lg:px-2 lg:py-1">
              <Copy size={14} /> <span className="hidden lg:inline">Copiază</span>
            </button>
            <button type="button" onClick={() => pasteClipboard(false)}
              aria-label="Lipește" title="Lipește"
              className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--border)] px-1.5 py-1.5 lg:px-2 lg:py-1">
              <ClipboardPaste size={14} className="lg:hidden" />
              <span className="hidden lg:inline">Lipește</span>
            </button>
            <button type="button" onClick={() => pasteClipboard(true)}
              aria-label="Lipește cu silabe" title="Lipește cu silabe"
              className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--border)] px-1.5 py-1.5 lg:px-2 lg:py-1">
              <ClipboardType size={14} className="lg:hidden" />
              <span className="hidden lg:inline">Lipește cu silabe</span>
            </button>
          </div>
          {selection && (
            <div aria-label="Acțiuni pentru selecție"
              className={`mt-1 font-ui text-sm lg:mt-1.5 ${phoneAuxRow || phoneTempoRow ? "max-lg:hidden" : ""}`}>
            <div className="flex items-center gap-1.5 lg:gap-2">
              <span className="inline-block h-3 w-3 shrink-0 rounded-sm bg-[var(--gold)]" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold lg:text-sm">{selectionLabel}</span>
              {/* Chip-urile de predicție (maxim 3) pe telefon: în rândul
                  selecției, deasupra paletei, nu în Chat. */}
              {predictionChips.map((q) => (
                <button key={q} type="button"
                  title={`După ${neumeName(single?.q)} urmează des ${neumeName(q)} în fișierele tale (top-3 prinde 57,2% pe fișier nou)`}
                  aria-label={`Continuare probabilă: ${neumeName(q)}`}
                  onClick={() => insertSyntaxSequence([q], neumeName(q))}
                  className="flex shrink-0 items-center rounded-full border border-[var(--gold)] bg-[var(--paper)] px-1.5 py-0.5 text-[var(--paper-ink)] lg:hidden">
                  <span className="font-neanes text-[16px] leading-none">
                    {GLYPH[q] ?? "?"}
                  </span>
                </button>
              ))}
              <button type="button" onClick={() => setExtendMode((v) => !v)} aria-pressed={extendMode}
                className={`shrink-0 rounded-lg px-2 py-1 text-[11px] lg:px-2.5 lg:py-1.5 lg:text-xs ${extendMode ? "bg-[var(--gold)] font-semibold text-black" : "border border-[var(--border)]"}`}>
                {extendMode ? "Atinge ultima neumă…" : "Extinde selecția"}
              </button>
              <button type="button" aria-label="Deselectează"
                onClick={() => {
                  setSelection(null); setExtendMode(false);
                  setLineEndPrompt(null); stopLineEndCountdown();
                }}
                className="shrink-0 rounded-lg border border-[var(--border)] px-2 py-1.5 text-xs">
                <X size={14} />
              </button>
            </div>
            {lineEndPrompt && selection.start === lineEndPrompt.index
              && selection.end === lineEndPrompt.index && (
              <div data-line-end-prompt
                aria-label="Întrebare: capăt de rând?"
                className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--gold)] bg-[var(--gold-soft)] px-2.5 py-2">
                <span className="font-semibold">
                  Capăt de rând?
                  {elements[lineEndPrompt.index]?.lineBreak
                    ? " (acum e marcat capăt de rând)" : ""}
                </span>
                <button type="button" onClick={() => markLineEndAt(lineEndPrompt.index)}
                  aria-label="Da, capăt de rând aici"
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--on-accent)]">
                  Da, capăt de rând
                </button>
                <button type="button" onClick={() => linkRowsAt(lineEndPrompt.index, false)}
                  aria-label="Nu, leagă rândurile"
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium">
                  Nu, leagă rândurile
                </button>
                {lineEndPrompt.secondsLeft !== null ? (
                  <span className="flex items-center gap-2 text-xs" role="status"
                    aria-label={`Leg rândurile automat în ${lineEndPrompt.secondsLeft} secunde`}>
                    <span className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
                      <span className="block h-full rounded-full bg-[var(--gold)] transition-all duration-1000"
                        style={{ width: `${(lineEndPrompt.secondsLeft / 3) * 100}%` }} />
                    </span>
                    leg rândurile în {lineEndPrompt.secondsLeft}s…
                  </span>
                ) : (
                  <span className="text-xs text-[var(--dim)]" role="status">
                    numărătoarea e oprită — răspunde când vrei
                  </span>
                )}
              </div>
            )}
            <div className="hidden lg:block">{selectionTools}</div>
            </div>
          )}
        </div>
        {/* Corpul benzii: pe telefon derulează separat sub antetul
            compact; pe desktop e transparent (contents), ca înainte. */}
        <div className="palette-body lg:contents">
        {selection && (
          <div className="palette-tools font-ui text-sm lg:hidden"
            aria-label="Silaba și așezarea neumei selectate">
            {selectionTools}
          </div>
        )}
        <label className="palette-search mb-2 hidden items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 lg:flex">
          <Search size={14} aria-hidden />
          <span className="sr-only">Caută semn în paletă</span>
          <input value={paletteSearch} onChange={(e) => setPaletteSearch(e.target.value)}
            placeholder="Caută semn…"
            aria-label="Caută semn în paletă"
            className="min-w-0 flex-1 bg-transparent font-ui text-xs outline-none" />
          {paletteSearch && (
            <button type="button" aria-label="Șterge căutarea din paletă" onClick={() => setPaletteSearch("")}>
              <X size={14} />
            </button>
          )}
        </label>
            {barlineHost && (
              <div aria-label={`Bare de măsură pentru ${single?.type === "note" ? "neuma" : "martiria"} selectată (W+J/K/L, Shift = scurtă; Ctrl+B după, Ctrl+Alt+B înainte)`}
                className="mb-2">
                <h3 className="mb-1 font-ui text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
                  Bare de măsură — {barlineStateText}
                </h3>
                <div className="grid grid-cols-6 gap-1">
                  {BARLINE_OPTIONS.slice(0, 6).map((option) => {
                    const pressed = barlineState.before?.base === option.value
                      || barlineState.after?.base === option.value;
                    const where = barlineState.after?.base === option.value
                      ? "după" : barlineState.before?.above
                        && barlineState.before.base === option.value
                        ? "deasupra" : "înainte";
                    return (
                      <button key={option.value} type="button"
                        aria-pressed={pressed}
                        aria-label={`${option.label} (${option.keys})${pressed ? ` — acum ${where}; apasă ca să ${where === "după" ? "o scoți" : "o muți după"}` : " — apasă ca s-o pui înainte, repetă ca s-o muți după și s-o scoți"}`}
                        title={`${option.label} (${option.keys})${pressed ? ` — acum ${where}` : ""}`}
                        className={`flex items-center justify-center rounded-md border px-1 py-1 text-[var(--paper-ink)] hover:border-[var(--gold)] ${pressed ? "border-[var(--gold)] bg-[var(--gold-soft)] shadow-[inset_0_0_0_1px_var(--gold)]" : "border-[var(--border)] bg-[var(--paper)]"}`}
                        onClick={() => applyBarline(option.value)}>
                        <span className="font-neanes text-[20px] leading-none">{BARLINE_GLYPH[option.value]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {contextualPalette ? (
              <>
                <div aria-label="Semne temporale și auxiliare pentru neuma selectată"
                  className="contextual-box mb-2 rounded-xl border border-[var(--gold)] bg-[var(--gold-soft)] p-2">
                  <h3 className="mb-1 font-ui text-xs font-bold">
                    Pentru {neumeName(single?.q)} — temporale și auxiliare
                  </h3>
                  <p className="mb-2 font-ui text-[11px] leading-snug text-[var(--dim)]">
                    Rândul lipit sub neumele prioritare are semnele în
                    ordinea probabilității pentru această neumă, din
                    fișierele tale (9,0% din note au ≥2 auxiliare).
                    Apasă din nou ca să muți sau să scoți semnul. Mai
                    jos, toate semnele pe grupuri.
                  </p>
                  {single?.type === "note" && hasInnerComponent(single.q) && (
                    <div className="mb-2">
                      <div role="group"
                        aria-label="Componenta compusei pe care se scriu semnele următoare"
                        className="flex flex-wrap items-center gap-1 font-ui text-[11px]">
                        <span className="font-semibold text-[var(--dim)]">
                          Componenta:
                        </span>
                        {([
                          ["primary", "principală"],
                          ["secondary", "a doua"],
                          ...(innerComponentQ(single.q, "tertiary")
                            ? [["tertiary", "a treia"] as const] : []),
                        ] as Array<[InnerNeumeSlot, string]>).map(([slot, label]) => {
                          const compQ = innerComponentQ(single.q, slot);
                          return (
                            <button key={slot} type="button"
                              aria-pressed={innerSlot === slot}
                              aria-label={`Scrie pe componenta ${label}${compQ ? `: ${neumeName(compQ)}` : ""}`}
                              title={`Semnele următoare (gorgon, fthora, diesis/yfesis) se scriu pe componenta ${label}, dintr-o apăsare, ca în Neanes`}
                              onClick={() => setInnerSlotState(
                                { elementId: single.id, slot })}
                              className={`flex items-center gap-1 rounded-md px-2 py-1 ${innerSlot === slot ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--paper)] text-[var(--paper-ink)]"}`}>
                              {compQ && (
                                <span className="font-neanes text-[18px] leading-none" aria-hidden>
                                  {GLYPH[compQ] ?? "?"}
                                </span>
                              )}
                              {label}
                            </button>
                          );
                        })}
                      </div>
                      {innerSlot !== "primary" && (
                        <p className="mt-1 font-ui text-[11px] leading-snug text-[var(--dim)]">
                          Gorgonul, fthora și diesis/yfesis apăsate acum
                          se scriu pe componenta {innerSlot === "secondary" ? "a doua" : "a treia"},
                          dintr-o apăsare; aceeași apăsare scoate semnul.
                        </p>
                      )}
                    </div>
                  )}
                  {renderModifierGroups(true)}
                </div>
                <h3 className="mb-1 font-ui text-xs font-bold">
                  Apoi neume pentru inserare
                </h3>
                {renderQuantitativeGroups()}
              </>
            ) : (
              <>
                {renderQuantitativeGroups()}
                {renderModifierGroups(false)}
              </>
            )}
            <h3 className="mb-1 font-ui text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
              Martirii — {modeVariant.label}
            </h3>
            <div className="mb-1 flex flex-wrap gap-1 font-ui text-[11px]">
              <button type="button"
                aria-label={`Inserează martiria inițială ${modeVariant.initialNote} a glasului`}
                title="Martiria inițială a variantei de glas alese (panoul Scară)"
                onClick={() => insertMartyria(modeVariant.initialNote, modeVariant.rootSign)}
                className="flex items-center gap-1 rounded-md border border-[var(--rubric)] bg-[var(--paper)] px-2 py-1 font-semibold text-[var(--rubric)]">
                <MartyriaGlyph note={modeVariant.initialNote} rootSign={modeVariant.rootSign} size={22} />
                inițială {NOTE_GREEK[modeVariant.initialNote]}
              </button>
              <button type="button"
                aria-label="Inserează martiria finală, pe sunetul de cadență finală"
                title="La fiecare cadență se pune martiria sunetului de cadență (TM-121-188, PDF 160, §322)"
                onClick={() => insertMartyria(
                  modeVariant.cadences.final.split(/[ ,]/)[0] ?? modeVariant.ison)}
                className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--paper)] px-2 py-1 font-semibold text-[var(--rubric)]">
                <MartyriaGlyph
                  note={modeVariant.cadences.final.split(/[ ,]/)[0] ?? modeVariant.ison}
                  rootSign={martyriaRootFor(modeVariant,
                    modeVariant.cadences.final.split(/[ ,]/)[0] ?? modeVariant.ison)}
                  size={22} />
                finală {modeVariant.cadences.final}
              </button>
            </div>
            {/* Martiriile cu octavă, ca în Neanes (C+tastă): de bază,
                înalte (Ni înalt…Zo înalt) și joase (Vu jos…Zo jos),
                în același grup existent — niciun buton nou în față. */}
            {([
              ["", ["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"]],
              ["înalte", ["NiHigh", "PaHigh", "VuHigh", "GaHigh", "DiHigh", "KeHigh", "ZoHigh"]],
              ["joase", ["VuLow", "GaLow", "DiLow", "KeLow", "Zo", "NiLow", "PaLow", "ZoLow"]],
            ] as const).map(([groupLabel, notes]) => (
              <div key={groupLabel || "baza"}>
                {groupLabel && (
                  <p className="mb-0.5 mt-1 font-ui text-[10px] font-semibold text-[var(--dim)]">
                    Martirii {groupLabel}
                  </p>
                )}
                <div className="grid grid-cols-4 gap-1 lg:grid-cols-4">
                  {notes.map((note) => (
                    <button key={`${groupLabel}-${note}`} type="button"
                      aria-label={`Inserează martirie mediană ${noteLabelRo(note)}`}
                      title={`Martirie mediană ${noteLabelRo(note)} (${NOTE_GREEK[note]}), rădăcina Neanes ${ROOT_SIGN_LABEL_RO[martyriaRootFor(modeVariant, note)] ?? ""}; verifică sunetul calculat (TM-I-IB-103-1, PDF 62, §103)`}
                      onClick={() => insertMartyria(note)}
                      className="flex flex-col items-center rounded-md border border-[var(--border)] bg-[var(--paper)] px-1 py-1">
                      <MartyriaGlyph note={note} rootSign={martyriaRootFor(modeVariant, note)} size={24} />
                      <span className="font-greek text-[11px] font-bold leading-none text-[var(--rubric)]">
                        {NOTE_GREEK[note]}
                      </span>
                      <span className="font-ui text-[9px] leading-none text-[var(--dim)]">
                        {noteLabelRo(note)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className="mt-1 font-ui text-[10px] leading-snug text-[var(--dim)]">
              Inițială, mediane cu octavă (Ni–Pa–Vu–Ga–Di–Ke–Zo, înalte
              și joase, ca tastele C+J…C+/; C+Y aliniere la dreapta,
              C+H auto-calculat) și finală, roșii,
              cu rădăcinile Neanes ale scării (șablonul inițial{" "}
              {modeVariant.neanesTemplateId}: {modeVariant.neanesDescription}) —
              din Theoreticon Mega ({modeVariant.citations[0]
                ? `${modeVariant.citations[0].rule}, PDF ${modeVariant.citations[0].pdf}, ${modeVariant.citations[0].para}`
                : "TM-I-IB-102-1, PDF 61, §102"}).
              {modeVariant.confidence !== "mare"
                ? " Varianta e de verificat psaltic."
                : ""} Schimbă glasul din Setări.
              {(fthoraCounts.hardDi > 0 || fthoraCounts.hardPa > 0
                || fthoraCounts.softDi > 0) && (
                <>
                  {" "}În partitură, din conținut:{" "}
                  {fthoraCounts.softDi > 0
                    && `ftorale moi de Di (glas 2) ×${fthoraCounts.softDi}`}
                  {fthoraCounts.softDi > 0
                    && (fthoraCounts.hardDi > 0 || fthoraCounts.hardPa > 0)
                    && "; "}
                  {fthoraCounts.hardDi > 0
                    && `ftorale tari de Di (glas 6 / plagal 2) ×${fthoraCounts.hardDi}`}
                  {fthoraCounts.hardDi > 0 && fthoraCounts.hardPa > 0 && "; "}
                  {fthoraCounts.hardPa > 0
                    && `ftorale tari de Pa (glas 6) ×${fthoraCounts.hardPa}`}
                  {modeVariant.modeNumber === 2
                    && (fthoraCounts.hardDi > 0 || fthoraCounts.hardPa > 0)
                    ? " — cele tari sunt modulații de glas 6 scrise în "
                      + "partitură; glasul documentului rămâne 2 moale, "
                      + "după martiria inițială."
                    : "."}
                </>
              )}
            </p>
            <h3 className="mb-1 mt-3 font-ui text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
              Elemente de pagină
            </h3>
            <div className="flex flex-wrap gap-1 font-ui text-[11px]">
              <button type="button" className="rounded-md border border-[var(--border)] px-2 py-1.5"
                onClick={() => insertElement({ id: uid("text"), type: "text", content: "Text nou", lineBreak: true })}>
                Casetă text
              </button>
              <button type="button" className="rounded-md border border-[var(--border)] px-2 py-1.5"
                onClick={() => insertElement({ id: uid("drop"), type: "dropcap", content: "Α" })}>
                Inițială
              </button>
              <button type="button" className="rounded-md border border-[var(--border)] px-2 py-1.5"
                onClick={() => applyModeVariant(modeVariant)}>
                Martirie inițială a glasului
              </button>
              {BARLINE_OPTIONS.slice(0, 6).map((option) => (
                <button key={option.value} type="button"
                  aria-label={barlineHost || single?.type === "barline"
                    ? `${option.label} pe gazda selectată, ciclu înainte → după → scoasă (${option.keys})`
                    : `Inserează ${option.label}`}
                  title={`${option.label} (${option.keys})`}
                  className="rounded-md border border-[var(--border)] bg-[var(--paper)] px-2 py-1 text-[var(--paper-ink)]"
                  onClick={() => (barlineHost || single?.type === "barline"
                    ? applyBarline(option.value)
                    : insertElement({ id: uid("bar"), type: "barline", content: option.value }))}>
                  <span className="font-neanes text-[20px]">{BARLINE_GLYPH[option.value]}</span>
                </button>
              ))}
              {["leimma1", "leimma2", "leimma3", "leimma4", "agogiArgi", "agogiMetria", "agogiGorgi"].map((key) => (
                <button key={key} type="button" aria-label={`Inserează ${SYMBOL_GLYPH[key]?.label ?? key}`}
                  title={SYMBOL_GLYPH[key]?.label}
                  className="rounded-md border border-[var(--border)] bg-[var(--paper)] px-2 py-1 text-[var(--paper-ink)]"
                  onClick={() => insertElement({ id: uid("sym"), type: "symbol", content: key })}>
                  <span className="font-neanes text-[20px]">{SYMBOL_GLYPH[key]?.glyph}</span>
                </button>
              ))}
              <button type="button" className="rounded-md border border-[var(--gold)] px-2 py-1.5 font-semibold"
                onClick={() => insertElement({ id: uid("pb"), type: "pagebreak" })}>
                Rupere de pagină
              </button>
            </div>
        <p className="mt-2 font-ui text-[11px] leading-snug text-[var(--dim)]">
          Semnele auxiliare (gorgon, klasma, fthore…) se pun pe neuma
          selectată; apasă semnul din nou ca să-l muți sau să-l scoți.
          Tastatură ca în Neanes: J ison, K oligon, N apostrof, M elafron,
          H klasma, G gorgon, Y martirie, Q repetă neuma precedentă;
          ține T/E/V/B/A/C/X/W/Z + tastă
          pentru fthore, alterații, expresie, timp, ison, martirii, tempo,
          bare și scări; Shift+X+tastă pune tempo deasupra martiriei
          selectate, Shift+V+K psifiston înclinat, Shift+V+M heteron
          legat lung. Barele: W+J/K/L ciclează pe gazda selectată
          înainte → după → scoasă (Shift = scurtă; scurtă înaintea
          martiriei sau a iporoi/elafronului alergător se scrie
          deasupra), alt tip schimbă bara existentă, Ctrl+B simplă
          după (din nou deasupra pe martirie, apoi scoasă),
          Ctrl+Alt+B simplă înainte, Ctrl+Shift+B teză după, +Alt
          înainte. Delete șterge selecția, Backspace elementul
          dinaintea cursorului.
        </p>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="editor-root mx-auto max-w-[1800px] px-2 pb-4 pt-1 pb-safe sm:px-3 lg:pt-2"
      style={{ "--dock-total": `${dockHeights.writing + dockHeights.chat + 6}px` } as CSSProperties}>
      {/* Bara de instrumente a documentului */}
      <header aria-label="Toolbar principal" className="no-print flex flex-nowrap items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 sm:gap-2 sm:px-3 lg:flex-wrap lg:py-2">
        <label className="sr-only" htmlFor="doc-select">Document deschis</label>
        <select id="doc-select" value={doc.id} aria-label="Document deschis"
          onChange={(e) => onSelectDocument(Number(e.target.value))}
          className="h-8 min-h-0 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 font-ui text-sm sm:max-w-[320px] lg:h-auto lg:py-1.5">
          {state.documents.map((d) => (
            <option key={d.id} value={d.id}>{d.title}</option>
          ))}
        </select>
        <button type="button" onClick={() => newDocument.mutate()} disabled={newDocument.isPending}
          aria-label="Document nou" title="Nou"
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 font-ui text-sm lg:h-auto lg:px-2.5 lg:py-1.5">
          <Plus size={16} /> <span className="hidden lg:inline">Nou</span>
        </button>
        <button type="button" onClick={() => transcribeInputRef.current?.click()}
          disabled={transcribe.isPending || intake.isPending}
          title="Încarcă orice: partitură (PDF/poză) → transcriere; carte de teorie, tabel sau text → antrenarea automată a subagenților, cu articol propriu; .byzx → import Neanes"
          aria-label="Încarcă partitură, carte, tabel, text sau fișier Neanes"
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[var(--accent)] px-2 py-1 font-ui text-sm font-medium text-[var(--on-accent)] lg:h-auto lg:px-2.5 lg:py-1.5">
          {transcribe.isPending || intake.isPending
            ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          <span className="hidden lg:inline">Încarcă</span>
        </button>
        <input ref={transcribeInputRef} type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf,.byzx,.byztex,.byz,.json,.txt,.md"
          className="hidden"
          aria-label="Încarcă partitură, carte de teorie, tabel, text sau fișier Neanes"
          onChange={onTranscribeFile} />
        <input ref={importInputRef} type="file" accept=".byzx,.byztex,.byz,.json" className="hidden"
          aria-label="Deschide fișier Neanes .byzx sau .byztex" onChange={(e) => void onImportFile(e)} />
        <button type="button" disabled={exportingPdf}
          onClick={() => {
            setExportingPdf(true);
            void exportPdf()
              .then((msg) => setNotice(msg.replace(/\*\*/g, "")))
              .finally(() => setExportingPdf(false));
          }}
          aria-label="Export PDF: descarcă partitura curentă ca PDF"
          title="Export PDF: descarcă partitura curentă, paginată ca în Neanes, foaie curată"
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[var(--gold)] px-2 py-1 font-ui text-xs font-bold text-black disabled:opacity-50 lg:h-auto lg:px-2.5 lg:py-1.5 lg:text-sm">
          {exportingPdf
            ? <Loader2 size={15} className="animate-spin" aria-hidden />
            : <Download size={15} aria-hidden />}
          Export PDF
        </button>
        <button type="button" onClick={() => setShowTools((v) => !v)} aria-expanded={showTools}
          aria-label="Instrumente" title="Instrumente"
          className={`flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-ui text-sm font-medium lg:h-auto lg:px-2.5 lg:py-1.5 ${showTools ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
          <Wrench size={16} /> <span className="hidden lg:inline">Instrumente</span>
        </button>
        <button type="button" onClick={() => setShowBoard(true)}
          aria-label="Planșă: rânduiește liber neumele cu mouse-ul și antrenează fiecare semn"
          title="Planșă Diez: selectează forma cu mouse-ul/degetul, trage-o liber, salvează compunerea ca presetare pentru toată partitura"
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--gold)] px-2 py-1 font-ui text-sm font-semibold lg:h-auto lg:px-2.5 lg:py-1.5">
          <LayoutGrid size={16} aria-hidden /> <span className="hidden min-[520px]:inline">Planșă</span>
        </button>
        <button type="button" onClick={() => setShowTaskSidebar(true)}
          aria-expanded={showTaskSidebar}
          aria-label="Sarcini: sidebar cu sheet-uri din chatul de cod și dezvoltare autonomă"
          title="Sarcini: cum se rezolvă sarcinile din chatul de cod (sheet per sarcină: cerere, pași, cod cu diff, teste, scor, acordul creatorului, commit) și dezvoltarea autonomă Diez"
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--gold)] px-2 py-1 font-ui text-sm font-semibold lg:h-auto lg:px-2.5 lg:py-1.5">
          <ListTodo size={16} aria-hidden />
          <span className="hidden min-[480px]:inline">Sarcini</span>
        </button>
        <button type="button" onClick={() => {
            if (issuesActive) { setIssuesActive(false); return; }
            openIssues();
            if (correctionSuggestions.length > 0) {
              const first = correctionSuggestions[0];
              if (first) pushChatNotice(
                runAnalysisById("greseli") + "\n\n"
                + issueExplanation(first, 1, correctionSuggestions.length, modelProfile));
            }
          }}
          aria-pressed={issuesActive}
          aria-label={issuesActive ? "Închide fereastra de sugestii" : "Deschide fereastra de sugestii galbene"}
          title="Sugestii galbene, nu greșeli: flag-urile apar doar cât fereastra e deschisă; la scriere normală partitura rămâne curată, ca în Neanes"
          className={`flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-ui text-sm font-medium lg:h-auto lg:px-2.5 lg:py-1.5 ${issuesActive ? "bg-[#facc15] text-[#422006]" : "border border-[var(--border)]"}`}>
          <Flag size={16} fill={issuesActive ? "currentColor" : "none"} />
          <span className="hidden lg:inline">Sugestii</span>
          {issuesActive && correctionSuggestions.length > 0 ? ` (${correctionSuggestions.length})` : ""}
        </button>
        <button type="button" onClick={() => setShowSettings((v) => !v)} aria-expanded={showSettings}
          aria-label="Setări" title="Setări"
          className={`flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-ui text-sm font-medium lg:h-auto lg:px-2.5 lg:py-1.5 ${showSettings ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
          <Settings size={16} /> <span className="hidden lg:inline">Setări</span>
        </button>
        <span className="hidden font-ui text-xs text-[var(--dim)] min-[480px]:inline" role="status">
          {save.isPending ? "Se salvează…" : dirty ? "Se salvează automat…" : "Salvat"}
        </span>
      </header>

      {transcribe.isPending && (
        <div className="no-print mt-2" aria-label="Progresul transcrierii">
          <TranscribeProgress />
        </div>
      )}

      {showWorkspace && (
        <section aria-label="Pipeline local din workspace"
          className="no-print mt-2 rounded-xl border border-[var(--gold)] bg-[var(--surface)] px-4 py-3 font-ui text-sm">
          <h2 className="text-base font-semibold">Pipeline local — lucrul principal e pe calculatorul tău</h2>
          <p className="mt-1 max-w-3xl">
            Lucrăm pe aplicația locală, iar actualizările intră prin pipeline
            din workspace. Pachetul conține editorul offline cu datele tale de
            acum ({state.documents.length} documente, {state.glossary.length}{" "}
            intrări de glosar, {state.phrases.length} fraze, {state.corpus.length}{" "}
            surse în corpus, istoricul și preseturile), folderele clare ale
            pipeline-ului și motorul AI inclus (llama.cpp, fără instalări
            separate; la prima pornire descarcă automat, o singură dată, cu
            bară de progres, motorul potrivit plăcii video și modelul Qwen3-VL
            potrivit PC-ului — 8B dacă VRAM ≥ 8 GB și RAM ≥ 16 GB, altfel 4B).
            După aceea funcționează offline. Nimic nu pleacă automat de pe PC:
            sincronizarea cu web/GitHub se face doar la cererea ta.
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Descarcă pachetul .zip, dezarhivează-l pe Desktop și deschide
              folderul <strong>Kratima-Workspace</strong>.</li>
            <li>Pune documentele noi în <strong>documente-noi/</strong> (PDF,
              poze, partituri) și dă dublu-click pe
              <strong> ACTUALIZEAZA-KRATIMA.bat</strong>: modelul local le
              analizează cu administratorul fidel Theoreticon și propune
              căsuțele spre verificarea ta în editor.</li>
            <li>Corecțiile confirmate de tine intră automat în
              <strong> invatare/</strong> ca exemple etichetate (document →
              căsuțe corecte → corecție). Setul-test din <strong>test/</strong>{" "}
              rămâne neatins la învățare.</li>
            <li>Evaluarea obiectivă pe test/ (neume corecte %, martirii
              corecte %, silabe aliniate %) scrie raportul în
              <strong> rapoarte/</strong>, cu versiunea. Dacă evaluarea scade,
              actualizarea <strong>nu se aplică</strong> și raportul spune de ce.</li>
            <li>Modificările din fișierele editabile din
              <strong> actualizari/</strong> (glosar, fraze, preseturi, reguli
              locale) sunt preluate la pornire de DESCHIDE-KRATIMA.bat, fără
              reinstalare. Versiunea, istoricul și revenirea se văd în editor,
              tabul „Actualizări” (sau REVENIRE-KRATIMA.bat).</li>
            <li>Partiturile verificate stau în <strong>partituri/</strong>{" "}
              (.byzx), materialele-model și Theoreticon în
              <strong> corpus/</strong>. Când vrei sincronizarea aici sau pe
              GitHub, exportă <strong>date.json</strong> / pachetul de
              actualizare din workspace și importă-l mai jos.</li>
          </ol>
          <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2"
            role="status" aria-label="Starea pipeline-ului local">
            <p className="font-semibold">Starea pipeline-ului local</p>
            {state.pipelineState ? (
              <p className="mt-1">
                Versiunea <strong>{state.pipelineState.version}</strong>
                {state.pipelineState.updatedAt
                  ? <> · actualizată {state.pipelineState.updatedAt.slice(0, 10)}</>
                  : null}
                {state.pipelineState.historyCount > 0
                  ? <> · {state.pipelineState.historyCount}{" "}
                      {state.pipelineState.historyCount === 1
                        ? "actualizare în istoric" : "actualizări în istoric"}</>
                  : null}
                {state.pipelineState.lastEvaluation ? (
                  <>
                    <br />
                    Ultima evaluare obiectivă ({state.pipelineState.lastEvaluation.testItems}{" "}
                    documente-test, {state.pipelineState.lastEvaluation.method}):
                    neume corecte{" "}
                    {state.pipelineState.lastEvaluation.neumePercent ?? "nemăsurat"}% ·
                    martirii corecte{" "}
                    {state.pipelineState.lastEvaluation.martyriaPercent ?? "nemăsurat"}% ·
                    silabe aliniate{" "}
                    {state.pipelineState.lastEvaluation.syllablePercent ?? "nemăsurat"}%
                    <br />
                    {state.pipelineState.lastEvaluation.blocked
                      ? <>Ultima actualizare a fost <strong>blocată</strong>:{" "}
                          {state.pipelineState.lastEvaluation.reason}</>
                      : <>Ultima actualizare a fost <strong>aplicată</strong>.</>}
                  </>
                ) : (
                  <><br />Încă fără evaluare măsurată (setul-test din test/ o măsoară).</>
                )}
                {state.pipelineState.lastSummary ? (
                  <><br />{state.pipelineState.lastSummary}</>
                ) : null}
              </p>
            ) : (
              <p className="mt-1">
                Nicio stare locală importată încă. După prima rulare
                ACTUALIZEAZA-KRATIMA.bat pe calculator, importă mai jos
                date.json sau pachetul de actualizare din actualizari/ și
                aici apar versiunea, evaluarea cu cifre și dacă actualizarea
                a fost aplicată sau blocată.
              </p>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => downloadWorkspace.mutate()}
              disabled={downloadWorkspace.isPending}
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)]">
              {downloadWorkspace.isPending
                ? <Loader2 size={16} className="animate-spin" />
                : <FolderDown size={16} />}
              Descarcă workspace-ul local (.zip)
            </button>
            <button type="button" onClick={() => workspaceImportRef.current?.click()}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-2">
              <Upload size={16} /> Importă date.json / pachet de actualizare
            </button>
            <input ref={workspaceImportRef} type="file" accept=".json,application/json"
              className="hidden" aria-label="Importă date.json din workspace-ul local"
              onChange={(e) => void onWorkspaceImportFile(e)} />
            <button type="button" onClick={() => setShowWorkspace(false)}
              className="rounded-lg border border-[var(--border)] px-3 py-2">
              Închide panoul
            </button>
          </div>
          {pendingWorkspaceImport && (
            <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2"
              role="dialog" aria-label="Confirmă importul din workspace">
              <p>
                Importi <strong>{pendingWorkspaceImport.name}</strong>? Documentele se
                actualizează după id cu versiunea din workspace, iar intrările noi de
                glosar, fraze și corpus se adaugă. Nimic nu se șterge.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button"
                  onClick={() => importWorkspaceData.mutate(pendingWorkspaceImport.text)}
                  disabled={importWorkspaceData.isPending}
                  className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--on-accent)]">
                  {importWorkspaceData.isPending
                    ? <Loader2 size={15} className="animate-spin" />
                    : <Check size={15} />}
                  Da, importă editările locale
                </button>
                <button type="button" onClick={() => setPendingWorkspaceImport(null)}
                  className="rounded-lg border border-[var(--border)] px-3 py-1.5">
                  Renunță
                </button>
              </div>
            </div>
          )}
          <p className="mt-2 text-xs text-[var(--dim)]">
            Local ai tot: editorul cu căsuțe la fiecare element, chatul
            Qwen3-VL cu motorul inclus, administratorul fidel Theoreticon,
            învățarea din corecțiile tale și evaluarea obiectivă cu blocare la
            scădere. În web rămân diortosirea pe selecție și transcrierea din
            PDF. Adaptarea automată se face pe date confirmate de tine
            (exemple etichetate, preseturi, reguli); codul nu se rescrie
            singur — modificările rămân propuneri testate, spre aprobarea ta.
            Starea pipeline-ului (versiune, evaluare, istoric) se vede în
            editorul local, tabul „Actualizări”.
          </p>
        </section>
      )}

      {notice && (
        <p role="status" className="no-print mt-1.5 rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2 py-1.5 font-ui text-xs lg:mt-2 lg:px-3 lg:py-2 lg:text-sm">
          {notice}
          <button type="button" aria-label="Închide mesajul" onClick={() => setNotice("")}
            className="ml-2 align-middle"><X size={15} /></button>
        </p>
      )}

      {showSettings && (
        <section aria-label="Setări" className="no-print mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 font-ui text-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Setări</h2>
            <button type="button" onClick={() => setShowSettings(false)} aria-label="Închide setările"
              className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs">Închide</button>
          </div>
          <h3 className="mt-3 font-semibold">Pagină</h3>
          {/* Editare pagină: format, coloane, justify, paginație, scroll sus/jos */}
          <div aria-label="Toolbar pagină" className="no-print mb-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-ui text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              
              <label className="flex items-center gap-1">Format
                <select aria-label="Formatul paginii" value={pageSetup.pageSize}
                  onChange={(e) => updatePageSetup({ pageSize: e.target.value as PageSetup["pageSize"] })}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1.5">
                  <option value="A4">A4</option>
                  <option value="A5">A5</option>
                  <option value="Letter">Letter</option>
                </select>
              </label>
              <label className="flex items-center gap-1">Orientare
                <select aria-label="Orientarea paginii" value={pageSetup.orientation}
                  onChange={(e) => updatePageSetup({ orientation: e.target.value as PageSetup["orientation"] })}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1.5">
                  <option value="portrait">portret</option>
                  <option value="landscape">peisaj</option>
                </select>
              </label>
              <label className="flex items-center gap-1">Coloane
                <select aria-label="Numărul de coloane" value={pageSetup.columns}
                  onChange={(e) => updatePageSetup({ columns: Number(e.target.value) })}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1.5">
                  <option value={1}>1 coloană</option>
                  <option value={2}>2 coloane</option>
                  <option value={3}>3 coloane</option>
                </select>
              </label>
              <button type="button" aria-pressed={pageSetup.justify}
                title="Justify real: rândul complet se întinde uniform până la marginea dreaptă a coloanei, spațiul dintre căsuțe crește egal peste standardul de −0,75 mm, cu plafon; ultimul rând scurt rămâne natural"
                onClick={() => updatePageSetup({ justify: !pageSetup.justify })}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 ${pageSetup.justify ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                <AlignJustify size={14} /> Justify
              </button>
              <button type="button" aria-pressed={pageSetup.showPageNumbers}
                onClick={() => updatePageSetup({ showPageNumbers: !pageSetup.showPageNumbers })}
                className={`rounded-md px-2.5 py-1.5 ${pageSetup.showPageNumbers ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                Numere de pagină
              </button>
              <button type="button" aria-pressed={pageSetup.cleanSheet}
                title="Pagină curată, fără antet/subsol/notă de sursă, număr de pagină discret centrat, rânduri și margini curate, −0,75 mm între neume"
                onClick={() => updatePageSetup(pageSetup.cleanSheet
                  ? { cleanSheet: false }
                  : { cleanSheet: true, columns: 1, justify: true, neumeGapMm: NEUME_GAP_STANDARD_MM, gapChosen: false,
                      marginTop: 18, marginBottom: 16, marginLeft: 16, marginRight: 16,
                      lineHeight: 21, showPageNumbers: true, neumeSize: 24 })}
                className={`rounded-md px-2.5 py-1.5 ${pageSetup.cleanSheet ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                Pagină curată
              </button>
              <button type="button" aria-pressed={pageSetup.showElementBoxes}
                title="Fiecare element stă în căsuța lui, vizibilă discret în editor; la tipărire căsuțele nu se văd"
                onClick={() => updatePageSetup({ showElementBoxes: !pageSetup.showElementBoxes, boxesChosen: true })}
                className={`rounded-md px-2.5 py-1.5 ${pageSetup.showElementBoxes ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                Căsuțe {pageSetup.showElementBoxes ? "pornite" : "oprite"}
              </button>
              <span className="ml-auto flex items-center gap-1" aria-label="Navigare între pagini">
                <button type="button" aria-label="Pagina anterioară" disabled={currentPage <= 1}
                  onClick={() => goToPage(currentPage - 1)}
                  className="rounded-md border border-[var(--border)] px-2 py-1.5 disabled:opacity-40">
                  <ChevronLeft size={14} />
                </button>
                <span className="px-1 font-medium" role="status">
                  Pagina {Math.min(currentPage, pages.length)} din {pages.length}
                </span>
                <button type="button" aria-label="Pagina următoare" disabled={currentPage >= pages.length}
                  onClick={() => goToPage(currentPage + 1)}
                  className="rounded-md border border-[var(--border)] px-2 py-1.5 disabled:opacity-40">
                  <ChevronRight size={14} />
                </button>
                <button type="button" aria-label="Scroll sus în partitură" onClick={() => scrollScoreBy(-1)}
                  className="ml-2 flex items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1.5">
                  <ChevronUp size={14} /> Sus
                </button>
                <button type="button" aria-label="Scroll jos în partitură" onClick={() => scrollScoreBy(1)}
                  className="flex items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1.5">
                  <ChevronDown size={14} /> Jos
                </button>
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <label className="flex min-w-[240px] flex-1 items-center gap-2 font-medium">
                Spațiere între neume
                <input type="range" min={NEUME_GAP_MIN_MM} max={NEUME_GAP_MAX_MM} step={0.1}
                  aria-label="Spațierea laterală dintre neume, în milimetri, poate fi sub 0"
                  value={pageSetup.neumeGapMm}
                  onChange={(e) => updatePageSetup({
                    neumeGapMm: Number(e.target.value), gapChosen: true,
                  })}
                  className="min-w-[120px] flex-1" />
                <span role="status" className="min-w-[52px] font-semibold">
                  {formatGapMm(pageSetup.neumeGapMm)} mm
                </span>
              </label>
              {pageSetup.neumeGapMm !== NEUME_GAP_STANDARD_MM && (
                <button type="button" onClick={() => updatePageSetup({
                  neumeGapMm: NEUME_GAP_STANDARD_MM, gapChosen: false,
                })}
                  className="rounded-md border border-[var(--gold)] px-2.5 py-1.5 font-medium">
                  Revino la standard: {formatGapMm(NEUME_GAP_STANDARD_MM)} mm
                </button>
              )}
              <span className="text-[var(--dim)]">
                standard {formatGapMm(NEUME_GAP_STANDARD_MM)} mm (sub 0,
                strâns ca în Neanes), uniform în toată partitura
              </span>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer font-semibold">Mai multe: margini, mărimi, antet și subsol</summary>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                {([
                  ["marginTop", "Margine sus (mm)"],
                  ["marginBottom", "Margine jos (mm)"],
                  ["marginLeft", "Margine stânga (mm)"],
                  ["marginRight", "Margine dreapta (mm)"],
                ] as Array<[keyof PageSetup, string]>).map(([key, label]) => (
                  <label key={key} className="flex flex-col gap-0.5">{label}
                    <input type="number" min={5} max={60} step={1} aria-label={label}
                      value={Number(pageSetup[key])}
                      onChange={(e) => updatePageSetup({ [key]: Number(e.target.value) } as Partial<PageSetup>)}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
                  </label>
                ))}
                <label className="flex flex-col gap-0.5">
                  Mărime neume ({Math.round(pageSetup.neumeSize * 10) / 10} pt)
                  <span className="flex gap-1" role="group" aria-label="Mărimea neumelor: Foarte mic, Mic, Mediu sau Mare">
                    {NEUME_SIZE_PRESETS.map((preset) => (
                      <button key={preset.id} type="button"
                        aria-pressed={pageSetup.neumeSize === preset.size}
                        onClick={() => updatePageSetup({
                          neumeSize: preset.size, neumeSizeChosen: true,
                        })}
                        className={`flex-1 rounded-md px-2 py-1.5 ${pageSetup.neumeSize === preset.size ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                        {preset.label}
                      </button>
                    ))}
                  </span>
                  <input type="range" min={NEUME_SIZE_MIN} max={NEUME_SIZE_MAX} step={1} aria-label="Mărimea neumelor"
                    value={pageSetup.neumeSize}
                    onChange={(e) => updatePageSetup({
                      neumeSize: Number(e.target.value), neumeSizeChosen: true,
                    })} />
                </label>
                <label className="flex flex-col gap-0.5">
                  Mărime text ({Math.round(pageSetup.lyricsSize * 10) / 10} pt)
                  <input type="range" min={8} max={24} step={1} aria-label="Mărimea textului de sub neume"
                    value={pageSetup.lyricsSize}
                    onChange={(e) => updatePageSetup({ lyricsSize: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-0.5">
                  Înălțime rând ({Math.round(pageSetup.lineHeight * 10) / 10} mm)
                  <input type="range" min={8} max={30} step={1} aria-label="Înălțimea rândului de partitură"
                    value={pageSetup.lineHeight}
                    onChange={(e) => updatePageSetup({ lineHeight: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-0.5">
                  Spațiu între coloane ({pageSetup.columnGap} mm)
                  <input type="range" min={2} max={30} step={1} aria-label="Spațiul dintre coloane"
                    value={pageSetup.columnGap}
                    onChange={(e) => updatePageSetup({ columnGap: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-0.5 sm:col-span-2">Antet (fiecare pagină)
                  <input type="text" maxLength={160} aria-label="Textul antetului de pagină"
                    value={pageSetup.headerText} placeholder="ex. Ergasterionul Theoskepasti"
                    onChange={(e) => updatePageSetup({ headerText: e.target.value })}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
                </label>
                <label className="flex flex-col gap-0.5 sm:col-span-2">Subsol (fiecare pagină)
                  <input type="text" maxLength={160} aria-label="Textul subsolului de pagină"
                    value={pageSetup.footerText} placeholder="ex. diortosire Ștefan Psaltul"
                    onChange={(e) => updatePageSetup({ footerText: e.target.value })}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
                </label>
              </div>
              <p className="mt-2 leading-snug text-[var(--dim)]">Spațierea laterală standard e −0,75 mm (sub 0, strânsă ca în Neanes) de la o neumă la alta, pe ecran, la tipărire și în fișierul Neanes (.byzx). O schimbi din cursorul „Spațiere între neume” de mai sus; se salvează în document.</p>
            </details>
          </div>

          <h3 className="mt-4 font-semibold">Glas</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2">Glasul partiturii
              <select aria-label="Glasul partiturii" value={modeVariant.id}
                onChange={(e) => {
                  const variant = MODE_VARIANTS.find((v) => v.id === e.target.value);
                  if (variant) applyModeVariant(variant);
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                {MODE_VARIANTS.map((variant) => (
                  <option key={variant.id} value={variant.id}>{variant.label}</option>
                ))}
              </select>
            </label>
            <span className="text-xs text-[var(--dim)]">
              Ison {modeVariant.ison} · cadență finală {modeVariant.cadences.final}
            </span>
            <button type="button"
              onClick={() => { setRightTab("scara"); setShowTools(true); setShowSettings(false); }}
              className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs">
              Vezi scara glasului
            </button>
          </div>
          <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
            Alegerea glasului pune martiria inițială și isonul pe prima neumă.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2">Autor
              <input id="settings-author" {...FIELDS.saveDocument.author} value={author}
                placeholder="Autor" aria-label="Autorul partiturii"
                onChange={(e) => { setAuthor(e.target.value); setDirty(true); }}
                className="w-44 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
            </label>
            <label className="flex items-center gap-2">Glas (text pe pagină)
              <input id="settings-mode" {...FIELDS.saveDocument.mode} value={mode}
                placeholder="glas" aria-label="Glasul scris pe pagină"
                onChange={(e) => { setMode(e.target.value); setDirty(true); }}
                className="w-32 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
            </label>
          </div>
          <h3 className="mt-4 font-semibold">Modelul AI</h3>
          <div className="mt-1 rounded-lg border border-[var(--rubric)] bg-[var(--surface-2)] px-3 py-2 text-sm">
            <p className="flex items-center gap-1.5 font-semibold">
              {modelProfile === "student"
                ? <GraduationCap size={16} className="shrink-0 text-[var(--rubric)]" />
                : <ShieldCheck size={16} className="shrink-0 text-[var(--rubric)]" />}
              Profilul modelului: {modelProfileLabel(modelProfile)} — fidel Theoreticon Mega
            </p>
            <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
              {modelProfile === "student"
                ? "Studentul învață de la tine: nu aplică singur nicio corecție, "
                  + "verifică și explică pedagogic ce ar schimba și de ce, întreabă "
                  + "și așteaptă confirmarea ta; corecțiile tale intră în istoric "
                  + "ca lecții pentru evoluția automată."
                : "Administratorul corectează partitura și textul și verifică "
                  + "martiriile strict, cu raport și citare în chat și Undo; "
                  + "nesigurul îl propune, martiriile le corectează doar cu "
                  + "confirmarea ta."}{" "}
              Profilul (Administrator / Student), permisiunile și evoluția
              automată se setează din secțiunea de setări a chatului —
              rotița din antetul chatului. Butoanele de lucru stau în chat:
              „Corectează partitura”, „Corectează textul”, „Verifică
              martiriile”. Același profil îl are și modelul local din copia
              pentru Windows (motor propriu, fără instalare separată).
            </p>
            <button type="button"
              onClick={() => {
                setShowChatSettings(true);
                setShowSettings(false);
              }}
              className="mt-2 flex items-center gap-1 rounded-lg border border-[var(--rubric)] px-2.5 py-1.5 text-xs font-medium">
              <Settings size={14} /> Deschide setările chatului (profil + evoluție)
            </button>
          </div>
          <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
              <p className="font-semibold">
                <span aria-hidden className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-green-600 align-middle" />
                Aici, în web: Muse — conectat
              </p>
              <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
                Lucrează cu corpusul tău ({state.corpus.length} partituri-model),
                cu Theoreticon Mega ({state.theoryRules.toLocaleString("ro-RO")} reguli)
                și cu corecțiile tale, ca administrator al partiturii:
                corectează partitura și textul, verifică martiriile strict
                după Theoreticon, raportează fiecare corecție cu citare și
                o anulează cu Undo.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--gold)] bg-[var(--surface-2)] px-3 py-2">
              <p className="font-semibold">Pe calculatorul tău: model local Qwen3-VL, motor propriu</p>
              <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
                În copia pentru Windows, Kratima își aduce singură motorul AI
                (llama.cpp) și îl pornește în fundal — nu instalezi nimic
                separat. La prima pornire își alege singur mărimea modelului
                după calculator: varianta mare (8B) dacă placa video și memoria
                ajung, altfel varianta mică (4B); motorul și modelul se
                descarcă automat o singură dată, împreună. După aceea
                funcționează offline. Starea lui
                (conectat / se încarcă / neconectat) se vede în chatul copiei
                locale.
              </p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs leading-snug">
                <li>Descarcă workspace-ul cu pipeline local.</li>
                <li>Dezarhivează-l și dă dublu-click pe DESCHIDE-KRATIMA.bat.</li>
                <li>Prima dată așteaptă descărcarea motorului și a modelului (bară de progres); apoi e offline.</li>
                <li>Actualizările intră prin pipeline: documente-noi/ →
                  ACTUALIZEAZA-KRATIMA.bat → verificare în editor →
                  invatare/ + evaluare pe test/ → raport în rapoarte/.
                  Versiunea, istoricul și revenirea: tabul „Actualizări”
                  din editorul local.</li>
              </ol>
              <button type="button"
                onClick={() => {
                  setShowWorkspace(true);
                  setShowSettings(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="mt-2 flex items-center gap-1 rounded-lg border border-[var(--gold)] px-2.5 py-1.5 text-xs font-medium">
                <FolderDown size={14} /> Descarcă workspace-ul cu pipeline local (Windows)
              </button>
            </div>
          </div>
          <h3 className="mt-4 font-semibold">Avansat</h3>
          <div className="mt-1 flex flex-wrap gap-2 text-xs">
            <button type="button" onClick={undo} aria-label="Anulează ultima editare (Ctrl+Z)"
              className="rounded-lg border border-[var(--border)] px-2.5 py-1.5">↩ Anulează (Undo)</button>
            <button type="button" onClick={redo} aria-label="Refă editarea (Ctrl+Shift+Z)"
              className="rounded-lg border border-[var(--border)] px-2.5 py-1.5">↪ Refă (Redo)</button>
            <button type="button" onClick={playSelection}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              {playing ? <Square size={14} /> : <Play size={14} />}
              {playing ? "Oprește" : selectedNotes.length > 0 ? "Ascultă selecția" : "Ascultă partitura"}
            </button>
            <button type="button" onClick={() => save.mutate()} disabled={save.isPending}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              <Save size={14} /> Salvează acum
            </button>
            <button type="button" onClick={() => importInputRef.current?.click()}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              <FileUp size={14} /> Deschide fișier Neanes (.byzx/.byztex)
            </button>
            <button type="button"
              onClick={() => downloadText(`${title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60) || "partitura"}.byzx`, elementsToByzx(title, author, elements, pageSetup))}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              <Download size={14} /> Salvează ca fișier Neanes (.byzx)
            </button>
            <button type="button" onClick={() => setShowWorkspace((v) => !v)} aria-expanded={showWorkspace}
              className="flex items-center gap-1 rounded-lg border border-[var(--gold)] px-2.5 py-1.5 font-medium">
              <FolderDown size={14} /> Pipeline local (Windows)
            </button>
            <button type="button" onClick={() => duplicateDocument.mutate()}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              <Copy size={14} /> Fă o copie a partiturii
            </button>
            <button type="button"
              onClick={() => { setStatus(status === "verified" ? "draft" : "verified"); setDirty(true); }}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              <Check size={14} /> {status === "verified" ? "Marchează ca versiune de lucru" : "Marchează verificată de psalt"}
            </button>
            {doc.sourceImageUrl && (
              <button type="button" onClick={() => setShowOriginal((v) => !v)} aria-pressed={showOriginal}
                className="rounded-lg border border-[var(--border)] px-2.5 py-1.5">
                {showOriginal ? "Ascunde originalul" : "Compară cu originalul"}
              </button>
            )}
            <button type="button" onClick={() => verifyMartyriae()}
              className="rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              Verifică martiriile
            </button>
            <button type="button"
              onClick={() => { placeCorpus(); }}
              title="Compară fiecare căsuță cu regulile extrase din partiturile-model și imaginile tale, cu regulile din Theoreticon Mega și cu corecțiile tale confirmate, apoi reașază toată partitura"
              className="flex items-center gap-1 rounded-lg border border-[var(--gold)] px-2.5 py-1.5 font-medium">
              <Brain size={14} /> Așază conform corpusului
            </button>
            <button type="button" onClick={() => moveSelection(-1)} disabled={!selection}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 disabled:opacity-40">
              <ArrowLeft size={14} /> Mută selecția la stânga
            </button>
            <button type="button" onClick={() => moveSelection(1)} disabled={!selection}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 disabled:opacity-40">
              Mută selecția la dreapta <ArrowRight size={14} />
            </button>
            <button type="button" onClick={openPresetDialogForSelected} disabled={!single}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 disabled:opacity-40">
              <Brain size={14} /> Prestabilită cu opțiuni fine…
            </button>
            {confirmDelete ? (
              <>
                <span className="flex items-center px-1 py-1.5 font-medium text-[var(--accent)]">
                  Ștergi definitiv partitura?
                </span>
                <button type="button" onClick={() => deleteDocument.mutate()}
                  className="rounded-lg bg-[var(--accent)] px-2.5 py-1.5 font-medium text-[var(--on-accent)]">
                  Da, șterge
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-[var(--border)] px-2.5 py-1.5">
                  Anulează
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[var(--accent)]">
                <Trash2 size={14} /> Șterge partitura
              </button>
            )}
          </div>
          <p className="mt-2 text-xs leading-snug text-[var(--dim)]">
            „Prestabilită cu opțiuni fine” e doar pentru cazuri speciale. În mod normal,
            butonul „Aplică la toată partitura” de jos face totul dintr-o apăsare.
            {uncertainCount > 0 ? ` Atenție: ${uncertainCount} semne sunt marcate nesigure (galben).` : ""}
          </p>
        </section>
      )}

      {showTools && (
        <aside className="no-print mt-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <nav className="flex flex-wrap border-b border-[var(--border)] font-ui text-xs" aria-label="Instrumente">
              {([
                ["scara", "Scară", ListMusic],
                ["figurine", "Figurine", Images],
                ["proprietati", "Semnul selectat", Music],
                ["glosar", "Glosar", BookOpen],
                ["corpus", "Corpus", Library],
                ["teorie", "Teorie", Scale],
                ["invatare", "Învățare", GraduationCap],
              ] as const).map(([tab, label, Icon]) => (
                <button key={tab} type="button" onClick={() => {
                    if (tab === "invatare") flushLearningEvents();
                    setRightTab(tab);
                  }} aria-pressed={rightTab === tab}
                  className={`flex items-center justify-center gap-1 px-2.5 py-2.5 ${rightTab === tab ? "bg-[var(--surface-2)] font-semibold text-[var(--accent)]" : "text-[var(--dim)]"}`}>
                  <Icon size={15} /> {label}
                </button>
              ))}
            </nav>
            <div className="max-h-[70vh] overflow-y-auto p-3">
              {rightTab === "scara" && (
                <ScalePanel
                  variant={modeVariant}
                  onApplyVariant={applyModeVariant}
                  onOpenFigurine={(id) => { setFigurineId(id); setRightTab("figurine"); }}
                />
              )}
              {rightTab === "figurine" && (
                <FigurinesPanel
                  selectedId={figurineId}
                  onSelect={setFigurineId}
                  variant={modeVariant}
                  docId={doc.id}
                  docTitle={`${title} (${mode})`}
                  onNotice={setNotice}
                />
              )}
              {rightTab === "proprietati" && (
                <PropertiesPanel
                  elements={elements}
                  selection={selection}
                  computedNoteName={computedNoteName}
                  onPatch={(index, patch) => {
                    let applied: PlacementPreset[] = [];
                    updateElements(elements.map((el, i) => {
                      if (i !== index) return el;
                      const merged = { ...el, ...patch };
                      if (!patch.q) return merged;
                      const enriched = withConfirmedPresets(
                        normalizeNoteModifiers(merged));
                      applied = enriched.applied;
                      return enriched.element;
                    }), { suppressOffsetLearning: true });
                    noticePresetsApplied(applied);
                  }}
                  onSelect={(index) => setSelection({ start: index, end: index })}
                  onToggleRest={toggleRestNeume}
                />
              )}
              {rightTab === "glosar" && <GlossaryPanel state={state} />}
              {rightTab === "corpus" && <CorpusPanel state={state} onNotice={setNotice} />}
              {rightTab === "teorie" && (
                <TheoryPanel
                  elements={elements}
                  onSelect={(index) => setSelection({ start: index, end: index })}
                  onNotice={setNotice}
                />
              )}
              {rightTab === "invatare" && (
                <LearningPanel
                  state={state}
                  martyriaReport={martyriaReport}
                  onVerify={() => verifyMartyriae()}
                  currentDocumentId={doc.id}
                  onShowElement={(index) => setSelection({ start: index, end: index })}
                  onOpenPresetDialog={(request) => applyToWholeScore(request)}
                />
              )}
            </div>
          </div>
        </aside>
      )}

      <div className="editor-grid mt-2 flex flex-col gap-2 lg:grid lg:grid-cols-[272px_minmax(0,1fr)_400px] lg:items-start xl:grid-cols-[288px_minmax(0,1fr)_440px]">
        {writingDock}
        {/* Pagina partiturii */}
        <main className="min-w-0" aria-label="Partitura">
          {showOriginal && doc.sourceImageUrl && (
            <figure className="no-print mb-2 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">
              <img src={doc.sourceImageUrl} alt="Pagina originală a partiturii, pentru comparație cu transcrierea"
                className="mx-auto max-h-[520px] w-auto rounded" />
              <figcaption className="pt-1 text-center font-ui text-xs text-[var(--dim)]">Originalul din care s-a transcris</figcaption>
            </figure>
          )}

          {issuesActive && (
            <div aria-label="Fereastra de sugestii galbene"
              className="suggestion-yellow no-print mb-2 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 font-ui text-sm">
              <Flag size={16} fill="currentColor" className="shrink-0" />
              {currentIssue ? (
                <>
                  <span className="min-w-0 flex-1" role="status">
                    <strong>Sugestia {Math.min(issueCursor, correctionSuggestions.length - 1) + 1} din {correctionSuggestions.length}</strong>
                    {" — "}{currentIssue.label} ({currentIssue.severity}):{" "}
                    {currentIssue.messages[0]}
                  </span>
                  <button type="button" onClick={() => goToIssue(issueCursor - 1)}
                    aria-label="Sugestia anterioară"
                    className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium">
                    <ChevronLeft size={14} /> Anterioara
                  </button>
                  <button type="button" onClick={() => goToIssue(issueCursor + 1)}
                    aria-label="Sugestia următoare"
                    className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium">
                    Următoarea <ChevronRight size={14} />
                  </button>
                  <button type="button"
                    onClick={() => pushChatNotice(correctIssues())}
                    title={modelProfile === "student"
                      ? "Student: îți arăt corecția propusă și te întreb, fără să aplic nimic"
                      : "Administrator: aplic corecția cu raport în chat și Undo; martiriile doar cu confirmarea aceasta"}
                    className="rounded-lg bg-[#facc15] px-2.5 py-1.5 text-xs font-semibold text-[#422006]">
                    {modelProfile === "student"
                      ? "Arată-mi sugestia" : "Aplică sugestiile sigure"}
                  </button>
                </>
              ) : (
                <span className="min-w-0 flex-1" role="status">
                  <strong>Nicio sugestie rămasă</strong> — combinațiile, martiriile,
                  silabele și așezarea sunt conforme.
                </span>
              )}
              <button type="button" aria-label="Închide fereastra de sugestii"
                onClick={() => setIssuesActive(false)}
                className="shrink-0 rounded-lg border border-[var(--border)] px-2 py-1.5 text-xs">
                <X size={14} />
              </button>
            </div>
          )}

          {video && video.steps[video.cursor] && (
            <div aria-label="Analiză video: corectura pas cu pas în partitură"
              className="no-print mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--gold)] bg-[var(--gold-soft)] px-3 py-2 font-ui text-sm">
              <button type="button"
                onClick={() => setVideo((prev) => {
                  if (!prev) return prev;
                  if (!prev.playing && prev.cursor >= prev.steps.length - 1
                    && prev.phase === "after") {
                    const first = prev.steps[0];
                    if (first) {
                      setSelection({
                        start: first.rangeStart ?? first.index,
                        end: first.rangeEnd ?? first.index,
                      });
                      scrollToElement(first.index);
                    }
                    return { ...prev, cursor: 0, phase: "before", playing: true };
                  }
                  return { ...prev, playing: !prev.playing };
                })}
                aria-label={video.playing ? "Pauză analiza video" : "Redă analiza video"}
                className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--on-accent)]">
                {video.playing ? <Square size={14} /> : <Play size={14} />}
                {video.playing ? "Pauză" : "Play"}
              </button>
              <span className="min-w-0 flex-1" role="status">
                <strong>Analiză video {video.cursor + 1}/{video.steps.length}</strong>
                {" — "}{video.steps[video.cursor]?.label}:{" "}
                {video.phase === "before"
                  ? <>înainte: <strong>{video.steps[video.cursor]?.beforeLabel}</strong></>
                  : <>după: <strong>{video.steps[video.cursor]?.afterLabel}</strong></>}
              </span>
              <span className="flex items-center gap-2 text-xs">
                <span className="h-2 w-24 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
                  <span className="block h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${Math.round(((video.cursor + (video.phase === "after" ? 1 : 0.5)) / video.steps.length) * 100)}%` }} />
                </span>
                {Math.round(((video.cursor + (video.phase === "after" ? 1 : 0.5)) / video.steps.length) * 100)}%
              </span>
              <button type="button" aria-label="Închide analiza video"
                onClick={() => setVideo(null)}
                className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs">
                <X size={14} />
              </button>
            </div>
          )}

          <div ref={scoreScrollRef} className="score-scroll" aria-label="Partitura, cu scroll sus/jos"
            onScroll={(e) => {
              const container = e.currentTarget;
              let nearest = 1;
              let best = Number.POSITIVE_INFINITY;
              pageRefs.current.forEach((pageEl, i) => {
                if (!pageEl) return;
                const distance = Math.abs(pageEl.offsetTop - container.scrollTop);
                if (distance < best) { best = distance; nearest = i + 1; }
              });
              setCurrentPage((prev) => (prev === nearest ? prev : nearest));
            }}>
            <div className="flex flex-col items-center gap-5 pb-2">
              {pages.map((pageLines, pageIndex) => {
                const perColumn = Math.max(1, Math.ceil(pageLines.length / pageSetup.columns));
                const columns: typeof pageLines[] = [];
                for (let c = 0; c < pageSetup.columns; c += 1) {
                  columns.push(pageLines.slice(c * perColumn, (c + 1) * perColumn));
                }
                return (
                  <article key={pageIndex}
                    ref={(el) => { pageRefs.current[pageIndex] = el; }}
                    className="score-page w-full max-w-[880px] rounded-md"
                    aria-label={`Pagina ${pageIndex + 1} din ${pages.length} a partiturii`}
                    style={{
                      // Pagina se scalează după lățimea reală randată
                      // (cqw = 1% din lățimea zonei de partitură):
                      // mărimile din setări sunt cele de la o pagină de
                      // ~760px (desktop); pe telefon scad proporțional,
                      // ca semnele să rămână în pagină, în aceleași
                      // proporții. Înălțimea e minim cea a formatului,
                      // dar pagina crește cu conținutul — niciodată nu
                      // varsă neumele peste interfața de sub ea.
                      minHeight: `min(${Math.round(880 * pageDims.height / pageDims.width)}px, ${(100 * pageDims.height / pageDims.width).toFixed(2)}cqw)`,
                      paddingTop: `${(pageSetup.marginTop / pageDims.width) * 100}%`,
                      paddingBottom: `${(pageSetup.marginBottom / pageDims.width) * 100}%`,
                      paddingLeft: `${(pageSetup.marginLeft / pageDims.width) * 100}%`,
                      paddingRight: `${(pageSetup.marginRight / pageDims.width) * 100}%`,
                      // Pragul de jos e mic (9px), ca „Foarte mic” (14 pt) și cursorul
                // până la 12 pt să se vadă cu adevărat mai mici pe pagină.
                "--neume-size": `max(9px, min(${Math.round(pageSetup.neumeSize * 1.15)}px, ${(pageSetup.neumeSize * 1.15 / 7.6).toFixed(3)}cqw))`,
                      "--lyrics-size": `max(8px, min(${Math.round(pageSetup.lyricsSize * 1.35)}px, ${(pageSetup.lyricsSize * 1.35 / 7.6).toFixed(3)}cqw))`,
                    } as CSSProperties}>
                    {!pageSetup.cleanSheet && pageSetup.headerText && (
                      <p className="mb-2 text-center font-ui text-[11px] uppercase tracking-wide text-neutral-500">
                        {pageSetup.headerText}
                      </p>
                    )}
                    {pageIndex === 0 && (
                      <div className="mb-0.5 text-center lg:mb-1">
                        <label className="sr-only" htmlFor="doc-title">Titlul partiturii</label>
                        <input id="doc-title" {...FIELDS.saveDocument.title} value={title}
                          onChange={(e) => { setTitle(e.target.value); setDirty(true); }}
                          style={{ fontSize: "max(12px, min(26px, 3.42cqw))" }}
                          className="font-greek h-7 min-h-0 w-full bg-transparent text-center font-bold uppercase tracking-normal outline-none focus:bg-[rgba(169,126,18,0.08)] sm:tracking-wide lg:h-auto" />
                        {!pageSetup.cleanSheet && (
                        <div className={`mt-0.5 flex-nowrap items-center justify-center gap-x-2 lg:mt-1 lg:flex lg:flex-wrap lg:gap-x-3 lg:gap-y-1 ${author.trim() || mode.trim() ? "flex" : "hidden"}`}>
                          <label className="sr-only" htmlFor="doc-author">Autor</label>
                          <input id="doc-author" {...FIELDS.saveDocument.author} value={author} placeholder="Autor"
                            onChange={(e) => { setAuthor(e.target.value); setDirty(true); }}
                            style={{ fontSize: "max(11px, min(16px, 2.11cqw))" }}
                            className="font-greek h-6 min-h-0 min-w-0 flex-1 bg-transparent text-center italic outline-none focus:bg-[rgba(169,126,18,0.08)] lg:h-auto lg:w-56 lg:max-w-[60%] lg:flex-none" />
                          <label className="sr-only" htmlFor="doc-mode">Glas</label>
                          <input id="doc-mode" {...FIELDS.saveDocument.mode} value={mode} placeholder="glas"
                            onChange={(e) => { setMode(e.target.value); setDirty(true); }}
                            style={{ fontSize: "max(10px, min(14px, 1.84cqw))" }}
                            className="h-6 min-h-0 min-w-0 flex-1 bg-transparent text-center font-ui text-[var(--rubric)] outline-none focus:bg-[rgba(169,126,18,0.08)] lg:h-auto lg:w-56 lg:max-w-[48%] lg:flex-none" />
                        </div>
                        )}
                      </div>
                    )}
                    <div className="flex items-start" style={{ gap: `${pageSetup.columnGap * 3}px` }}>
                      {columns.map((columnLines, columnIndex) => (
                        <div key={columnIndex} className="min-w-0 flex-1"
                          aria-label={pageSetup.columns > 1 ? `Coloana ${columnIndex + 1}` : undefined}>
                          {columnLines.map((line, lineIndex) => {
                            // Justify pe curgerea continuă, fără
                            // împrăștiere: spațiul dintre căsuțe e
                            // distanța standard (−0,75 mm), crescută
                            // egal pe rândurile pline spre marginea
                            // dreaptă, dar cu plafon de +1,4 mm pe
                            // spațiu; rândul intrat cu shrink își
                            // strânge spațiile egal. Ultimul rând al
                            // paragrafului rămâne natural. Distanța
                            // se randează în em de neumă (aceeași
                            // proporție pe telefon, desktop, tipărire
                            // și în paginație — nu procent din coloană
                            // și fără corecții fixe în px pe telefon),
                            // ca margine a căsuței (--neume-gap),
                            // fiindcă gap-ul CSS nu acceptă valori
                            // negative. Silabele rămân centrate.
                            const justifyLine = pageSetup.justify
                              && !line.header
                              && !line.paragraphEnd
                              && line.cells.length >= 4;
                            const { lineEm, emMm } = lineWidthEm(pageSetup);
                            const cellsEm = line.cells.reduce(
                              (sum, cell) => sum
                                + elementWidthEm(cell.el),
                              0);
                            const gaps = Math.max(1, line.cells.length - 1);
                            const naturalGapMm = pageSetup.neumeGapMm;
                            const stretchMm = justifyLine
                              ? ((lineEm - cellsEm) * emMm) / gaps
                                - naturalGapMm
                              : 0;
                            const effectiveGapMm = justifyLine
                              ? naturalGapMm
                                + Math.max(-0.3, Math.min(1.4, stretchMm))
                              : naturalGapMm;
                            return (
                              <div key={lineIndex}
                                className="score-line flex flex-nowrap items-end py-1"
                                style={{
                                  justifyContent: "flex-start",
                                  ["--neume-gap" as string]:
                                    `calc(var(--neume-size, 34px) * ${(effectiveGapMm / emMm).toFixed(4)})`,
                                  // Înălțimea rândului din setările fișierului,
                                  // scalată după lățimea paginii randate
                                  // (760 px = pagina de referință).
                                  minHeight: `min(${Math.round(pageSetup.lineHeight * 760 / pageDims.width)}px, ${(pageSetup.lineHeight * 100 / pageDims.width).toFixed(3)}cqw)`,
                                }}>
                                {line.cells.map(({ el, index }) => (
                                  <ScoreCell
                                    key={el.id}
                                    index={index}
                                    el={el}
                                    showBoxes={pageSetup.showElementBoxes}
                                    selected={selectedIndices.includes(index)}
                                    martyriaBad={issuesActive && martyriaBadIndices.includes(index)}
                                    flagged={issuesActive && flaggedIndices.has(index)}
                                    issueBad={issuesActive && issueIndices.has(index)}
                                    showSuggestions={issuesActive}
                                    proposedSyllable={proposal?.syllables[index]}
                                    onTap={handleNoteTap}
                                    onHover={handleNoteHover}
                                    onHoverEnd={handleNoteHoverEnd}
                                  />
                                ))}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                    {elements.length === 0 && pageIndex === 0 && (
                      <p className="py-8 text-center font-ui text-sm text-neutral-500">
                        Pagina e goală. Inserează neume din paletă sau transcrie o imagine.
                      </p>
                    )}
                    {!pageSetup.cleanSheet && pageIndex === pages.length - 1 && doc.sourceLabel && (
                      <p className="mt-4 border-t border-neutral-200 pt-2 font-ui text-[11px] leading-snug text-neutral-500">
                        {doc.sourceLabel}
                      </p>
                    )}
                    {pageSetup.cleanSheet ? (
                      pageSetup.showPageNumbers && (
                        <footer className="mt-4 text-center font-ui text-[10px] tracking-wide text-neutral-400"
                          aria-label={`Pagina ${pageIndex + 1}`}>
                          {pageIndex + 1}
                        </footer>
                      )
                    ) : (pageSetup.footerText || pageSetup.showPageNumbers) && (
                      <footer className="mt-3 flex items-center justify-between font-ui text-[11px] text-neutral-500">
                        <span>{pageSetup.footerText}</span>
                        {pageSetup.showPageNumbers && <span>{pageIndex + 1} / {pages.length}</span>}
                      </footer>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          <p aria-label="Bară de stare" className="no-print mt-2 text-center font-ui text-xs text-[var(--dim)]">
            {noteCount} neume · nota la selecție: <strong className="text-[var(--rubric)]">{noteLabelRo(computedNoteName)}</strong>
            {" · "}{modeVariant.label} · pagina {Math.min(currentPage, pages.length)} din {pages.length}
            {selection ? "" : " · atinge o neumă ca s-o selectezi"}
          </p>
        </main>

        {/* Chatul, mereu vizibil: pe desktop coloană înaltă în dreapta,
            pe toată înălțimea ecranului; pe telefon jos, mai înalt și
            extensibil. Știe mereu ce e selectat în partitură. */}
        <aside ref={chatDockRef} aria-label="Chat" className="chat-dock no-print pb-safe lg:pb-0">
          <div className={`flex flex-col rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_-8px_30px_rgba(0,0,0,0.28)] lg:h-full lg:rounded-xl lg:shadow-none ${chatExpanded ? "chat-shell-expanded" : ""}`}>
            <h2 className="flex min-w-0 items-center gap-1.5 border-b border-[var(--border)] px-2 py-0 font-ui text-sm font-semibold lg:gap-2 lg:px-3 lg:py-2">
              <MessageSquare size={16} className="shrink-0 text-[var(--accent)]" /> Chat
              <span className="min-w-0 flex-1 truncate text-xs font-normal text-[var(--dim)]">
                {selectionLabel || `${modeVariant.label} · atinge o neumă din partitură`}
              </span>
              <button type="button"
                onClick={() => setShowChatSettings((v) => !v)}
                aria-expanded={showChatSettings}
                aria-label="Dezvoltator: subagenți, analize, profilul modelului și evoluția automată"
                title="Dezvoltator: subagenți și analize în spate, profil Administrator / Student"
                className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${showChatSettings ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                <Settings size={14} />
                <span>Dezvoltator</span>
              </button>
              <button type="button" onClick={() => setChatExpanded((v) => !v)}
                aria-expanded={chatExpanded}
                aria-label={chatExpanded ? "Micșorează chatul" : "Mărește chatul"}
                className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1 text-xs font-medium lg:hidden">
                {chatExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                {chatExpanded ? "Micșorează" : "Mărește"}
              </button>
            </h2>
            <div className="flex min-h-0 flex-1 flex-col p-1 lg:p-3">
              <ChatPanel
                docId={doc.id}
                docTitle={`${title} (${mode})`}
                initialChat={docData.chat}
                selectionLabel={selectionLabel}
                selectionDetail={selectionDetail}
                selectionLyrics={selectionLyrics}
                selectedNotes={selectedNotes}
                mode={mode}
                modeLabel={modeVariant.label}
                computedNoteName={computedNoteName}
                expanded={chatExpanded}
                onExpand={() => setChatExpanded(true)}
                canNudge={!!single}
                onNudge={(delta) => adjustOffset(delta)}
                onApplyWholeScore={applySelectedToWholeScore}
                onPlaceCorpus={placeCorpus}
                corpusCount={state.corpus.length}
                theoryRules={state.theoryRules}
                confirmedPresets={state.placementPresets.filter(
                  (preset) => preset.status === "confirmat" || preset.status === "corectat").length}
                onOpenLocalModel={() => {
                  setShowWorkspace(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onVerifyMartyriae={() => verifyMartyriae(true)}
                adminPerms={adminPerms}
                onAdminPermsChange={updateAdminPerms}
                modelProfile={modelProfile}
                onModelProfileChange={updateModelProfile}
                showChatSettings={showChatSettings}
                onCloseChatSettings={() => setShowChatSettings(false)}
                learningEventsCount={state.learningEventsCount}
                pendingStudentLabel={pendingStudent?.label ?? ""}
                onApplyStudentProposal={applyStudentProposal}
                onOpenFigurine={() => { setRightTab("figurine"); setShowTools(true); }}
                onSetJustify={() => setJustifyFromChat()}
                onFormatScore={formatScore}
                onExportPdf={exportPdf}
                onTrainNow={trainNow}
                onLocalModelStatus={localModelStatus}
                onProposeCode={proposeCode} onPatchLibrary={patchLibraryStatus}
                onAdminAgentStatus={adminAgentStatus}
                onCorrectScore={correctScoreAsAdmin}
                onCorrectText={correctTextAsAdmin}
                martyriaProposalCount={martyriaProposals.length}
                onApplyMartyriae={applyMartyriaCorrections}
                analysisSuggestions={analysisSuggestions}
                onRunAnalysis={runAnalysisById}
                onOpenIssues={openIssues}
                chatNotice={chatNotice}
                correctionSuggestions={correctionSuggestions}
                suggestionsOpen={issuesActive}
                onToggleSuggestions={() => {
                  if (issuesActive) setIssuesActive(false);
                  else openIssues();
                }}
                selectedIndex={selection?.start ?? null}
                onCorrectAll={correctIssues}
                onOpenChatSettings={() => setShowChatSettings(true)}
                onApplySuggestion={applySuggestion}
                onSelectSuggestion={(issue) => {
                  // Fără bara de greșeli deasupra partiturii: lista din
                  // chat e singurul loc, atenția nu se împarte.
                  setSelection({
                    start: issue.rangeStart ?? issue.index,
                    end: issue.rangeEnd ?? issue.index,
                  });
                  scrollToElement(issue.index);
                }}
                onStartVideo={startVideo}
                canUndo={canUndo}
                onUndo={() => undo() ?? "Nu am nimic de anulat."}
                onProposal={(p) => setProposal(p)}
                onNotice={setNotice}
                onDiezChat={diezChat}
                signBoardPanel={(
                  <DiezPanel
                    elements={elements}
                    pageSetup={pageSetup}
                    presets={state.placementPresets}
                    documentId={doc.id}
                    documentTitle={title}
                    modeLabel={modeVariant.label}
                    suggestionsOpen={issuesActive}
                    selection={selection}
                    onApplyComposition={applyBoardComposition}
                    onApplyToSelection={applyBoardToSelection}
                    onApplyDiezFixes={applyDiezFixesConfirmed}
                    onSelectElement={(index) => {
                      setSelection({ start: index, end: index });
                      scrollToElement(index);
                    }}
                    onSelectRange={(start, end) =>
                      setSelection({ start, end })}
                    onNotice={setNotice}
                    onOpenBoard={() => setShowBoard(true)}
                  />
                )}
              />
            </div>
          </div>
        </aside>
      </div>
      {/* Panourile sunt andocate în grilă (ca în VS Code), nu ferestre peste partitură: niciun spațiu de compensare. */}

      {showTaskSidebar && (
        <TaskSidebar
          documentContext={`Document deschis: „${title}” (${modeVariant.label})${selectionLabel ? `; selecție: ${selectionLabel}` : ""}`}
          onClose={() => setShowTaskSidebar(false)}
          onNotice={setNotice}
        />
      )}

      {showBoard && (
        <SignBoard
          elements={elements}
          pageSetup={pageSetup}
          presets={state.placementPresets}
          documentId={doc.id}
          documentTitle={title}
          modeLabel={modeVariant.label}
          modeVariantId={modeVariant.id}
          suggestionsOpen={issuesActive}
          selection={selection}
          onApplyComposition={applyBoardComposition}
          onApplyToSelection={applyBoardToSelection}
          onApplyDiezFixes={applyDiezFixesConfirmed}
          onSelectElement={(index) => {
            setSelection({ start: index, end: index });
            scrollToElement(index);
          }}
          onSelectRange={(start, end) => setSelection({ start, end })}
          onNotice={setNotice}
          onClose={() => setShowBoard(false)}
        />
      )}

      {presetDialog && (
        <PresetPropagationDialog
          request={presetDialog}
          documentId={doc.id}
          elementsJson={JSON.stringify(elements)}
          onClose={() => setPresetDialog(null)}
          onApplied={onPresetApplied}
        />
      )}

      {/* Propunerea AI, evidențiată, de confirmat */}
      {proposal && (
        <div className="no-print fixed inset-x-2 bottom-[26rem] z-20 lg:bottom-24 mx-auto max-w-2xl rounded-xl border-2 border-[var(--rubric)] bg-[var(--surface)] p-3 shadow-xl sm:inset-x-4" role="dialog" aria-label="Propunere de diortosire">
          <p className="font-ui text-xs font-semibold uppercase tracking-wide text-[var(--rubric)]">Propunere — verifică în partitură (silabe roșii)</p>
          <p className="mt-1 text-[17px] leading-snug">{proposal.romanianText}</p>
          {proposal.explanation && <p className="mt-1 font-ui text-xs leading-snug text-[var(--dim)]">{proposal.explanation}</p>}
          <div className="mt-2 flex gap-2 font-ui text-sm">
            <button type="button" onClick={applyProposal}
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)]">
              <Check size={16} /> Aplică sub neume
            </button>
            <button type="button" onClick={() => {
                queueLearningEvents([{
                  clientEventId: uid("learn"),
                  kind: "propunere_respinsa",
                  summary: `Propunere AI respinsă: «${proposal.romanianText.slice(0, 200)}»`,
                  detailJson: JSON.stringify({
                    greekText: proposal.greekText,
                    romanianText: proposal.romanianText,
                    explanation: proposal.explanation,
                  }),
                  selectionLabel,
                }]);
                setProposal(null);
              }}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-2">
              <X size={16} /> Respinge
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

// Numărul de măsură deasupra neumei, ca în Neanes: glifa fontului
// pentru 2–8 (avans zero, cerneală 0,65–0,96em), text pentru 9–12
// și pentru valorile brute din fișier. Stă sus-stânga, lângă bară,
// ca să nu acopere gorgonul/fthora de pe componenta purtătoare;
// deplasarea manuală Neanes (em) se respectă.
// Poziția unei părți a grupului pe ancora fontului: originea
// semnului la (xEm, yEm) față de originea bazei, în em de neumă.
// Reglajul fin al lui Stefan (trepte) se adaugă peste ancoră.
function markStyle(
  offset: { xEm: number; yEm: number } | undefined,
  steps?: number,
): CSSProperties {
  return {
    left: `calc(var(--neume-size, 34px) * ${(offset?.xEm ?? 0).toFixed(3)})`,
    top: `calc(var(--neume-size, 34px) * ${(offset?.yEm ?? 0).toFixed(3)})`,
    transform: offsetTransform(steps),
  };
}

// Lățimea explicită a celulei = elementWidthEm, aceeași în
// paginație, justify și randare: rândul nu se mai suprapune sau
// împrăștie din estimări diferite între CSS și socoteală.
function cellWidthStyle(el: ScoreElement): CSSProperties {
  return {
    width: `calc(var(--neume-size, 34px) * ${elementWidthEm(el).toFixed(3)})`,
  };
}

function MeasureNumberMark({ el }: { el: ScoreElement }) {
  if (!el.measureNumber) return null;
  const glyph = measureNumberGlyph(el.measureNumber);
  const dx = el.measureNumberOffsetX ?? 0;
  const dy = el.measureNumberOffsetY ?? 0;
  const transform = dx || dy
    ? `translate(calc(var(--neume-size, 34px) * ${dx}), calc(var(--neume-size, 34px) * ${dy}))`
    : undefined;
  const anchor = signPlacement(el).measure ?? { xEm: 0.17, yEm: -0.1 };
  return (
    <span className="neume-overlay text-black" aria-hidden
      style={{ ...markStyle(anchor), transform }}>
      {glyph ?? (
        <span className="font-ui font-bold"
          style={{
            fontSize: "calc(var(--neume-size, 34px) * 0.42)",
            lineHeight: 1,
            display: "inline-block",
            transform: "translate(-50%, -2.05em)",
          }}>
          {measureNumberText(el.measureNumber)}
        </span>
      )}
    </span>
  );
}

const ScoreCell = memo(function ScoreCell({ index, el, showBoxes, selected, martyriaBad, flagged, issueBad, showSuggestions, proposedSyllable, onTap, onHover, onHoverEnd }: {
  index: number;
  el: ScoreElement;
  showBoxes: boolean;
  selected: boolean;
  // Martirie semnalată de administrator la verificarea strictă:
  // încadrată roșu în partitură până la corectare sau verificare.
  martyriaBad?: boolean;
  // Steguleț roșu: elementul are o greșeală de corectat; selectarea
  // lui deschide opțiunile de corectare în chat.
  flagged?: boolean;
  // Element cu probleme, selectat prin „Greșeli”: încadrat roșu.
  issueBad?: boolean;
  // Flag-urile galbene există doar cu fereastra de sugestii deschisă.
  showSuggestions?: boolean;
  proposedSyllable?: string;
  onTap: (index: number, shiftKey: boolean) => void;
  onHover?: (index: number) => void;
  onHoverEnd?: () => void;
}) {
  const boxed = showBoxes ? " boxed" : "";
  const bad = martyriaBad || issueBad ? " martyria-bad" : "";
  const flagMark = flagged ? (
    <span aria-hidden
      className="suggestion-flag no-print pointer-events-none absolute -right-1 -top-1 z-[1] flex h-4 w-4 items-center justify-center rounded-full shadow">
      <Flag size={10} fill="currentColor" />
    </span>
  ) : null;
  const flagLabel = flagged
    ? ", semnalat cu steguleț galben: sugestie, opțiunile apar în chat la selectare"
    : "";
  if (el.type === "text") {
    return (
      <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)}
        aria-label={`Text ${el.content ?? ""}${flagLabel}`}
        className={`element-box${boxed} relative w-full px-2 py-0.5 text-center lg:py-1 ${selected ? "selected" : ""}`}>
        {flagMark}
        <span className="font-greek font-semibold" style={{ fontSize: "max(11px, min(17px, 2.24cqw))" }}>{el.content}</span>
      </button>
    );
  }
  if (el.type === "modekey") {
    return (
      <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)}
        aria-label={`Martirie inițială ${el.content ?? ""}, nota ${noteLabelRo(el.note)}${martyriaBad ? ", de verificat după Theoreticon" : ""}${flagLabel}`}
        title={martyriaBad ? "Martirie inițială de verificat după Theoreticon — raportul e în chat (Verifică martiriile)" : undefined}
        className={`element-box${boxed} relative w-full px-2 py-0.5 text-center lg:py-1 ${selected ? "selected" : ""} ${bad}`}>
        {flagMark}
        <span className="inline-flex items-center justify-center gap-2">
          <MartyriaGlyph note={el.note ?? "Pa"}
            rootSign={el.rootSign ?? "Alpha"}
            size="var(--neume-size, 34px)" fthora={el.fthora}
            offsets={el.offsets} />
          <span className="font-greek font-bold text-[var(--rubric)]" style={{ fontSize: "max(12px, min(19px, 2.5cqw))" }}>{el.content ?? "Ἦχος — Πα"}</span>
        </span>
      </button>
    );
  }
  if (el.type === "dropcap") {
    return (
      <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)} aria-label={`Inițială ${el.content ?? ""}${flagLabel}`}
        style={cellWidthStyle(el)}
        className={`note-cell narrow${boxed} ${selected ? "selected" : ""}`}>
        {flagMark}
        <span className="font-greek font-bold leading-none text-[var(--rubric)]"
          style={{ fontSize: "calc(var(--neume-size, 34px) * 1.55)" }}>{el.content}</span>
      </button>
    );
  }
  if (el.type === "barline") {
    return (
      <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)}
        aria-label={`${barlineLabel(el.content)}${flagLabel}`}
        title={barlineLabel(el.content)}
        style={cellWidthStyle(el)}
        className={`note-cell narrow${boxed} ${selected ? "selected" : ""}`}>
        {flagMark}
        {/* Glifa scurtă e scurtă din font (cerneala sus); varianta
            deasupra are avans zero și originea în centrul cernelii,
            deci originea se aduce în centrul căsuței. */}
        <span className="font-neanes" style={{
          fontSize: "var(--neume-size, 34px)",
          ...(isBarlineAbove(el.content)
            ? { transform: "translateX(calc(var(--neume-size, 34px) * 0.22))" }
            : {}),
        }}>
          {BARLINE_GLYPH[el.content ?? "single"] ?? BARLINE_GLYPH.single}
        </span>
        <span style={{ minHeight: "calc(var(--lyrics-size, 16px) * 1.25)" }} />
      </button>
    );
  }
  if (el.type === "symbol") {
    const symbol = SYMBOL_GLYPH[el.content ?? ""];
    return (
      <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)}
        aria-label={`${symbol?.label ?? "Semn"}${flagLabel}`}
        title={symbol?.label}
        style={cellWidthStyle(el)}
        className={`note-cell narrow${boxed} ${selected ? "selected" : ""}`}>
        {flagMark}
        <span className="font-neanes" style={{
          fontSize: "var(--neume-size, 34px)",
          display: "inline-block",
          transform: offsetTransform(el.offsets?.base),
        }}>
          {symbol?.glyph ?? "?"}
        </span>
        <span style={{ minHeight: "calc(var(--lyrics-size, 16px) * 1.25)" }} />
      </button>
    );
  }
  if (el.type === "pagebreak") {
    // Ruperea de pagină se respectă ca în Neanes; semnul rămâne un
    // marcaj mic, selectabil, la începutul paginii următoare și nu se
    // tipărește (clean sheet).
    return (
      <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)}
        aria-label={`Rupere de pagină${flagLabel}`}
        title="Rupere de pagină — pagina următoare începe aici. Selectează semnul ca să-l ștergi."
        style={cellWidthStyle(el)}
        className={`note-cell no-print${boxed} ${selected ? "selected" : ""}`}>
        {flagMark}
        <span aria-hidden className="rounded border border-dashed border-[var(--rubric)] px-1 font-ui text-[10px] font-semibold text-[var(--rubric)]">
          pagină
        </span>
        <span style={{ minHeight: "calc(var(--lyrics-size, 16px) * 1.25)" }} />
      </button>
    );
  }
  if (el.type === "martyria") {
    const canonicalNote = canonicalNoteName(el.note) ?? "Pa";
    const knownNote = isKnownNoteName(canonicalNote);
    const glyph = MARTYRIA_GLYPH[canonicalNote];
    const rootGlyph = el.rootSign
      ? MARTYRIA_ROOT_GLYPH[normalizeRootSignName(el.rootSign) ?? "Alpha"]
        ?? MARTYRIA_ROOT_GLYPH.Alpha
      : glyph?.root;
    // Nota e baza; rădăcina stă pe ancora fontului (dedesubt, iar la
    // nota joasă deasupra ei), fthora lângă grup, fără acoperire,
    // tempo deasupra martiriei pe ancora lui (avans zero).
    const place = martyriaPlacement(el.note, rootGlyph, el.fthora, el.tempo);
    const attachedGlyph = el.martyriaNeume
      ? GLYPH[el.martyriaNeume] : undefined;
    return (
      <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)}
        aria-label={`Martirie ${noteLabelRo(el.note)}${el.tempo ? `, ${tempoLabelRo(el.tempo)}` : ""}${el.tempoLeft ? `, tempo în stânga: ${tempoLabelRo(el.tempoLeft)}` : ""}${el.tempoRight ? `, tempo în dreapta: ${tempoLabelRo(el.tempoRight)}` : ""}${el.alignRight ? ", aliniată la dreapta" : ""}${el.auto ? ", auto-calculată" : ""}${martyriaBad ? ", de verificat: nu cade pe sunetul calculat" : ""}${flagLabel}`}
        title={martyriaBad
          ? `Martirie ${noteLabelRo(el.note)} de verificat: nu cade pe sunetul calculat din intervale — raportul și corecția propusă sunt în chat (Verifică martiriile)`
          : knownNote
            ? `Martirie ${noteLabelRo(el.note)} (${NOTE_GREEK[canonicalNote] ?? ""}) — roșie, din Theoreticon${el.tempo ? `; ${tempoLabelRo(el.tempo)} (Shift+X+tastă)` : ""}${el.alignRight ? "; aliniată la dreapta (C+Y)" : ""}${el.auto ? "; auto-calculată (C+H)" : ""}`
            : `Martirie cu valoare necunoscută „${el.note ?? ""}” din fișier — păstrată brut, o poți corecta în Setări > Properties`}
        style={cellWidthStyle(el)}
        className={`note-cell${boxed} ${selected ? "selected" : ""} ${bad}`}>
        {flagMark}
        <span className="flex items-end"
          style={{
            alignSelf: el.alignRight && !attachedGlyph
              ? "flex-end" : "flex-start",
            marginLeft: el.alignRight && !attachedGlyph ? undefined
              : `calc(var(--neume-size, 34px) * ${(place.leftReserveEm + 0.04).toFixed(3)})`,
            marginRight: el.alignRight && !attachedGlyph
              ? `calc(var(--neume-size, 34px) * ${(place.rightReserveEm + 0.04).toFixed(3)})`
              : undefined,
            transform: offsetTransform(el.offsets?.base),
          }}>
          {el.tempoLeft && tempoGlyph(el.tempoLeft) && (
            <span className="font-neanes text-[var(--rubric)]" aria-hidden
              style={{
                fontSize: "var(--neume-size, 34px)",
                display: "inline-block",
                transform: offsetTransform(el.offsets?.tempo),
              }}>
              {tempoGlyph(el.tempoLeft)}
            </span>
          )}
          {el.martyriaNeume && (
            <span className="font-neanes text-black" aria-hidden
              style={{ fontSize: "var(--neume-size, 34px)" }}>
              {attachedGlyph ?? el.martyriaNeume}
            </span>
          )}
          {knownNote ? (
            <span className="neume-stack font-neanes text-[var(--rubric)]"
              style={{ fontSize: "var(--neume-size, 34px)" }}>
              {glyph?.note}
              <span className="neume-overlay" style={markStyle(place.root, el.offsets?.root)} aria-hidden>
                {rootGlyph}
              </span>
              {el.fthora && place.fthora && (
                <span className="neume-overlay" style={markStyle(place.fthora, el.offsets?.fthora)} aria-hidden>
                  {fthoraGlyph(el.fthora)}
                </span>
              )}
              {el.tempo && place.tempo && (
                <span className="neume-overlay" style={markStyle(place.tempo, el.offsets?.tempo)} aria-hidden>
                  {tempoGlyph(el.tempo)}
                </span>
              )}
            </span>
          ) : (
            <span className="font-ui font-bold text-[var(--rubric)]"
              style={{ fontSize: "calc(var(--neume-size, 34px) * 0.42)" }}>
              {el.note ?? "?"}
            </span>
          )}
          {el.tempoRight && tempoGlyph(el.tempoRight) && (
            <span className="font-neanes text-[var(--rubric)]" aria-hidden
              style={{
                fontSize: "var(--neume-size, 34px)",
                display: "inline-block",
                transform: offsetTransform(el.offsets?.tempo),
              }}>
              {tempoGlyph(el.tempoRight)}
            </span>
          )}
        </span>
        {/* Martirie curată: doar semnul roșu, fără etichetă sub el;
            numele sunetului e în titlu și în selecția din chat. */}
        <span style={{ minHeight: "calc(var(--lyrics-size, 16px) * 1.25)" }} />
      </button>
    );
  }
  if (isRestNeume(el)) {
    const isCross = el.q === "Cross";
    const isBreath = el.q === "Breath";
    return (
      <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)}
        aria-label={`${isCross
          ? "Stavros +, neumă separată de pauză"
          : isBreath
            ? "Respirație, neumă separată de pauză"
            : `${neumeName(el.q)}, semn de pauză`}${flagLabel}`}
        title={isCross
          ? "Stavros + — neumă separată (Cross), închide fraza"
          : isBreath
            ? "Respirație — neumă separată (Breath), închide fraza"
            : `${neumeName(el.q)} — pauză, închide fraza`}
        style={cellWidthStyle(el)}
        className={`note-cell narrow${boxed} ${selected ? "selected" : ""}${bad}`}>
        {flagMark}
        <span className="neume-stack font-neanes"
          style={{
            fontSize: "var(--neume-size, 34px)",
            transform: offsetTransform(el.offsets?.base),
          }}>
          {GLYPH[el.q ?? ""] ?? "?"}
          <MeasureNumberMark el={el} />
        </span>
        <span style={{ minHeight: "calc(var(--lyrics-size, 16px) * 1.25)" }} />
      </button>
    );
  }
  const vocal = vocalGlyph(el.vocal);
  // Fiecare parte a grupului pe ancora ei din font: gorgon sus pe
  // purtătoare (dedesubt doar varianta scrisă, ex. kentimata
  // singură), klasma/apli/dipli în partea lor, heteron sub grup,
  // vareia sus-stânga cu locul rezervat, fthora lângă grup fără să
  // acopere neuma, diesis stânga / yfesis dreapta, indicatorul de
  // ison deasupra fără ridicare arbitrară.
  const place = signPlacement(el);
  return (
    <button type="button" data-score-index={index} onClick={(e) => onTap(index, e.shiftKey)}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") onHover?.(index); }}
      onPointerLeave={() => onHoverEnd?.()}
      aria-label={`Neuma ${neumeName(el.q)}${el.lyrics ? `, silaba ${el.lyrics}` : ""}${el.measureNumber ? `, ${measureNumberLabel(el.measureNumber)}` : ""}${el.secondaryGorgon ? `, ${gorgonLabel(el.secondaryGorgon)}` : ""}${el.secondaryFthora ? ", fthora secundară" : ""}${el.tertiaryFthora ? ", fthora terțiară" : ""}${el.secondaryAccidental ? ", diesis/yfesis secundar" : ""}${el.tertiaryAccidental ? ", diesis/yfesis terțiar" : ""}${el.uncertain ? ", nesigură" : ""}${flagLabel}`}
      title={`${neumeName(el.q)}${el.uncertain ? " — nesigur, de verificat" : ""}${flagged ? " — steguleț galben: sugestie, selectează și opțiunile apar în chat" : ""}`}
      style={cellWidthStyle(el)}
      className={`note-cell${boxed} ${selected ? "selected" : ""}${bad} ${showSuggestions && el.uncertain ? "uncertain" : ""} ${proposedSyllable !== undefined ? "proposed" : ""}`}>
      {flagMark}
      <span className="neume-stack font-neanes"
        style={{
          fontSize: "var(--neume-size, 34px)",
          alignSelf: "flex-start",
          marginLeft: `calc(var(--neume-size, 34px) * ${(place.leftReserveEm + 0.03).toFixed(3)})`,
        }}>
        {el.vareia && (
          <span className="neume-overlay text-black" aria-hidden
            style={markStyle(
              { xEm: place.vareiaXEm, yEm: 0 }, el.offsets?.vareia)}>
            {MODIFIER_GLYPH.vareia}
          </span>
        )}
        <span className="inline-block"
          style={{ transform: offsetTransform(el.offsets?.base) }}>
          {GLYPH[el.q ?? ""] ?? "?"}
        </span>
        <MeasureNumberMark el={el} />
        {el.ison && place.ison && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(place.ison, el.offsets?.ison)}>
            {ISON_GLYPH[el.ison] ?? ""}
          </span>
        )}
        {el.gorgon && place.gorgon && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(place.gorgon, el.offsets?.gorgon)}>
            {gorgonGlyph(el.gorgon)}
          </span>
        )}
        {el.time && place.time && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(place.time, el.offsets?.time)}>
            {timeGlyph(el.time)}
          </span>
        )}
        {el.accidental && place.accidental && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(place.accidental, el.offsets?.accidental)}>
            {accidentalGlyph(el.accidental)}
          </span>
        )}
        {el.breath && (
          <span className="neume-overlay text-black" aria-hidden
            style={markStyle(
              { xEm: place.breathXEm, yEm: 0 }, el.offsets?.breath)}>
            {MODIFIER_GLYPH.breath}
          </span>
        )}
        {el.fthora && place.fthora && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(place.fthora, el.offsets?.fthora)}>
            {fthoraGlyph(el.fthora)}
          </span>
        )}
        {/* Semnele pe componentele secundară/terțiară ale compusei,
            pe ancorele glifelor lor distincte — vizibile lângă
            componenta lor, fără să acopere grupul. */}
        {el.secondaryGorgon && place.secondaryGorgon && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(place.secondaryGorgon, el.offsets?.secondaryGorgon)}>
            {gorgonGlyph(el.secondaryGorgon)}
          </span>
        )}
        {el.secondaryFthora && place.secondaryFthora && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(place.secondaryFthora, el.offsets?.secondaryFthora)}>
            {fthoraGlyph(el.secondaryFthora)}
          </span>
        )}
        {el.tertiaryFthora && place.tertiaryFthora && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(place.tertiaryFthora, el.offsets?.tertiaryFthora)}>
            {fthoraGlyph(el.tertiaryFthora)}
          </span>
        )}
        {el.secondaryAccidental && place.secondaryAccidental && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(
              place.secondaryAccidental, el.offsets?.secondaryAccidental)}>
            {accidentalGlyph(el.secondaryAccidental)}
          </span>
        )}
        {el.tertiaryAccidental && place.tertiaryAccidental && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={markStyle(
              place.tertiaryAccidental, el.offsets?.tertiaryAccidental)}>
            {accidentalGlyph(el.tertiaryAccidental)}
          </span>
        )}
        {vocal && place.vocal && (
          <span className={`neume-overlay ${el.vocal?.startsWith("Heteron") ? "text-[var(--rubric)]" : "text-black"}`}
            aria-hidden
            style={markStyle(place.vocal, el.offsets?.vocal)}>{vocal}</span>
        )}
        {el.stavros && (
          <span className="neume-overlay text-black" aria-hidden
            style={markStyle(
              { xEm: place.stavrosXEm, yEm: 0 }, el.offsets?.stavros)}>
            {MODIFIER_GLYPH.stavros}
          </span>
        )}
      </span>
      <span className={`font-greek leading-tight ${el.lyrics ? "" : "text-neutral-400"}`}
        style={{
          fontSize: "var(--lyrics-size, 16px)",
          minHeight: "calc(var(--lyrics-size, 16px) * 1.25)",
          marginTop: "calc(var(--neume-size, 34px) * 0.3)",
        }}>
        {el.lyrics ?? (el.melisma ? "‾" : "")}
        {el.hyphen && el.lyrics ? "-" : ""}
      </span>
      {proposedSyllable !== undefined && (
        <span className="min-h-[18px] font-semibold italic leading-tight text-[var(--rubric)]" style={{ fontSize: "max(10px, min(15px, 1.97cqw))" }}>
          {proposedSyllable || "‾"}
        </span>
      )}
    </button>
  );
});

// Mesajele AI pot conține **îngroșat** în stil Markdown: îl randăm ca
// text îngroșat, fără marcaje brute în conversație.
function renderChatText(text: string) {
  return text.split(/\*\*([^*]+)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i}>{part}</strong> : part);
}

// Progresul transcrierii din toolbar, pe etape reale, sub 100% cât timp
// modelul încă citește pagina.
function TranscribeProgress() {
  const progress = useStagedProgress(true, TRANSCRIBE_PROGRESS_STAGES);
  return (
    <ProgressBubble percent={progress.percent}
      stageLabel={`${progress.stageLabel} (${Math.round(progress.elapsedSec)}s)`} />
  );
}

// Chatul e împărțit în două: „Chat” (conversația, stegulețele roșii
// cu greșelile de corectat și acțiunile de corectare) și
// „Dezvoltator” (subagenții în spate, analizele, profilul, evoluția).
// Subagenții lucrează în fundal; ce găsesc apare în Chat ca sheet-uri
// cu steguleț roșu — selectarea unuia îi deschide opțiunile. Setările
// aplicației stau în toolbar; chatul are secțiunea lui mică de setări
// (rotița din antet): profilul modelului (Administrator / Student),
// permisiunile administratorului și evoluția automată (stare, versiune,
// evaluare, istoric scurt). Acțiunile deterministe (justify, așezare,
// martirii, preseturi, corecții de reguli) se execută instant în cod,
// fără să treacă prin model — modelul doar explică. Răspunsurile lungi
// arată progresul pe etape, cu procent, până la 100%.
function ChatPanel({ docId, docTitle, initialChat, selectionLabel, selectionDetail, selectionLyrics, selectedNotes, mode, computedNoteName, expanded, onExpand, onPlaceCorpus, corpusCount, theoryRules, confirmedPresets, onOpenLocalModel, onVerifyMartyriae, adminPerms, onAdminPermsChange, modelProfile, onModelProfileChange, showChatSettings, onCloseChatSettings, learningEventsCount, pendingStudentLabel, onApplyStudentProposal, onSetJustify, onFormatScore, onExportPdf, onTrainNow, onLocalModelStatus, onProposeCode, onPatchLibrary, onAdminAgentStatus, onCorrectScore, onCorrectText, onApplyMartyriae, analysisSuggestions, onRunAnalysis, onOpenIssues, chatNotice, correctionSuggestions, suggestionsOpen, onToggleSuggestions, selectedIndex, onCorrectAll, onOpenChatSettings, onApplySuggestion, onSelectSuggestion, onStartVideo, canUndo, onUndo, onProposal, onNotice, onDiezChat, signBoardPanel }: {
  docId: number;
  docTitle: string;
  initialChat: DocData["chat"];
  selectionLabel: string;
  selectionDetail: string;
  selectionLyrics: string;
  selectedNotes: Array<{ index: number; el: ScoreElement }>;
  mode: string;
  modeLabel: string;
  computedNoteName: string;
  expanded: boolean;
  onExpand: () => void;
  canNudge: boolean;
  onNudge: (delta: number) => string;
  onApplyWholeScore: () => void;
  onPlaceCorpus: () => string;
  corpusCount: number;
  theoryRules: number;
  confirmedPresets: number;
  onOpenLocalModel: () => void;
  onVerifyMartyriae: () => string[];
  adminPerms: AdminPermissions;
  onAdminPermsChange: (patch: Partial<AdminPermissions>) => void;
  modelProfile: ModelProfile;
  onModelProfileChange: (profile: ModelProfile) => void;
  showChatSettings: boolean;
  onCloseChatSettings: () => void;
  learningEventsCount: number;
  pendingStudentLabel: string;
  onApplyStudentProposal: () => string;
  onOpenFigurine: () => void;
  onSetJustify: () => string;
  onFormatScore: (forPrint: boolean) => string;
  onExportPdf: () => Promise<string>;
  onTrainNow: () => Promise<string>;
  onLocalModelStatus: () => string;
  onProposeCode: (request: string) => Promise<string>;
  onPatchLibrary: () => Promise<string>;
  onAdminAgentStatus: () => Promise<string>;
  onCorrectScore: () => string;
  onCorrectText: () => string;
  martyriaProposalCount: number;
  onApplyMartyriae: () => string;
  // Sugestiile de analiză generate din partitură și selecție.
  analysisSuggestions: AnalysisSuggestion[];
  onRunAnalysis: (id: AnalysisId) => string;
  onOpenIssues: () => void;
  // Mesaj din afara chatului (greșeala curentă, rânduri legate automat).
  chatNotice: { seq: number; content: string } | null;
  // Sugestiile de corectură ale subagenților, cu aplicare pe element.
  correctionSuggestions: ScoreIssue[];
  // Fereastra de sugestii galbene: flag-urile există doar deschisă.
  suggestionsOpen: boolean;
  onToggleSuggestions: () => void;
  // Poziția selectată în partitură: stegulețul ei își deschide opțiunile.
  selectedIndex: number | null;
  // Corectarea tuturor greșelilor, dintr-o apăsare (cu raport și Undo).
  onCorrectAll: () => string;
  onOpenChatSettings: () => void;
  onApplySuggestion: (issue: ScoreIssue) => string;
  onSelectSuggestion: (issue: ScoreIssue) => void;
  onStartVideo: (fromIssue?: ScoreIssue) => void;
  canUndo: boolean;
  onUndo: () => string;
  onProposal: (proposal: Proposal) => void;
  onNotice: (notice: string) => void;
  // Modelul Diez în chat: reguli cu surse, căutare în corpus,
  // cod vizibil ca model de creare, antrenare autonomă.
  onDiezChat: (request: string) => Promise<string>;
  // Planșa + modelul Diez, în spate (Dezvoltator).
  signBoardPanel: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<Array<{ role: string; content: string; selectionLabel?: string }>>(
    initialChat.map((m) => ({ role: m.role, content: m.content, selectionLabel: m.selectionLabel })),
  );
  const [input, setInput] = useState("");
  // Căutarea prioritară din chat: conversație + corpus/teorie, sus,
  // înaintea oricărui alt buton. Rezultatul vine în conversație.
  const [chatSearch, setChatSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Progresul acțiunilor deterministe (etape reale, executate în cod) și
  // clipa de 100% când răspunsul a sosit, cu timpul cinstit.
  const [staged, setStaged] = useState<{ percent: number; stageLabel: string } | null>(null);
  const [doneFlash, setDoneFlash] = useState<string>("");
  const doneTimerRef = useRef<number | null>(null);
  const flashDone = (seconds: number) => {
    setDoneFlash(`Gata · ${seconds < 1 ? "sub 1s" : `${Math.round(seconds)}s`}`);
    if (doneTimerRef.current !== null) window.clearTimeout(doneTimerRef.current);
    doneTimerRef.current = window.setTimeout(() => setDoneFlash(""), 1100);
  };

  const chatNoticeSeqRef = useRef(0);
  useEffect(() => {
    if (!chatNotice || chatNotice.seq === chatNoticeSeqRef.current) return;
    chatNoticeSeqRef.current = chatNotice.seq;
    onExpand();
    setMessages((prev) => [...prev,
      { role: "assistant", content: chatNotice.content }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatNotice]);

  // Subagenții de analiză: împărțirea sarcinilor, vizibilă simplu
  // deasupra sugestiilor. Fiecare verifică partea lui, în paralel,
  // determinist în cod; starea lui: în lucru % / gata · câte sugestii.
  type AgentStatus = { state: "asteptare" | "lucru" | "gata"; percent: number };
  const [agentStatus, setAgentStatus] = useState<Record<AnalysisAgentId, AgentStatus>>(
    () => Object.fromEntries(ANALYSIS_AGENTS.map((agent) => [
      agent.id, { state: "asteptare", percent: 0 },
    ])) as Record<AnalysisAgentId, AgentStatus>);
  const [agentsRan, setAgentsRan] = useState(false);
  const [suggestionState, setSuggestionState] = useState<
    Record<string, "applied" | "rejected" | "later" | "proposed">>({});
  const [showLater, setShowLater] = useState(false);
  const [showAllFlags, setShowAllFlags] = useState(false);
  const suggestionKey = (issue: ScoreIssue) =>
    issue.id ?? `${issue.index}-${issue.agent}-${issue.label}`;
  const agentCount = (agentId: AnalysisAgentId) =>
    correctionSuggestions.filter((issue) => issue.agent === agentId).length;
  const runAgents = () => {
    setAgentsRan(true);
    ANALYSIS_AGENTS.forEach((agent, agentIndex) => {
      void (async () => {
        const paint = (ms: number) => new Promise<void>((resolve) => {
          window.setTimeout(resolve, ms);
        });
        setAgentStatus((prev) => ({
          ...prev, [agent.id]: { state: "lucru", percent: 20 },
        }));
        await paint(140 + agentIndex * 90);
        setAgentStatus((prev) => ({
          ...prev, [agent.id]: { state: "lucru", percent: 55 },
        }));
        await paint(160 + agentIndex * 70);
        setAgentStatus((prev) => ({
          ...prev, [agent.id]: { state: "lucru", percent: 85 },
        }));
        await paint(120 + agentIndex * 60);
        setAgentStatus((prev) => ({
          ...prev, [agent.id]: { state: "gata", percent: 100 },
        }));
      })();
    });
  };
  const agentsAutoRanRef = useRef(false);
  useEffect(() => {
    if (agentsAutoRanRef.current) return;
    agentsAutoRanRef.current = true;
    runAgents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // „Aplicat” ascunde rândul doar cât greșeala chiar a dispărut:
  // după Undo ea revine în listă și trebuie să se vadă din nou.
  const pendingSuggestions = correctionSuggestions.filter((issue) => {
    const state = suggestionState[suggestionKey(issue)];
    return !state || state === "applied";
  });
  const laterSuggestions = correctionSuggestions.filter(
    (issue) => suggestionState[suggestionKey(issue)] === "later");
  const reportSuggestions = correctionSuggestions.filter(
    (issue) => issue.source === "raport-axion");
  const pendingReport = pendingSuggestions.filter(
    (issue) => issue.source === "raport-axion");
  const pendingGeneric = pendingSuggestions.filter(
    (issue) => issue.source !== "raport-axion");

  // Împărțirea chatului: „Chat” în față (conversație + stegulețe roșii
  // de corectat), „Dezvoltator” în spate (subagenți, analize, profil,
  // evoluție). Subagenții rulează singuri în fundal; rezultatele lor
  // apar în Chat ca sheet-uri cu steguleț roșu.
  // Modelul chatului, ca în VS Code: selector mic jos, în bara de
  // stare — Muse (conectat) sau Diez v1.0 (local, structural).
  const [chatModel, setChatModel] = useState<"muse" | "diez">(() => {
    try { return window.localStorage.getItem("kratima-chat-model") === "diez" ? "diez" : "muse"; }
    catch { return "muse"; }
  });
  const chooseChatModel = (model: "muse" | "diez") => {
    setChatModel(model);
    try { window.localStorage.setItem("kratima-chat-model", model); } catch { /* rămâne în sesiune */ }
  };
  // Sheet-ul cu steguleț roșu selectat: doar lui i se văd opțiunile.
  const [expandedSheetKey, setExpandedSheetKey] = useState<string | null>(null);
  // Selectarea unui element semnalat în partitură deschide sheet-ul lui
  // cu opțiuni, în fila Chat.
  const pendingKeys = pendingSuggestions.map(suggestionKey).join("|");
  useEffect(() => {
    if (selectedIndex === null) return;
    const match = pendingSuggestions.find((issue) =>
      selectedIndex >= (issue.rangeStart ?? issue.index)
      && selectedIndex <= (issue.rangeEnd ?? issue.index));
    if (match) {
      setExpandedSheetKey(suggestionKey(match));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex, pendingKeys]);
  useEffect(() => {
    if (!expandedSheetKey) return;
    try {
      document.querySelector(
        `[data-flag-sheet="${CSS.escape(expandedSheetKey)}"]`)
        ?.scrollIntoView({ block: "nearest" });
    } catch { /* sheet-ul rămâne unde e */ }
  }, [expandedSheetKey]);
  // După aplicare/respingere/amânare, trecem la următorul steguleț:
  // corectarea greșelilor curge pe rând, fără căutare manuală.
  const advanceAfterSheet = (issue: ScoreIssue) => {
    const key = suggestionKey(issue);
    const pos = pendingSuggestions.findIndex(
      (item) => suggestionKey(item) === key);
    const next = pendingSuggestions[pos + 1]
      ?? pendingSuggestions.find((item) => suggestionKey(item) !== key);
    if (next) {
      setExpandedSheetKey(suggestionKey(next));
      onSelectSuggestion(next);
    } else {
      setExpandedSheetKey(null);
    }
  };

  const chatSettingsRef = useRef<HTMLElement | null>(null);
  const prevChatSettingsRef = useRef(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const settingsJustOpened = showChatSettings && !prevChatSettingsRef.current;
    prevChatSettingsRef.current = showChatSettings;
    if (settingsJustOpened && chatSettingsRef.current && !staged) {
      // Setările chatului rămân vizibile la deschidere, nu derulate sus.
      chatSettingsRef.current.scrollIntoView({
        behavior: reduced ? "auto" : "smooth", block: "start",
      });
      return;
    }
    if (showChatSettings && !staged && !doneFlash) return;
    el.scrollTo({ top: el.scrollHeight, behavior: reduced ? "auto" : "smooth" });
  }, [messages, expanded, staged, doneFlash, showChatSettings]);

  const chatStartedRef = useRef(0);
  const chat = useMutation({
    mutationFn: (message: string) => {
      chatStartedRef.current = Date.now();
      return api.chat({
        documentId: docId, message, selectionLabel, selectionDetail, documentTitle: docTitle,
        adminProfile: modelProfilePromptText(modelProfile, adminPerms),
      });
    },
    onSuccess: (result) => {
      flashDone((Date.now() - chatStartedRef.current) / 1000);
      setMessages((prev) => [...prev, { role: "assistant", content: result.answer }]);
      if (result.suggestedSyllables && selectedNotes.length > 0) {
        const syllables: Record<number, string> = {};
        selectedNotes.forEach(({ index }, i) => {
          syllables[index] = result.suggestedSyllables?.[i] ?? "";
        });
        onProposal({
          syllables,
          romanianText: result.suggestedSyllables.filter(Boolean).join(" "),
          explanation: "Silabe propuse în chat, aliniate pe neumele selectate.",
          greekText: selectionLyrics,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ["document", docId] });
      void queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: () => {
      setMessages((prev) => [...prev, { role: "assistant", content: "Nu am putut răspunde acum. Reîncearcă întrebarea." }]);
    },
  });
  const chatProgress = useStagedProgress(chat.isPending, CHAT_PROGRESS_STAGES);

  const diortosiStartedRef = useRef(0);
  const diortosi = useMutation({
    mutationFn: () => {
      diortosiStartedRef.current = Date.now();
      return api.diortosi({
        greekText: selectionLyrics.trim(),
        noteCount: selectedNotes.length,
        currentSyllables: selectedNotes.map(({ el }) => el.lyrics ?? ""),
        mode,
        documentId: docId,
        documentTitle: docTitle,
      });
    },
    onSuccess: (result) => {
      flashDone((Date.now() - diortosiStartedRef.current) / 1000);
      const syllables: Record<number, string> = {};
      selectedNotes.forEach(({ index }) => { syllables[index] = ""; });
      for (const entry of result.syllables) {
        const target = selectedNotes[entry.slot];
        if (target) syllables[target.index] = entry.syllable;
      }
      onProposal({
        syllables,
        romanianText: result.romanianText,
        explanation: `${result.explanation} (încredere ${Math.round(result.confidence * 100)}%)`,
        greekText: selectionLyrics.trim(),
      });
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: `Diortosire propusă: „${result.romanianText}”\n${result.explanation}\nSilabele românești sunt evidențiate cu roșu în partitură — confirmă sau respinge propunerea.`,
      }]);
    },
    onError: () => onNotice("Diortosirea a eșuat. Verifică selecția și reîncearcă."),
  });
  const diortosiProgress = useStagedProgress(diortosi.isPending, DIORTOSIS_PROGRESS_STAGES);

  // ---- Evoluția automată -------------------------------------------------
  // Starea se reîncarcă la fiecare lecție nouă; când pragul e atins
  // (inclusiv la deschidere), ciclul pornește singur, o singură dată per
  // prag, cu progres pe etape și raport în conversație + secțiunea de
  // evoluție. Serverul păzește și el pragul și blocarea la scădere.
  const evolution = useQuery({
    queryKey: ["evolution", learningEventsCount],
    queryFn: () => api.getEvolution({}),
  });
  const evolutionStartedRef = useRef(0);
  const runEvolution = useMutation({
    mutationFn: (force: boolean) => {
      evolutionStartedRef.current = Date.now();
      return api.runEvolution({ force });
    },
    onSuccess: (result) => {
      flashDone((Date.now() - evolutionStartedRef.current) / 1000);
      if (result.ran) {
        setMessages((prev) => [...prev, {
          role: "assistant",
          content: `**Evoluție automată** — ${result.message}`,
        }]);
      }
      void queryClient.invalidateQueries({ queryKey: ["evolution"] });
      void queryClient.invalidateQueries({ queryKey: ["learning"] });
      void queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: () => {
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: "Evoluția automată nu a putut rula acum; lecțiile rămân înregistrate și ciclul reîncearcă singur la următoarea deschidere.",
      }]);
    },
  });
  const evolutionProgress = useStagedProgress(
    runEvolution.isPending, EVOLUTION_PROGRESS_STAGES);
  const autoEvolutionKeyRef = useRef("");
  useEffect(() => {
    const data = evolution.data;
    if (!data || !data.due || runEvolution.isPending) return;
    const key = `${data.version}:${data.newEvents}:${data.totalEvents}`;
    if (autoEvolutionKeyRef.current === key) return;
    autoEvolutionKeyRef.current = key;
    runEvolution.mutate(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evolution.data]);

  // Acțiuni directe din chat, aplicate în partitură cu confirmare
  // vizibilă chiar aici, în conversație.
  const confirmInChat = (actionLabel: string, result: string) => {
    onExpand();
    setMessages((prev) => [...prev,
      { role: "user", content: actionLabel, selectionLabel },
      { role: "assistant", content: result }]);
  };

  // Acțiune deterministă cu progres pe etape reale: pregătire → execuție
  // în cod (instant, fără model) → raport. Procentul arată etapa
  // încheiată, nu o așteptare inventată.
  const runStaged = async (
    actionLabel: string,
    stages: [string, string, string],
    run: () => string | Promise<string>,
  ) => {
    onExpand();
    // Setările se închid la pornirea acțiunii: progresul și raportul
    // trebuie să se vadă în conversație, nu sub secțiunea de setări.
    onCloseChatSettings();
    const started = Date.now();
    setMessages((prev) => [...prev,
      { role: "user", content: actionLabel, selectionLabel }]);
    const paint = () => new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.setTimeout(resolve, 30));
    });
    setStaged({ percent: 25, stageLabel: stages[0] });
    await paint();
    setStaged({ percent: 60, stageLabel: stages[1] });
    await paint();
    const result = await run();
    setStaged({ percent: 100, stageLabel: stages[2] });
    await paint();
    setStaged(null);
    flashDone((Date.now() - started) / 1000);
    setMessages((prev) => [...prev, { role: "assistant", content: result }]);
  };

  const runChatSearch = async () => {
    const query = chatSearch.trim();
    if (!query || searching) return;
    setSearching(true);
    onExpand();
    const plain = query.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const inChat = messages.filter((m) =>
      m.content.toLowerCase().normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "").includes(plain)).slice(-3);
    let theoryText = "";
    try {
      const result = await api.searchTheory({
        query, categorie: "", tipVerificare: "", actiuneEditor: "",
        limit: 5, offset: 0,
      });
      const rules = result.rules.map((rule) =>
        `• ${rule.titlu || rule.id}: ${rule.regula.slice(0, 240)} `
        + `[${rule.id}, PDF ${rule.paginaPdf || "?"}, ${rule.paragraf || ""}]`);
      const terms = result.terms.slice(0, 5).map((term) =>
        `• ${term.termenGrec} (${term.transliterare}) = ${term.echivalentRoman}`);
      theoryText = [...rules, ...terms].join("\n");
    } catch { theoryText = ""; }
    const chatText = inChat.map((m) =>
      `• ${m.role === "user" ? "Tu" : "Muse"}: ${m.content.slice(0, 220)}`).join("\n");
    setMessages((prev) => [...prev,
      { role: "user", content: `Caut: ${query}`, selectionLabel },
      { role: "assistant", content:
        `**Căutare: ${query}**\n`
        + (theoryText ? `Din corpus/teorie:\n${theoryText}\n` : "Din corpus/teorie: nimic găsit.\n")
        + (chatText ? `Din conversație:\n${chatText}` : "Din conversație: nimic găsit.") }]);
    setChatSearch("");
    setSearching(false);
  };

  const send = (message: string) => {
    const trimmed = message.trim();
    if (!trimmed || chat.isPending || staged) return;
    const plain = trimmed.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    // Confirmarea propunerii studentului, scrisă simplu.
    if (pendingStudentLabel
      && (plain === "aplica" || plain === "aplica totusi"
        || plain.startsWith("aplica totusi"))) {
      setInput("");
      void runStaged(trimmed,
        ["Citesc propunerea confirmată", "Aplic în cod, instant", "Raportez cu citări"],
        onApplyStudentProposal);
      return;
    }
    if (plain.includes("corecteaza toate") || plain.includes("corecteaza greselile")) {
      setInput("");
      void runStaged(trimmed,
        ["Verific sugestiile", "Aplic ce e sigur", "Gata"], onCorrectAll);
      return;
    }
    if (plain.includes("diortoseste")) {
      setInput("");
      onExpand();
      if (selectionLyrics.trim()) {
        diortosi.mutate();
      } else {
        setMessages((prev) => [...prev,
          { role: "user", content: trimmed, selectionLabel },
          { role: "assistant", content:
            "Selectează întâi fraza din partitură (atinge neumele ei), "
            + "apoi scrie „diortosește”." }]);
      }
      return;
    }
    // Modelul Diez: reguli presetate cu surse, scor de îngrijire,
    // căutare în corpus, cod vizibil în chat ca model de creare
    // (aplicare doar cu acordul creatorului), antrenare autonomă.
    if (plain.includes("diez") || plain.includes("plansa")
      || plain.includes("scor de ingrijire")
      || plain.includes("reguli de ingrijire")) {
      setInput("");
      void runStaged(trimmed,
        ["Diez verifică cele 10 reguli presetate",
         "Caut în surse: Theoreticon, Ionașcu, Konstantinou, Neanes",
         "Raportez scorul de îngrijire, cu citări"],
        () => onDiezChat(trimmed));
      return;
    }
    // Formatare/randare ca în Neanes: o comandă, determinist, cu
    // scor de calitate și Undo; fără butoane noi în Chat.
    if (plain.includes("formateaza pagina")
      || plain.includes("formateaza partitura")
      || plain.includes("aseaza ca in neanes")
      || plain.includes("gata de tipar")
      || plain === "aliniaza" || plain.startsWith("aliniaza ")
      || plain === "pagineaza" || plain.startsWith("pagineaza ")) {
      setInput("");
      const forPrint = plain.includes("gata de tipar");
      void runStaged(trimmed,
        ["Paginație Neanes: rânduri, justify, spațiere sub 0 mm",
         "Așez neumele conform corpusului și verific randarea",
         "Raportez scorul de calitate"],
        () => onFormatScore(forPrint));
      return;
    }
    // Agentul Administrator, comenzi simple: PDF, antrenare, model
    // local, propuneri de cod, stare. Fără butoane noi în față.
    if (plain.includes("imprima pdf") || plain.includes("exporta pdf")
      || plain.includes("export pdf") || plain === "pdf"
      || plain.includes("scoate pdf")) {
      setInput("");
      void runStaged(trimmed,
        ["Paginație ca în Neanes, foaie curată", "Randez paginile la 200 dpi", "PDF descărcabil"],
        onExportPdf);
      return;
    }
    if (plain === "antreneaza" || plain.startsWith("antreneaza ")
      || plain.includes("porneste antrenarea")) {
      setInput("");
      void runStaged(trimmed,
        ["Cele 8 piste pornesc împreună", "Memorie activă și scor pe setul-test", "Raportez starea"],
        onTrainNow);
      return;
    }
    if (plain.includes("model local") || plain.includes("starea modelului")
      || plain.includes("qwen")) {
      setInput("");
      void runStaged(trimmed,
        ["Citesc pipeline-ul local", "Evaluarea pe setul-test", "Raportez scorurile"],
        onLocalModelStatus);
      return;
    }
    if (plain.startsWith("propune cod") || plain.startsWith("scrie cod")) {
      setInput("");
      const request = trimmed.replace(/^[^:]*:\s*/, "").trim() === trimmed
        ? trimmed.replace(/^(propune cod|scrie cod(ul)?( pentru)?)\s*/i, "")
        : trimmed.replace(/^[^:]*:\s*/, "");
      void runStaged(trimmed,
        ["Pun propunerea în coada Administratorului", "Diff, teste și scor înainte/după", "Aplicare doar cu acordul creatorului"],
        () => onProposeCode(request));
      return;
    }
    if (plain.includes("rezultat cod") || plain.includes("librarie patch")
      || plain.includes("libraria de patch") || plain.includes("stare cod")
      || plain.includes("patch-uri") || plain.includes("patchuri")) {
      setInput("");
      void runStaged(trimmed,
        ["Citesc librăria de patch-uri", "Cereri, aprobări, commituri și scoruri", "Raportez rezultatul"],
        onPatchLibrary);
      return;
    }
    if (plain.includes("agent administrator")
      || plain.includes("ce poate administratorul")) {
      setInput("");
      void runStaged(trimmed,
        ["Citesc starea agentului", "Coada de cod și antrenarea", "Raportez comenzile simple"],
        onAdminAgentStatus);
      return;
    }
    // Justify: determinist, instant, fără model.
    if (plain.includes("justify")) {
      setInput("");
      void runStaged(trimmed,
        ["Citesc rândurile partiturii", "Întind rândurile complete la marginea dreaptă", "Gata"],
        onSetJustify);
      return;
    }
    if (plain.includes("aseaza conform corpusului")
      || plain.includes("aseaza dupa corpus")
      || plain.includes("aseaza conform cu corpusul")) {
      setInput("");
      void runStaged(trimmed,
        ["Compar fiecare căsuță cu corpusul", modelProfile === "student" ? "Îți arăt ce aș reașeza" : "Reașez căsuțele în cod", "Raportez cu citări"],
        onPlaceCorpus);
      return;
    }
    // Greșelile și analizele sugerate, cerute în scris: determinist,
    // instant în cod, cu progres % și raport cu citări.
    const analysisCommands: Array<{ match: string[]; id: AnalysisId }> = [
      { match: ["analizeaza structura", "analiza structurii", "structura partiturii", "analizeaza frazele", "nodurile de analiza"], id: "structura" },
      { match: ["greseli", "selecteaza greselile", "arata greselile"], id: "greseli" },
      { match: ["analizeaza cadenta", "analiza cadentei", "cadenta frazei"], id: "cadenta" },
      { match: ["analizeaza martiriile"], id: "martirii" },
      { match: ["glasul si fthorele", "analizeaza fthorele"], id: "glas-fthore" },
      { match: ["semnele temporale", "analizeaza temporalele"], id: "temporale" },
      { match: ["textul si silabele", "analizeaza textul"], id: "text" },
      { match: ["comparatie cu corpusul", "compara cu corpusul"], id: "corpus" },
    ];
    const analysisCommand = analysisCommands.find((command) =>
      command.match.some((phrase) => plain.includes(phrase)));
    if (analysisCommand) {
      setInput("");
      const suggestion = analysisSuggestions.find(
        (item) => item.id === analysisCommand.id);
      if (analysisCommand.id === "greseli") onOpenIssues();
      void runStaged(trimmed,
        suggestion?.stages ?? ["Citesc partitura", "Analizez în cod", "Raportez cu citări"],
        () => onRunAnalysis(analysisCommand.id));
      return;
    }
    // Capacitățile administratorului/studentului, cerute în scris, se
    // execută direct în cod și se raportează aici, cu citări și Undo.
    const adminCommands: Array<{
      match: string[];
      stages: [string, string, string];
      run: () => string;
    }> = [
      { match: ["corecteaza partitura", "corecteaza-mi partitura"],
        stages: ["Verific căsuțele și regulile", modelProfile === "student" ? "Îți arăt ce aș corecta" : "Corectez în cod, instant", "Raportez cu citări"],
        run: onCorrectScore },
      { match: ["corecteaza textul", "corecteaza-mi textul"],
        stages: ["Verific silabele și ortografia", modelProfile === "student" ? "Îți arăt ce aș corecta" : "Corectez în cod, instant", "Raportez cu surse"],
        run: onCorrectText },
      { match: ["aplica corectia martiriilor", "corecteaza martiriile"],
        stages: ["Citesc corecția propusă", "Aplic martiriile confirmate", "Verific din nou martiriile"],
        run: onApplyMartyriae },
      { match: ["verifica martiriile", "verifica martiria"],
        stages: ["Calculez sunetele din intervale", "Compar cu ihosul din Theoreticon", "Raportez fiecare martirie"],
        run: () => onVerifyMartyriae().join("\n") },
    ];
    const adminCommand = adminCommands.find((command) =>
      command.match.some((phrase) => plain.includes(phrase)));
    if (adminCommand) {
      setInput("");
      void runStaged(trimmed, adminCommand.stages, adminCommand.run);
      return;
    }
    if (chatModel === "diez") {
      setInput("");
      void runStaged(trimmed,
        ["Diez v1.0 verifică cele 10 reguli presetate",
         "Caut în surse: Theoreticon, Ionașcu, Konstantinou, Neanes",
         "Raportez scorul de îngrijire, cu citări"],
        () => onDiezChat(trimmed));
      return;
    }
    setMessages((prev) => [...prev, { role: "user", content: trimmed, selectionLabel }]);
    setInput("");
    onExpand();
    chat.mutate(trimmed);
  };

  const busy = chat.isPending || diortosi.isPending || !!staged;
  const hasSelection = selectedNotes.length > 0;
  const isStudent = modelProfile === "student";
  const evolutionData = evolution.data;
  const pipeline = evolutionData?.pipelineState ?? null;
  const evaluation = pipeline?.lastEvaluation ?? null;

  const switchProfile = (profile: ModelProfile) => {
    if (profile === modelProfile) return;
    onModelProfileChange(profile);
    onExpand();
    setMessages((prev) => [...prev, {
      role: "assistant",
      content: profile === "student"
        ? "**Profil: Student.** Învăț de la tine, fidel Theoreticon Mega: nu aplic singur nicio corecție — verific, îți explic pedagogic ce aș schimba și de ce (cu citare și cu figurina potrivită din toolbar), te întreb și aștept confirmarea ta. Corecțiile și mutările tale intră în istoric ca lecții pentru evoluția automată."
        : "**Profil: Administrator.** Corectez partitura și textul și verific martiriile strict, fidel Theoreticon Mega, cu raport și citare în chat și Undo; nesigurul îl propun, martiriile le corectez doar cu confirmarea ta.",
    }]);
  };

  // Un rând din lista de greșeli: apăsarea îl selectează în partitură
  // și îi arată explicația scurtă. Un singur buton principal,
  // „Corectează”, doar dacă corecția e sigură; altfel scrie clar
  // „de verificat pe original” și nu există buton de aplicare.
  const renderFlagSheet = (issue: ScoreIssue, later = false) => {
    const key = suggestionKey(issue);
    const open = expandedSheetKey === key;
    return (
      <div key={key} data-flag-sheet={key}
        className={`rounded-xl border bg-[#fffdf0] font-ui text-[13px] text-[#422006] ${open ? "border-2 border-[#d9a400]" : "border-[#e7c65a]"}`}>
        <button type="button" disabled={busy}
          aria-expanded={open}
          aria-label={`${issue.label}. ${issue.fixable ? "Sugestie aplicabilă sigur" : "De verificat pe original"}. ${open ? "Închide" : "Selectează în partitură și arată explicația"}`}
          onClick={() => {
            if (open) {
              setExpandedSheetKey(null);
            } else {
              setExpandedSheetKey(key);
              onSelectSuggestion(issue);
              onExpand();
            }
          }}
          className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left disabled:opacity-45">
          <span aria-hidden className="suggestion-flag flex h-6 w-6 shrink-0 items-center justify-center rounded-md">
            <Flag size={14} fill="currentColor" />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block leading-snug">{issue.label}</strong>
            <span className={issue.fixable ? "font-semibold" : "text-[#7a5b00]"}>
              {issue.fixable ? "Sugestie aplicabilă sigur" : "De verificat pe original"}
            </span>
          </span>
          {open ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
        </button>
        {open && (
          <div className="border-t border-[var(--border)] px-3 py-2.5">
            <p className="leading-snug">{issue.messages[0]}</p>
            {issue.proposal && (
              <p className="mt-1 leading-snug text-[var(--dim)]">{issue.proposal}</p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {issue.fixable && (
                <button type="button" disabled={busy}
                  onClick={() => {
                    void api.recordLearningEvents({
                      documentId: docId, documentTitle: docTitle,
                      events: [{ clientEventId: `sug-acc-${Date.now()}`, kind: "sugestie_acceptata",
                        summary: `Sugestie acceptată: ${issue.label}`, detailJson: "{}",
                        beforeJson: "", afterJson: "", elementId: "",
                        elementIndex: issue.index, selectionLabel }],
                    }).catch(() => undefined);
                    const result = onApplySuggestion(issue);
                    setSuggestionState((prev) => ({
                      ...prev, [key]: isStudent ? "proposed" : "applied",
                    }));
                    confirmInChat(`Aplică sugestia: ${issue.label}`, result);
                    if (!later) advanceAfterSheet(issue);
                    else setExpandedSheetKey(null);
                  }}
                  className="flex items-center gap-1 rounded-full bg-[#facc15] px-3.5 py-2 font-semibold text-[#422006] disabled:opacity-45">
                  <Check size={14} /> Aplică
                </button>
              )}
              <button type="button" disabled={busy}
                onClick={() => {
                  void api.recordLearningEvents({
                    documentId: docId, documentTitle: docTitle,
                    events: [{ clientEventId: `sug-rej-${Date.now()}`, kind: "sugestie_respinsa",
                      summary: `Sugestie respinsă: ${issue.label}`, detailJson: "{}",
                      beforeJson: "", afterJson: "", elementId: "",
                      elementIndex: issue.index, selectionLabel }],
                  }).catch(() => undefined);
                  setSuggestionState((prev) => ({ ...prev, [key]: "rejected" }));
                  if (!later) advanceAfterSheet(issue);
                  else setExpandedSheetKey(null);
                }}
                className="rounded-full border border-[var(--border)] px-3.5 py-2 disabled:opacity-45">
                Respinge
              </button>
              <button type="button" disabled={busy}
                onClick={() => {
                  setSuggestionState((prev) => ({
                    ...prev, [key]: later ? "rejected" : "later",
                  }));
                  if (!later) advanceAfterSheet(issue);
                  else setExpandedSheetKey(null);
                }}
                className="rounded-full border border-[var(--border)] px-3.5 py-2 disabled:opacity-45">
                {later ? "Respinge definitiv" : "Mai târziu"}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const fixableCount = pendingSuggestions.filter((issue) => issue.fixable).length;
  const visibleFlags = showAllFlags
    ? pendingSuggestions : pendingSuggestions.slice(0, 3);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-0.5 lg:gap-3">
      {true && (
        // Pe telefon, cu chatul închis, rămân antetul, căutarea
        // prioritară și câmpul de scriere; acțiunile și conversația
        // apar la „Mărește”, ca paleta și partitura să aibă loc.
        // Sugestiile galbene au butonul lor în bara de sus și
        // secțiunea lor mai jos, doar cu fereastra deschisă.
        <div className="shrink-0">
          <form aria-label="Căutare în chat, corpus și teorie"
            onSubmit={(e) => { e.preventDefault(); void runChatSearch(); }}
            className="flex items-center gap-1.5 rounded-full border-2 border-[var(--gold)] bg-[var(--surface-2)] px-2.5 py-0 lg:px-3 lg:py-1.5">
            <Search size={16} aria-hidden className="shrink-0 text-[var(--gold)]" />
            <label className="sr-only" htmlFor="chat-search">Caută în chat, corpus și teorie</label>
            <input id="chat-search" {...FIELDS.searchTheory.query} value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              placeholder="Caută în chat, corpus, teorie…"
              className="min-w-0 flex-1 bg-transparent font-ui text-sm outline-none" />
            <button type="submit" disabled={searching || !chatSearch.trim()}
              className="shrink-0 rounded-full bg-[var(--gold)] px-3 py-1 font-ui text-xs font-bold text-black disabled:opacity-45">
              {searching ? "Caut…" : "Caută"}
            </button>
          </form>
          <div className={`mt-1.5 flex-wrap gap-1.5 font-ui text-xs ${expanded ? "flex" : "hidden"} lg:flex`} aria-label="Acțiuni separate ale chatului">
            <button type="button" onClick={onToggleSuggestions}
              aria-pressed={suggestionsOpen}
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 font-semibold ${suggestionsOpen ? "bg-[#facc15] text-[#422006]" : "border border-[var(--border)]"}`}>
              <Flag size={13} fill={suggestionsOpen ? "currentColor" : "none"} aria-hidden />
              Sugestii{suggestionsOpen && pendingSuggestions.length > 0 ? ` (${pendingSuggestions.length})` : ""}
            </button>
            {hasSelection && selectionLyrics.trim() && (
              <button type="button" disabled={busy}
                onClick={() => { onExpand(); diortosi.mutate(); }}
                className="rounded-full border border-[var(--border)] px-3 py-1.5 font-medium disabled:opacity-45">
                Diortosește selecția
              </button>
            )}
            {canUndo && (
              <button type="button" disabled={busy}
                onClick={() => confirmInChat("Anulează ultima schimbare (Undo)", onUndo())}
                className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 font-medium disabled:opacity-45">
                <RotateCcw size={13} /> Undo
              </button>
            )}
          </div>
        </div>
      )}
      {suggestionsOpen && pendingSuggestions.length > 0 && (
        <section aria-label="Fereastra de sugestii galbene"
          className="suggestion-yellow shrink-0 rounded-xl border px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="flex items-center gap-1.5 font-ui text-[13px] font-bold">
              <Flag size={14} fill="currentColor" aria-hidden />
              Sugestii ({pendingSuggestions.length})
<span className="hidden font-normal text-[var(--dim)] sm:inline">
                {fixableCount > 0
                  ? `${fixableCount} se pot aplica sigur, restul de verificat pe original`
                  : "toate de verificat pe original"}
              </span>
            </p>
            <span className="ml-auto flex items-center gap-1.5">
              {fixableCount > 0 && (
                <button type="button" disabled={busy}
                  onClick={() => void runStaged(
                    "Aplică sugestiile sigure",
                    ["Verific sugestiile", "Aplic ce e sigur", "Gata"],
                    onCorrectAll)}
                  className="rounded-full bg-[#facc15] px-3 py-1.5 font-ui text-xs font-semibold text-[#422006] disabled:opacity-45">
                  Aplică sugestiile sigure
                </button>
              )}
              {canUndo && (
                <button type="button" disabled={busy}
                  onClick={() => confirmInChat("Anulează ultima schimbare (Undo)", onUndo())}
                  aria-label="Anulează ultima schimbare (Undo)"
                  className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 font-ui text-xs font-medium disabled:opacity-45">
                  <RotateCcw size={13} /> Undo
                </button>
              )}
            </span>
          </div>
          <div className={`${expanded ? "flex" : "hidden"} mt-2 flex-col gap-1.5 lg:flex`}>
            <div className={`flex flex-col gap-1.5 ${showAllFlags ? "max-h-64 overflow-y-auto pr-1" : ""}`}>
              {visibleFlags.map((issue) => renderFlagSheet(issue))}
            </div>
            {(pendingSuggestions.length > 3 || laterSuggestions.length > 0) && (
              <button type="button"
                onClick={() => { setShowAllFlags((v) => !v); setShowLater((v) => !v); }}
                aria-expanded={showAllFlags}
                className="self-start rounded-full border border-[var(--border)] px-3 py-1.5 font-ui text-xs font-medium">
                {showAllFlags
                  ? "Arată mai puține"
                  : `Vezi toate (${pendingSuggestions.length + laterSuggestions.length})`}
              </button>
            )}
            {showLater && laterSuggestions.length > 0 && (
              <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto pr-1">
                <p className="font-ui text-xs font-semibold text-[var(--dim)]">
                  Amânate ({laterSuggestions.length})
                </p>
                {laterSuggestions.map((issue) => renderFlagSheet(issue, true))}
              </div>
            )}
          </div>
        </section>
      )}
      {pendingSuggestions.length === 0 && canUndo && (
        <div className={`${expanded ? "flex" : "hidden"} shrink-0 justify-end lg:flex`}>
          <button type="button" disabled={busy}
            onClick={() => confirmInChat("Anulează ultima schimbare (Undo)", onUndo())}
            aria-label="Anulează ultima schimbare (Undo)"
            className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 font-ui text-xs font-medium disabled:opacity-45">
            <RotateCcw size={13} /> Undo
          </button>
        </div>
      )}

      {showChatSettings && (
        <div className="no-print fixed inset-0 z-40 flex justify-end bg-black/45"
          role="dialog" aria-modal="true"
          aria-label="Dezvoltator: subagenți, analize, profil și evoluție"
          onClick={onCloseChatSettings}>
        <div className="task-sidebar flex h-full w-[min(560px,100%)] flex-col gap-2 overflow-y-auto border-l border-[var(--border)] bg-[var(--surface)] p-3 shadow-2xl"
          onClick={(e) => e.stopPropagation()}>
      <div className="flex shrink-0 items-center gap-2">
        <strong className="font-ui text-sm">Dezvoltator</strong>
        <span className="min-w-0 flex-1 truncate font-ui text-[11px] text-[var(--dim)]">
          subagenți, analize, profil — partitura și chatul rămân întregi dedesubt
        </span>
        <button type="button" onClick={onCloseChatSettings}
          aria-label="Închide panoul Dezvoltator"
          className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1 font-ui text-xs font-medium">
          <ArrowLeft size={13} aria-hidden /> Înapoi la Chat
        </button>
      </div>
      {/* Starea modelului, într-o singură linie curată */}
      <p role="status" aria-label="Starea modelului AI"
        className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 font-ui text-[11px] leading-snug">
        <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-green-600" />
        <span>
          <strong>Muse</strong> conectat · {modelProfileLabel(modelProfile)}
          <span className="hidden lg:inline">
            {" "}· corpus {corpusCount} + Theoreticon Mega (
            {theoryRules.toLocaleString("ro-RO")} reguli)
            {confirmedPresets > 0
              ? ` + ${confirmedPresets} ${confirmedPresets === 1 ? "corecție confirmată" : "corecții confirmate"}`
              : ""}
            {evolutionData
              ? ` · evoluție v${evolutionData.version}`
              : ""}
          </span>
        </span>
        <button type="button" onClick={onOpenLocalModel}
          className="font-semibold text-[var(--accent)] underline underline-offset-2">
          Modelul local<span className="hidden lg:inline">, pe calculatorul tău</span>
        </button>
      </p>

      {/* Secțiunea de setări a chatului: profil + evoluție automată */}
      {showChatSettings && (
        <section ref={chatSettingsRef} aria-label="Setările chatului: profilul modelului și evoluția automată"
          className="chat-msg-in rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 font-ui text-sm">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
            Profilul modelului
          </h3>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5" role="group"
            aria-label="Alege profilul modelului">
            <button type="button" aria-pressed={!isStudent}
              onClick={() => switchProfile("administrator")}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold ${!isStudent ? "bg-[var(--rubric)] text-white" : "border border-[var(--border)] bg-[var(--surface)]"}`}>
              <ShieldCheck size={15} /> Administrator
            </button>
            <button type="button" aria-pressed={isStudent}
              onClick={() => switchProfile("student")}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold ${isStudent ? "bg-[var(--gold)] text-black" : "border border-[var(--border)] bg-[var(--surface)]"}`}>
              <GraduationCap size={15} /> Student
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-snug text-[var(--dim)]">
            {isStudent
              ? "Studentul învață: nu aplică singur corecții, explică pedagogic (cu figurinele din toolbar), întreabă și înregistrează corecțiile tale ca lecții."
              : "Administratorul corectează partitura/textul, fidel Theoreticon, martirii strict, cu raport și Undo; nesigurul doar propus."}
          </p>
          {!isStudent && (
            <div className="mt-2 grid gap-1.5 text-[13px]">
              <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
                <input type="checkbox" checked={adminPerms.canCorrectScore}
                  aria-label="Administratorul poate corecta partitura"
                  onChange={(e) => onAdminPermsChange({ canCorrectScore: e.target.checked })} />
                Poate corecta partitura
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
                <input type="checkbox" checked={adminPerms.canCorrectText}
                  aria-label="Administratorul poate corecta textul"
                  onChange={(e) => onAdminPermsChange({ canCorrectText: e.target.checked })} />
                Poate corecta textul
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
                <input type="checkbox" checked={adminPerms.strictMartyriae}
                  aria-label="Administratorul verifică martiriile strict, după Theoreticon"
                  onChange={(e) => onAdminPermsChange({ strictMartyriae: e.target.checked })} />
                Verifică martiriile strict
              </label>
              <p className="text-[11px] leading-snug text-[var(--dim)]">
                Permisiune oprită = doar raport și propuneri. Martiriile se
                corectează doar cu confirmarea ta.
              </p>
            </div>
          )}

          <h3 className="mt-3 text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
            Evoluția automată
          </h3>
          <div role="status" aria-label="Starea evoluției automate"
            className="mt-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-[13px] leading-snug">
            {evolution.isPending && <p>Încarc starea evoluției…</p>}
            {evolutionData && (
              <>
                <p>
                  <strong>Versiunea {evolutionData.version}</strong>
                  {pipeline ? <> · pipeline local v{pipeline.version}</> : null}
                  {" "}· {evolutionData.totalEvents} lecții în istoric
                  {" "}· {evolutionData.confirmedPresets} preseturi confirmate
                  {evolutionData.proposedPresets > 0
                    ? ` · ${evolutionData.proposedPresets} propuse spre confirmare`
                    : ""}
                </p>
                <p className="mt-1">
                  {runEvolution.isPending
                    ? "Evoluția rulează acum, singură…"
                    : evolutionData.due
                      ? `Am ${evolutionData.newEvents} lecții noi — pornesc singur actualizarea.`
                      : `${evolutionData.newEvents} din ${evolutionData.threshold} lecții noi de la ultimul profil; la ${evolutionData.threshold} mă actualizez singur (sau la deschidere, când pragul e atins). Fiecare corecție, mutare, preset și document nou intră automat în setul de învățare.`}
                </p>
                {evaluation ? (
                  <p className="mt-1">
                    Ultima evaluare pe setul-test neatins ({evaluation.testItems}{" "}
                    documente-test): neume{" "}
                    <strong>{evaluation.neumePercent ?? "nemăsurat"}%</strong> ·
                    martirii <strong>{evaluation.martyriaPercent ?? "nemăsurat"}%</strong> ·
                    silabe <strong>{evaluation.syllablePercent ?? "nemăsurat"}%</strong>
                    {evaluation.blocked
                      ? <><br /><strong>Ultima actualizare a fost blocată:</strong>{" "}
                          {evaluation.reason} Profilul vechi rămâne activ.</>
                      : <><br />Fără scădere — actualizarea s-a aplicat.</>}
                  </p>
                ) : (
                  <p className="mt-1 text-[var(--dim)]">
                    Evaluarea cu cifre (neume/martirii/silabe %) vine din
                    pipeline-ul local, pe setul-test neatins din test/;
                    actualizarea se aplică automat doar dacă evaluarea nu
                    scade, altfel se blochează și îți spun de ce.
                  </p>
                )}
                {evolutionData.history.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 text-xs text-[var(--dim)]">
                    {evolutionData.history.slice(0, 3).map((entry, i) => (
                      <li key={i}>
                        {new Date(entry.at).toLocaleDateString("ro-RO")} —{" "}
                        {entry.blocked ? <strong>blocată: </strong> : null}
                        {entry.summary}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {runEvolution.isPending && (
              <div className="mt-2">
                <ProgressBubble percent={evolutionProgress.percent}
                  stageLabel={`${evolutionProgress.stageLabel} (${Math.round(evolutionProgress.elapsedSec)}s)`} />
              </div>
            )}
            <button type="button" disabled={runEvolution.isPending}
              onClick={() => runEvolution.mutate(true)}
              className="mt-2 flex items-center gap-1 rounded-full border border-[var(--gold)] px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45">
              <Brain size={13} /> Actualizează evoluția acum
            </button>
          </div>
        </section>
      )}

          {!showChatSettings && (
            <button type="button" onClick={onOpenChatSettings}
              className="flex items-center gap-1.5 self-start rounded-full border border-[var(--border)] px-2.5 py-1.5 font-ui text-xs font-medium">
              <Settings size={13} aria-hidden />
              Profilul modelului și evoluția automată
            </button>
          )}
      {/* Subagenții, în spate (fila Dezvoltator): lucrează în fundal,
          fiecare cu starea lui; greșelile găsite apar în Chat ca
          sheet-uri cu steguleț roșu. */}
      <div aria-label="Subagenți de analiză">
        <div className="mb-1 flex items-center gap-2">
          <p className="font-ui text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Subagenți de analiză — în spate
          </p>
          <button type="button" onClick={runAgents}
            className="rounded-full border border-[var(--border)] px-2 py-0.5 font-ui text-[11px] font-medium">
            Pornește analiza
          </button>
          {correctionSuggestions.length > 0 && (
            <button type="button" onClick={() => onStartVideo()}
              title="Redă animat, pas cu pas în partitură, toate corecturile propuse (înainte → după), cu Play/Pauză și progres %"
              className="flex items-center gap-1 rounded-full bg-[var(--gold)] px-2 py-0.5 font-ui text-[11px] font-semibold text-black">
              <Play size={11} /> Analiză video
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1">
          {ANALYSIS_AGENTS.map((agent) => {
            const status = agentStatus[agent.id];
            const count = agentCount(agent.id);
            const analysisId: AnalysisId = agent.id === "martirii" ? "martirii"
              : agent.id === "asezare" ? "temporale"
              : agent.id === "text" ? "text"
              : agent.id === "cadente" ? "cadenta" : "corpus";
            const suggestion = analysisSuggestions.find(
              (item) => item.id === analysisId);
            return (
              <button key={agent.id} type="button" disabled={busy}
                onClick={() => void runStaged(
                  `${agent.name}: ${suggestion?.label ?? agent.task}`,
                  suggestion?.stages ?? ["Citesc partitura", "Analizez în cod", "Raportez cu citări"],
                  () => onRunAnalysis(analysisId))}
                aria-label={`Subagent ${agent.name}: ${agent.task}. ${status.state === "gata" ? `Gata, ${count} sugestii` : status.state === "lucru" ? `În lucru, ${status.percent}%` : "În așteptare"}`}
                className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-left font-ui text-xs disabled:opacity-45">
                <span className="shrink-0 font-semibold">{agent.name}</span>
                <span className="hidden min-w-0 flex-1 truncate text-[var(--dim)] sm:block">
                  {agent.task}
                </span>
                <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
                  <span className="block h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${status.percent}%` }} />
                </span>
                <span className="shrink-0 font-medium" role="status">
                  {status.state === "gata"
                    ? `gata · ${count} ${count === 1 ? "sugestie" : "sugestii"}`
                    : status.state === "lucru"
                      ? `în lucru ${status.percent}%`
                      : "în așteptare"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Planșa de antrenare a semnelor + modelul structural
          prestabilit Diez, în spate; fața rămâne minimalistă,
          cu un singur buton „Planșă” în toolbar. */}
      {signBoardPanel}

      <TrainingPanel onNotice={onNotice} />

      {/* Sugestiile de corectură ale subagenților: elementul se
          selectează automat la apăsare, explicația cu citare,
          Aplică / Respinge / Mai târziu și analiza video. Raportul
          Axion (24) stă grupat pe subagent, deasupra verificării
          curente; nimic nu se aplică fără confirmarea lui Stefan. */}
      {agentsRan && (
        <div aria-label="Sugestii de corectură">
          <div className="mb-1 flex items-center gap-2">
            <p className="font-ui text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
              Sugestii de corectură ({pendingSuggestions.length})
            </p>
            {reportSuggestions.length > 0 && (
              <button type="button" disabled={busy}
                onClick={() => onStartVideo(reportSuggestions[0])}
                title="Redă animat cele 24 de sugestii din raport, pas cu pas în partitură, înainte → după, cu Play/Pauză și progres %"
                className="flex items-center gap-1 rounded-full bg-[var(--gold)] px-2 py-0.5 font-ui text-[11px] font-semibold text-black disabled:opacity-45">
                <Play size={11} /> Video raport ({reportSuggestions.length})
              </button>
            )}
          </div>
          {pendingSuggestions.length === 0 && laterSuggestions.length === 0 ? (
            <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 font-ui text-xs">
              Nicio sugestie de corectură: subagenții nu au găsit probleme.
            </p>
          ) : (
            <>
              {(() => {
                const renderCard = (issue: ScoreIssue) => {
                  const key = suggestionKey(issue);
                  const agentName = ANALYSIS_AGENTS.find(
                    (agent) => agent.id === issue.agent)?.name ?? issue.agent;
                  return (
                    <div key={key}
                      className="rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-2 font-ui text-xs">
                      <button type="button" disabled={busy}
                        onClick={() => onSelectSuggestion(issue)}
                        aria-label={`Selectează în partitură: ${issue.label}`}
                        className="block w-full text-left disabled:opacity-45">
                        <strong>{issue.label}</strong>
                        <span className="text-[var(--dim)]">
                          {" "}· {agentName} · {issue.severity}
                          {issue.confidence ? ` · încredere ${issue.confidence}` : ""}
                        </span>
                        <span className="mt-0.5 block leading-snug">
                          {issue.messages[0]}
                        </span>
                        {issue.proposal && (
                          <span className="mt-0.5 block leading-snug text-[var(--dim)]">
                            Propunerea: {issue.proposal}
                          </span>
                        )}
                      </button>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {issue.fixable ? (
                        <button type="button" disabled={busy}
                          onClick={() => {
                            const result = onApplySuggestion(issue);
                            setSuggestionState((prev) => ({
                              ...prev,
                              [key]: isStudent ? "proposed" : "applied",
                            }));
                            confirmInChat(`Aplică sugestia: ${issue.label}`, result);
                          }}
                          className="rounded-full bg-[var(--accent)] px-2.5 py-1 font-semibold text-[var(--on-accent)] disabled:opacity-45">
                          Corectează
                        </button>
                        ) : (
                          <span className="font-medium text-[var(--dim)]">
                            De verificat pe original
                          </span>
                        )}
                        <button type="button" disabled={busy}
                          onClick={() => {
                            onSelectSuggestion(issue);
                            onStartVideo(issue);
                          }}
                          title="Redă animat corectura în partitură, înainte → după, cu Play/Pauză și progres %"
                          className="flex items-center gap-1 rounded-full bg-[var(--gold)] px-2.5 py-1 font-semibold text-black disabled:opacity-45">
                          <Play size={11} /> Analiză video
                        </button>
                        <button type="button" disabled={busy}
                          onClick={() => setSuggestionState((prev) => ({
                            ...prev, [key]: "rejected",
                          }))}
                          className="rounded-full border border-[var(--border)] px-2.5 py-1 disabled:opacity-45">
                          Respinge
                        </button>
                        <button type="button" disabled={busy}
                          onClick={() => setSuggestionState((prev) => ({
                            ...prev, [key]: showLater ? "rejected" : "later",
                          }))}
                          className="rounded-full border border-[var(--border)] px-2.5 py-1 disabled:opacity-45">
                          {showLater ? "Respinge definitiv" : "Mai târziu"}
                        </button>
                      </div>
                    </div>
                  );
                };
                if (showLater) {
                  return laterSuggestions.length > 0 ? (
                    <div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
                      {laterSuggestions.map(renderCard)}
                    </div>
                  ) : null;
                }
                return (
                  <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
                    {reportSuggestions.length > 0 && (
                      <>
                        <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 font-ui text-[11px] leading-snug">
                          {AXION_REPORT_SUMMARY}
                        </p>
                        {ANALYSIS_AGENTS.map((agent) => {
                          const group = pendingReport.filter(
                            (issue) => issue.agent === agent.id);
                          if (group.length === 0) return null;
                          return (
                            <div key={agent.id} className="flex flex-col gap-1.5">
                              <p className="font-ui text-[11px] font-bold text-[var(--dim)]">
                                {agent.name} — raport ({group.length})
                              </p>
                              {group.map(renderCard)}
                            </div>
                          );
                        })}
                      </>
                    )}
                    {pendingGeneric.length > 0 && (
                      <>
                        <p className="font-ui text-[11px] font-bold text-[var(--dim)]">
                          Din verificarea curentă ({pendingGeneric.length})
                        </p>
                        {pendingGeneric.slice(0, 12).map(renderCard)}
                        {pendingGeneric.length > 12 && (
                          <p className="font-ui text-[11px] text-[var(--dim)]">
                            … și încă {pendingGeneric.length - 12} sugestii — butonul
                            „Greșeli” te duce pe rând la toate.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}
            </>
          )}
          {laterSuggestions.length > 0 && (
            <button type="button" onClick={() => setShowLater((v) => !v)}
              aria-expanded={showLater}
              className="mt-1 self-start rounded-full border border-[var(--border)] px-2.5 py-1 font-ui text-[11px] font-medium">
              {showLater
                ? "Arată sugestiile curente"
                : `Mai târziu (${laterSuggestions.length})`}
            </button>
          )}
        </div>
      )}


      {/* Sugestii de analiză, generate din partitura deschisă și
          selecție: apăsarea rulează analiza cu progres % și raport
          scurt cu citări. */}
      <div aria-label="Sugestii de analiză">
        <p className="mb-1 font-ui text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
          Sugestii de analiză
        </p>
        <div className="flex flex-wrap gap-1 font-ui text-xs">
          {analysisSuggestions.map((suggestion) => (
            <button key={suggestion.id} type="button" disabled={busy}
              title={suggestion.hint}
              aria-label={`Analiză: ${suggestion.label}. ${suggestion.hint}`}
              onClick={() => {
                if (suggestion.id === "greseli") onOpenIssues();
                void runStaged(suggestion.label, suggestion.stages,
                  () => onRunAnalysis(suggestion.id));
              }}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 disabled:opacity-45 ${suggestion.id === "greseli" ? "border border-[var(--rubric)] font-semibold text-[var(--rubric)]" : "border border-[var(--gold)] font-medium"}`}>
              {suggestion.id === "greseli"
                ? <TriangleAlert size={13} /> : <Search size={13} />}
              {suggestion.label}
            </button>
          ))}
        </div>
      </div>

        </div>
        </div>
      )}

      <div ref={scrollRef}
        className={`chat-scroll min-h-16 flex-col gap-2 overflow-y-auto pr-1 lg:flex ${expanded ? "flex min-h-0 flex-1" : "hidden lg:min-h-0 lg:flex-1"}`}
        aria-label="Conversația cu asistentul psaltic">
        {messages.length === 0 && (
          <p className="chat-msg-in mr-4 rounded-2xl rounded-bl-md bg-[var(--surface-2)] px-3.5 py-2.5 text-[15px] leading-relaxed">
            {pendingSuggestions.length > 0
              ? (isStudent
                ? "Sunt studentul tău: verific și îți explic, nu aplic nimic singur. "
                  + "Sugestiile galbene apar doar când deschizi fereastra „Sugestii”; întreabă-mă aici orice."
                : "Partitura e curată la scriere. Sugestiile galbene apar doar când deschizi fereastra „Sugestii”. "
                  + "Întreabă-mă aici orice.")
              : "Nicio sugestie pentru partitura aceasta. "
                + "Întreabă-mă aici orice."}
          </p>
        )}
        {messages.map((message, i) => (
          <div key={i} className={`chat-msg-in px-3.5 py-2.5 text-[15px] leading-relaxed ${
            message.role === "user"
              ? "ml-10 rounded-2xl rounded-br-md bg-[var(--accent)] text-[var(--on-accent)]"
              : "mr-4 rounded-2xl rounded-bl-md bg-[var(--surface-2)]"
          }`}>
            {message.selectionLabel && message.role === "user" && (
              <p className="mb-1 font-ui text-[11px] font-semibold opacity-85">{message.selectionLabel}</p>
            )}
            <p className="whitespace-pre-wrap">{renderChatText(message.content)}</p>
          </div>
        ))}
        {staged && (
          <ProgressBubble percent={staged.percent} stageLabel={staged.stageLabel}
            doneLabel="Gata" />
        )}
        {chat.isPending && (
          <ProgressBubble percent={chatProgress.percent}
            stageLabel={`${chatProgress.stageLabel} (${Math.round(chatProgress.elapsedSec)}s)`} />
        )}
        {diortosi.isPending && (
          <ProgressBubble percent={diortosiProgress.percent}
            stageLabel={`${diortosiProgress.stageLabel} (${Math.round(diortosiProgress.elapsedSec)}s)`} />
        )}
        {!busy && doneFlash && (
          <ProgressBubble percent={100} stageLabel="" doneLabel={doneFlash} />
        )}
      </div>

      {hasSelection && (
        <p role="status" aria-label="Selecția curentă din partitură"
          className={`${expanded ? "flex" : "hidden"} shrink-0 items-center gap-2 rounded-lg border border-[var(--gold)] bg-[var(--gold-soft)] px-3 py-2 font-ui text-xs leading-snug lg:flex`}>
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--gold)]" />
          <span className="min-w-0">
            <strong>{selectionLabel}</strong>
            {" · "}nota calculată <strong className="text-[var(--rubric)]">{noteLabelRo(computedNoteName)}</strong>
          </span>
        </p>
      )}

      {pendingStudentLabel && (
        <button type="button" disabled={busy}
          onClick={() => void runStaged(
            `Aplică totuși: ${pendingStudentLabel}`,
            ["Citesc propunerea", "Aplic", "Gata"],
            onApplyStudentProposal)}
          className="flex shrink-0 items-center justify-center gap-1 rounded-full bg-[var(--accent)] px-4 py-2.5 font-ui text-sm font-semibold text-[var(--on-accent)] disabled:opacity-45">
          <Check size={15} /> Aplică totuși ({pendingStudentLabel})
        </button>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(input); }}
        className="flex shrink-0 items-center gap-1.5">
        <label className="sr-only" htmlFor="chat-input">Întreabă asistentul psaltic</label>
        <input id="chat-input" {...FIELDS.chat.message} value={input} onChange={(e) => setInput(e.target.value)}
          placeholder={hasSelection ? "Întreabă despre selecție…" : "Scrie întrebarea aici…"}
          className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 font-ui text-sm outline-none focus:border-[var(--accent)] lg:px-4 lg:py-2.5" />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Trimite mesajul"
          className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 font-ui text-sm font-semibold text-[var(--on-accent)] disabled:opacity-45 lg:px-4 lg:py-2.5">
          <Send size={16} /> Trimite
        </button>
      </form>
      {/* Bara de stare ca în VS Code: mică, jos — modelul ales
          (Muse / Diez v1.0), profilul și starea, fără aglomerare. */}
      <div aria-label="Bara de stare a chatului"
        className="flex shrink-0 items-center gap-2 border-t border-[var(--border)] pt-1 font-mono text-[11px] leading-none text-[var(--dim)]">
        <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${busy ? "bg-[var(--gold)]" : "bg-green-600"}`} />
        <label className="sr-only" htmlFor="chat-model">Model chat</label>
        <select id="chat-model" value={chatModel}
          aria-label="Model chat: Muse sau Diez v1.0"
          title="Alege modelul chatului, ca în VS Code: Muse conectat sau Diez v1.0 local"
          onChange={(e) => chooseChatModel(e.target.value as "muse" | "diez")}
          className="min-h-0 shrink-0 rounded border border-[var(--border)] bg-[var(--surface-2)] px-1 py-0.5 font-mono text-[11px] text-[var(--text)]">
          <option value="muse">Muse</option>
          <option value="diez">Diez v1.0</option>
        </select>
        <span className="min-w-0 flex-1 truncate">
          {chatModel === "diez" ? "local · structural" : "conectat"}
          {" · "}{modelProfileLabel(modelProfile)}
        </span>
        <span role="status" className="shrink-0">{busy ? "lucrează…" : "gata"}</span>
      </div>
    </div>
  );
}

function GlossaryPanel({ state }: { state: State }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [greek, setGreek] = useState("");
  const [romanian, setRomanian] = useState("");
  const [category, setCategory] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ["state"] });

  const saveEntry = useMutation({
    mutationFn: () => api.saveGlossaryEntry({
      id: editingId, greek: greek.trim(), romanian: romanian.trim(),
      category: category.trim(), source: editingId ? "editat de psalt" : "adăugat de psalt", notes: "",
    }),
    onSuccess: () => { setGreek(""); setRomanian(""); setCategory(""); setEditingId(null); setError(""); invalidate(); },
    onError: () => setError("Intrarea nu a putut fi salvată."),
  });
  const deleteEntry = useMutation({
    mutationFn: (id: number) => api.deleteGlossaryEntry({ id }),
    onSuccess: invalidate, onError: () => setError("Ștergerea a eșuat."),
  });
  const savePhrase = useMutation({
    mutationFn: (args: { greek: string; romanian: string }) =>
      api.savePhrase({ id: null, ...args, source: "adăugat de psalt" }),
    onSuccess: invalidate, onError: () => setError("Fraza nu a putut fi salvată."),
  });
  const deletePhrase = useMutation({
    mutationFn: (id: number) => api.deletePhrase({ id }),
    onSuccess: invalidate, onError: () => setError("Ștergerea frazei a eșuat."),
  });

  const [phraseGreek, setPhraseGreek] = useState("");
  const [phraseRomanian, setPhraseRomanian] = useState("");
  const [pasteText, setPasteText] = useState("");

  const filtered = state.glossary.filter((entry) =>
    !search || `${entry.greek} ${entry.romanian} ${entry.category}`.toLowerCase().includes(search.toLowerCase()));

  const importPaste = async () => {
    const lines = pasteText.split("\n").map((l) => l.trim()).filter(Boolean);
    let added = 0;
    for (const line of lines) {
      const parts = line.split(/\t|;|=/).map((p) => p.trim());
      if (parts.length >= 2 && parts[0] && parts[1]) {
        await api.saveGlossaryEntry({
          id: null, greek: parts[0], romanian: parts[1],
          category: parts[2] ?? "", source: "importat prin lipire", notes: "",
        }).catch(() => undefined);
        added += 1;
      }
    }
    setPasteText("");
    setError(added > 0 ? `Am importat ${added} intrări în glosar.` : "Nicio linie validă: format «greacă = română», câte una pe rând.");
    invalidate();
  };

  return (
    <div className="flex flex-col gap-3 font-ui text-sm">
      <p className="leading-snug text-[var(--dim)]">
        Glosarul în stilul edițiilor Evanghelismos și al diortosirilor tale. Chatul și diortosirea îl
        folosesc obligatoriu; corectează-l liber — fiecare intrare îmbunătățește traducerile următoare.
      </p>
      <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5">
        <Search size={16} aria-hidden />
        <span className="sr-only">Caută în glosar</span>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Caută termen grecesc sau românesc…"
          className="min-w-0 flex-1 bg-transparent outline-none" />
      </label>
      <ul className="flex flex-col divide-y divide-[var(--border)]">
        {filtered.map((entry) => (
          <li key={entry.id} className="py-1.5">
            <p className="leading-snug">
              <span className="font-greek text-[16px] font-semibold">{entry.greek}</span>
              {" = "}
              <span>{entry.romanian}</span>
            </p>
            <p className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--dim)]">
              <span>{entry.category}{entry.source ? ` · ${entry.source}` : ""}</span>
              <button type="button" className="underline" onClick={() => {
                setEditingId(entry.id); setGreek(entry.greek); setRomanian(entry.romanian); setCategory(entry.category);
              }}>Editează</button>
              <button type="button" className="text-[var(--accent)] underline"
                onClick={() => deleteEntry.mutate(entry.id)}>Șterge</button>
            </p>
          </li>
        ))}
        {filtered.length === 0 && <li className="py-2 text-[var(--dim)]">Niciun termen găsit.</li>}
      </ul>

      <form className="rounded-lg border border-[var(--border)] p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!greek.trim() || !romanian.trim()) { setError("Completează termenul grecesc și traducerea românească."); return; }
          saveEntry.mutate();
        }}>
        <p className="font-semibold">{editingId ? "Editează intrarea" : "Adaugă termen în glosar"}</p>
        <label className="mt-1 block text-xs">Greacă
          <input {...FIELDS.saveGlossaryEntry.greek} value={greek} onChange={(e) => setGreek(e.target.value)} aria-label="Termen grecesc"
            className="font-greek mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[15px]" />
        </label>
        <label className="mt-1 block text-xs">Română (diortosirea ta)
          <input {...FIELDS.saveGlossaryEntry.romanian} value={romanian} onChange={(e) => setRomanian(e.target.value)} aria-label="Traducere românească"
            className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
        </label>
        <label className="mt-1 block text-xs">Categorie / piesă
          <input {...FIELDS.saveGlossaryEntry.category} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Categorie"
            className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
        </label>
        <div className="mt-2 flex gap-2">
          <button type="submit" disabled={saveEntry.isPending}
            className="rounded-lg bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--on-accent)]">
            {editingId ? "Salvează" : "Adaugă"}
          </button>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(null); setGreek(""); setRomanian(""); setCategory(""); }}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5">Anulează</button>
          )}
        </div>
      </form>

      <details className="rounded-lg border border-[var(--border)] p-2">
        <summary className="cursor-pointer font-semibold">Importă glosar prin lipire</summary>
        <label className="mt-1 block text-xs">Câte o intrare pe rând: «greacă = română»
          <textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={4}
            aria-label="Lipește intrări de glosar"
            className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
        </label>
        <button type="button" onClick={() => void importPaste()}
          className="mt-1 rounded-lg border border-[var(--border)] px-3 py-1.5">Importă liniile</button>
      </details>

      <section>
        <h3 className="font-semibold">Memorie de fraze ({state.phrases.length})</h3>
        <p className="text-xs leading-snug text-[var(--dim)]">
          Fraze cunoscute greacă–română. Dacă fraza e aici, diortosirea o folosește pe aceasta, nu traduce liber.
        </p>
        <ul className="mt-1 flex flex-col gap-2">
          {state.phrases.map((phrase) => (
            <li key={phrase.id} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2">
              <p className="font-greek text-[15px] leading-snug">{phrase.greek}</p>
              <p className="leading-snug">{phrase.romanian}</p>
              <p className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-[var(--dim)]">
                <span>{phrase.source}</span>
                <button type="button" className="text-[var(--accent)] underline"
                  onClick={() => deletePhrase.mutate(phrase.id)}>Șterge</button>
              </p>
            </li>
          ))}
        </ul>
        <form className="mt-2 rounded-lg border border-[var(--border)] p-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!phraseGreek.trim() || !phraseRomanian.trim()) { setError("Completează fraza grecească și cea românească."); return; }
            savePhrase.mutate({ greek: phraseGreek.trim(), romanian: phraseRomanian.trim() });
            setPhraseGreek(""); setPhraseRomanian("");
          }}>
          <p className="font-semibold">Adaugă pereche de fraze</p>
          <label className="mt-1 block text-xs">Fraza grecească
            <textarea {...FIELDS.savePhrase.greek} value={phraseGreek} onChange={(e) => setPhraseGreek(e.target.value)} rows={2}
              aria-label="Fraza grecească"
              className="font-greek mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[15px]" />
          </label>
          <label className="mt-1 block text-xs">Diortosirea românească
            <textarea {...FIELDS.savePhrase.romanian} value={phraseRomanian} onChange={(e) => setPhraseRomanian(e.target.value)} rows={2}
              aria-label="Fraza românească"
              className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
          </label>
          <button type="submit" disabled={savePhrase.isPending}
            className="mt-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--on-accent)]">
            Adaugă fraza
          </button>
        </form>
      </section>
      {error && <p role="status" className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5">{error}</p>}
    </div>
  );
}

function CorpusPanel({ state, onNotice }: { state: State; onNotice: (notice: string) => void }) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [proposal, setProposal] = useState<CorpusProposal | null>(null);
  const [checkedPhrases, setCheckedPhrases] = useState<Set<number>>(new Set());
  const [checkedGlossary, setCheckedGlossary] = useState<Set<number>>(new Set());

  const extract = useMutation({
    mutationFn: async (file: File) => {
      const dataBase64 = await readFileBase64(file);
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        return api.extractCorpusPdf({ dataBase64, filename: file.name, maxPages: 3 });
      }
      return api.extractCorpusImage({ dataBase64, mimeType: file.type, filename: file.name });
    },
    onSuccess: (result) => {
      setProposal(result);
      setCheckedPhrases(new Set(result.phrases.map((_, i) => i)));
      setCheckedGlossary(new Set(result.glossary.map((_, i) => i)));
      onNotice(`Am extras ${result.phrases.length} perechi de fraze și ${result.glossary.length} termeni. Verifică-i în panoul Corpus și aprobă ce e corect.`);
    },
    onError: (error) => onNotice(`Extragerea din corpus a eșuat: ${error instanceof Error ? error.message : "eroare necunoscută"}`),
  });

  const approve = useMutation({
    mutationFn: () => {
      if (!proposal) throw new Error("Nicio propunere de aprobat.");
      return api.approveCorpus({
        sourceLabel: proposal.sourceLabel,
        documentTitle: proposal.documentTitle,
        composer: proposal.composer,
        mode: proposal.mode,
        language: proposal.language,
        phrases: proposal.phrases.filter((_, i) => checkedPhrases.has(i))
          .map((p) => ({ greek: p.greek, romanian: p.romanian })),
        glossary: proposal.glossary.filter((_, i) => checkedGlossary.has(i)),
      });
    },
    onSuccess: (result) => {
      onNotice(`Corpus îmbogățit: ${result.phrasesAdded} fraze și ${result.glossaryAdded} termeni noi în memorie/glosar.`);
      setProposal(null);
      void queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: () => onNotice("Aprobarea a eșuat. Reîncearcă."),
  });

  const toggle = (set: Set<number>, setSet: (s: Set<number>) => void, index: number) => {
    const next = new Set(set);
    if (next.has(index)) next.delete(index); else next.add(index);
    setSet(next);
  };

  return (
    <div className="flex flex-col gap-3 font-ui text-sm">
      <p className="leading-snug text-[var(--dim)]">
        Partiturile tale deja traduse în română (PDF sau poze) sunt baza corpusului: aplicația extrage
        perechi de fraze greacă–română și termeni de glosar, iar tu aprobi ce intră în memorie.
        Cu cât corpusul crește, cu atât diortosirea urmează mai fidel stilul tău.
      </p>
      <button type="button" onClick={() => fileRef.current?.click()} disabled={extract.isPending}
        className="flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)] disabled:opacity-50">
        {extract.isPending ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
        {extract.isPending ? "Citesc partitura…" : "Încarcă PDF / poză din corpus"}
      </button>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,application/pdf" className="hidden"
        aria-label="Încarcă PDF sau poză de partitură tradusă pentru corpus"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) extract.mutate(file);
        }} />

      {proposal && (
        <section className="rounded-lg border-2 border-[var(--gold)] p-2" aria-label="Propuneri extrase din corpus">
          <h3 className="font-semibold">
            {proposal.documentTitle || "Document fără titlu citit"}
            {proposal.composer ? ` — ${proposal.composer}` : ""}{proposal.mode ? `, ${proposal.mode}` : ""}
          </h3>
          <p className="text-xs text-[var(--dim)]">{proposal.sourceLabel} · limbă: {proposal.language}</p>
          {proposal.notes && <p className="mt-1 text-xs leading-snug">{proposal.notes}</p>}
          <h4 className="mt-2 font-semibold">Perechi de fraze</h4>
          <ul className="flex flex-col gap-1.5">
            {proposal.phrases.map((phrase, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-[var(--surface-2)] px-2.5 py-2">
                  <input type="checkbox" checked={checkedPhrases.has(i)}
                    onChange={() => toggle(checkedPhrases, setCheckedPhrases, i)}
                    aria-label={`Aprobă fraza ${i + 1}`} className="mt-1 h-4 w-4 shrink-0" />
                  <span>
                    <span className="font-greek block text-[15px] leading-snug">{phrase.greek}</span>
                    <span className="block leading-snug">{phrase.romanian}</span>
                    <span className="text-[11px] text-[var(--dim)]">greacă: {phrase.greekSource}</span>
                  </span>
                </label>
              </li>
            ))}
            {proposal.phrases.length === 0 && <li className="text-[var(--dim)]">Nicio frază extrasă.</li>}
          </ul>
          <h4 className="mt-2 font-semibold">Termeni de glosar</h4>
          <ul className="flex flex-col gap-1">
            {proposal.glossary.map((entry, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5">
                  <input type="checkbox" checked={checkedGlossary.has(i)}
                    onChange={() => toggle(checkedGlossary, setCheckedGlossary, i)}
                    aria-label={`Aprobă termenul ${entry.greek}`} className="mt-1 h-4 w-4 shrink-0" />
                  <span><span className="font-greek font-semibold">{entry.greek}</span> = {entry.romanian}
                    <span className="text-[11px] text-[var(--dim)]"> · {entry.category}</span></span>
                </label>
              </li>
            ))}
            {proposal.glossary.length === 0 && <li className="text-[var(--dim)]">Niciun termen extras.</li>}
          </ul>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => approve.mutate()} disabled={approve.isPending}
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)]">
              <Check size={16} /> Aprobă selectatele
            </button>
            <button type="button" onClick={() => setProposal(null)}
              className="rounded-lg border border-[var(--border)] px-3 py-2">Renunță</button>
          </div>
        </section>
      )}

      <section>
        <h3 className="font-semibold">Inventarul corpusului ({state.corpus.length})</h3>
        <ul className="mt-1 flex flex-col gap-2">
          {state.corpus.map((source) => (
            <li key={source.id} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2">
              <p className="font-semibold leading-snug">
                {source.title}{source.composer ? ` — ${source.composer}` : ""}
              </p>
              <p className="text-xs leading-snug text-[var(--dim)]">
                {source.mode}{source.pages ? ` · ${source.pages} pagini` : ""} · {source.language}
                {source.filename ? ` · ${source.filename}` : ""}
              </p>
              {source.note && <p className="text-xs leading-snug">{source.note}</p>}
            </li>
          ))}
          {state.corpus.length === 0 && <li className="text-[var(--dim)]">Corpusul e gol încă.</li>}
        </ul>
      </section>
    </div>
  );
}

const LEARNING_KIND_LABELS: Record<string, string> = {
  neuma_inserata: "Neumă inserată",
  element_inserat: "Element inserat",
  neuma_stearsa: "Neumă ștearsă",
  element_sters: "Element șters",
  neuma_inlocuita: "Neumă înlocuită",
  semn_asezat: "Semn așezat",
  reglaj_vertical: "Reglaj sus/jos",
  mutare: "Mutare în partitură",
  silaba: "Silabă",
  rand: "Capăt de rând",
  editare: "Editare",
  editare_bloc: "Editare în bloc",
  asezare_pagina: "Așezare pagină",
  asezare_conform_corpusului: "Așezare conform corpusului",
  cerere_chat: "Cerere în chat",
  cerere_diortosire: "Cerere de diortosire",
  cerere_transcriere: "Cerere de transcriere",
  propunere_confirmata: "Propunere confirmată",
  propunere_respinsa: "Propunere respinsă",
  corectie: "Corecție",
  preset_confirmat: "Preset confirmat",
  preset_corectat: "Preset corectat",
  preset_aplicat: "Preset aplicat",
  preset_propagat: "Prestabilită propagată",
  preset_propagare_anulata: "Propagare anulată (undo)",
  preset_propagare_refacuta: "Propagare refăcută (redo)",
  preset_sters: "Preset șters",
  profil_actualizat: "Profil actualizat",
  anulare: "Anulare (undo)",
  refacere: "Refacere (redo)",
};
const LEARNING_FILTERS: Array<{ key: string; label: string; kinds: string[] | null }> = [
  { key: "toate", label: "Tot istoricul", kinds: null },
  {
    key: "miscari", label: "Mișcări și așezări",
    kinds: ["neuma_inserata", "element_inserat", "neuma_stearsa", "element_sters",
      "neuma_inlocuita", "semn_asezat", "reglaj_vertical", "mutare", "rand",
      "asezare_pagina", "asezare_conform_corpusului", "editare", "editare_bloc", "silaba", "anulare", "refacere"],
  },
  {
    key: "cereri", label: "Ce i-am cerut AI-ului",
    kinds: ["cerere_chat", "cerere_diortosire", "cerere_transcriere",
      "propunere_confirmata", "propunere_respinsa", "corectie"],
  },
  {
    key: "preseturi", label: "Preseturi și profil",
    kinds: ["preset_confirmat", "preset_corectat", "preset_aplicat", "preset_propagat",
      "preset_propagare_anulata", "preset_propagare_refacuta",
      "preset_sters", "profil_actualizat"],
  },
];


// Dialogul de propagare a prestabilitei: înainte de aplicare arată câte
// neume vor fi modificate, cu opțiunile doar aceasta / toate de acest
// tip / toate din categorie și, la alegere, în toate documentele.
function PresetPropagationDialog({ request, documentId, elementsJson, onClose, onApplied }: {
  request: PresetPropagationRequest;
  documentId: number;
  elementsJson: string;
  onClose: () => void;
  onApplied: (
    result: ApiResponse<typeof api, "propagatePreset">,
    request: PresetPropagationRequest,
  ) => void;
}) {
  const [scope, setScope] = useState<"single" | "tip" | "categorie">("tip");
  const [allDocuments, setAllDocuments] = useState(false);
  const [error, setError] = useState("");
  const preview = useQuery({
    queryKey: [
      "preset-preview", request.descriptor.baseQ, request.descriptor.signKind,
      request.descriptor.signValue, request.descriptor.side,
      request.offsetSteps, documentId,
    ],
    queryFn: () => api.previewPresetPropagation({
      descriptor: request.descriptor,
      offsetSteps: request.offsetSteps,
      currentDocumentId: documentId,
      currentElementsJson: elementsJson,
    }),
  });
  const propagate = useMutation({
    mutationFn: () => api.propagatePreset({
      descriptor: request.descriptor,
      offsetSteps: request.offsetSteps,
      scope,
      allDocuments: scope !== "single" && allDocuments,
      currentDocumentId: documentId,
      currentElementsJson: elementsJson,
      selectedElementId: request.selectedElementId ?? "",
    }),
    onSuccess: (result) => onApplied(result, request),
    onError: () => setError(
      "Propagarea nu a putut fi aplicată acum. Nimic nu s-a schimbat; reîncearcă."),
  });
  const counts = preview.data;
  const countText = (
    entry: { matched: number; changed: number } | undefined,
  ) => entry
    ? `${entry.changed} ${entry.changed === 1 ? "neumă va fi modificată" : "neume vor fi modificate"} (din ${entry.matched} potrivite)`
    : "se numără…";
  const scopeOptions: Array<{
    key: "single" | "tip" | "categorie"; title: string; detail: string;
  }> = [
    {
      key: "single",
      title: "Doar aceasta",
      detail: request.selectedElementId
        ? "Confirmă prestabilita; se schimbă doar neuma selectată."
        : "Confirmă prestabilita fără să schimbe neumele existente.",
    },
    {
      key: "tip",
      title: "Toate de acest tip",
      detail: `Combinația exactă (${request.label}): ${
        countText(allDocuments ? counts?.tip.all : counts?.tip.current)} ${
        allDocuments ? "în toate documentele" : "în documentul curent"}.`,
    },
    {
      key: "categorie",
      title: "Toate din categorie",
      detail: request.descriptor.signKind === "base"
        ? `Toată familia semnului bazic: ${
          countText(allDocuments ? counts?.categorie.all : counts?.categorie.current)} ${
          allDocuments ? "în toate documentele" : "în documentul curent"}.`
        : `Același semn ajutător pe orice semn bazic: ${
          countText(allDocuments ? counts?.categorie.all : counts?.categorie.current)} ${
          allDocuments ? "în toate documentele" : "în documentul curent"}.`,
    },
  ];
  return (
    <div className="no-print fixed inset-0 z-30 flex items-end justify-center bg-black/45 p-3 sm:items-center"
      role="dialog" aria-modal="true"
      aria-label={`Confirmă prestabilita ${request.label}`}>
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 font-ui text-sm shadow-2xl">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Brain size={17} /> Prestabilită: {request.label}
        </h2>
        <p className="mt-1 leading-snug text-[var(--dim)]">
          Așezarea confirmată: <strong className="text-[var(--text)]">
          {offsetStepsText(request.offsetSteps)}</strong>. Devine regula
          pentru inserările viitoare și se poate aplica acum neumelor
          existente. Fiecare actualizare creează memorie în istoricul de
          învățare, iar Undo readuce și neumele, și presetul.
        </p>
        <fieldset className="mt-3 flex flex-col gap-2">
          <legend className="font-semibold">Unde se aplică acum?</legend>
          {scopeOptions.map((option) => (
            <label key={option.key}
              className={`flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 ${
                scope === option.key
                  ? "border-[var(--gold)] bg-[var(--gold-soft)]"
                  : "border-[var(--border)]"}`}>
              <input type="radio" name="preset-scope" value={option.key}
                checked={scope === option.key}
                onChange={() => setScope(option.key)}
                aria-label={option.title}
                className="mt-1" />
              <span>
                <span className="block font-semibold">{option.title}</span>
                <span className="block text-[13px] leading-snug text-[var(--dim)]">
                  {option.detail}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className={`mt-3 flex items-start gap-2 rounded-xl border border-[var(--border)] px-3 py-2 ${
          scope === "single" ? "opacity-50" : "cursor-pointer"}`}>
          <input type="checkbox" checked={allDocuments}
            disabled={scope === "single"}
            onChange={(e) => setAllDocuments(e.target.checked)}
            aria-label="Aplică în toate documentele"
            className="mt-1" />
          <span>
            <span className="block font-semibold">În toate documentele</span>
            <span className="block text-[13px] leading-snug text-[var(--dim)]">
              {counts
                ? `Nu doar în documentul curent, ci în toate cele ${counts.documentsTotal} documente. Numărătoarea de mai sus se actualizează.`
                : "Nu doar în documentul curent, ci în toate documentele."}
            </span>
          </span>
        </label>
        {preview.isError && (
          <p role="alert" className="mt-2 rounded-lg border border-[var(--accent)] px-3 py-2 text-[13px]">
            Numărătoarea neumelor nu a putut fi încărcată. Poți confirma
            „Doar aceasta” sau închide și reîncerca.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 rounded-lg border border-[var(--accent)] px-3 py-2 text-[13px]">
            {error}
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-end gap-2 pb-safe">
          <button type="button" onClick={onClose} disabled={propagate.isPending}
            className="rounded-lg border border-[var(--border)] px-3 py-2 disabled:opacity-50">
            Renunță
          </button>
          <button type="button" onClick={() => propagate.mutate()}
            disabled={propagate.isPending || (scope !== "single" && preview.isPending)}
            aria-label="Confirmă prestabilita și aplică propagarea"
            className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 font-semibold text-[var(--on-accent)] disabled:opacity-50">
            {propagate.isPending
              ? <Loader2 size={15} className="animate-spin" />
              : <Check size={15} />}
            Confirmă prestabilita
          </button>
        </div>
      </div>
    </div>
  );
}

function LearningPanel({ state, martyriaReport, onVerify, currentDocumentId, onShowElement, onOpenPresetDialog }: {
  state: State;
  martyriaReport: string[];
  onVerify: () => void;
  currentDocumentId: number;
  onShowElement: (index: number) => void;
  onOpenPresetDialog: (request: PresetPropagationRequest) => void;
}) {
  const queryClient = useQueryClient();
  const [exporting, setExporting] = useState(false);
  const [filter, setFilter] = useState("toate");
  const [message, setMessage] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const learning = useQuery({
    queryKey: ["learning"],
    queryFn: () => api.getLearning({ limit: 300, kind: "" }),
  });
  const invalidateLearning = () => {
    void queryClient.invalidateQueries({ queryKey: ["learning"] });
    void queryClient.invalidateQueries({ queryKey: ["state"] });
  };
  const analyze = useMutation({
    mutationFn: () => api.analyzeLearning({}),
    onSuccess: (result) => {
      setMessage(result.message);
      invalidateLearning();
    },
    onError: () => setMessage("Profilul nu a putut fi actualizat acum. Reîncearcă."),
  });
  const updatePreset = useMutation({
    mutationFn: (args: {
      id: number; action: "confirm" | "setOffset" | "delete";
      offsetSteps?: number;
    }) => api.updatePlacementPreset(args),
    onSuccess: (_result, args) => {
      setMessage(args.action === "delete"
        ? "Presetul a fost șters; combinația revine la poziția automată."
        : "Presetul e confirmat și se aplică la inserările următoare ale combinației.");
      invalidateLearning();
    },
    onError: () => setMessage("Presetul nu a putut fi actualizat. Reîncearcă."),
  });
  const clearHistory = useMutation({
    mutationFn: (includePresets: boolean) =>
      api.deleteLearningHistory({ includePresets }),
    onSuccess: (result) => {
      setConfirmClear(false);
      setMessage(
        `Istoric șters: ${result.eventsDeleted} evenimente, ${result.profilesDeleted} profiluri` +
        (result.presetsDeleted > 0 ? `, ${result.presetsDeleted} preseturi.` : ". Preseturile au rămas."));
      invalidateLearning();
    },
    onError: () => setMessage("Istoricul nu a putut fi șters. Reîncearcă."),
  });
  const exportDataset = async () => {
    setExporting(true);
    try {
      const result = await api.exportDataset({});
      downloadText("dataset-psaltic.jsonl", result.jsonl, "application/x-ndjson");
      setMessage(`Dataset exportat: ${result.lines} linii (istoric, preseturi, profil, corecții, glosar, fraze, corpus normativ).`);
    } finally {
      setExporting(false);
    }
  };

  const data = learning.data;
  const activeFilter = LEARNING_FILTERS.find((f) => f.key === filter);
  const visibleEvents = (data?.events ?? []).filter(
    (event) => !activeFilter?.kinds || activeFilter.kinds.includes(event.kind));
  const confirmedPresets = (data?.presets ?? []).filter(
    (preset) => preset.status === "confirmat" || preset.status === "corectat");
  const proposedPresets = (data?.presets ?? []).filter(
    (preset) => preset.status === "propus" || preset.status === "observare");

  return (
    <div className="flex flex-col gap-3 font-ui text-sm">
      <p className="leading-snug text-[var(--dim)]">
        <strong className="text-[var(--text)]">Modelul AI integrat învață din munca ta, în faza de testare.</strong>{" "}
        Fiecare mișcare a neumelor (inserare, înlocuire, mutare stânga/dreapta), fiecare
        așezare (semne temporale sus/jos, reglajul fin <em>Mai sus / Mai jos</em>, spațiere,
        pagină) și fiecare cerere (chat, diortosire, transcriere, propunere confirmată sau
        respinsă) se înregistrează în istoricul de mai jos, cu poziția și combinația exactă.
        Din repetări își creează <strong className="text-[var(--text)]">metode prestabilite</strong> —
        preseturi de așezare pe combinația semn bazic + semn temporal + parte — pe care ți le
        propune spre confirmare și, după confirmare, le aplică singur la inserările următoare.
        Profilul învățat intră în chat, diortosire și transcriere. Modelul rămâne Muse;
        învățarea e memorie structurată și preseturi, nu reantrenarea unui model separat.
      </p>

      <dl className="grid grid-cols-2 gap-2">
        {[
          ["Evenimente în istoric", data?.total ?? state.learningEventsCount],
          ["Preseturi confirmate", confirmedPresets.length],
          ["Preseturi propuse / în observare", proposedPresets.length],
          ["Corecții înregistrate", state.correctionsCount],
          ["Termeni în glosar", state.glossary.length],
          ["Perechi de fraze", state.phrases.length],
          ["Reguli Theoreticon Mega", state.theoryRules],
          ["Documente", state.documents.length],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2">
            <dt className="text-[11px] uppercase tracking-wide text-[var(--dim)]">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {message && (
        <p role="status" className="rounded-lg border border-[var(--gold)] bg-[var(--surface-2)] px-2.5 py-2 text-[13px] leading-snug">
          {message}
        </p>
      )}

      <section className="rounded-lg border border-[var(--border)] p-2" aria-label="Profilul învățat al AI-ului">
        <h3 className="flex items-center gap-1 font-semibold">
          <Brain size={15} /> Profilul învățat
        </h3>
        {learning.isPending && (
          <p className="mt-1 flex items-center gap-2 text-[var(--dim)]">
            <Loader2 size={15} className="animate-spin" /> Se încarcă istoricul…
          </p>
        )}
        {data && !data.profile && (
          <p className="mt-1 text-[13px] leading-snug text-[var(--dim)]">
            Niciun profil încă. Lucrează în partitură — mișcă neume, reglează semne
            sus/jos, cere diortosiri — apoi apasă „Actualizează profilul AI” și modelul
            își rezumă ce a învățat despre așezările și cererile tale.
          </p>
        )}
        {data?.profile && (
          <div className="mt-1 flex flex-col gap-2 text-[13px] leading-snug">
            <p>{data.profile.summary}</p>
            <p className="text-[11px] text-[var(--dim)]">
              Din {data.profile.basedOnEvents} evenimente · actualizat{" "}
              {new Date(data.profile.createdAt).toLocaleString("ro-RO")} ·{" "}
              {data.profilesCount} {data.profilesCount === 1 ? "versiune" : "versiuni"} în istoric
            </p>
            {data.profile.preferences.length > 0 && (
              <div>
                <h4 className="font-semibold">Preferințe învățate</h4>
                <ul className="mt-1 flex flex-col gap-1.5">
                  {data.profile.preferences.map((preference, i) => (
                    <li key={i} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2">
                      <span className="font-semibold">{preference.titlu}</span>
                      <span className="ml-1 rounded-full border border-[var(--border)] px-1.5 py-0.5 text-[10px] uppercase">
                        încredere {preference.incredere}
                      </span>
                      <span className="block">{preference.regula}</span>
                      <span className="block text-[11px] text-[var(--dim)]">
                        Dovezi: {preference.dovezi}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {data.profile.requests.length > 0 && (
              <div>
                <h4 className="font-semibold">Ce îi ceri de obicei</h4>
                <ul className="mt-1 list-disc pl-5">
                  {data.profile.requests.map((request, i) => <li key={i}>{request}</li>)}
                </ul>
              </div>
            )}
            {data.profile.recommendations.length > 0 && (
              <div>
                <h4 className="font-semibold">De testat / confirmat în continuare</h4>
                <ul className="mt-1 list-disc pl-5">
                  {data.profile.recommendations.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
        <button type="button" onClick={() => analyze.mutate()}
          disabled={analyze.isPending || (data?.total ?? 0) === 0}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)] disabled:opacity-50">
          {analyze.isPending
            ? <Loader2 size={16} className="animate-spin" />
            : <Brain size={16} />}
          {analyze.isPending ? "AI-ul își citește istoricul…" : "Actualizează profilul AI din istoric"}
        </button>
      </section>

      <section className="rounded-lg border border-[var(--border)] p-2" aria-label="Preseturi de așezare învățate">
        <h3 className="flex items-center gap-1 font-semibold">
          <MoveVertical size={15} /> Metode prestabilite de așezare
        </h3>
        <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
          Născute din reglajul <em>Mai sus / Mai jos</em>: o probă = în observare,
          repetări consecvente pe aceeași combinație = propus. Când îl confirmi ca
          prestabilită (sau îl corectezi cu o treaptă), alegi unde se propagă:
          doar aceasta, toate neumele de același tip sau toate din categorie,
          în documentul curent sau în toate documentele — cu numărătoare înainte.
          Rămâne regula pentru inserările viitoare, fiecare actualizare creează
          memorie în istoric, iar Undo readuce și neumele, și presetul.
        </p>
        {(data?.presets ?? []).length === 0 && (
          <p className="mt-1 text-[13px] text-[var(--dim)]">
            Niciun preset încă. Selectează o neumă cu gorgon sau klasma și mută semnul
            mai sus / mai jos din toolbarul de jos — prima probă apare aici.
          </p>
        )}
        <ul className="mt-2 flex flex-col gap-1.5">
          {(data?.presets ?? []).map((preset) => (
            <li key={preset.id} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2 text-[13px] leading-snug">
              <span className="font-semibold">{presetLabel(preset)}</span>
              <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                preset.status === "confirmat" || preset.status === "corectat"
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border border-[var(--gold)]"}`}>
                {preset.status}
              </span>
              <span className="block">
                {offsetStepsText(preset.offsetSteps)} · {preset.samples}{" "}
                {preset.samples === 1 ? "probă" : "probe"}
              </span>
              <span className="mt-1 flex flex-wrap gap-1">
                <button type="button"
                  aria-label={`Aplică presetul ${presetLabel(preset)} la toată partitura`}
                  onClick={() => onOpenPresetDialog({
                    descriptor: {
                      baseQ: preset.baseQ,
                      signKind: preset.signKind as OffsetTarget,
                      signValue: preset.signValue,
                      side: preset.side,
                    },
                    offsetSteps: preset.offsetSteps,
                    label: presetLabel(preset),
                  })}
                  className="flex items-center gap-1 rounded-md bg-[var(--accent)] px-2 py-1 text-xs font-semibold text-[var(--on-accent)]">
                  <Check size={13} /> {preset.status === "confirmat" || preset.status === "corectat"
                    ? "Aplică la toată partitura" : "Confirmă și aplică la toată partitura"}
                </button>
                <button type="button"
                  aria-label={`Corectează presetul ${presetLabel(preset)} cu o treaptă mai sus și propagă`}
                  onClick={() => onOpenPresetDialog({
                    descriptor: {
                      baseQ: preset.baseQ,
                      signKind: preset.signKind as OffsetTarget,
                      signValue: preset.signValue,
                      side: preset.side,
                    },
                    offsetSteps: Math.max(-24, preset.offsetSteps - 1),
                    label: presetLabel(preset),
                  })}
                  className="flex items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1 text-xs">
                  <ArrowUp size={13} /> Mai sus și aplică
                </button>
                <button type="button"
                  aria-label={`Corectează presetul ${presetLabel(preset)} cu o treaptă mai jos și propagă`}
                  onClick={() => onOpenPresetDialog({
                    descriptor: {
                      baseQ: preset.baseQ,
                      signKind: preset.signKind as OffsetTarget,
                      signValue: preset.signValue,
                      side: preset.side,
                    },
                    offsetSteps: Math.min(24, preset.offsetSteps + 1),
                    label: presetLabel(preset),
                  })}
                  className="flex items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1 text-xs">
                  <ArrowDown size={13} /> Mai jos și aplică
                </button>
                <button type="button" disabled={updatePreset.isPending}
                  aria-label={`Șterge presetul ${presetLabel(preset)}`}
                  onClick={() => updatePreset.mutate({ id: preset.id, action: "delete" })}
                  className="flex items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--accent)] disabled:opacity-50">
                  <Trash2 size={13} /> Șterge
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-[var(--border)] p-2" aria-label="Istoricul de învățare">
        <h3 className="flex items-center gap-1 font-semibold">
          <History size={15} /> Istoricul de învățare
        </h3>
        <div className="mt-1.5 flex flex-wrap gap-1" role="group" aria-label="Filtru istoric">
          {LEARNING_FILTERS.map((item) => (
            <button key={item.key} type="button" onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
              className={`rounded-full px-2.5 py-1.5 text-xs ${
                filter === item.key
                  ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]"
                  : "border border-[var(--border)]"}`}>
              {item.label}
            </button>
          ))}
        </div>
        {data && data.byKind.length > 0 && (
          <p className="mt-1.5 text-[11px] leading-snug text-[var(--dim)]">
            {data.byKind.slice(0, 8).map(
              (entry) => `${LEARNING_KIND_LABELS[entry.kind] ?? entry.kind}: ${entry.count}`,
            ).join(" · ")}
          </p>
        )}
        <ul className="mt-2 flex max-h-[52vh] flex-col gap-1.5 overflow-y-auto pr-1">
          {visibleEvents.map((event) => (
            <li key={event.id} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2 text-[13px] leading-snug">
              <span className="font-semibold">
                {LEARNING_KIND_LABELS[event.kind] ?? event.kind}
              </span>
              <span className="block">{event.summary}</span>
              <span className="block text-[11px] text-[var(--dim)]">
                {new Date(event.createdAt).toLocaleString("ro-RO")}
                {event.documentTitle ? ` · ${event.documentTitle}` : ""}
                {event.selectionLabel ? ` · ${event.selectionLabel}` : ""}
              </span>
              {event.documentId === currentDocumentId &&
                event.elementIndex !== null && (
                <button type="button"
                  aria-label={`Arată în partitură: ${event.summary}`}
                  onClick={() => onShowElement(event.elementIndex ?? 0)}
                  className="mt-1 rounded-md border border-[var(--border)] px-2 py-1 text-xs">
                  Arată în partitură
                </button>
              )}
            </li>
          ))}
          {visibleEvents.length === 0 && !learning.isPending && (
            <li className="text-[var(--dim)]">
              Nimic în această categorie încă. Mișcă o neumă, reglează un semn sus/jos
              sau cere ceva în chat — evenimentul apare aici, cu poziția exactă.
            </li>
          )}
        </ul>
      </section>

      <section className="rounded-lg border border-[var(--border)] p-2">
        <h3 className="flex items-center gap-1 font-semibold">
          <TriangleAlert size={15} /> Verificarea martiriilor
        </h3>
        <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
          Cumulează intervalele neumelor între martirii și semnalează unde nu cad pe martiria scrisă —
          primul loc unde se caută o eroare de transcriere. Orientativ: fthorele și semnele compuse pot
          schimba socoteala, ochiul psaltului decide.
        </p>
        <button type="button" onClick={onVerify}
          className="mt-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5">
          Verifică documentul deschis
        </button>
        {martyriaReport.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1 text-[13px] leading-snug">
            {martyriaReport.map((line, i) => <li key={i}>{line}</li>)}
          </ul>
        )}
      </section>

      <button type="button" onClick={() => void exportDataset()} disabled={exporting}
        className="flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)] disabled:opacity-50">
        <Download size={16} /> Exportă datasetul de învățare (JSONL)
      </button>

      <section className="rounded-lg border border-[var(--border)] p-2" aria-label="Ștergerea istoricului">
        <h3 className="font-semibold">Controlul tău asupra istoricului</h3>
        <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
          Istoricul, preseturile și profilul stau în baza de date a Kratimei și călătoresc
          în workspace-ul local. Le poți șterge oricând; partiturile nu sunt atinse.
        </p>
        {confirmClear ? (
          <div className="mt-2 flex flex-col gap-1.5">
            <button type="button" disabled={clearHistory.isPending}
              onClick={() => clearHistory.mutate(false)}
              className="rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)] disabled:opacity-50">
              Da, șterge istoricul și profilurile (preseturile rămân)
            </button>
            <button type="button" disabled={clearHistory.isPending}
              onClick={() => clearHistory.mutate(true)}
              className="rounded-lg border border-[var(--accent)] px-3 py-2 font-medium text-[var(--accent)] disabled:opacity-50">
              Șterge tot, inclusiv preseturile
            </button>
            <button type="button" onClick={() => setConfirmClear(false)}
              className="rounded-lg border border-[var(--border)] px-3 py-2">
              Anulează
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmClear(true)}
            className="mt-2 flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-[var(--accent)]">
            <Trash2 size={15} /> Șterge istoricul de învățare
          </button>
        )}
      </section>

      <section>
        <h3 className="font-semibold">Corecții recente</h3>
        <ul className="mt-1 flex flex-col gap-1.5">
          {state.recentCorrections.map((correction) => (
            <li key={correction.id} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2 text-[13px] leading-snug">
              <span className="font-semibold">{correction.kind}</span>
              {correction.beforeText && <> · <span className="font-greek">{correction.beforeText}</span></>}
              {correction.afterText && <> → {correction.afterText}</>}
              {correction.context && <span className="block text-[11px] text-[var(--dim)]">{correction.context}</span>}
            </li>
          ))}
          {state.recentCorrections.length === 0 && (
            <li className="text-[var(--dim)]">
              Nicio corecție încă. Corectează o neumă nesigură sau aplică o diortosire și jurnalul pornește.
            </li>
          )}
        </ul>
      </section>

      <section className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2 text-xs leading-snug text-[var(--dim)]">
        <p>
          Kratima — editorul de transcriere și diortosire psaltică al lui Ștefan Psaltul. Structura editorului urmează documentația oficială Neanes (
          <a href="https://neanes.github.io/neanes/guide/" target="_blank" rel="noreferrer" className="underline">
            neanes.github.io/neanes/guide
          </a>
          ): toolbar principal, Neume Selector, pagina partiturii, Properties/Lyrics, toolbar inferior
          pentru semnul selectat, moduri Auto/Insert/Single, selecția ca punct de inserare, tastatura de
          neume și salvare/export .byzx. Fontul de neume: Neanes / SBMuFL (pachetul EZ, Mănăstirea
          Sf. Antonie), text grecesc: GFS Didot (OFL). Codul aplicației e scris de la zero.
        </p>
        <p className="mt-1">
          Baza normativă de verificare e corpusul Theoreticon Mega (Hrisant din Madytos, Trieste 1832):
          1.664 de reguli și 794 de termeni, cu pagina sursă, în panoul Teorie. Peste ea, istoricul de
          învățare adaugă preferințele tale concrete: unde miști neumele, cum le așezi și ce ceri.
          Reglajul fin sus/jos se salvează în document, în exportul .byzx (câmpul kratimaOffsets)
          și în editorul local din workspace.
        </p>
        <p className="mt-1">
          Acceptarea silabei pe neuma selectată, ca în Neanes: Shift+7 acceptă silaba,
          Shift+8 doar melismă, Shift+9 implicit, Shift+0 fără silabă. Fluxul silabelor
          (Enter/Space în câmpul Silabă) sare neumele care nu primesc silabă nouă;
          setarea se salvează în document și în .byzx (acceptsLyrics).
        </p>
        <p className="mt-1">
          Numărul de măsură deasupra neumei selectate, ca în Neanes: cifrele 2–9 îl pun,
          aceeași cifră îl scoate, 1 ciclează 10/11/12. Se salvează în document și în
          .byzx (measureNumber, cu deplasările measureNumberOffsetX/Y) și apare în PDF;
          din Properties (în spate) se alege și se reglează.
        </p>
      </section>
    </div>
  );
}

function PropertiesPanel({ elements, selection, computedNoteName, onPatch, onSelect, onToggleRest }: {
  elements: ScoreElement[];
  selection: { start: number; end: number } | null;
  computedNoteName: string;
  onPatch: (index: number, patch: Partial<ScoreElement>) => void;
  onSelect: (index: number) => void;
  onToggleRest: (index: number, q: "Cross" | "Breath") => string;
}) {
  if (!selection) {
    return (
      <div className="font-ui text-sm leading-snug text-[var(--dim)]">
        <h3 className="font-semibold text-[var(--text)]">Semnul selectat</h3>
        <p className="mt-1">
          Niciun element selectat. Atinge o neumă, o martirie sau martiria inițială în pagină —
          aici îi schimbi semnul, silaba și semnele ajutătoare. Selecția este și locul unde se pun neumele noi.
        </p>
      </div>
    );
  }
  const start = Math.min(selection.start, selection.end);
  const end = Math.max(selection.start, selection.end);
  const el = elements[start];
  const rangeNotes = elements
    .map((item, index) => ({ item, index }))
    .filter(({ item, index }) => item.type === "note" && index >= start && index <= end);
  return (
    <div className="flex flex-col gap-3 font-ui text-sm">
      <section>
        <h3 className="font-semibold">Semnul selectat</h3>
        <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
          <dt className="text-[var(--dim)]">Element</dt>
          <dd>{start + 1}{end > start ? `–${end + 1}` : ""} din {elements.length}</dd>
          <dt className="text-[var(--dim)]">Tip</dt>
          <dd>{el?.type === "note" ? `neumă (${neumeName(el.q)})` : el?.type === "martyria" ? `martirie ${noteLabelRo(el.note)}` : el?.type === "modekey" ? `martirie inițială ${noteLabelRo(el.note)}` : el?.type === "barline" ? barlineLabel(el.content) : el?.type}</dd>
          <dt className="text-[var(--dim)]">Nota calculată</dt>
          <dd className="font-semibold text-[var(--rubric)]">{noteLabelRo(computedNoteName)}</dd>
          {el?.ison && (<><dt className="text-[var(--dim)]">Ison</dt><dd>{noteLabelRo(el.ison)}</dd></>)}
          {typeof el?.confidence === "number" && (
            <><dt className="text-[var(--dim)]">Încredere AI</dt><dd>{Math.round(el.confidence * 100)}%</dd></>
          )}
        </dl>
        {el?.type === "note" && (
          <div className="mt-2 flex flex-col gap-1.5">
            <label className="text-xs">Neumă cantitativă
              <select aria-label="Neuma cantitativă (Properties)" value={el.q ?? "Ison"}
                onChange={(e) => onPatch(start, { q: e.target.value, uncertain: false })}
                className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                {Object.keys(GLYPH).map((q) => <option key={q} value={q}>{neumeName(q)}</option>)}
              </select>
            </label>
            <label className="text-xs">Ison indicat
              <select aria-label="Ison indicat (Properties)" value={el.ison ?? ""}
                onChange={(e) => onPatch(start, { ison: e.target.value || undefined })}
                className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                <option value="">— niciunul —</option>
                {["DiLow", "KeLow", "GaLow", "Zo", "Ni", "Pa", "Vu", "Ga", "Di", "Ke", "ZoHigh"].map((n) => <option key={n} value={n}>{noteLabelRo(n)} ({NOTE_GREEK[n]})</option>)}
                {el.ison && !["DiLow", "KeLow", "GaLow", "Zo", "Ni", "Pa", "Vu", "Ga", "Di", "Ke", "ZoHigh"].includes(el.ison) && (
                  <option value={el.ison}>{el.ison} (valoare din fișier, păstrată brut)</option>
                )}
              </select>
            </label>
            {([
              ["Gorgon / argon", "gorgon", el.gorgon ?? "", GORGON_OPTIONS],
              ["Timp (klasma, apli…)", "time", el.time ?? "", TIME_OPTIONS],
              ["Expresie vocală", "vocal", el.vocal ?? "", VOCAL_OPTIONS],
              ["Fthora", "fthora", el.fthora ?? "", FTHORA_OPTIONS],
              ["Diesis / yfesis", "accidental", el.accidental ?? "", ACCIDENTAL_OPTIONS],
              // Semnele pe componentele secundară/terțiară ale
              // compusei: păstrate din fișier, editabile aici (în
              // spate), fără butoane noi în paleta din față.
              ["Gorgon secundar (componenta a doua)", "secondaryGorgon",
                el.secondaryGorgon ?? "", SECONDARY_GORGON_OPTIONS],
              ["Fthora secundară (componenta a doua)", "secondaryFthora",
                el.secondaryFthora ?? "", SECONDARY_FTHORA_OPTIONS],
              ["Fthora terțiară (componenta a treia)", "tertiaryFthora",
                el.tertiaryFthora ?? "", TERTIARY_FTHORA_OPTIONS],
              ["Diesis / yfesis secundar", "secondaryAccidental",
                el.secondaryAccidental ?? "", SECONDARY_ACCIDENTAL_OPTIONS],
              ["Diesis / yfesis terțiar", "tertiaryAccidental",
                el.tertiaryAccidental ?? "", TERTIARY_ACCIDENTAL_OPTIONS],
            ] as Array<[string, "gorgon" | "time" | "vocal" | "fthora" | "accidental"
              | "secondaryGorgon" | "secondaryFthora" | "tertiaryFthora"
              | "secondaryAccidental" | "tertiaryAccidental",
              string, typeof GORGON_OPTIONS]>)
              .map(([label, field, value, options]) => (
                <label key={field} className="text-xs">{label}
                  <select aria-label={`${label} (Properties)`} value={value}
                    onChange={(e) => onPatch(start, { [field]: e.target.value || undefined } as Partial<ScoreElement>)}
                    className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                    <option value="">— niciunul —</option>
                    {options.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                    {value && !options.some((option) => option.value === value) && (
                      <option value={value}>{field === "gorgon" && gorgonLabel(value) !== value
                        ? `${gorgonLabel(value)} (${value}, valoare păstrată ca atare)`
                        : value}</option>
                    )}
                  </select>
                </label>
              ))}
            <label className="text-xs">Număr de măsură (deasupra neumei, ca în Neanes; tastele 2–9, 1 pentru 10/11/12)
              <select aria-label="Numărul de măsură (Properties)" value={el.measureNumber ?? ""}
                onChange={(e) => onPatch(start, { measureNumber: e.target.value || undefined })}
                className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                <option value="">— niciunul —</option>
                {MEASURE_NUMBERS.map((item) => (
                  <option key={item.value} value={item.value}>{item.beats}</option>
                ))}
                {el.measureNumber && !MEASURE_NUMBERS.some((item) => item.value === el.measureNumber) && (
                  <option value={el.measureNumber}>{el.measureNumber} (valoare din fișier, păstrată brut)</option>
                )}
              </select>
            </label>
            {el.measureNumber && (
              <div className="grid grid-cols-2 gap-1 text-xs">
                {([
                  ["Deplasare număr X (em)", "measureNumberOffsetX", el.measureNumberOffsetX],
                  ["Deplasare număr Y (em)", "measureNumberOffsetY", el.measureNumberOffsetY],
                ] as Array<[string, "measureNumberOffsetX" | "measureNumberOffsetY", number | undefined]>)
                  .map(([label, field, value]) => (
                    <label key={field}>{label}
                      <input aria-label={`${label} (Properties)`} type="number" step="0.05" min="-2" max="2"
                        value={value ?? ""}
                        placeholder="automat"
                        onChange={(e) => onPatch(start, {
                          [field]: e.target.value === "" ? undefined : Number(e.target.value),
                        } as Partial<ScoreElement>)}
                        className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5" />
                    </label>
                  ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-1 text-xs">
              {([
                ["Vareia", !!el.vareia, { vareia: !el.vareia }],
                ["Capăt de rând", !!el.manualBreak, { lineBreak: !el.manualBreak, manualBreak: !el.manualBreak }],
                ["Nesigur", !!el.uncertain, { uncertain: !el.uncertain }],
              ] as Array<[string, boolean, Partial<ScoreElement>]>).map(([label, active, patch]) => (
                <button key={label} type="button" aria-pressed={active} onClick={() => onPatch(start, patch)}
                  className={`rounded-md px-2 py-1.5 ${active ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                  {label}
                </button>
              ))}
              {/* Stavrosul și respirația: neume separate după aceasta. */}
              {([
                ["Stavros + (separat)", "Cross"],
                ["Respirație (separat)", "Breath"],
              ] as Array<[string, "Cross" | "Breath"]>).map(([label, q]) => {
                const active = elements[start + 1]?.q === q;
                return (
                  <button key={q} type="button" aria-pressed={active}
                    aria-label={`${label}: ${active ? "scoate" : "pune"} neuma separată după semnul selectat`}
                    onClick={() => onToggleRest(start, q)}
                    className={`rounded-md px-2 py-1.5 ${active ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {el?.type === "barline" && (
          <label className="mt-2 block text-xs">Tipul barei de măsură (W+J/K/L ciclu pe gazdă, Shift = scurtă; Ctrl+B după, Ctrl+Alt+B înainte)
            <select aria-label="Tipul barei de măsură (Properties)"
              value={el.content ?? "single"}
              onChange={(e) => onPatch(start, { content: e.target.value })}
              className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
              {BARLINE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}{option.keys ? ` (${option.keys})` : ""}
                </option>
              ))}
              {el.content
                && !BARLINE_OPTIONS.some((option) => option.value === el.content) && (
                <option value={el.content}>
                  {el.content} (valoare din fișier, păstrată brut)
                </option>
              )}
            </select>
          </label>
        )}
        {el && (el.type === "martyria" || el.type === "modekey") && (
          <div className="mt-2 flex flex-col gap-1.5">
            <label className="text-xs">Nota {el.type === "modekey" ? "martiriei inițiale" : "martiriei"}, cu octavă (Ni înalt ≠ Ni, Vu jos ≠ Vu)
              <select aria-label="Nota martiriei, cu octavă (Properties)"
                value={canonicalNoteName(el.note) ?? "Pa"}
                onChange={(e) => onPatch(start, {
                  note: e.target.value,
                  // Scară veche/necunoscută (ex. „Enharmonic”):
                  // rădăcina scrisă rămâne, nu cade pe diatonic.
                  ...(isKnownMartyriaScale(el.scale ?? "Diatonic")
                    ? {
                      rootSign: rootSignForScaleNote(
                        el.scale, e.target.value),
                    } : {}),
                  ...(el.type === "martyria" ? { auto: false } : {}),
                })}
                className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                {MARTYRIA_NOTES.map((n) => (
                  <option key={n} value={n}>
                    {noteLabelRo(n)} ({NOTE_GREEK[n]})
                  </option>
                ))}
                {el.note && !isKnownNoteName(el.note) && (
                  <option value={canonicalNoteName(el.note) ?? el.note}>
                    {el.note} (valoare din fișier, păstrată brut)
                  </option>
                )}
              </select>
            </label>
            <label className="text-xs">Semnul de rădăcină
              <select aria-label="Semnul de rădăcină al martiriei (Properties)"
                value={normalizeRootSignName(el.rootSign) ?? "Alpha"}
                onChange={(e) => onPatch(start, { rootSign: e.target.value })}
                className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                {Object.keys(MARTYRIA_ROOT_GLYPH).map((root) => (
                  <option key={root} value={root}>
                    {ROOT_SIGN_LABEL_RO[root] ?? root}
                  </option>
                ))}
                {el.rootSign
                  && !(normalizeRootSignName(el.rootSign) ?? "")
                    .match(/^(Zo|Delta|Alpha|Legetos|Nana|DeltaDotted|AlphaDotted|Squiggle|Tilt|SoftChromaticSquiggle|SoftChromaticPaRootSign|Zygos)(Low)?$/) && (
                  <option value={normalizeRootSignName(el.rootSign)}>
                    {el.rootSign} (valoare din fișier, păstrată brut)
                  </option>
                )}
              </select>
            </label>
            <label className="text-xs">Scara martiriei
              <select aria-label="Scara martiriei (Properties)"
                value={el.scale ?? "Diatonic"}
                onChange={(e) => onPatch(start, {
                  scale: e.target.value,
                  rootSign: rootSignForScaleNote(
                    e.target.value, canonicalNoteName(el.note) ?? "Pa"),
                })}
                className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                {MARTYRIA_SCALES.map((scale) => (
                  <option key={scale.value} value={scale.value}>
                    {scale.labelRo} ({scale.value}
                    {scale.keys ? `, ${scale.keys}` : ""})
                  </option>
                ))}
                {el.scale && !isKnownMartyriaScale(el.scale) && (
                  <option value={el.scale}>
                    {martyriaScaleLabelRo(el.scale)} ({el.scale},
                    valoare păstrată brut)
                  </option>
                )}
              </select>
            </label>
            <label className="text-xs">Fthora pe martirie (modulație)
              <select aria-label="Fthora martiriei (Properties)" value={el.fthora ?? ""}
                onChange={(e) => onPatch(start, { fthora: e.target.value || undefined })}
                className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                <option value="">— niciuna —</option>
                {FTHORA_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
                {el.fthora && !FTHORA_OPTIONS.some((option) => option.value === el.fthora) && (
                  <option value={el.fthora}>{el.fthora}</option>
                )}
              </select>
            </label>
            {el.type === "martyria" && (
              <>
                <label className="text-xs">Tempo deasupra martiriei (Shift+X+tastă)
                  <select aria-label="Tempo deasupra martiriei (Properties)"
                    value={el.tempo ?? ""}
                    onChange={(e) => onPatch(start, {
                      tempo: e.target.value || undefined,
                      tempoLeft: undefined, tempoRight: undefined,
                    })}
                    className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                    <option value="">— niciunul —</option>
                    {TEMPO_ABOVE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label} ({option.keys})
                      </option>
                    ))}
                    {el.tempo
                      && !TEMPO_ABOVE_OPTIONS.some((o) => o.value === el.tempo) && (
                      <option value={el.tempo}>
                        {tempoLabelRo(el.tempo)} ({el.tempo}, valoare din fișier, păstrată brut)
                      </option>
                    )}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {([
                    ["Tempo în stânga", "tempoLeft", el.tempoLeft],
                    ["Tempo în dreapta", "tempoRight", el.tempoRight],
                  ] as Array<[string, "tempoLeft" | "tempoRight", string | undefined]>)
                    .map(([label, field, value]) => (
                      <label key={field} className="text-xs">{label}
                        <select aria-label={`${label} martiriei (Properties)`}
                          value={value ?? ""}
                          onChange={(e) => onPatch(start, {
                            [field]: e.target.value || undefined,
                            tempo: undefined,
                            [field === "tempoLeft" ? "tempoRight" : "tempoLeft"]: undefined,
                          } as Partial<ScoreElement>)}
                          className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                          <option value="">— niciunul —</option>
                          {TEMPO_SIDE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                          {value
                            && !TEMPO_SIDE_OPTIONS.some((o) => o.value === value) && (
                            <option value={value}>
                              {tempoLabelRo(value)} ({value}, valoare din fișier, păstrată brut)
                            </option>
                          )}
                        </select>
                      </label>
                    ))}
                </div>
              </>
            )}
            {el.type === "martyria" && (
              <>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <button type="button" aria-pressed={!!el.alignRight}
                    aria-label="Aliniere la dreapta a martiriei (C+Y)"
                    onClick={() => onPatch(start, {
                      alignRight: el.alignRight ? undefined : true,
                    })}
                    className={`rounded-md px-2 py-1.5 ${el.alignRight ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                    Aliniată la dreapta (C+Y)
                  </button>
                  <button type="button" aria-pressed={!!el.auto}
                    aria-label="Martirie auto-calculată (C+H)"
                    onClick={() => onPatch(start, { auto: !el.auto })}
                    className={`rounded-md px-2 py-1.5 ${el.auto ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                    Auto-calculată (C+H)
                  </button>
                </div>
                <label className="text-xs">Neuma atașată (martirie aliniată la dreapta)
                  <select aria-label="Neuma atașată martiriei (Properties)"
                    value={el.martyriaNeume ?? ""}
                    onChange={(e) => onPatch(start, {
                      martyriaNeume: e.target.value || undefined,
                      ...(e.target.value ? { alignRight: true } : {}),
                    })}
                    className="mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                    <option value="">— niciuna —</option>
                    {Object.keys(GLYPH).map((q) => (
                      <option key={q} value={q}>{neumeName(q)}</option>
                    ))}
                    {el.martyriaNeume && !GLYPH[el.martyriaNeume] && (
                      <option value={el.martyriaNeume}>
                        {el.martyriaNeume} (valoare din fișier, păstrată brut)
                      </option>
                    )}
                  </select>
                </label>
              </>
            )}
          </div>
        )}
        {el && (el.type === "text" || el.type === "dropcap" || el.type === "modekey") && (
          <label className="mt-2 block text-xs">
            {el.type === "text" ? "Textul casetei" : el.type === "dropcap" ? "Litera inițialei" : "Textul martiriei inițiale"}
            <input aria-label="Conținutul elementului selectat" value={el.content ?? ""}
              onChange={(e) => onPatch(start, { content: e.target.value })}
              className="font-greek mt-0.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[15px]" />
          </label>
        )}
      </section>

      <section>
        <h3 className="font-semibold">Silabele de sub neume</h3>
        <p className="text-xs leading-snug text-[var(--dim)]">
          Silabele de sub neumele selectate. Șir gol = melismă. Termină silaba cu „-” când cuvântul continuă.
        </p>
        <ul className="mt-1 flex flex-col gap-1">
          {rangeNotes.slice(0, 40).map(({ item, index }) => (
            <li key={item.id} className="flex items-center gap-2">
              <button type="button" onClick={() => onSelect(index)}
                aria-label={`Selectează neuma ${neumeName(item.q)}`}
                className="w-24 shrink-0 truncate text-left text-xs text-[var(--dim)] underline">
                {neumeName(item.q)}
              </button>
              <label className="sr-only" htmlFor={`lyric-${index}`}>Silaba neumei {index + 1}</label>
              <input id={`lyric-${index}`} value={item.lyrics ?? ""}
                onChange={(e) => onPatch(index, {
                  lyrics: e.target.value || undefined,
                  melisma: !e.target.value,
                  hyphen: e.target.value.endsWith("-"),
                })}
                className="font-greek min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[15px]" />
            </li>
          ))}
          {rangeNotes.length === 0 && <li className="text-[var(--dim)]">Selecția nu conține neume.</li>}
          {rangeNotes.length > 40 && (
            <li className="text-xs text-[var(--dim)]">…și încă {rangeNotes.length - 40} neume (selectează o frază mai scurtă pentru editare silabă cu silabă).</li>
          )}
        </ul>
      </section>
    </div>
  );
}

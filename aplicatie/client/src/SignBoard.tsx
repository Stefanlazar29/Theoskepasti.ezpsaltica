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
import { useMemo, useRef, useState, type PointerEvent } from "react";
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
  ACCIDENTAL_OPTIONS, FTHORA_OPTIONS, GLYPH, GORGON_OPTIONS,
  ISON_GLYPH, MODIFIER_GLYPH, MODIFIER_PALETTE, NEUME_GAP_MAX_MM,
  NEUME_GAP_MIN_MM, OFFSET_TARGETS, PALETTE, TIME_OPTIONS,
  VOCAL_OPTIONS, accidentalGlyph, clampNeumeGapMm, clampOffset,
  formatGapMm, fthoraGlyph, gorgonGlyph, modifierBlockReason,
  neumeName, signPlacement, timeGlyph, vocalGlyph,
  type OffsetTarget, type PageSetup, type ScoreElement,
} from "./neumes";
import {
  DIEZ_RULES, checkDiez, compositionElement, compositionFromPresets,
  compositionLabel, compositionWarnings, sideForPart,
  type CompositionPart, type DiezCheck, type SignComposition,
} from "./diez";

export type BoardPreset = {
  id: number; comboKey: string; baseQ: string; signKind: string;
  signValue: string; side: string; offsetSteps: number;
  samples: number; status: string; source: string; updatedAt: string;
};

type Token = {
  id: string;
  baseQ: string;
  /** Poziția liberă pe planșă, în procente din suprafață. */
  x: number;
  y: number;
  parts: CompositionPart[];
};

let tokenSeq = 0;
const nextTokenId = () => `token-${++tokenSeq}-${Date.now()}`;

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
];

function partGlyph(part: CompositionPart): string {
  switch (part.target) {
    case "gorgon": return gorgonGlyph(part.value);
    case "time": return timeGlyph(part.value);
    case "vocal": return vocalGlyph(part.value);
    case "fthora": return fthoraGlyph(part.value);
    case "accidental": return accidentalGlyph(part.value);
    case "ison": return ISON_GLYPH[part.value] ?? "";
    case "vareia": return MODIFIER_GLYPH.vareia;
    case "stavros": return MODIFIER_GLYPH.stavros;
    case "breath": return MODIFIER_GLYPH.breath;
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
    case "ison": return Object.keys(ISON_GLYPH).map((note) => ({ value: note, label: `ison ${note}` }));
    default: return [];
  }
}

function partLabel(part: CompositionPart): string {
  const target = OFFSET_TARGETS.find((t) => t.key === part.target)?.label
    ?? part.target;
  return part.target === "base" ? target : `${target}${part.value ? ` ${part.value}` : ""}`;
}

export type SignBoardProps = {
  elements: ScoreElement[];
  pageSetup: PageSetup;
  presets: BoardPreset[];
  documentId: number;
  documentTitle: string;
  modeLabel: string;
  suggestionsOpen: boolean;
  onApplyComposition: (composition: SignComposition) => string;
  onApplyDiezFixes: (ruleIds: string[]) => string;
  onSelectElement: (index: number) => void;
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
  const [category, setCategory] = useState(PALETTE[0]?.category ?? "");
  const [gapMm, setGapMm] = useState(() =>
    clampNeumeGapMm(props.pageSetup.neumeGapMm));
  const [tokens, setTokens] = useState<Token[]>(() => {
    const first = compositionFromPresets("Oligon", props.presets, gapMm);
    return [{
      id: nextTokenId(), baseQ: "Oligon", x: 8, y: 10,
      parts: first.parts.length > 0 ? first.parts : [
        { target: "base", value: "Oligon", side: "automat", offsetSteps: 0 },
        { target: "gorgon", value: "Gorgon_Top", side: "sus", offsetSteps: 0 },
      ],
    }];
  });
  const [selectedId, setSelectedId] = useState<string | null>(
    () => tokens[0]?.id ?? null);
  const [selectedPart, setSelectedPart] = useState<OffsetTarget | null>(null);
  const [message, setMessage] = useState("");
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
    ? { baseQ: selected.baseQ, parts: selected.parts, gapMm } : null;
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

  const addToken = (baseQ: string) => {
    snapshot();
    const preset = compositionFromPresets(baseQ, props.presets, gapMm);
    const parts = preset.parts.some((p) => p.target === "base")
      ? preset.parts
      : [{ target: "base" as OffsetTarget, value: baseQ, side: "automat", offsetSteps: 0 },
         ...preset.parts];
    const slot = tokens.length % 6;
    const token: Token = {
      id: nextTokenId(), baseQ,
      x: 6 + slot * 15, y: 8 + Math.floor(tokens.length / 6) * 34,
      parts,
    };
    setTokens((prev) => [...prev, token]);
    setSelectedId(token.id);
    setSelectedPart(null);
    setMessage(`${neumeName(baseQ)} e pe planșă${preset.parts.length ? " cu compunerea prestabilită salvată" : ""}. Atinge forma și trage-o liber.`);
  };

  const updateToken = (id: string, patch: Partial<Token>) => {
    setTokens((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };
  const updatePart = (token: Token, target: OffsetTarget,
    patch: Partial<CompositionPart>) => {
    updateToken(token.id, {
      parts: token.parts.map((p) => {
        if (p.target !== target) return p;
        const next = { ...p, ...patch };
        next.side = sideForPart(next.target, next.value);
        next.offsetSteps = clampOffset(next.offsetSteps);
        return next;
      }),
    });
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
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  };
  const onPartPointerDown = (event: PointerEvent, token: Token,
    part: CompositionPart) => {
    event.preventDefault();
    event.stopPropagation();
    setSelectedId(token.id);
    setSelectedPart(part.target);
    dragRef.current = {
      kind: "part", tokenId: token.id, target: part.target,
      startX: event.clientX, startY: event.clientY,
      origX: token.x, origY: token.y,
      origSteps: part.offsetSteps, snapshotTaken: false,
    };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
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
      const x = Math.min(88, Math.max(0, drag.origX + (dx / rect.width) * 100));
      const y = Math.min(76, Math.max(0, drag.origY + (dy / rect.height) * 100));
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
          ? `${neumeName(token.baseQ)} rânduit liber pe planșă. Salvează compunerea ca să devină presetare și exemplu de antrenare.`
          : `Partea selectată e așezată de tine pe ancoră. Salvează compunerea ca antrenare.`);
      }
    }
  };

  const save = useMutation({
    mutationFn: async (applyWhole: boolean) => {
      if (!composition || !selected) throw new Error("Alege o formă de pe planșă.");
      const result = await api.saveSignComposition({
        baseQ: composition.baseQ,
        baseLabel: neumeName(composition.baseQ),
        gapMm: composition.gapMm,
        parts: composition.parts,
        boardJson: JSON.stringify({
          tokens: tokens.map((t) => ({
            baseQ: t.baseQ, x: Math.round(t.x), y: Math.round(t.y),
            parts: t.parts,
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
    const plain = search.trim().toLowerCase();
    if (plain) {
      return PALETTE.flatMap((group) => group.items)
        .filter((item) => item.label.toLowerCase().includes(plain)
          || item.q.toLowerCase().includes(plain));
    }
    return PALETTE.find((group) => group.category === category)?.items ?? [];
  }, [search, category]);
  const modifiers = MODIFIER_PALETTE.flatMap((group) => group.items);

  return (
    <div className="flex flex-col gap-2 p-3 font-ui text-sm">
      <p className="text-xs leading-snug text-[var(--dim)]">
        Atinge o formă ca s-o selectezi, apoi trage-o liber pe planșă
        (mouse sau deget). Părțile compuse se selectează la fel și se
        trag pe ancora lor. Fără butoane de direcție: așezarea aleasă
        de tine se salvează ca presetare și exemplu de antrenare.
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <label className="flex min-w-40 flex-1 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2">
          <Search size={14} aria-hidden />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            aria-label="Caută semnul pe planșă" placeholder="Caută semnul…"
            className="min-h-0 w-full bg-transparent py-1.5 text-sm outline-none" />
        </label>
        <select value={category} aria-label="Categoria de semne"
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-sm">
          {PALETTE.map((group) => (
            <option key={group.category} value={group.category}>
              {group.category}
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
        className="flex max-h-28 flex-wrap gap-1 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-1.5">
        {signs.map((item) => (
          <button key={item.q} type="button" onClick={() => addToken(item.q)}
            aria-label={`Pune pe planșă: ${item.label}`}
            title={item.label}
            className="flex min-w-11 flex-col items-center rounded-md border border-[var(--border)] bg-[var(--paper)] px-1 py-0.5 text-[var(--paper-ink)]">
            <span className="font-neanes text-[26px] leading-none" aria-hidden>
              {GLYPH[item.q] ?? "?"}
            </span>
            <span className="max-w-16 truncate text-[9px] leading-tight">
              {item.label}
            </span>
          </button>
        ))}
        {signs.length === 0 && (
          <p className="px-1 py-2 text-xs text-[var(--dim)]">
            Niciun semn cu numele acesta.
          </p>
        )}
      </div>
      <p className="text-[11px] leading-snug text-[var(--dim)]">
        Semne ajutătoare antrenabile pe forma selectată:{" "}
        {modifiers.slice(0, 6).map((m) => m.label.split(" (")[0]).join(", ")}…
        se adaugă din lista de părți de sub planșă.
      </p>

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
          const el = compositionElement({
            baseQ: token.baseQ, parts: token.parts, gapMm,
          });
          const place = signPlacement(el);
          const isSelected = token.id === selectedId;
          return (
            <div key={token.id}
              role="button" tabIndex={0}
              aria-label={`Forma ${neumeName(token.baseQ)}${isSelected ? ", selectată" : ""}. Trage liber pe planșă.`}
              aria-pressed={isSelected}
              onPointerDown={(event) => onTokenPointerDown(event, token)}
              onClick={() => { setSelectedId(token.id); setSelectedPart(null); }}
              className={`absolute h-24 w-24 cursor-grab touch-none select-none rounded-lg ${isSelected ? "outline-2 outline-[var(--gold)] bg-[rgba(250,204,21,0.14)]" : "outline-1 outline-transparent"}`}
              style={{ left: `${token.x}%`, top: `${token.y}%` }}>
              <span aria-hidden
                className={`font-neanes absolute top-[30%] text-[42px] leading-none text-[var(--paper-ink)] ${isSelected && selectedPart === "base" ? "rounded bg-[rgba(250,204,21,0.45)]" : ""}`}
                style={{
                  left: `calc(50% - ${((place.advanceEm / 2 - place.leftReserveEm) * 42).toFixed(1)}px)`,
                  transform: `translateY(${(token.parts.find((p) => p.target === "base")?.offsetSteps ?? 0) * 2}px)`,
                }}
                onPointerDown={(event) => {
                  const base = token.parts.find((p) => p.target === "base")
                    ?? { target: "base" as OffsetTarget, value: token.baseQ, side: "automat", offsetSteps: 0 };
                  onPartPointerDown(event, token, base);
                }}>
                {GLYPH[token.baseQ] ?? "?"}
              </span>
              {token.parts.filter((p) => p.target !== "base").map((part) => {
                const anchor = part.target === "gorgon" ? place.gorgon
                  : part.target === "time" ? place.time
                  : part.target === "fthora" ? place.fthora
                  : part.target === "vocal" ? place.vocal
                  : part.target === "accidental" ? place.accidental
                  : part.target === "ison" ? place.ison
                  : part.target === "vareia" ? { xEm: place.vareiaXEm, yEm: 0 }
                  : part.target === "breath" ? { xEm: place.breathXEm, yEm: 0 }
                  : { xEm: place.stavrosXEm, yEm: 0 };
                const rubric = part.target === "gorgon"
                  || part.target === "fthora" || part.target === "accidental";
                const partSelected = isSelected && selectedPart === part.target;
                return (
                  <span key={part.target} aria-hidden
                    title={`${partLabel(part)} — trage pe ancoră`}
                    onPointerDown={(event) =>
                      onPartPointerDown(event, token, part)}
                    className={`font-neanes absolute cursor-grab touch-none text-[42px] leading-none ${rubric ? "text-[var(--rubric)]" : "text-[var(--paper-ink)]"} ${partSelected ? "rounded bg-[rgba(250,204,21,0.5)] outline-2 outline-[#d9a400]" : ""}`}
                    style={{
                      left: `calc(50% + ${(((anchor?.xEm ?? 0.5) - place.advanceEm / 2 ) * 42).toFixed(1)}px)`,
                      top: `calc(30% - ${((anchor?.yEm ?? 0) * 42).toFixed(1)}px + ${part.offsetSteps * 2}px)`,
                      transform: "translateX(-50%)",
                    }}>
                    {partGlyph(part)}
                  </span>
                );
              })}
              <span className="absolute inset-x-0 bottom-0 truncate text-center text-[10px] font-medium text-neutral-600">
                {neumeName(token.baseQ)}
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
        <section aria-label={`Compunerea formei selectate: ${neumeName(selected.baseQ)}`}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-bold">
              {neumeName(selected.baseQ)}
              <span className="ml-1 text-xs font-normal text-[var(--dim)]">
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
            planșă pe ancora ei. Valoarea semnului se alege din listă;
            așezarea rămâne a ta.
          </p>
          <div className="mt-1.5 flex flex-col gap-1">
            {selected.parts.map((part) => {
              const options = partOptions(part.target);
              const blocked = part.target !== "base"
                && part.target !== "ison" && part.target !== "vareia"
                && part.target !== "stavros" && part.target !== "breath"
                ? modifierBlockReason(selected.baseQ, part.target, part.value)
                : null;
              return (
                <div key={part.target}
                  className={`flex flex-wrap items-center gap-1.5 rounded-lg border px-2 py-1 ${selectedPart === part.target ? "border-[#d9a400] bg-[#fff7cc] text-[#5c4300]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
                  <button type="button"
                    aria-pressed={selectedPart === part.target}
                    aria-label={`Selectează partea: ${partLabel(part)}`}
                    onClick={() => setSelectedPart(part.target)}
                    className="flex items-center gap-1.5 text-left text-xs font-semibold">
                    <span className="font-neanes text-[24px] leading-none" aria-hidden>
                      {part.target === "base"
                        ? GLYPH[selected.baseQ] ?? "?" : partGlyph(part)}
                    </span>
                    {partLabel(part)} · {part.side} ·{" "}
                    {part.offsetSteps > 0 ? "+" : ""}{part.offsetSteps} trepte
                  </button>
                  {options.length > 0 && (
                    <select value={part.value}
                      aria-label={`Valoarea părții ${partLabel(part)}`}
                      onChange={(e) => {
                        snapshot();
                        updatePart(selected, part.target,
                          { value: e.target.value });
                      }}
                      className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-xs">
                      {options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {part.target !== "base" && (
                    <button type="button"
                      aria-label={`Scoate partea ${partLabel(part)} din compunere`}
                      onClick={() => {
                        snapshot();
                        updateToken(selected.id, {
                          parts: selected.parts.filter(
                            (p) => p.target !== part.target),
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
              !selected.parts.some((p) => p.target === add.target))
              .map((add) => (
                <button key={add.target} type="button"
                  aria-label={`Adaugă ${add.label} în compunere`}
                  onClick={() => {
                    snapshot();
                    updateToken(selected.id, {
                      parts: [...selected.parts, {
                        target: add.target, value: add.value,
                        side: sideForPart(add.target, add.value),
                        offsetSteps: 0,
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

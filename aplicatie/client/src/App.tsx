import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  AlignJustify, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight,
  ChevronUp, Copy, Download, FileUp, FolderDown, GraduationCap,
  Languages, Library, Loader2, MessageSquare, Music, Play, Plus, Save, Scale,
  Search, Send, Sparkles, Square, Trash2, TriangleAlert, Upload, X,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { buildWorkspaceZip } from "./localWorkspace";
import { TheoryPanel } from "./TheoryPanel";

const FIELDS = actionFields<typeof Actions>();
import {
  ACCIDENTAL_OPTIONS, BARLINE_GLYPH, FTHORA_OPTIONS, GLYPH, GORGON_OPTIONS,
  ISON_GLYPH, MARTYRIA_GLYPH, MODIFIER_GLYPH, MODIFIER_PALETTE, NOTE_GREEK,
  PALETTE, SYMBOL_GLYPH, TIME_OPTIONS, VOCAL_OPTIONS,
  accidentalGlyph, accidentalSide, canonicalizeElement, checkMartyriae,
  cycleGorgon, cycleKlasma, elementsToByzx, fthoraGlyph, gorgonGlyph,
  modifierBlockReason, neumeName, normalizeNoteModifiers,
  pageDimensionsMm, parseByzx, parsePageSetup, repositionElement,
  stepFrequency, timeGlyph, vocalGlyph, INTERVAL, noteStep,
  type ModifierItem, type PageSetup, type ScoreElement,
} from "./neumes";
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

function Editor({ state, docData, onSelectDocument }: {
  state: State;
  docData: DocData;
  onSelectDocument: (id: number | null) => void;
}) {
  const queryClient = useQueryClient();
  const doc = docData.document;
  const [title, setTitle] = useState(doc.title);
  const [author, setAuthor] = useState(doc.author);
  const [mode, setMode] = useState(doc.mode);
  const [language, setLanguage] = useState(doc.language);
  const [status, setStatus] = useState(doc.status);
  const [elements, setElements] = useState<ScoreElement[]>(() => {
    try {
      // Valorile vechi ale semnelor ajutătoare sunt aduse la forma
      // canonică (cu poziția sus/jos păstrată).
      return (JSON.parse(doc.elementsJson) as ScoreElement[]).map(canonicalizeElement);
    } catch { return []; }
  });
  const [pageSetup, setPageSetup] = useState<PageSetup>(() => parsePageSetup(doc.pageSetupJson));
  const [paletteSearch, setPaletteSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const scoreScrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Array<HTMLElement | null>>([]);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const [extendMode, setExtendMode] = useState(false);
  const [paletteMode, setPaletteMode] = useState<"auto" | "insert" | "single">("auto");
  const [rightTab, setRightTab] = useState<"chat" | "proprietati" | "glosar" | "corpus" | "teorie" | "invatare">("chat");
  const [showPalette, setShowPalette] = useState(false);
  const [showWorkspace, setShowWorkspace] = useState(false);
  const [pendingWorkspaceImport, setPendingWorkspaceImport] =
    useState<{ name: string; text: string } | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const updatePageSetup = (patch: Partial<PageSetup>) => {
    setPageSetup((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const [martyriaReport, setMartyriaReport] = useState<string[]>([]);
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
      const { filename, blob } = buildWorkspaceZip(data);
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
        setElements(
          (JSON.parse(fresh.document.elementsJson) as ScoreElement[])
            .map(canonicalizeElement));
        setPageSetup(parsePageSetup(fresh.document.pageSetupJson));
        setDirty(false);
      } catch { /* documentul rămâne cum era pe pagină */ }
      setNotice(
        `Import din workspace-ul local gata: ${result.documentsUpdated} documente actualizate, ` +
        `${result.documentsAdded} adăugate, ${result.glossaryAdded} intrări noi de glosar, ` +
        `${result.phrasesAdded} fraze noi, ${result.corpusAdded} surse noi în corpus.`);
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

  const historyRef = useRef<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const updateElements = (next: ScoreElement[], recordHistory = true) => {
    if (recordHistory) {
      historyRef.current.past.push(JSON.stringify(elements));
      if (historyRef.current.past.length > 60) historyRef.current.past.shift();
      historyRef.current.future = [];
    }
    setElements(next);
    setDirty(true);
  };
  const undo = () => {
    const previous = historyRef.current.past.pop();
    if (!previous) return;
    historyRef.current.future.push(JSON.stringify(elements));
    setElements(JSON.parse(previous) as ScoreElement[]);
    setDirty(true);
  };
  const redo = () => {
    const next = historyRef.current.future.pop();
    if (!next) return;
    historyRef.current.past.push(JSON.stringify(elements));
    setElements(JSON.parse(next) as ScoreElement[]);
    setDirty(true);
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
  const selectionLabel = selection
    ? `Selecție: ${selectedNotes.length} neume${selectionLyrics ? ` — «${selectionLyrics}»` : ""}`
    : "";
  const selectionDetail = selectedNotes
    .map(({ el }) => `${neumeName(el.q)}${el.lyrics ? `:${el.lyrics}` : ""}${el.ison ? ` (ison ${el.ison})` : ""}${el.gorgon ? " +gorgon" : ""}${el.time ? " +klasma" : ""}${el.uncertain ? " [nesigur]" : ""}`)
    .join(" | ");

  const uncertainCount = elements.filter((e) => e.uncertain).length;
  const noteCount = elements.filter((e) => e.type === "note").length;

  const handleNoteTap = (index: number, shiftKey: boolean) => {
    if ((shiftKey || extendMode) && selection) {
      setSelection({ start: selection.start, end: index });
      setExtendMode(false);
    } else {
      setSelection({ start: index, end: index });
    }
  };

  const applyPalette = (q: string) => {
    const newNote: ScoreElement = { id: uid("note"), type: "note", q, melisma: true };
    if (!selection) {
      updateElements([...elements, newNote]);
      setSelection({ start: elements.length, end: elements.length });
      return;
    }
    const at = Math.max(selection.start, selection.end);
    if (paletteMode === "single") {
      if (elements[selection.start]?.type !== "note") return;
      const before = elements[selection.start];
      updateElements(elements.map((el, i) => (i === selection.start
        ? normalizeNoteModifiers({ ...el, q, uncertain: false }) : el)));
      recordCorrection.mutate({
        kind: "neumă înlocuită (Single)",
        beforeText: neumeName(before?.q), afterText: neumeName(q),
        context: `${title} — silaba «${before?.lyrics ?? ""}»`,
      });
      return;
    }
    if (paletteMode === "auto" && elements[at + 1]?.type === "note") {
      // Auto (ca în Neanes): avansează la poziția următoare și o înlocuiește.
      updateElements(elements.map((el, i) => (i === at + 1
        ? normalizeNoteModifiers({ ...el, q, uncertain: false }) : el)));
      setSelection({ start: at + 1, end: at + 1 });
      return;
    }
    const next = [...elements];
    next.splice(at + 1, 0, newNote);
    updateElements(next);
    setSelection({ start: at + 1, end: at + 1 });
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

  const deleteSelection = () => {
    if (!selection) return;
    const removed = new Set(selectedIndices);
    updateElements(elements.filter((_, i) => !removed.has(i)));
    setSelection(null);
    setProposal(null);
  };

  const insertMartyria = (note: string) => {
    const insertAt = selection ? Math.max(selection.start, selection.end) + 1 : elements.length;
    const next = [...elements];
    next.splice(insertAt, 0, {
      id: uid("mart"), type: "martyria", note,
      rootSign: note === "Pa" || note === "Ke" ? "Alpha" : note === "Di" || note === "Zo" ? "DeltaDotted" : "Alpha",
    });
    updateElements(next);
    setSelection({ start: insertAt, end: insertAt });
  };

  // Semne ajutătoare (gorgon, timp, expresie, fthora, diesis/yfesis):
  // se aplică neumei selectate, cu poziția din regulile Neanes — klasma
  // dedesubt pe petasti/compusele înalte/descendente și deasupra pe
  // ison/oligon/apostrof…; gorgonul pornește dedesubt unde e permis.
  // Apăsarea repetată comută partea, apoi scoate semnul. Combinațiile
  // interzise în Neanes sunt refuzate cu explicație, nu puse greșit.
  const applyModifier = (item: ModifierItem) => {
    const target = selection ? elements[selection.start] : undefined;
    if (!selection || target?.type !== "note") {
      setNotice(`Selectează mai întâi o neumă din partitură, apoi apasă semnul «${item.label}».`);
      return;
    }
    const blocked = modifierBlockReason(target.q, item.kind, item.value);
    if (blocked) {
      setNotice(blocked);
      return;
    }
    if (item.kind === "flag") {
      const key = item.value as "vareia" | "stavros" | "breath";
      patchSelected({ [key]: !target[key] } as Partial<ScoreElement>);
      return;
    }
    if (item.kind === "gorgon" && item.value === "Gorgon") {
      const result = cycleGorgon(target.q, target.gorgon);
      if (result.blocked) { setNotice(result.blocked); return; }
      patchSelected({ gorgon: result.value });
      return;
    }
    if (item.kind === "time" && item.value === "Klasma") {
      const result = cycleKlasma(target.q, target.time);
      if (result.blocked) { setNotice(result.blocked); return; }
      patchSelected({ time: result.value });
      return;
    }
    if (item.kind === "fthora") {
      // Aceeași fthora: deasupra → dedesubt → scoasă.
      const bottomValue = item.value.replace(/_Top$/, "_Bottom");
      patchSelected({
        fthora: target.fthora === item.value ? bottomValue
          : target.fthora === bottomValue ? undefined : item.value,
      });
      return;
    }
    if (item.kind === "vocal" && item.value === "Yfen") {
      patchSelected({
        vocal: target.vocal === "Yfen_Bottom" ? "Yfen_Top"
          : target.vocal === "Yfen_Top" ? undefined : "Yfen_Bottom",
      });
      return;
    }
    const field = item.kind;
    patchSelected({
      [field]: target[field] === item.value ? undefined : item.value,
    } as Partial<ScoreElement>);
  };

  const insertElement = (el: ScoreElement) => {
    const insertAt = selection ? Math.max(selection.start, selection.end) + 1 : elements.length;
    const next = [...elements];
    next.splice(insertAt, 0, el);
    updateElements(next);
    setSelection({ start: insertAt, end: insertAt });
  };

  const verifyMartyriae = () => {
    const checks = checkMartyriae(elements);
    if (checks.length === 0) {
      setMartyriaReport(["Nu există martirii în partitură de verificat."]);
      return;
    }
    const lines = checks.map((c, i) =>
      c.ok
        ? `✓ Martiria ${i + 1} (${c.written}) — intervalele cumulate cad corect${c.phraseLyrics ? ` după «…${c.phraseLyrics}»` : ""}.`
        : `⚠ Martiria ${i + 1}: scrisă ${c.written}, dar intervalele cumulate dau ${c.computed}${c.phraseLyrics ? ` după «…${c.phraseLyrics}»` : ""} — de verificat cu originalul.`,
    );
    setMartyriaReport(lines);
    const firstBad = checks.find((c) => !c.ok);
    if (firstBad) setSelection({ start: firstBad.elementIndex, end: firstBad.elementIndex });
    setRightTab("invatare");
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
      if (el?.type === "martyria" && el.note) step = noteStep(el.note);
      if (el?.type === "modekey") step = noteStep(el.note ?? "Pa");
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
      return api.transcribeImage({ dataBase64, mimeType: file.type, filename: file.name });
    },
    onSuccess: (result) => {
      invalidate();
      setNotice(`Transcriere gata: ${result.noteCount} neume. ${result.readingNotes}`);
      onSelectDocument(result.documentId);
    },
    onError: (error) => setNotice(`Transcrierea a eșuat: ${error instanceof Error ? error.message : "eroare necunoscută"}`),
  });

  const onTranscribeFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      setNotice("Se transcrie pagina cu AI… poate dura un minut. Semnele nesigure vor fi marcate galben.");
      transcribe.mutate(file);
    }
  };

  const onImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseByzx(text);
      const result = await api.saveDocument({
        id: null, title: parsed.title, author: parsed.author, mode: "",
        language: "el", status: "draft",
        elementsJson: JSON.stringify(parsed.elements),
        pageSetupJson: JSON.stringify(parsed.pageSetup),
        sourceLabel: `Importat din ${file.name}`,
      });
      invalidate();
      onSelectDocument(result.id);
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
    }));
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

  // Linii de partitură: rupte după lineBreak; textul și martiria inițială au
  // rând propriu; ruperea de pagină închide linia și pagina.
  type ScoreLine = {
    cells: Array<{ el: ScoreElement; index: number }>;
    pageBreakAfter: boolean;
  };
  const lines = useMemo<ScoreLine[]>(() => {
    const result: ScoreLine[] = [];
    let current: ScoreLine["cells"] = [];
    elements.forEach((el, index) => {
      if (el.type === "pagebreak") {
        current.push({ el, index });
        result.push({ cells: current, pageBreakAfter: true });
        current = [];
        return;
      }
      current.push({ el, index });
      if (el.lineBreak || el.type === "text" || el.type === "modekey") {
        result.push({ cells: current, pageBreakAfter: false });
        current = [];
      }
    });
    if (current.length > 0) result.push({ cells: current, pageBreakAfter: false });
    return result;
  }, [elements]);

  // Paginație: câte rânduri încap pe o coloană, din format, margini și
  // înălțimea rândului; prima pagină pierde locul titlului.
  const pages = useMemo<ScoreLine[][]>(() => {
    const dims = pageDimensionsMm(pageSetup);
    const headerMm = pageSetup.headerText ? 8 : 0;
    const footerMm = pageSetup.footerText || pageSetup.showPageNumbers ? 8 : 0;
    const contentMm = dims.height - pageSetup.marginTop - pageSetup.marginBottom - headerMm - footerMm;
    const linesPerColumn = (firstPage: boolean) => Math.max(
      3,
      Math.floor((contentMm - (firstPage ? 26 : 0)) / pageSetup.lineHeight),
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

  // Tastatura de neume (subset din documentația Neanes) + navigare/undo.
  useEffect(() => {
    const KEY_NEUME: Record<string, string> = {
      j: "Ison", k: "Oligon", l: "OligonPlusKentimaBelow", ";": "OligonPlusKentimaAbove",
      u: "OligonPlusHypsiliLeft", p: "OligonPlusDoubleHypsili",
      n: "Apostrophos", m: "Elaphron", ",": "ElaphronPlusApostrophos",
      ".": "Hamili", "/": "HamiliPlusApostrophos",
    };
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo(); else undo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "i") {
        event.preventDefault();
        setPaletteMode((m) => (m === "auto" ? "insert" : m === "insert" ? "single" : "auto"));
        return;
      }
      if (event.key === "Escape") { setSelection(null); setExtendMode(false); return; }
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const dir = event.key === "ArrowRight" ? 1 : -1;
        if (!selection) {
          setSelection({ start: dir > 0 ? 0 : elements.length - 1, end: dir > 0 ? 0 : elements.length - 1 });
        } else if (event.shiftKey) {
          const end = Math.min(elements.length - 1, Math.max(0, selection.end + dir));
          setSelection({ start: selection.start, end });
        } else {
          const next = Math.min(elements.length - 1, Math.max(0, selection.end + dir));
          setSelection({ start: next, end: next });
        }
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selection) {
        event.preventDefault();
        deleteSelection();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "h" && single?.type === "note") {
        const result = cycleKlasma(single.q, single.time);
        if (result.blocked) setNotice(result.blocked);
        else patchSelected({ time: result.value });
        return;
      }
      if (key === "g" && single?.type === "note") {
        const result = cycleGorgon(single.q, single.gorgon);
        if (result.blocked) setNotice(result.blocked);
        else patchSelected({ gorgon: result.value });
        return;
      }
      if (key === "y") { insertMartyria(computedNoteName); return; }
      if (event.shiftKey && key === "k") { applyPalette("Petasti"); return; }
      if (event.shiftKey && key === "n") { applyPalette("PetastiPlusApostrophos"); return; }
      if (event.shiftKey && key === "m") { applyPalette("PetastiPlusElaphron"); return; }
      const q = KEY_NEUME[key];
      if (q && !event.shiftKey) applyPalette(q);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Nota calculată la selecție (status bar, ca în Neanes).
  const computedStep = (() => {
    let step = 0;
    const until = selection ? Math.max(selection.start, selection.end) : elements.length - 1;
    for (let i = 0; i <= until && i < elements.length; i += 1) {
      const el = elements[i];
      if (!el) continue;
      if (el.type === "note") step += INTERVAL[el.q ?? ""] ?? 0;
      if (el.type === "martyria" && el.note) step = noteStep(el.note);
      if (el.type === "modekey") step = noteStep(el.note ?? "Pa");
    }
    return step;
  })();
  const computedNoteName = ["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"][((computedStep + 1) % 7 + 7) % 7] ?? "Pa";
  const pageDims = pageDimensionsMm(pageSetup);

  return (
    <div className="mx-auto max-w-[1800px] px-2 pb-28 pt-2 sm:px-3">
      {/* Bara de instrumente a documentului */}
      <header aria-label="Toolbar principal" className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
        <span className="font-greek text-xl font-bold tracking-wide text-[var(--rubric)]" aria-label="Kratima">Kratima</span>
        <label className="sr-only" htmlFor="doc-select">Document deschis</label>
        <select id="doc-select" value={doc.id} aria-label="Document deschis"
          onChange={(e) => onSelectDocument(Number(e.target.value))}
          className="max-w-[240px] rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 font-ui text-sm">
          {state.documents.map((d) => (
            <option key={d.id} value={d.id}>{d.title}</option>
          ))}
        </select>
        <button type="button" onClick={() => newDocument.mutate()} disabled={newDocument.isPending}
          className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-ui text-sm">
          <Plus size={16} /> Nou
        </button>
        <button type="button" onClick={() => transcribeInputRef.current?.click()} disabled={transcribe.isPending}
          className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 font-ui text-sm font-medium text-[var(--on-accent)]">
          {transcribe.isPending ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          Transcrie imagine / PDF
        </button>
        <input ref={transcribeInputRef} type="file" accept="image/png,image/jpeg,application/pdf"
          className="hidden" aria-label="Încarcă imagine sau PDF de partitură pentru transcriere"
          onChange={onTranscribeFile} />
        <button type="button" onClick={() => importInputRef.current?.click()}
          className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-ui text-sm">
          <FileUp size={16} /> Importă .byzx
        </button>
        <input ref={importInputRef} type="file" accept=".byzx,.json" className="hidden"
          aria-label="Importă fișier Neanes .byzx" onChange={(e) => void onImportFile(e)} />
        <button type="button"
          onClick={() => downloadText(`${title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60) || "partitura"}.byzx`, elementsToByzx(title, author, elements, pageSetup))}
          className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-ui text-sm">
          <Download size={16} /> Exportă .byzx
        </button>
        <button type="button" onClick={() => setShowWorkspace((v) => !v)}
          aria-expanded={showWorkspace}
          className="flex items-center gap-1 rounded-lg border border-[var(--gold)] px-2.5 py-1.5 font-ui text-sm font-medium">
          <FolderDown size={16} /> Workspace local
        </button>
        <button type="button" onClick={undo} aria-label="Anulează ultima editare (Ctrl+Z)"
          className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-ui text-sm">↩ Undo</button>
        <button type="button" onClick={redo} aria-label="Refă editarea (Ctrl+Shift+Z)"
          className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-ui text-sm">↪ Redo</button>
        <button type="button" onClick={playSelection}
          className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-ui text-sm">
          {playing ? <Square size={16} /> : <Play size={16} />}
          {playing ? "Oprește" : selectedNotes.length > 0 ? "Ascultă selecția" : "Ascultă"}
        </button>
        <span className="hidden rounded-full border border-[var(--border)] px-2.5 py-1 font-ui text-[11px] text-[var(--dim)] xl:inline">
          Kratima · instrument personal — desktop Windows
        </span>
        <span className="ml-auto flex items-center gap-2 font-ui text-xs text-[var(--dim)]" role="status">
          {save.isPending ? "Se salvează…" : dirty ? "Modificări nesalvate" : "Salvat"}
          <button type="button" onClick={() => save.mutate()} disabled={save.isPending}
            className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-xs">
            <Save size={14} /> Salvează
          </button>
        </span>
      </header>

      {showWorkspace && (
        <section aria-label="Workspace local de dezvoltare"
          className="no-print mt-2 rounded-xl border border-[var(--gold)] bg-[var(--surface)] px-4 py-3 font-ui text-sm">
          <h2 className="text-base font-semibold">Workspace local pe desktopul tău (Windows)</h2>
          <p className="mt-1 max-w-3xl">
            Pachetul conține editorul psaltic offline cu toate datele tale de acum
            ({state.documents.length} documente, {state.glossary.length} intrări de glosar,{" "}
            {state.phrases.length} fraze, {state.corpus.length} surse în corpus),
            partiturile ca fișiere .byzx, datele ca date.json/CSV și codul sursă
            pentru dezvoltare. Funcționează fără internet și fără instalare.
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Descarcă pachetul .zip de mai jos.</li>
            <li>Pe Desktop, click dreapta pe .zip → „Extract All…” → Extract.</li>
            <li>Deschide folderul <strong>Kratima-Workspace</strong> și dă
              dublu-click pe <strong>DESCHIDE-KRATIMA.bat</strong> (sau pe index.html).</li>
            <li>Lucrezi local, cu salvare automată în browser. Când vrei editările
              înapoi aici (chat AI, diortosire, transcriere), exportă
              <strong> date.json</strong> din editorul local și importă-l mai jos.</li>
          </ol>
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
              <Upload size={16} /> Importă date.json din workspace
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
            Chatul AI, diortosirea și transcrierea din imagine/PDF rămân în varianta
            web; local ai editorul complet, glosarul și frazele, offline. Aplicația
            instalabilă Windows cu model AI mic rămâne etapa următoare.
          </p>
        </section>
      )}

      {notice && (
        <p role="status" className="no-print mt-2 rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-3 py-2 font-ui text-sm">
          {notice}
          <button type="button" aria-label="Închide mesajul" onClick={() => setNotice("")}
            className="ml-2 align-middle"><X size={15} /></button>
        </p>
      )}

      <div className="mt-2 flex flex-col gap-2 lg:flex-row lg:items-start">
        {/* Paleta de neume (stânga, ca în Neanes) */}
        <aside className="no-print order-2 lg:order-1 lg:sticky lg:top-2 lg:w-52 lg:shrink-0">
          <button type="button" onClick={() => setShowPalette((v) => !v)} aria-expanded={showPalette}
            className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-ui text-sm font-medium lg:hidden">
            <span className="flex items-center gap-2"><Music size={16} /> Neume Selector</span>
            <ChevronDown size={16} className={showPalette ? "rotate-180" : ""} />
          </button>
          <div className={`palette-scroll ${showPalette ? "mt-2 block" : "hidden"} rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 lg:mt-0 lg:block`}>
            <h2 className="mb-1.5 font-ui text-xs font-bold uppercase tracking-wide">Neume Selector</h2>
            <label className="mb-2 flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
              <Search size={14} aria-hidden />
              <span className="sr-only">Caută semn în paletă</span>
              <input value={paletteSearch} onChange={(e) => setPaletteSearch(e.target.value)}
                placeholder="Caută semn: petasti, hamili, fthora…"
                aria-label="Caută semn în paletă"
                className="min-w-0 flex-1 bg-transparent font-ui text-xs outline-none" />
              {paletteSearch && (
                <button type="button" aria-label="Șterge căutarea din paletă" onClick={() => setPaletteSearch("")}>
                  <X size={14} />
                </button>
              )}
            </label>
            <div className="mb-1 grid grid-cols-3 gap-1 font-ui text-xs" role="group" aria-label="Mod de introducere (Auto, Insert, Single)">
              {(["auto", "insert", "single"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setPaletteMode(m)} aria-pressed={paletteMode === m}
                  className={`rounded-md px-1 py-1.5 capitalize ${paletteMode === m ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                  {m}
                </button>
              ))}
            </div>
            <p className="mb-2 font-ui text-[11px] leading-snug text-[var(--dim)]">
              {paletteMode === "auto" && "Auto: avansează la poziția următoare și o scrie (la sfârșit adaugă)."}
              {paletteMode === "insert" && "Insert: adaugă după selecție, fără să înlocuiască."}
              {paletteMode === "single" && "Single: schimbă doar neuma selectată, fără avans."}
              {" "}Toate cele 78 de semne cantitative, simple și compuse.
            </p>
            {PALETTE.map((group) => {
              const items = group.items.filter((item) =>
                !paletteSearch || item.label.toLowerCase().includes(paletteSearch.toLowerCase()));
              if (items.length === 0) return null;
              return (
                <div key={group.category} className="mb-2">
                  <h3 className="mb-1 font-ui text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
                    {group.category} <span className="normal-case">({items.length})</span>
                  </h3>
                  <div className="grid grid-cols-5 gap-1 lg:grid-cols-3">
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
            {MODIFIER_PALETTE.map((group) => {
              const items = group.items.filter((item) =>
                !paletteSearch || item.label.toLowerCase().includes(paletteSearch.toLowerCase()));
              if (items.length === 0) return null;
              return (
                <div key={group.category} className="mb-2">
                  <h3 className="mb-1 font-ui text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
                    {group.category} <span className="normal-case">(pe neuma selectată)</span>
                  </h3>
                  <div className="grid grid-cols-5 gap-1 lg:grid-cols-3">
                    {items.map((item) => {
                      const active = single?.type === "note" && (
                        item.kind === "flag"
                          ? !!single[item.value as "vareia" | "stavros" | "breath"]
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
                        ? modifierBlockReason(single.q, item.kind, item.value) : null;
                      return (
                        <button key={`${item.kind}-${item.value}`} type="button"
                          title={blockedReason ?? item.label}
                          aria-label={`Semn ${item.label} pe neuma selectată`} aria-pressed={active}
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
            <h3 className="mb-1 font-ui text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">Martirii</h3>
            <div className="grid grid-cols-5 gap-1 lg:grid-cols-4">
              {["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"].map((note) => (
                <button key={note} type="button" aria-label={`Inserează martirie ${note}`}
                  onClick={() => insertMartyria(note)}
                  className="rounded-md border border-[var(--border)] bg-[var(--paper)] px-1 py-1 font-ui text-xs font-semibold text-[var(--rubric)]">
                  {NOTE_GREEK[note]}
                </button>
              ))}
            </div>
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
                onClick={() => insertElement({ id: uid("mode"), type: "modekey", note: "Pa", content: "Ἦχος α΄ — Πα", lineBreak: true })}>
                Martirie inițială
              </button>
              <button type="button" aria-label="Inserează bară simplă"
                className="rounded-md border border-[var(--border)] bg-[var(--paper)] px-2 py-1 text-[var(--paper-ink)]"
                onClick={() => insertElement({ id: uid("bar"), type: "barline", content: "single" })}>
                <span className="font-neanes text-[20px]">{BARLINE_GLYPH.single}</span>
              </button>
              <button type="button" aria-label="Inserează bară dublă"
                className="rounded-md border border-[var(--border)] bg-[var(--paper)] px-2 py-1 text-[var(--paper-ink)]"
                onClick={() => insertElement({ id: uid("bar"), type: "barline", content: "double" })}>
                <span className="font-neanes text-[20px]">{BARLINE_GLYPH.double}</span>
              </button>
              <button type="button" aria-label="Inserează bară de teză"
                className="rounded-md border border-[var(--border)] bg-[var(--paper)] px-2 py-1 text-[var(--paper-ink)]"
                onClick={() => insertElement({ id: uid("bar"), type: "barline", content: "theseos" })}>
                <span className="font-neanes text-[20px]">{BARLINE_GLYPH.theseos}</span>
              </button>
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
              Selecția e punctul de inserare. Atinge o neumă ca s-o selectezi; Shift+click sau
              „Extinde selecția” pentru o frază. Semnele ajutătoare se pun pe neuma selectată,
              cu poziția din regulile Neanes: klasma dedesubt pe petasti și pe compusele înalte/
              descendente, deasupra pe ison, oligon, apostrof, elafron și hamili; gorgonul
              pornește dedesubt unde e permis (nu pe petasti), digorgonul/trigorgonul deasupra,
              argonul doar pe kentemata + oligon, apli/dipli dedesubt, diesis în stânga,
              yfesis în dreapta. Apasă semnul din nou ca să-l muți în cealaltă parte sau să-l scoți;
              semnele estompate nu au voie pe neuma selectată.
              Tastatură (ca în Neanes): J ison, K oligon, Shift+K petasti, N apostrof, M elafron,
              H klasma, G gorgon, Y martirie calculată, săgeți pentru navigare, Ctrl+Z undo.
            </p>
          </div>
        </aside>

        {/* Pagina partiturii */}
        <main className="order-1 min-w-0 flex-1 lg:order-2">
          <nav aria-label="Partituri deschise" className="no-print mb-2 flex flex-wrap items-end gap-1 font-ui text-xs">
            {state.documents.map((d) => (
              <button key={d.id} type="button" onClick={() => onSelectDocument(d.id)} aria-pressed={d.id === doc.id}
                className={`max-w-[220px] truncate rounded-t-lg border border-b-0 border-[var(--border)] px-3 py-1.5 ${d.id === doc.id ? "bg-[var(--surface)] font-semibold" : "bg-[var(--surface-2)] text-[var(--dim)]"}`}>
                {d.id === doc.id && dirty ? "* " : ""}{d.title}
              </button>
            ))}
            <button type="button" onClick={() => newDocument.mutate()} aria-label="Partitură nouă"
              className="rounded-t-lg border border-b-0 border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5">
              <Plus size={14} />
            </button>
          </nav>
          <div className="no-print mb-2 flex flex-wrap items-center gap-2 font-ui text-xs">
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
              {noteCount} neume · {uncertainCount > 0 ? `${uncertainCount} nesigure (galben)` : status === "verified" ? "verificată de psalt" : "semnele nesigure nu au fost încă marcate"}
            </span>
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
              Stare: {status === "ai-draft" ? "transcriere AI, de verificat" : status === "verified" ? "verificată de psalt" : "versiune de lucru"}
            </span>
            {doc.sourceImageUrl && (
              <button type="button" onClick={() => setShowOriginal((v) => !v)} aria-pressed={showOriginal}
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
                {showOriginal ? "Ascunde originalul" : "Compară cu originalul"}
              </button>
            )}
            <button type="button" onClick={verifyMartyriae}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
              Verifică martiriile
            </button>
            <button type="button"
              title="Mută gorgoanele și klasma existente în partea lor, după regulile Neanes (klasma/gorgon dedesubt unde e permis)"
              onClick={() => {
                const next = elements.map(repositionElement);
                const changed = next.filter((el, i) =>
                  el.gorgon !== elements[i]?.gorgon || el.time !== elements[i]?.time).length;
                if (changed === 0) {
                  setNotice("Semnele sunt deja în partea lor, după regulile Neanes.");
                  return;
                }
                updateElements(next);
                setNotice(`Am repoziționat ${changed} semne după regulile Neanes (gorgon/klasma dedesubt unde e permis). Ctrl+Z pentru anulare.`);
              }}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
              Repoziționează semnele
            </button>
          </div>

          {showOriginal && doc.sourceImageUrl && (
            <figure className="no-print mb-2 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">
              <img src={doc.sourceImageUrl} alt="Pagina originală a partiturii, pentru comparație cu transcrierea"
                className="mx-auto max-h-[520px] w-auto rounded" />
              <figcaption className="pt-1 text-center font-ui text-xs text-[var(--dim)]">Originalul din care s-a transcris</figcaption>
            </figure>
          )}

          {/* Editare pagină: format, coloane, justify, paginație, scroll sus/jos */}
          <div aria-label="Toolbar pagină" className="no-print mb-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-ui text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="font-semibold uppercase tracking-wide">Pagină</span>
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
                onClick={() => updatePageSetup({ justify: !pageSetup.justify })}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 ${pageSetup.justify ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                <AlignJustify size={14} /> Justify
              </button>
              <button type="button" aria-pressed={pageSetup.showPageNumbers}
                onClick={() => updatePageSetup({ showPageNumbers: !pageSetup.showPageNumbers })}
                className={`rounded-md px-2.5 py-1.5 ${pageSetup.showPageNumbers ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                Numere de pagină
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
            <details className="mt-2">
              <summary className="cursor-pointer font-semibold">Editare pagină — margini, mărimi, antet/subsol</summary>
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
                  Mărime neume ({pageSetup.neumeSize} pt)
                  <input type="range" min={18} max={48} step={1} aria-label="Mărimea neumelor"
                    value={pageSetup.neumeSize}
                    onChange={(e) => updatePageSetup({ neumeSize: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-0.5">
                  Mărime text ({pageSetup.lyricsSize} pt)
                  <input type="range" min={9} max={24} step={1} aria-label="Mărimea textului de sub neume"
                    value={pageSetup.lyricsSize}
                    onChange={(e) => updatePageSetup({ lyricsSize: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-0.5">
                  Înălțime rând ({pageSetup.lineHeight} mm)
                  <input type="range" min={10} max={30} step={1} aria-label="Înălțimea rândului de partitură"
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
              <p className="mt-2 leading-snug text-[var(--dim)]">
                Setările se salvează în document și intră în exportul .byzx. Paginația se recalculează
                din format, margini și înălțimea rândului; „Rupere de pagină” din paletă forțează o pagină nouă.
              </p>
            </details>
          </div>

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
                      aspectRatio: `${pageDims.width} / ${pageDims.height}`,
                      paddingTop: `${(pageSetup.marginTop / pageDims.width) * 100}%`,
                      paddingBottom: `${(pageSetup.marginBottom / pageDims.width) * 100}%`,
                      paddingLeft: `${(pageSetup.marginLeft / pageDims.width) * 100}%`,
                      paddingRight: `${(pageSetup.marginRight / pageDims.width) * 100}%`,
                      "--neume-size": `${Math.round(pageSetup.neumeSize * 1.15)}px`,
                      "--lyrics-size": `${Math.round(pageSetup.lyricsSize * 1.25)}px`,
                    } as CSSProperties}>
                    {pageSetup.headerText && (
                      <p className="mb-2 text-center font-ui text-[11px] uppercase tracking-wide text-neutral-500">
                        {pageSetup.headerText}
                      </p>
                    )}
                    {pageIndex === 0 && (
                      <div className="mb-1 text-center">
                        <label className="sr-only" htmlFor="doc-title">Titlul partiturii</label>
                        <input id="doc-title" {...FIELDS.saveDocument.title} value={title}
                          onChange={(e) => { setTitle(e.target.value); setDirty(true); }}
                          className="font-greek w-full bg-transparent text-center text-[13px] font-bold uppercase tracking-normal outline-none focus:bg-[rgba(169,126,18,0.08)] sm:text-[24px] sm:tracking-wide lg:text-[26px]" />
                        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                          <label className="sr-only" htmlFor="doc-author">Autor</label>
                          <input id="doc-author" {...FIELDS.saveDocument.author} value={author} placeholder="Autor"
                            onChange={(e) => { setAuthor(e.target.value); setDirty(true); }}
                            className="font-greek w-56 bg-transparent text-center text-[16px] italic outline-none focus:bg-[rgba(169,126,18,0.08)]" />
                          <label className="sr-only" htmlFor="doc-mode">Glas</label>
                          <input id="doc-mode" {...FIELDS.saveDocument.mode} value={mode} placeholder="glas"
                            onChange={(e) => { setMode(e.target.value); setDirty(true); }}
                            className="w-32 bg-transparent text-center font-ui text-sm text-[var(--rubric)] outline-none focus:bg-[rgba(169,126,18,0.08)]" />
                        </div>
                      </div>
                    )}
                    <div className="flex items-start" style={{ gap: `${pageSetup.columnGap * 3}px` }}>
                      {columns.map((columnLines, columnIndex) => (
                        <div key={columnIndex} className="min-w-0 flex-1"
                          aria-label={pageSetup.columns > 1 ? `Coloana ${columnIndex + 1}` : undefined}>
                          {columnLines.map((line, lineIndex) => {
                            const justifyLine = pageSetup.justify
                              && line.cells.length >= 4
                              && !line.cells.some(({ el }) => el.type === "text" || el.type === "modekey");
                            return (
                              <div key={lineIndex}
                                className="flex flex-wrap items-end gap-y-1 py-0.5"
                                style={{
                                  justifyContent: justifyLine ? "space-between" : "flex-start",
                                  columnGap: justifyLine ? "6px" : "2px",
                                  minHeight: `${Math.round(pageSetup.lineHeight * 3.4)}px`,
                                }}>
                                {line.cells.map(({ el, index }) => (
                                  <ScoreCell
                                    key={el.id}
                                    el={el}
                                    selected={selectedIndices.includes(index)}
                                    proposedSyllable={proposal?.syllables[index]}
                                    onTap={(shift) => handleNoteTap(index, shift)}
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
                    {pageIndex === pages.length - 1 && doc.sourceLabel && (
                      <p className="mt-4 border-t border-neutral-200 pt-2 font-ui text-[11px] leading-snug text-neutral-500">
                        {doc.sourceLabel}
                      </p>
                    )}
                    {(pageSetup.footerText || pageSetup.showPageNumbers) && (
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

          <p aria-label="Bară de stare" className="no-print mt-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-ui text-xs text-[var(--dim)]">
            Mod <strong className="capitalize text-[var(--text)]">{paletteMode}</strong>
            {" · "}{selection
              ? `Selecție: elementul ${Math.min(selection.start, selection.end) + 1}–${Math.max(selection.start, selection.end) + 1} din ${elements.length} · punct de inserare după selecție`
              : "Nicio selecție · inserarea se face la sfârșitul partiturii"}
            {" · "}Nota calculată: <strong className="text-[var(--rubric)]">{computedNoteName}</strong>
            {" · "}{noteCount} neume
            {" · "}{pageSetup.pageSize} {pageSetup.orientation === "landscape" ? "peisaj" : "portret"}
            {" · "}{pageSetup.columns} {pageSetup.columns === 1 ? "coloană" : "coloane"}
            {pageSetup.justify ? " · justify" : ""}
            {" · "}pagina {Math.min(currentPage, pages.length)}/{pages.length}
          </p>
          <div className="no-print mt-2 flex flex-wrap gap-2 font-ui text-xs">
            <button type="button" onClick={() => duplicateDocument.mutate()}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
              <Copy size={14} /> Duplică documentul
            </button>
            <button type="button"
              onClick={() => { setStatus(status === "verified" ? "draft" : "verified"); setDirty(true); }}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
              <Check size={14} /> {status === "verified" ? "Marchează ca versiune de lucru" : "Marchează verificată de psalt"}
            </button>
            {confirmDelete ? (
              <>
                <span className="flex items-center px-1 py-1.5 font-medium text-[var(--accent)]">
                  Ștergi definitiv documentul?
                </span>
                <button type="button" onClick={() => deleteDocument.mutate()}
                  className="rounded-lg bg-[var(--accent)] px-2.5 py-1.5 font-medium text-[var(--on-accent)]">
                  Da, șterge
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
                  Anulează
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[var(--accent)]">
                <Trash2 size={14} /> Șterge documentul
              </button>
            )}
          </div>
        </main>

        {/* Panoul din dreapta: chat / glosar / corpus / învățare */}
        <aside className="no-print order-3 lg:sticky lg:top-2 lg:w-[360px] lg:shrink-0">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <nav className="grid grid-cols-3 border-b border-[var(--border)] font-ui text-[11px]" aria-label="Panouri">
              {([
                ["chat", "Chat", MessageSquare],
                ["proprietati", "Proprietăți", Music],
                ["glosar", "Glosar", BookOpen],
                ["corpus", "Corpus", Library],
                ["teorie", "Teorie", Scale],
                ["invatare", "Învățare", GraduationCap],
              ] as const).map(([tab, label, Icon]) => (
                <button key={tab} type="button" onClick={() => setRightTab(tab)} aria-pressed={rightTab === tab}
                  className={`flex items-center justify-center gap-1 px-1 py-2.5 ${rightTab === tab ? "bg-[var(--surface-2)] font-semibold text-[var(--accent)]" : "text-[var(--dim)]"}`}>
                  <Icon size={15} /> {label}
                </button>
              ))}
            </nav>
            <div className="max-h-[78vh] overflow-y-auto p-3">
              {rightTab === "chat" && (
                <ChatPanel
                  docId={doc.id}
                  docTitle={`${title} (${mode})`}
                  initialChat={docData.chat}
                  selectionLabel={selectionLabel}
                  selectionDetail={selectionDetail}
                  selectionLyrics={selectionLyrics}
                  selectedNotes={selectedNotes}
                  mode={mode}
                  onProposal={(p) => setProposal(p)}
                  onNotice={setNotice}
                />
              )}
              {rightTab === "proprietati" && (
                <PropertiesPanel
                  elements={elements}
                  selection={selection}
                  computedNoteName={computedNoteName}
                  onPatch={(index, patch) => updateElements(elements.map((el, i) => {
                    if (i !== index) return el;
                    const merged = { ...el, ...patch };
                    return patch.q ? normalizeNoteModifiers(merged) : merged;
                  }))}
                  onSelect={(index) => setSelection({ start: index, end: index })}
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
                <LearningPanel state={state} martyriaReport={martyriaReport} onVerify={verifyMartyriae} />
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Propunerea AI, evidențiată, de confirmat */}
      {proposal && (
        <div className="no-print fixed inset-x-2 bottom-24 z-20 mx-auto max-w-2xl rounded-xl border-2 border-[var(--rubric)] bg-[var(--surface)] p-3 shadow-xl sm:inset-x-4" role="dialog" aria-label="Propunere de diortosire">
          <p className="font-ui text-xs font-semibold uppercase tracking-wide text-[var(--rubric)]">Propunere — verifică în partitură (silabe roșii)</p>
          <p className="mt-1 text-[17px] leading-snug">{proposal.romanianText}</p>
          {proposal.explanation && <p className="mt-1 font-ui text-xs leading-snug text-[var(--dim)]">{proposal.explanation}</p>}
          <div className="mt-2 flex gap-2 font-ui text-sm">
            <button type="button" onClick={applyProposal}
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)]">
              <Check size={16} /> Aplică sub neume
            </button>
            <button type="button" onClick={() => setProposal(null)}
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-2">
              <X size={16} /> Respinge
            </button>
          </div>
        </div>
      )}

      {/* Inspectorul semnului selectat */}
      {selection && (
        <div aria-label="Toolbar pentru semnul selectat" className="no-print fixed inset-x-0 bottom-0 z-10 border-t border-[var(--border)] bg-[var(--surface)] pb-safe shadow-[0_-6px_24px_rgba(0,0,0,0.25)]">
          <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 font-ui text-sm">
            <span className="flex items-center gap-2 font-semibold">
              <span className="inline-block h-3 w-3 rounded-sm bg-[var(--gold)]" aria-hidden />
              {selectionLabel}
            </span>
            <button type="button" onClick={() => setExtendMode((v) => !v)} aria-pressed={extendMode}
              className={`rounded-lg px-2.5 py-1.5 text-xs ${extendMode ? "bg-[var(--gold)] font-semibold text-black" : "border border-[var(--border)]"}`}>
              {extendMode ? "Atinge ultima neumă a frazei…" : "Extinde selecția"}
            </button>
            {single?.type === "note" && (
              <>
                <label className="flex items-center gap-1 text-xs">Neumă
                  <select aria-label="Neuma selectată" value={single.q ?? "Ison"}
                    onChange={(e) => patchSelected({ q: e.target.value, uncertain: false })}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1.5">
                    {Object.keys(GLYPH).map((q) => <option key={q} value={q}>{neumeName(q)}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-1 text-xs">Silabă
                  <input aria-label="Silaba de sub neumă" value={single.lyrics ?? ""}
                    onChange={(e) => patchSelected({ lyrics: e.target.value || undefined, melisma: !e.target.value })}
                    className="w-20 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1.5" />
                </label>
                <label className="flex items-center gap-1 text-xs">Ison
                  <select aria-label="Isonul neumei" value={single.ison ?? ""}
                    onChange={(e) => patchSelected({ ison: e.target.value || undefined })}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1.5">
                    <option value="">—</option>
                    {["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <button type="button" aria-pressed={!!single.gorgon}
                  aria-label="Gorgon pe neuma selectată (jos, sus, scos)"
                  title="Gorgon: pornește dedesubt unde Neanes permite; apasă din nou pentru deasupra, apoi pentru scos"
                  onClick={() => {
                    const result = cycleGorgon(single.q, single.gorgon);
                    if (result.blocked) setNotice(result.blocked);
                    else patchSelected({ gorgon: result.value });
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs ${single.gorgon ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                  Gorgon{single.gorgon === "Gorgon_Bottom" ? " jos" : single.gorgon === "Gorgon_Top" ? " sus" : single.gorgon ? ` (${single.gorgon.toLowerCase()})` : ""}
                </button>
                <button type="button" aria-pressed={!!single.time?.startsWith("Klasma")}
                  aria-label="Klasma pe neuma selectată (partea după neumă)"
                  title="Klasma: dedesubt pe petasti/compuse înalte/descendente, deasupra pe ison/oligon/apostrof…; apasă din nou pentru cealaltă parte sau scos"
                  onClick={() => {
                    const result = cycleKlasma(single.q, single.time);
                    if (result.blocked) setNotice(result.blocked);
                    else patchSelected({ time: result.value });
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs ${single.time?.startsWith("Klasma") ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                  Klasma{single.time === "Klasma_Bottom" ? " jos" : single.time === "Klasma_Top" ? " sus" : ""}
                </button>
                {([
                  ["vareia", "Vareia", !!single.vareia, { vareia: !single.vareia }],
                  ["stavros", "Stavros +", !!single.stavros, { stavros: !single.stavros }],
                  ["lineBreak", "Capăt de rând", !!single.lineBreak, { lineBreak: !single.lineBreak }],
                  ["uncertain", "Nesigur", !!single.uncertain, { uncertain: !single.uncertain }],
                ] as Array<[string, string, boolean, Partial<ScoreElement>]>).map(([key, label, active, patch]) => (
                  <button key={key} type="button" aria-pressed={active} onClick={() => patchSelected(patch)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs ${active ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                    {label}
                  </button>
                ))}
                {typeof single.confidence === "number" && (
                  <span className="text-xs text-[var(--dim)]">încredere AI {Math.round(single.confidence * 100)}%</span>
                )}
              </>
            )}
            {single?.type === "martyria" && (
              <label className="flex items-center gap-1 text-xs">Martirie
                <select aria-label="Nota martiriei" value={single.note ?? "Pa"}
                  onChange={(e) => patchSelected({ note: e.target.value })}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1.5">
                  {["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"].map((n) => <option key={n} value={n}>{n} ({NOTE_GREEK[n]})</option>)}
                </select>
              </label>
            )}
            <span className="ml-auto flex gap-2">
              <button type="button" onClick={deleteSelection}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--accent)]">
                <Trash2 size={14} /> Șterge
              </button>
              <button type="button" onClick={() => { setSelection(null); setExtendMode(false); }}
                className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs">
                Deselectează
              </button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function ScoreCell({ el, selected, proposedSyllable, onTap }: {
  el: ScoreElement;
  selected: boolean;
  proposedSyllable?: string;
  onTap: (shiftKey: boolean) => void;
}) {
  if (el.type === "text") {
    return (
      <div className="w-full py-1 text-center">
        <span className="font-greek text-[17px] font-semibold">{el.content}</span>
      </div>
    );
  }
  if (el.type === "modekey") {
    return (
      <button type="button" onClick={(e) => onTap(e.shiftKey)} aria-label={`Martirie inițială ${el.content ?? ""}`}
        className={`w-full rounded-md py-1 text-center ${selected ? "bg-[var(--gold-soft)] outline-2 outline-[var(--gold)]" : ""}`}>
        <span className="font-greek text-[19px] font-bold text-[var(--rubric)]">{el.content ?? "Ἦχος — Πα"}</span>
      </button>
    );
  }
  if (el.type === "dropcap") {
    return (
      <button type="button" onClick={(e) => onTap(e.shiftKey)} aria-label={`Inițială ${el.content ?? ""}`}
        className={`rounded-md px-1 ${selected ? "bg-[var(--gold-soft)] outline-2 outline-[var(--gold)]" : ""}`}>
        <span className="font-greek font-bold leading-none text-[var(--rubric)]"
          style={{ fontSize: "calc(var(--neume-size, 34px) * 1.55)" }}>{el.content}</span>
      </button>
    );
  }
  if (el.type === "barline") {
    return (
      <button type="button" onClick={(e) => onTap(e.shiftKey)}
        aria-label={`Bară ${el.content === "double" ? "dublă" : el.content === "theseos" ? "de teză" : "simplă"}`}
        className={`note-cell ${selected ? "selected" : ""}`}>
        <span className="font-neanes" style={{ fontSize: "var(--neume-size, 34px)" }}>
          {BARLINE_GLYPH[el.content ?? "single"] ?? BARLINE_GLYPH.single}
        </span>
        <span className="min-h-[20px]" />
      </button>
    );
  }
  if (el.type === "symbol") {
    const symbol = SYMBOL_GLYPH[el.content ?? ""];
    return (
      <button type="button" onClick={(e) => onTap(e.shiftKey)}
        aria-label={symbol?.label ?? "Semn"}
        title={symbol?.label}
        className={`note-cell ${selected ? "selected" : ""}`}>
        <span className="font-neanes" style={{ fontSize: "var(--neume-size, 34px)" }}>
          {symbol?.glyph ?? "?"}
        </span>
        <span className="min-h-[20px]" />
      </button>
    );
  }
  if (el.type === "pagebreak") {
    return (
      <button type="button" onClick={(e) => onTap(e.shiftKey)}
        aria-label="Rupere de pagină"
        title="Rupere de pagină — pagina următoare începe după acest semn"
        className={`no-print my-1 flex w-full items-center gap-2 rounded-md border border-dashed px-2 py-1 font-ui text-[11px] font-semibold ${selected ? "border-[var(--gold)] bg-[var(--gold-soft)]" : "border-[var(--rubric)] text-[var(--rubric)]"}`}>
        <span aria-hidden className="h-px flex-1 bg-current opacity-50" />
        Rupere de pagină
        <span aria-hidden className="h-px flex-1 bg-current opacity-50" />
      </button>
    );
  }
  if (el.type === "martyria") {
    const glyph = MARTYRIA_GLYPH[el.note ?? "Pa"] ?? MARTYRIA_GLYPH.Pa;
    return (
      <button type="button" onClick={(e) => onTap(e.shiftKey)}
        aria-label={`Martirie ${el.note ?? "Pa"}`}
        title={`Martirie ${el.note ?? "Pa"}`}
        className={`note-cell ${selected ? "selected" : ""}`}>
        <span className="neume-stack font-neanes text-[var(--rubric)]"
          style={{ fontSize: "calc(var(--neume-size, 34px) * 0.9)" }}>
          {glyph?.note}
          {/* Semnul de rădăcină are avans zero: se suprapune sub nota martiriei. */}
          <span className="neume-overlay" style={{ left: "70%" }} aria-hidden>{glyph?.root}</span>
        </span>
        <span className="font-greek text-[12px] font-bold leading-tight text-[var(--rubric)]">
          {NOTE_GREEK[el.note ?? "Pa"] ?? el.note}
        </span>
      </button>
    );
  }
  const vocal = vocalGlyph(el.vocal);
  return (
    <button type="button" onClick={(e) => onTap(e.shiftKey)}
      aria-label={`Neuma ${neumeName(el.q)}${el.lyrics ? `, silaba ${el.lyrics}` : ""}${el.uncertain ? ", nesigură" : ""}`}
      title={`${neumeName(el.q)}${el.uncertain ? " — nesigur, de verificat" : ""}`}
      className={`note-cell ${selected ? "selected" : ""} ${el.uncertain ? "uncertain" : ""} ${proposedSyllable !== undefined ? "proposed" : ""}`}>
      {/* Toate semnele au aceeași mărime: în fontul Neanes, isonul, gorgonul,
          klasma, fthora și expresia vocală sunt glife cu avans zero, desenate
          să se suprapună peste neuma cantitativă (vezi .neume-overlay).
          Partea (sus/jos) vine din varianta glifei, după regulile Neanes:
          klasma/gorgon dedesubt au glifele lor, apli/antikenoma/omalon/
          heteron sunt desenate sub linie, isonul/fthora/koronis deasupra,
          diesis în stânga și yfesis în dreapta neumei. */}
      <span className="neume-stack font-neanes" style={{ fontSize: "var(--neume-size, 34px)" }}>
        {el.vareia && (
          <span className="neume-before text-black" aria-hidden>{MODIFIER_GLYPH.vareia}</span>
        )}
        {GLYPH[el.q ?? ""] ?? "?"}
        {el.ison && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden>
            {ISON_GLYPH[el.ison] ?? ""}
          </span>
        )}
        {el.gorgon && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden>
            {gorgonGlyph(el.gorgon)}
          </span>
        )}
        {el.time && (
          <span className="neume-overlay text-black" aria-hidden>
            {timeGlyph(el.time)}
          </span>
        )}
        {el.accidental && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden
            style={{ left: accidentalSide(el.accidental) === "left" ? "14%" : "86%" }}>
            {accidentalGlyph(el.accidental)}
          </span>
        )}
        {el.breath && (
          <span className="neume-after text-black" aria-hidden>{MODIFIER_GLYPH.breath}</span>
        )}
        {el.fthora && (
          <span className="neume-overlay text-[var(--rubric)]" aria-hidden>
            {fthoraGlyph(el.fthora)}
          </span>
        )}
        {vocal && (
          <span className="neume-overlay text-black" aria-hidden>{vocal}</span>
        )}
        {el.stavros && (
          <span className="neume-after text-black" aria-hidden>{MODIFIER_GLYPH.stavros}</span>
        )}
      </span>
      <span className={`font-greek min-h-[20px] leading-tight ${el.lyrics ? "" : "text-neutral-400"}`}
        style={{ fontSize: "var(--lyrics-size, 16px)" }}>
        {el.lyrics ?? (el.melisma ? "‾" : "")}
        {el.hyphen && el.lyrics ? "-" : ""}
      </span>
      {proposedSyllable !== undefined && (
        <span className="min-h-[18px] text-[15px] font-semibold italic leading-tight text-[var(--rubric)]">
          {proposedSyllable || "‾"}
        </span>
      )}
    </button>
  );
}

function ChatPanel({ docId, docTitle, initialChat, selectionLabel, selectionDetail, selectionLyrics, selectedNotes, mode, onProposal, onNotice }: {
  docId: number;
  docTitle: string;
  initialChat: DocData["chat"];
  selectionLabel: string;
  selectionDetail: string;
  selectionLyrics: string;
  selectedNotes: Array<{ index: number; el: ScoreElement }>;
  mode: string;
  onProposal: (proposal: Proposal) => void;
  onNotice: (notice: string) => void;
}) {
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<Array<{ role: string; content: string; selectionLabel?: string }>>(
    initialChat.map((m) => ({ role: m.role, content: m.content, selectionLabel: m.selectionLabel })),
  );
  const [input, setInput] = useState("");
  const [greekInput, setGreekInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const chat = useMutation({
    mutationFn: (message: string) => api.chat({
      documentId: docId, message, selectionLabel, selectionDetail, documentTitle: docTitle,
    }),
    onSuccess: (result) => {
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
    },
    onError: () => {
      setMessages((prev) => [...prev, { role: "assistant", content: "Nu am putut răspunde acum. Reîncearcă întrebarea." }]);
    },
  });

  const diortosi = useMutation({
    mutationFn: () => api.diortosi({
      greekText: (greekInput.trim() || selectionLyrics).trim(),
      noteCount: selectedNotes.length,
      currentSyllables: selectedNotes.map(({ el }) => el.lyrics ?? ""),
      mode,
    }),
    onSuccess: (result) => {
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
        greekText: (greekInput.trim() || selectionLyrics).trim(),
      });
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: `Diortosire propusă: „${result.romanianText}”\n${result.explanation}\nSilabele românești sunt evidențiate cu roșu în partitură — confirmă sau respinge propunerea.`,
      }]);
    },
    onError: () => onNotice("Diortosirea a eșuat. Verifică selecția și reîncearcă."),
  });

  const send = (message: string) => {
    const trimmed = message.trim();
    if (!trimmed || chat.isPending) return;
    setMessages((prev) => [...prev, { role: "user", content: trimmed, selectionLabel }]);
    setInput("");
    chat.mutate(trimmed);
  };

  const canDiortosi = selectedNotes.length > 0 && (greekInput.trim() || selectionLyrics.trim());

  return (
    <div className="flex flex-col gap-2">
      <div ref={scrollRef} className="flex max-h-[46vh] flex-col gap-2 overflow-y-auto pr-1" aria-label="Conversația cu asistentul psaltic">
        {messages.length === 0 && (
          <p className="rounded-lg bg-[var(--surface-2)] px-3 py-2 font-ui text-sm leading-snug">
            Sunt alături de partitură. Selectează o neumă sau o frază — se evidențiază cu auriu —
            apoi întreabă-mă despre ea, cere verificarea martiriilor sau diortosirea în română.
          </p>
        )}
        {messages.map((message, i) => (
          <div key={i} className={`rounded-xl px-3 py-2 text-[15px] leading-snug ${
            message.role === "user"
              ? "ml-8 bg-[var(--accent)] text-[var(--on-accent)]"
              : "mr-4 bg-[var(--surface-2)]"
          }`}>
            {message.selectionLabel && message.role === "user" && (
              <p className="mb-1 font-ui text-[11px] font-semibold opacity-85">{message.selectionLabel}</p>
            )}
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
        ))}
        {(chat.isPending || diortosi.isPending) && (
          <p className="flex items-center gap-2 font-ui text-sm text-[var(--dim)]">
            <Loader2 size={16} className="animate-spin" /> {diortosi.isPending ? "Diortosesc fraza pe melodie…" : "Mă gândesc…"}
          </p>
        )}
      </div>

      {selectionLabel ? (
        <p className="flex items-center gap-2 rounded-lg border border-[var(--gold)] bg-[var(--surface-2)] px-2.5 py-1.5 font-ui text-xs font-medium">
          <span className="inline-block h-3 w-3 shrink-0 rounded-sm bg-[var(--gold)]" aria-hidden />
          {selectionLabel}
        </p>
      ) : (
        <p className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5 font-ui text-xs text-[var(--dim)]">
          Nicio selecție — atinge o neumă din partitură.
        </p>
      )}

      <div className="rounded-lg border border-[var(--border)] p-2">
        <label htmlFor="greek-phrase" className="flex items-center gap-1 font-ui text-xs font-semibold">
          <Languages size={14} /> Diortosire greacă → română
        </label>
        <input id="greek-phrase" {...FIELDS.diortosi.greekText} value={greekInput}
          onChange={(e) => setGreekInput(e.target.value)}
          placeholder={selectionLyrics ? `Fraza selectată: ${selectionLyrics}` : "Scrie fraza grecească sau selecteaz-o în partitură"}
          className="font-greek mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[15px]" />
        <button type="button" disabled={!canDiortosi || diortosi.isPending}
          onClick={() => diortosi.mutate()}
          className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 font-ui text-sm font-medium text-[var(--on-accent)] disabled:opacity-45">
          {diortosi.isPending ? <Loader2 size={16} className="animate-spin" /> : <Languages size={16} />}
          Diortosește selecția ({selectedNotes.length} neume)
        </button>
        <p className="mt-1 font-ui text-[11px] leading-snug text-[var(--dim)]">
          Folosește glosarul și memoria de fraze; propunerea apare evidențiată în pagină și se aplică doar la confirmare.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 font-ui text-xs">
        {[
          "Ce semn este acesta și cum se cântă?",
          "Verifică martiriile frazei selectate.",
          "Cum se potrivește accentul românesc pe melodia aceasta?",
          "Ce înseamnă textul grecesc selectat?",
        ].map((prompt) => (
          <button key={prompt} type="button" onClick={() => send(prompt)} disabled={chat.isPending}
            className="rounded-full border border-[var(--border)] px-2.5 py-1.5 text-left">
            {prompt}
          </button>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-1">
        <label className="sr-only" htmlFor="chat-input">Întreabă asistentul psaltic</label>
        <input id="chat-input" {...FIELDS.chat.message} value={input} onChange={(e) => setInput(e.target.value)}
          placeholder="Întreabă despre selecție, martirii, diortosire…"
          className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 font-ui text-sm" />
        <button type="submit" disabled={chat.isPending || !input.trim()} aria-label="Trimite mesajul"
          className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 font-ui text-sm font-medium text-[var(--on-accent)] disabled:opacity-45">
          <Send size={16} /> Trimite
        </button>
      </form>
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

function LearningPanel({ state, martyriaReport, onVerify }: {
  state: State;
  martyriaReport: string[];
  onVerify: () => void;
}) {
  const [exporting, setExporting] = useState(false);
  const exportDataset = async () => {
    setExporting(true);
    try {
      const result = await api.exportDataset({});
      downloadText("dataset-psaltic.jsonl", result.jsonl, "application/x-ndjson");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 font-ui text-sm">
      <p className="leading-snug text-[var(--dim)]">
        Aplicația se dezvoltă constant din munca ta: fiecare corecție, diortosire confirmată și pagină
        de corpus aprobată intră în glosar și în memoria de fraze, deci traducerile următoare sunt mai bune.
        Jurnalul de corecții se exportă ca dataset pentru un viitor model de transcriere antrenat pe repertoriul tău.
      </p>
      <dl className="grid grid-cols-2 gap-2">
        {[
          ["Documente", state.documents.length],
          ["Termeni în glosar", state.glossary.length],
          ["Perechi de fraze", state.phrases.length],
          ["Surse în corpus", state.corpus.length],
          ["Corecții înregistrate", state.correctionsCount],
          ["Reguli Theoreticon Mega", state.theoryRules],
          ["Termeni glosar teoretic", state.theoryTerms],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2">
            <dt className="text-[11px] uppercase tracking-wide text-[var(--dim)]">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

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
          neume și salvare/export .byzx. Pentru viitoarea aplicație Windows, Neanes desktop oferă și
          acces pentru agenți prin MCP (Agent access), o cale de integrare cu editorul real. Fontul de neume: Neanes / SBMuFL (pachetul EZ, Mănăstirea
          Sf. Antonie), text grecesc: GFS Didot (OFL). Codul aplicației e scris de la zero.
        </p>
        <p className="mt-1">
          Acesta e prototipul de previzualizare Kratima pentru viitoarea aplicație desktop Windows personală,
          instalabilă local pe computerul tău: fără publicare sau partajare, documentele, glosarul și
          corpusul rămân private.
        </p>
        <p className="mt-1">
          Baza normativă de verificare e corpusul Theoreticon Mega (Hrisant din Madytos, Trieste 1832): 1.664 de reguli și 794 de termeni, cu pagina sursă, în panoul Teorie — verificarea partiturii, chatul, diortosirea și transcrierea se sprijină pe el și citează regula aplicată. AI-ul folosit acum e modelul Muse (vedere + limbaj), nu un model antrenat special pe psaltică.
          Corecțiile tale verificate sunt exact datele din care un astfel de model se poate antrena ulterior.
        </p>
      </section>
    </div>
  );
}

function PropertiesPanel({ elements, selection, computedNoteName, onPatch, onSelect }: {
  elements: ScoreElement[];
  selection: { start: number; end: number } | null;
  computedNoteName: string;
  onPatch: (index: number, patch: Partial<ScoreElement>) => void;
  onSelect: (index: number) => void;
}) {
  if (!selection) {
    return (
      <div className="font-ui text-sm leading-snug text-[var(--dim)]">
        <h3 className="font-semibold text-[var(--text)]">Properties</h3>
        <p className="mt-1">
          Niciun element selectat. Atinge o neumă, o martirie sau martiria inițială în pagină —
          proprietățile ei apar aici, iar toolbarul de jos arată semnele ajutătoare (gorgon, klasma,
          fthora, ison). Selecția este și punctul de inserare pentru neumele noi.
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
        <h3 className="font-semibold">Properties</h3>
        <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
          <dt className="text-[var(--dim)]">Element</dt>
          <dd>{start + 1}{end > start ? `–${end + 1}` : ""} din {elements.length}</dd>
          <dt className="text-[var(--dim)]">Tip</dt>
          <dd>{el?.type === "note" ? `neumă (${neumeName(el.q)})` : el?.type === "martyria" ? `martirie ${el.note}` : el?.type}</dd>
          <dt className="text-[var(--dim)]">Nota calculată</dt>
          <dd className="font-semibold text-[var(--rubric)]">{computedNoteName}</dd>
          {el?.ison && (<><dt className="text-[var(--dim)]">Ison</dt><dd>{el.ison}</dd></>)}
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
                {["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"].map((n) => <option key={n} value={n}>{n} ({NOTE_GREEK[n]})</option>)}
              </select>
            </label>
            {([
              ["Gorgon / argon", "gorgon", el.gorgon ?? "", GORGON_OPTIONS],
              ["Timp (klasma, apli…)", "time", el.time ?? "", TIME_OPTIONS],
              ["Expresie vocală", "vocal", el.vocal ?? "", VOCAL_OPTIONS],
              ["Fthora", "fthora", el.fthora ?? "", FTHORA_OPTIONS],
              ["Diesis / yfesis", "accidental", el.accidental ?? "", ACCIDENTAL_OPTIONS],
            ] as Array<[string, "gorgon" | "time" | "vocal" | "fthora" | "accidental", string, typeof GORGON_OPTIONS]>)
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
                      <option value={value}>{value}</option>
                    )}
                  </select>
                </label>
              ))}
            <div className="grid grid-cols-2 gap-1 text-xs">
              {([
                ["Vareia", !!el.vareia, { vareia: !el.vareia }],
                ["Stavros +", !!el.stavros, { stavros: !el.stavros }],
                ["Respirație", !!el.breath, { breath: !el.breath }],
                ["Capăt de rând", !!el.lineBreak, { lineBreak: !el.lineBreak }],
                ["Nesigur", !!el.uncertain, { uncertain: !el.uncertain }],
              ] as Array<[string, boolean, Partial<ScoreElement>]>).map(([label, active, patch]) => (
                <button key={label} type="button" aria-pressed={active} onClick={() => onPatch(start, patch)}
                  className={`rounded-md px-2 py-1.5 ${active ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                  {label}
                </button>
              ))}
            </div>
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
        <h3 className="font-semibold">Lyrics</h3>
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

// Panoul Scară (selectorul de glasuri/variante + scara cu morii,
// ison, dominante, cadențe, din corpusul Theoreticon Mega) și fila
// Figurine (diagrame decupate din carte, explicație pedagogică, schemă
// curată redesenată alături de original și chat despre figurină).
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Loader2, Send, TriangleAlert, X, ZoomIn, ZoomOut } from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import {
  NOTE_GREEK, canonicalNoteName, fthoraGlyph, isKnownNoteName,
  martyriaPlacement,
} from "./neumes";
import {
  IHOS_INITIAL_MARTYRIAE, MARTYRIA_NOTE_GLYPH, MARTYRIA_ROOT_GLYPH,
  MODE_VARIANTS, ROOT_SIGN_LABEL_RO, martyriaeForVariant, moriaeName,
  normalizeRootSignName, type ModeVariant,
} from "./modes";
import { FIGURINES, figurineById, type Figurine } from "./figurines";

export function MartyriaGlyph({ note, rootSign, size = 30, fthora, offsets }: {
  note: string; rootSign: string; size?: number | string;
  fthora?: string;
  /** Reglajul fin de pe Planșa Diez, pe părți: baza mișcă grupul,
   *  rădăcina și fthora se deplasează pe ancora lor. */
  offsets?: Partial<Record<"base" | "root" | "fthora", number>>;
}) {
  // Nota e baza, cu octavă; rădăcina stă pe ancora fontului
  // (dedesubt, la nota joasă deasupra ei), fthora lângă grup —
  // aceeași așezare ca în partitură. Necunoscutul se arată brut.
  const canonical = canonicalNoteName(note) ?? "Pa";
  const rootGlyph = MARTYRIA_ROOT_GLYPH[
    normalizeRootSignName(rootSign) ?? "Alpha"] ?? MARTYRIA_ROOT_GLYPH.Alpha;
  const place = martyriaPlacement(note, rootGlyph, fthora);
  if (!isKnownNoteName(canonical)) {
    return (
      <span className="font-ui font-bold text-[var(--rubric)]"
        style={{ fontSize: typeof size === "number" ? size * 0.55 : size }}
        aria-hidden>
        {note}
      </span>
    );
  }
  const sizeCss = typeof size === "number" ? `${size}px` : size;
  const at = (
    offset: { xEm: number; yEm: number }, steps?: number,
  ) => ({
    left: `calc(${sizeCss} * ${offset.xEm.toFixed(3)})`,
    top: `calc(${sizeCss} * ${offset.yEm.toFixed(3)})`,
    transform: steps
      ? `translateY(calc(${sizeCss} * ${(steps * 0.03).toFixed(3)}))`
      : undefined,
  });
  return (
    <span className="neume-stack font-neanes text-[var(--rubric)]"
      style={{
        fontSize: size,
        marginLeft: `calc(${sizeCss} * ${place.leftReserveEm.toFixed(3)})`,
        marginRight: `calc(${sizeCss} * ${place.rightReserveEm.toFixed(3)})`,
        transform: offsets?.base
          ? `translateY(calc(${sizeCss} * ${(offsets.base * 0.03).toFixed(3)}))`
          : undefined,
      }} aria-hidden>
      {MARTYRIA_NOTE_GLYPH[canonical]}
      <span className="neume-overlay" style={at(place.root, offsets?.root)}>
        {rootGlyph}
      </span>
      {fthora && place.fthora && (
        <span className="neume-overlay" style={at(place.fthora, offsets?.fthora)}>
          {fthoraGlyph(fthora)}
        </span>
      )}
    </span>
  );
}

// Schema curată redesenată a scării: trepte cu morii între ele.
export function ScaleSchema({ variant }: { variant: ModeVariant }) {
  const max = Math.max(...variant.moriae);
  return (
    <div aria-label={`Scara ${variant.label}, cu moriile pe fiecare interval`}>
      <div className="flex items-end gap-1">
        {variant.scaleNotes.map((note, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className={`font-greek text-[15px] font-bold ${
              i === 0 ? "text-[var(--rubric)]" : "text-[var(--text)]"}`}>
              {NOTE_GREEK[note] ?? note}
            </span>
            <span className="font-ui text-[10px] text-[var(--dim)]">{note}</span>
            {i === 0 && (
              <span className="rounded-full bg-[var(--rubric)] px-1.5 py-0.5 font-ui text-[9px] font-bold text-white">
                ison
              </span>
            )}
            {variant.dominants.includes(note) && i > 0 && i < 7 && (
              <span className="rounded-full border border-[var(--gold)] px-1.5 py-0.5 font-ui text-[9px] font-semibold text-[var(--gold)]">
                dominant
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1" aria-hidden>
        {variant.moriae.map((m, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
            <div className="w-full rounded-sm bg-[var(--gold)]"
              style={{ height: `${6 + (m / max) * 26}px`, opacity: m <= 3 ? 0.45 : 0.9 }} />
            <span className="font-ui text-[10px] font-semibold">{m}</span>
          </div>
        ))}
        <div className="min-w-0 flex-1" />
      </div>
      <p className="mt-1 font-ui text-[11px] leading-snug text-[var(--dim)]">
        Morii între trepte: {variant.moriae.map((m) => `${m} (${moriaeName(m)})`).join(" · ")}.
        Suma octavei: {variant.moriae.reduce((a, b) => a + b, 0)} morii.
      </p>
    </div>
  );
}

export function ScalePanel({ variant, onApplyVariant, onOpenFigurine }: {
  variant: ModeVariant;
  onApplyVariant: (variant: ModeVariant) => void;
  onOpenFigurine: (figurineId: string) => void;
}) {
  const [selectedId, setSelectedId] = useState(variant.id);
  const selected = MODE_VARIANTS.find((v) => v.id === selectedId) ?? variant;
  return (
    <div className="font-ui text-sm">
      <h3 className="text-base font-semibold">Glasuri și scări — Theoreticon Mega</h3>
      <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
        Selector cu glasurile 1–8 și variantele atestate în corpus. Alegerea setează
        scara, martiria inițială, isonul și verificarea. Variantele cu încredere
        mică/medie sunt marcate „de verificat psaltic”.
      </p>
      <label className="mt-3 flex flex-col gap-1 text-xs font-semibold">
        Varianta de glas
        <select aria-label="Varianta de glas" value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-2 text-sm">
          {MODE_VARIANTS.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}{v.confidence !== "mare" ? " — de verificat" : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-3 flex items-start gap-3">
        <div className="flex flex-col items-center rounded-lg border border-[var(--border)] bg-[var(--paper)] px-3 py-2">
          <MartyriaGlyph note={selected.initialNote} rootSign={selected.rootSign} size={36} />
          <span className="font-greek text-xs font-bold text-[var(--rubric)]">
            {NOTE_GREEK[selected.initialNote]}
          </span>
          <span className="text-[10px] text-[var(--dim)]">martirie inițială</span>
        </div>
        <dl className="min-w-0 flex-1 space-y-1 text-xs leading-snug">
          <div><dt className="inline font-semibold">Gen / sistem: </dt>
            <dd className="inline">{selected.genus} · {selected.system}</dd></div>
          <div><dt className="inline font-semibold">Ison: </dt>
            <dd className="inline">{selected.ison} ({NOTE_GREEK[selected.ison]})
              {selected.isonNote ? ` — ${selected.isonNote}` : ""}</dd></div>
          <div><dt className="inline font-semibold">Dominante: </dt>
            <dd className="inline">{selected.dominants.join(", ")}</dd></div>
          <div><dt className="inline font-semibold">Cadențe: </dt>
            <dd className="inline">incomplete {selected.cadences.incomplete} ·
              complete {selected.cadences.complete} · finale {selected.cadences.final}</dd></div>
          <div><dt className="inline font-semibold">Apihima: </dt>
            <dd className="inline">{selected.apihima}</dd></div>
        </dl>
      </div>
      {selected.verifyNote && (
        <p className="mt-2 flex gap-1.5 rounded-lg border border-[var(--gold)] bg-[var(--gold-soft)] px-2.5 py-2 text-xs leading-snug">
          <TriangleAlert size={15} className="mt-0.5 shrink-0" />
          <span><strong>De verificat psaltic.</strong> {selected.verifyNote}</span>
        </p>
      )}
      <div className="mt-3 rounded-lg border border-[var(--rubric)] bg-[var(--paper)] p-2.5">
        <h4 className="text-xs font-semibold text-[var(--rubric)]">
          Martiriile ihosului, în ordine — inițială, mediane, finală
        </h4>
        <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
          Rădăcinile sunt cele din Neanes (regula pe scară și notă);
          martiria inițială e șablonul {selected.neanesTemplateId} (
          {selected.neanesMartyriaSign}: {selected.neanesDescription}).
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {martyriaeForVariant(selected).map((m, i) => (
            <span key={i}
              title={`${m.kind} ${m.note}, rădăcina ${ROOT_SIGN_LABEL_RO[m.rootSign] ?? m.rootSign} — ${m.citation}`}
              className="flex flex-col items-center rounded-md border border-[var(--border)] px-2 py-1">
              <MartyriaGlyph note={m.note} rootSign={m.rootSign} size={30} />
              <span className="font-greek text-[12px] font-bold leading-none text-[var(--rubric)]">
                {NOTE_GREEK[m.note] ?? m.note}
              </span>
              <span className="text-[10px] leading-tight text-[var(--dim)]">{m.kind}</span>
              <span className="text-[9px] leading-tight text-[var(--dim)]">
                {ROOT_SIGN_LABEL_RO[m.rootSign] ?? m.rootSign}
              </span>
            </span>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-[var(--dim)]">
          Inițială {selected.initialNote} ({selected.citations[0]
            ? `${selected.citations[0].rule}, PDF ${selected.citations[0].pdf}, ${selected.citations[0].para}`
            : "TM-I-IB-102-1, PDF 61, §102"});
          medianele pe dominante/cadențe (TM-121-188, PDF 160, §322) verifică
          sunetul calculat (TM-I-IB-103-1, PDF 62, §103).
          {selected.confidence !== "mare"
            ? " Varianta e de verificat psaltic — martiriile ei nu sunt sigure din corpus."
            : ""}
        </p>
        <h4 className="mt-2.5 text-xs font-semibold text-[var(--rubric)]">
          Martiria inițială a celor opt ihosuri, în ordine (Neanes)
        </h4>
        <div className="mt-1 grid grid-cols-4 gap-1">
          {IHOS_INITIAL_MARTYRIAE.map(({ modeNumber, variant: v, martyria, neanesTemplateId, neanesDescription }) => (
            <span key={modeNumber}
              title={`${v.label} — inițială ${martyria.note}, rădăcina ${ROOT_SIGN_LABEL_RO[martyria.rootSign] ?? martyria.rootSign}; Neanes șablon ${neanesTemplateId} (${neanesDescription})`}
              className={`flex flex-col items-center rounded-md border px-1 py-1 ${
                v.id === selected.id
                  ? "border-[var(--rubric)] bg-[var(--gold-soft)]"
                  : "border-[var(--border)]"}`}>
              <MartyriaGlyph note={martyria.note} rootSign={martyria.rootSign} size={26} />
              <span className="text-[10px] font-semibold leading-tight">
                {modeNumber <= 4 ? `Glasul ${modeNumber}` : modeNumber === 7 ? "Varys" : `Plagalul ${modeNumber - 4}`}
              </span>
              <span className="font-greek text-[11px] font-bold leading-none text-[var(--rubric)]">
                {NOTE_GREEK[martyria.note] ?? martyria.note}
                {v.confidence !== "mare" ? " ?" : ""}
              </span>
            </span>
          ))}
        </div>
        <p className="mt-1 text-[10px] leading-snug text-[var(--dim)]">
          Ordinea și rădăcinile sunt cele din Neanes (șabloanele
          100–800, câte unul pe glas). „?” = variantă cu încredere
          medie/mică în corpusul Theoreticon, de verificat psaltic.
          Patru martirii arhetipale — δι, πα, βου, γα (TM-I-IB-104-1, PDF 62, §104);
          din ele se nasc toate celelalte.
        </p>
      </div>
      <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
        <ScaleSchema variant={selected} />
      </div>
      <p className="mt-2 text-[11px] leading-snug text-[var(--dim)]">
        Din corpus: {selected.citations.map((cit) =>
          `${cit.rule}, PDF ${cit.pdf}, ${cit.para}`).join(" · ")}.
        Martiriile: la început, adesea în mijloc, uneori la sfârșit
        (TM-I-IB-102-1, PDF 61, §102); cea de mijloc/sfârșit verifică sunetul
        calculat (TM-I-IB-103-1, PDF 62, §103). La fiecare cadență se pune
        martiria sunetului de cadență (TM-121-188, PDF 160, §322).
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => onApplyVariant(selected)}
          className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--on-accent)]">
          <Check size={16} /> Aplică în partitură
        </button>
        <button type="button" onClick={() => onOpenFigurine(selected.figurineId)}
          className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm">
          Figurina scării în carte
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-[var(--dim)]">
        „Aplică” pune martiria inițială a variantei la începutul partiturii,
        setează glasul documentului și isonul pe prima neumă. Martiriile
        mediane și finale se inserează din paletă, roșii, cu glifele curate
        ale genului ales; verificarea lor contra sunetului calculat e în
        butonul „Verifică martiriile”.
      </p>
    </div>
  );
}

function FigurineSchema({ figurine, variant }: {
  figurine: Figurine; variant: ModeVariant;
}) {
  if (!figurine.schema) return null;
  if (figurine.schema === "isons") {
    const rows: Array<[string, string]> = [
      ["Glasul 1", "Ke"], ["Glasul 2", "Di"], ["Glasul 3", "Ga"], ["Glasul 4", "Vu"],
      ["Plagalul 1", "Pa"], ["Plagalul 2", "Pa"], ["Varys", "Zo"], ["Plagalul 4", "Ni"],
    ];
    return (
      <div className="grid grid-cols-4 gap-1 font-ui text-[11px]" aria-label="Schema curată a isonurilor celor opt glasuri">
        {rows.map(([label, note]) => (
          <div key={label} className="rounded-md border border-[var(--border)] bg-[var(--paper)] px-1.5 py-1 text-center">
            <div className="font-semibold">{label}</div>
            <div className="font-greek text-[15px] font-bold text-[var(--rubric)]">
              {NOTE_GREEK[note]} <span className="font-ui text-[10px]">{note}</span>
            </div>
          </div>
        ))}
      </div>
    );
  }
  return <ScaleSchema variant={variant} />;
}


// Ilustrațiile SVG din cele patru familii (Theoreticon, Konstantinou,
// Ionașcu), importate automat la ciclul de 30 de minute: zoom de la
// 25%, sursa/pagina și explicația. Corpurile mari stau în blob-uri și
// se arată treptat, ca fila să nu încarce toate imaginile deodată.
function ImportedSvgFigurines() {
  const query = useQuery({
    queryKey: ["theoreticon-assets"],
    queryFn: () => api.getTheoreticonAssets({}),
    staleTime: 60_000,
  });
  const [zoom, setZoom] = useState(0.25);
  const [visible, setVisible] = useState(24);
  const illustrations = query.data?.illustrations ?? [];
  if (illustrations.length === 0) return null;
  const shown = illustrations.slice(0, visible);
  return (
    <div className="mt-3">
      <h4 className="text-sm font-semibold">
        Ilustrații SVG din cărțile de teorie ({illustrations.length})
      </h4>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Theoreticon, Konstantinou și Ionașcu — importate automat, fără aprobare.
        Se văd {shown.length} din {illustrations.length}.
      </p>
      <div className="mt-1 flex items-center gap-2">
        <button type="button" aria-label="Micșorează ilustrațiile SVG"
          onClick={() => setZoom((z) => Math.max(0.25, z / 2))}>
          <ZoomOut size={14} aria-hidden />
        </button>
        <span className="text-xs">{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="Mărește ilustrațiile SVG"
          onClick={() => setZoom((z) => Math.min(3, z * 2))}>
          <ZoomIn size={14} aria-hidden />
        </button>
      </div>
      <div className="mt-2 flex flex-col gap-3">
        {shown.map((ill) => (
          <figure key={ill.id} className="min-w-0">
            <img
              loading="lazy"
              src={ill.url ?? `data:image/svg+xml;utf8,${encodeURIComponent(ill.svg)}`}
              alt={`Ilustrație ${ill.sourceLabel}: ${ill.title}`}
              style={{ width: `${zoom * 100}%`, maxWidth: "100%" }}
            />
            <figcaption className="mt-1 break-words text-xs leading-snug text-[var(--dim)]">
              <strong>{ill.title}</strong> — {ill.sourceLabel}
              {ill.page ? `, ${ill.page}` : ""}. {ill.explanation}
            </figcaption>
          </figure>
        ))}
      </div>
      {visible < illustrations.length && (
        <button type="button"
          onClick={() => setVisible((value) => value + 24)}
          aria-label={`Arată mai multe ilustrații SVG, încă ${Math.min(24, illustrations.length - visible)}`}
          className="mt-2 rounded-full border border-[var(--gold)] px-3 py-1 text-xs font-semibold">
          Arată mai multe ({illustrations.length - visible} rămase)
        </button>
      )}
    </div>
  );
}

export function FigurinesPanel({ selectedId, onSelect, variant, docId, docTitle, onNotice }: {
  selectedId: string;
  onSelect: (id: string) => void;
  variant: ModeVariant;
  docId: number;
  docTitle: string;
  onNotice: (notice: string) => void;
}) {
  const figurine = figurineById(selectedId);
  // Zoom implicit 25% (miniaturi mici, multe pe ecran), cu pondere de
  // creștere pentru vizualizare: 25% -> 50% -> 100% -> 150% -> 200%
  // -> 300%, la tap pe imagine sau din butoanele +/-, cu procentul
  // afișat. Grila rămâne întreagă; pagina sursă și explicația rămân
  // vizibile la mărire.
  const ZOOM_STEPS = [0.25, 0.5, 1, 1.5, 2, 3];
  const [zoomIndex, setZoomIndex] = useState(0);
  const zoom = ZOOM_STEPS[zoomIndex] ?? 0.25;
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([]);
  const ask = useMutation({
    mutationFn: (message: string) => api.chat({
      documentId: docId,
      message,
      selectionLabel: `Figurină: ${figurine.title} (${figurine.greek})`,
      selectionDetail: `Figurină din Theoreticon Mega, PDF ${figurine.pdfPage}, `
        + `pagina tipărită ${figurine.printedPage}, ${figurine.paragraph}. `
        + `Explicație: ${figurine.explanation} Reguli din corpus: ${figurine.rules.join("; ")}. `
        + `Glasul curent în partitură: ${variant.label}, ison ${variant.ison}.`,
      documentTitle: docTitle,
    }),
    onSuccess: (result, message) => {
      setMessages((prev) => [...prev,
        { role: "user", content: message },
        { role: "assistant", content: result.answer }]);
      setQuestion("");
    },
    onError: () => onNotice("Chatul despre figurină nu a răspuns. Încearcă din nou."),
  });
  const askQuestion = (message: string) => {
    const text = message.trim();
    if (!text || ask.isPending) return;
    ask.mutate(text);
  };
  return (
    <div className="font-ui text-sm">
      <h3 className="text-base font-semibold">Figurine — sisteme pedagogice</h3>
      <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
        Diagrame decupate din Theoreticon Mega (1832), cartea ta: originalul
        măribil, pagina și paragraful, explicația simplă și, unde ajută,
        schema curată redesenată alături. Întreabă AI-ul despre figurina
        selectată; răspunsul citează regula și pagina.
      </p>
      <ImportedSvgFigurines />
      <div className="mt-2 grid grid-cols-4 gap-1.5" role="listbox"
        aria-label="Figurinele din carte, miniaturi la zoom 25%">
        {FIGURINES.map((f) => (
          <button key={f.id} type="button" role="option" aria-selected={f.id === figurine.id}
            aria-label={`Figurina ${f.title}, Theoreticon Mega PDF ${f.pdfPage}. Selectează și mărește progresiv`}
            onClick={() => {
              if (f.id === figurine.id) {
                setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1));
              } else {
                onSelect(f.id);
                setZoomIndex(1);
              }
            }}
            className={`group overflow-hidden rounded-lg border bg-white p-1 text-left ${
              f.id === figurine.id
                ? "border-[var(--accent)] outline outline-2 outline-[var(--accent)]"
                : "border-[var(--border)]"}`}>
            <span className="block overflow-hidden">
              <img src={f.image} alt="" aria-hidden loading="lazy"
                className="mx-auto block h-14 w-auto max-w-full object-contain transition-transform duration-200 group-hover:scale-150 group-focus-visible:scale-150" />
            </span>
            <span className="mt-0.5 block truncate text-[10px] font-medium leading-tight text-[var(--text)]">
              {f.title}
            </span>
            <span className="block text-[9px] text-[var(--dim)]">25%</span>
          </button>
        ))}
      </div>
      <h4 className="mt-3 font-semibold">{figurine.title}</h4>
      <p className="font-greek text-[15px] text-[var(--rubric)]">{figurine.greek}</p>
      <p className="text-[11px] text-[var(--dim)]">
        Theoreticon Mega, PDF {figurine.pdfPage} · pagina tipărită {figurine.printedPage} · {figurine.paragraph}
      </p>
      <figure className="mt-2 overflow-auto rounded-lg border border-[var(--border)] bg-white p-1"
        style={{ maxHeight: zoom > 0.5 ? 520 : undefined }}>
        <button type="button"
          aria-label={`Figurina ${figurine.title} la ${Math.round(zoom * 100)}%. Atinge ca să crească progresiv (25%, 50%, 100%, mai mare)`}
          onClick={() => setZoomIndex((i) =>
            i >= ZOOM_STEPS.length - 1 ? 0 : i + 1)}
          className="block w-full cursor-zoom-in">
          <img src={figurine.image}
            alt={`Figurină originală din Theoreticon Mega: ${figurine.title}, PDF ${figurine.pdfPage}`}
            style={{
              width: `${zoom * 100}%`,
              maxWidth: zoom > 1 ? "none" : "100%",
            }}
            className="mx-auto block h-auto transition-[width] duration-200" />
        </button>
        <figcaption className="px-1 pb-1 pt-1.5 text-[11px] leading-snug text-[var(--dim)]">
          Theoreticon Mega, PDF {figurine.pdfPage} · pagina tipărită{" "}
          {figurine.printedPage} · {figurine.paragraph} — {figurine.explanation}
        </figcaption>
      </figure>
      <div className="mt-1.5 flex items-center gap-2">
        <button type="button" aria-label="Micșorează figurina"
          disabled={zoomIndex <= 0}
          onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
          className="rounded-md border border-[var(--border)] px-2 py-1.5 disabled:opacity-40">
          <ZoomOut size={15} />
        </button>
        <span className="text-xs font-semibold" role="status"
          aria-label={`Zoom figurină: ${Math.round(zoom * 100)} la sută`}>
          Zoom {Math.round(zoom * 100)}%
        </span>
        <button type="button" aria-label="Mărește figurina"
          disabled={zoomIndex >= ZOOM_STEPS.length - 1}
          onClick={() => setZoomIndex((i) =>
            Math.min(ZOOM_STEPS.length - 1, i + 1))}
          className="rounded-md border border-[var(--border)] px-2 py-1.5 disabled:opacity-40">
          <ZoomIn size={15} />
        </button>
        <span className="flex gap-1" role="group" aria-label="Treapta de zoom a figurinei">
          {ZOOM_STEPS.map((step, i) => (
            <button key={step} type="button" aria-pressed={i === zoomIndex}
              aria-label={`Zoom ${Math.round(step * 100)}%`}
              onClick={() => setZoomIndex(i)}
              className={`rounded-full px-2 py-1 text-[10px] ${
                i === zoomIndex
                  ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]"
                  : "border border-[var(--border)]"}`}>
              {Math.round(step * 100)}%
            </button>
          ))}
        </span>
        {zoomIndex > 0 && (
          <button type="button" onClick={() => setZoomIndex(0)}
            className="flex items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1.5 text-xs">
            <X size={13} /> 25%
          </button>
        )}
      </div>
      <p className="mt-2 text-[13px] leading-relaxed">{figurine.explanation}</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-snug text-[var(--dim)]">
        {figurine.howToRead.map((line, i) => <li key={i}>{line}</li>)}
      </ol>
      {figurine.schema && (
        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
            Schemă curată redesenată din datele corpusului
            {figurine.schema !== "isons" ? ` — ${variant.label}` : ""}
          </p>
          <FigurineSchema figurine={figurine} variant={variant} />
        </div>
      )}
      <p className="mt-2 text-[11px] leading-snug text-[var(--dim)]">
        Reguli: {figurine.rules.join(" · ")}
      </p>
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <h4 className="text-sm font-semibold">Chat despre figurină</h4>
        <div className="mt-2 space-y-2" aria-live="polite">
          {messages.map((m, i) => (
            <div key={i} className={`rounded-lg px-2.5 py-2 text-[13px] leading-relaxed ${
              m.role === "user" ? "bg-[var(--surface-2)]" : "border border-[var(--border)]"}`}>
              <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-[var(--dim)]">
                {m.role === "user" ? "Stefan" : "Kratima AI"}
              </span>
              {m.content}
            </div>
          ))}
          {ask.isPending && (
            <p className="flex items-center gap-2 text-xs text-[var(--dim)]">
              <Loader2 size={14} className="animate-spin" /> AI-ul citește figurina și corpusul…
            </p>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {[
            `Explică-mi simplu: ${figurine.title.toLowerCase()}`,
            "Cum se leagă de glasul partiturii mele?",
            "Ce trebuie să rețin ca psalt, practic?",
          ].map((preset) => (
            <button key={preset} type="button" disabled={ask.isPending}
              onClick={() => askQuestion(preset)}
              className="rounded-full border border-[var(--border)] px-2.5 py-1.5 text-[11px] disabled:opacity-40">
              {preset}
            </button>
          ))}
        </div>
        <form className="mt-2 flex gap-2" onSubmit={(e) => {
          e.preventDefault(); askQuestion(question);
        }}>
          <label className="sr-only" htmlFor="figurine-question">
            Întrebare despre figurina selectată
          </label>
          <input id="figurine-question" {...FIELDS.chat.message} value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="ex. explică-mi sistemul trohos"
            className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm" />
          <button type="submit" disabled={ask.isPending || !question.trim()}
            aria-label="Trimite întrebarea despre figurină"
            className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-40">
            <Send size={15} /> Întreabă
          </button>
        </form>
      </div>
    </div>
  );
}

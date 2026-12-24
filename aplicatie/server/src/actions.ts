// Kratima — aplicație de transcriere psaltică: editor tip Neanes + chat + diortosire.
// AI: ctx.inference (vedere pentru transcriere/extragere corpus, text pentru
// chat și diortosire greacă→română cu glosar + memorie de fraze).
import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import { AXION_ELEMENTS } from "./axion-data";
import { pdfContracts } from "@space/privileged";
import {
  THEORY_TRANSCRIBE_CONSTRAINTS, installTheoryCorpus, ruleCitation,
  searchTheory, theoryContext, theoryCounts, theoryRuleById, theoryStats,
} from "./theory";

// Toate cele 78 de semne cantitative simple și compuse (ca în paleta editorului).
const QUANTITATIVE = [
  "Ison", "Oligon", "OligonPlusKentima", "OligonPlusKentimaBelow",
  "OligonPlusKentimaAbove", "OligonPlusHypsiliRight", "OligonPlusHypsiliLeft", "OligonPlusKentimaPlusHypsiliRight",
  "OligonPlusKentimaPlusHypsiliMiddle", "OligonPlusDoubleHypsili", "OligonPlusKentemataPlusDoubleHypsili", "OligonPlusKentimaPlusDoubleHypsiliRight",
  "OligonPlusKentimaPlusDoubleHypsiliLeft", "OligonPlusTripleHypsili", "OligonPlusKentemataPlusTripleHypsili", "OligonPlusKentimaPlusTripleHypsili",
  "OligonPlusIson", "OligonPlusApostrophos", "OligonPlusHyporoe", "OligonPlusElaphron",
  "OligonPlusElaphronPlusApostrophos", "OligonPlusHamili", "IsonPlusApostrophos", "Apostrophos",
  "DoubleApostrophos", "Hyporoe", "Elaphron", "RunningElaphron",
  "ElaphronPlusApostrophos", "Hamili", "HamiliPlusApostrophos", "HamiliPlusElaphron",
  "HamiliPlusElaphronPlusApostrophos", "DoubleHamili", "DoubleHamiliPlusApostrophos", "DoubleHamiliPlusElaphron",
  "DoubleHamiliPlusElaphronPlusApostrophos", "TripleHamili", "PetastiWithIson", "Petasti",
  "PetastiPlusOligon", "PetastiPlusKentimaAbove", "PetastiPlusHypsiliRight", "PetastiPlusHypsiliLeft",
  "PetastiPlusKentimaPlusHypsiliRight", "PetastiPlusKentimaPlusHypsiliMiddle", "PetastiPlusDoubleHypsili", "PetastiPlusKentemataPlusDoubleHypsili",
  "PetastiPlusKentimaPlusDoubleHypsiliRight", "PetastiPlusKentimaPlusDoubleHypsiliLeft", "PetastiPlusTripleHypsili", "PetastiPlusKentemataPlusTripleHypsili",
  "PetastiPlusKentimaPlusTripleHypsili", "PetastiPlusApostrophos", "PetastiPlusHyporoe", "PetastiPlusElaphron",
  "PetastiPlusRunningElaphron", "PetastiPlusElaphronPlusApostrophos", "PetastiHamili", "PetastiPlusHamiliPlusApostrophos",
  "PetastiPlusHamiliPlusElaphron", "PetastiPlusHamiliPlusElaphronPlusApostrophos", "PetastiPlusDoubleHamili", "PetastiPlusDoubleHamiliPlusApostrophos",
  "Kentima", "Kentemata", "OligonPlusKentemata", "KentemataPlusOligon",
  "OligonPlusIsonPlusKentemata", "OligonPlusKentimaPlusKentemata", "OligonPlusHypsiliRightPlusKentemata", "OligonPlusHypsiliLeftPlusKentemata",
  "OligonPlusApostrophosPlusKentemata", "OligonPlusHyporoePlusKentemata", "OligonPlusElaphronPlusKentemata", "OligonPlusRunningElaphronPlusKentemata",
  "OligonPlusElaphronPlusApostrophosPlusKentemata", "OligonPlusHamiliPlusKentemata",
] as const;

const STARTER_GLOSSARY: Array<[string, string, string]> = [
  ["Θεοτόκος", "Născătoare de Dumnezeu", "Maica Domnului"],
  ["Ἄξιόν ἐστιν", "Vrednică ești", "Axion"],
  ["μακαρίζειν", "a ferici", "Axion"],
  ["ἀειμακάριστος", "pururi fericită", "Axion"],
  ["παναμώμητος", "prea nevinovată", "Axion"],
  ["τιμιωτέρα", "mai cinstită", "Axion"],
  ["ἐνδοξοτέρα", "mai slăvită / mai mărită", "Axion"],
  ["ἀσυγκρίτως", "fără de asemănare", "Axion"],
  ["ἀδιαφθόρως", "fără stricăciune", "Axion"],
  ["Θεὸς Λόγος", "Dumnezeu Cuvântul", "Axion"],
  ["ὄντως", "cu adevărat", "Axion"],
  ["μεγαλύνομεν", "te mărim", "Axion"],
  ["Μεγάλυνον, ψυχή μου", "Mărește, suflete al meu", "Axionul Nașterii"],
  ["στρατεύματα (τῶν ἄνω)", "oștile cele de sus", "Axionul Nașterii"],
  ["μυστήριον ξένον", "taină străină", "Axionul Nașterii"],
  ["σπήλαιον", "peștera", "Axionul Nașterii"],
  ["θρόνος Χερουβικός", "scaun de Heruvimi", "Axionul Nașterii"],
  ["φάτνη", "ieslea", "Axionul Nașterii"],
  ["ἀχώρητος", "Cel neîncăput", "Axionul Nașterii"],
  ["Χριστὸς ὁ Θεός", "Hristos-Dumnezeu", "Axionul Nașterii"],
  ["ὑμνοῦντες", "lăudându-L", "Axionul Nașterii"],
  ["Οἱ τὰ Χερουβεὶμ μυστικῶς εἰκονίζοντες", "Noi, care pe Heruvimi cu taină închipuim", "Heruvic"],
  ["τῇ ζωοποιῷ Τριάδι τὸν τρισάγιον ὕμνον προσᾴδοντες", "și făcătoarei de viață Treimi întreit-sfântă cântare aducem", "Heruvic"],
  ["πᾶσαν τὴν βιοτικὴν ἀποθώμεθα μέριμναν", "toată grija cea lumească să o lepădăm", "Heruvic"],
  ["ὡς τὸν Βασιλέα τῶν ὅλων ὑποδεξόμενοι", "ca pe Împăratul tuturor să-L primim", "Heruvic"],
  ["ἀλληλούϊα", "aliluia", "Heruvic"],
  ["Κύριε, ἐλέησον", "Doamne, miluiește", "Liturghie"],
  ["Δόξα Πατρὶ καὶ Υἱῷ καὶ Ἁγίῳ Πνεύματι", "Slavă Tatălui și Fiului și Sfântului Duh", "Liturghie"],
  ["Ἅγιος ὁ Θεός", "Sfinte Dumnezeule", "Liturghie"],
  ["Σῶσον ἡμᾶς, Υἱὲ Θεοῦ", "Mântuiește-ne pe noi, Fiul lui Dumnezeu", "Liturghie"],
];

const STARTER_PHRASES: Array<[string, string, string]> = [
  ["Ἄξιόν ἐστιν ὡς ἀληθῶς μακαρίζειν σε τὴν Θεοτόκον", "Vrednică ești cu adevărat să te fericim, Născătoare de Dumnezeu", "diortosire Ștefan Psaltul — Axion Filanthidis/Theodosopoulos, glas 2 (lot 1)"],
  ["τὴν ἀειμακάριστον καὶ παναμώμητον καὶ μητέρα τοῦ Θεοῦ ἡμῶν", "Cea pururi fericită și prea nevinovată și Maica Dumnezeului nostru", "diortosire Ștefan Psaltul — Axion, glas 2 (lot 1)"],
  ["τὴν τιμιωτέραν τῶν Χερουβὶμ καὶ ἐνδοξοτέραν ἀσυγκρίτως τῶν Σεραφίμ", "Ceea ce ești mai cinstită decât Heruvimii și mai mărită fără de asemănare decât Serafimii", "diortosire Ștefan Psaltul — Axion, glas 2 (lot 1)"],
  ["τὴν ἀδιαφθόρως Θεὸν Λόγον τεκοῦσαν", "care fără stricăciune pe Dumnezeu Cuvântul ai născut", "diortosire Ștefan Psaltul — Axion, glas 2 (lot 1)"],
  ["τὴν ὄντως Θεοτόκον, σὲ μεγαλύνομεν", "pe tine, cea cu adevărat Născătoare de Dumnezeu, te mărim", "diortosire Ștefan Psaltul — Axion, glas 2 (lot 1)"],
  ["Μεγάλυνον, ψυχή μου, τὴν τιμιωτέραν καὶ ἐνδοξοτέραν τῶν ἄνω στρατευμάτων", "Mărește, suflete al meu, pe cea mai cinstită și mai slăvită decât oștile cele de sus", "Axionul Nașterii, glas 1 — text românesc consacrat"],
  ["Μυστήριον ξένον ὁρῶ καὶ παράδοξον· οὐρανὸν τὸ σπήλαιον, θρόνον Χερουβικὸν τὴν Παρθένον, τὴν φάτνην χωρίον, ἐν ᾧ ἀνεκλίθη ὁ ἀχώρητος Χριστὸς ὁ Θεός, ὃν ἀνυμνοῦντες μεγαλύνομεν", "Taină străină văd și preaslăvită, cer fiind peștera, scaun de Heruvimi Fecioara, ieslea sălăşluire, întru care S-a culcat Cel neîncăput, Hristos-Dumnezeu, pe Care, lăudându-L, Îl mărim", "Axionul Nașterii, glas 1 — text românesc consacrat"],
  ["Οἱ τὰ Χερουβεὶμ μυστικῶς εἰκονίζοντες καὶ τῇ ζωοποιῷ Τριάδι τὸν τρισάγιον ὕμνον προσᾴδοντες", "Noi, care pe Heruvimi cu taină închipuim și făcătoarei de viață Treimi întreit-sfântă cântare aducem", "Heruvic — diortosire Ștefan Psaltul, Pringgos glas 3/4 (lot 1)"],
  ["πᾶσαν τὴν βιοτικὴν ἀποθώμεθα μέριμναν, ὡς τὸν Βασιλέα τῶν ὅλων ὑποδεξόμενοι", "toată grija cea lumească să o lepădăm, ca pe Împăratul tuturor să-L primim", "Heruvic — diortosire Ștefan Psaltul, Pringgos glas 3/4 (lot 1)"],
];

const CORPUS_LOT1 = [
  { title: "Heruvic", composer: "Konstantinos Pringgos", mode: "glas 4 (Agia)", pages: 3, language: "română", filename: "Heruvic_glas_4_Pringgos.pdf", note: "diortosire Ștefan Psaltul; PDF digital, silabe extragibile" },
  { title: "Heruvic", composer: "Konstantinos Pringgos", mode: "glas 3", pages: 4, language: "română", filename: "Heruvic_Pringgos_glas_3_90.pdf", note: "diortosire Ștefan Psaltul; PDF digital" },
  { title: "Axion duminical", composer: "Petru Filanthidis", mode: "glas 2", pages: 2, language: "română", filename: "Axion_Petrou_Filanthides_figura.pdf", note: "diortosire Ștefan Psaltul; PDF digital" },
  { title: "Axion", composer: "Hrisant Theodosopoulos", mode: "glas 2", pages: 3, language: "română", filename: "Axion_glas_2_Theodosopoulos.pdf", note: "diortosire Ștefan Psaltul; PDF digital" },
  { title: "Axion — Λειτουργικά p. 72", composer: "", mode: "glas 2", pages: 1, language: "greacă", filename: "932597637_..._n.jpg", note: "original grecesc scanat, text Ἄξιόν ἐστιν" },
  { title: "Axion", composer: "Georgios K. Siaperopoulos", mode: "glas 1", pages: 3, language: "greacă", filename: "Axion_glas_1_Siaperoupoulos.pdf", note: "din «Θεία Λειτουργία»; scan grecesc fără strat de text — original de tradus/diortosit" },
];

async function glossaryContext(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const g = await db.select().from(schema.glossary).orderBy(asc(schema.glossary.greek)).limit(220);
  const p = await db.select().from(schema.phrases).orderBy(asc(schema.phrases.id)).limit(120);
  const gl = g.map((r) => `${r.greek} = ${r.romanian}`).join("\n");
  const ph = p.map((r) => `GR: ${r.greek}\nRO: ${r.romanian}`).join("\n");
  return `GLOSAR (obligatoriu, stil Evanghelismos / diortosirile lui Ștefan Psaltul):\n${gl}\n\nMEMORIE DE FRAZE (dacă fraza e cunoscută, folosește traducerea de aici, nu traduce liber):\n${ph}`;
}

const docSummary = z.object({
  id: z.number(), title: z.string(), author: z.string(), mode: z.string(),
  language: z.string(), status: z.string(), sourceLabel: z.string(),
  noteCount: z.number(), updatedAt: z.string(),
});

function summarize(row: typeof schema.documents.$inferSelect) {
  let noteCount = 0;
  try {
    const els = JSON.parse(row.elementsJson) as Array<{ type?: string }>;
    noteCount = els.filter((e) => e.type === "note").length;
  } catch { noteCount = 0; }
  return {
    id: row.id, title: row.title, author: row.author, mode: row.mode,
    language: row.language, status: row.status, sourceLabel: row.sourceLabel,
    noteCount, updatedAt: row.updatedAt.toISOString(),
  };
}

const transcribeSchema = z.object({
  title: z.string(),
  author: z.string(),
  mode: z.string(),
  elements: z.array(z.object({
    q: z.enum(QUANTITATIVE),
    lyrics: z.string().nullable(),
    ison: z.string().nullable(),
    gorgon: z.boolean(),
    klasma: z.boolean(),
    vareia: z.boolean(),
    stavros: z.boolean(),
    lineBreak: z.boolean(),
    martyriaNote: z.string().nullable(),
    confidence: z.number().min(0).max(1),
  })).max(420),
  readingNotes: z.string(),
});

// Poziția implicită a klasmalei/gorgonului, după regulile Neanes
// (aceleași liste ca în client/src/neumes.ts): klasma dedesubt pe
// petasti, oligonul înalt și oligonul descendent, deasupra pe ison,
// oligon, apostrof, elafron, hamili și kentemata+oligon, deloc pe
// kentemata compuse/iporoi; gorgonul dedesubt unde e permis, deloc
// pe petasti (excepție petasti+iporoi) și ison+apostrof.
const OLIGON_HIGH = new Set([
  "OligonPlusDoubleHypsili", "OligonPlusKentemataPlusDoubleHypsili",
  "OligonPlusKentimaPlusDoubleHypsiliRight", "OligonPlusKentimaPlusDoubleHypsiliLeft",
  "OligonPlusTripleHypsili", "OligonPlusKentemataPlusTripleHypsili",
  "OligonPlusKentimaPlusTripleHypsili",
]);
const OLIGON_DESCENDING = new Set([
  "OligonPlusIson", "OligonPlusApostrophos", "OligonPlusElaphron",
  "OligonPlusHyporoe", "OligonPlusElaphronPlusApostrophos", "OligonPlusHamili",
]);
const KENTEMATA_COMPOUNDS = new Set([
  "Kentemata", "OligonPlusKentemata", "OligonPlusIsonPlusKentemata",
  "OligonPlusKentimaPlusKentemata", "OligonPlusHypsiliRightPlusKentemata",
  "OligonPlusHypsiliLeftPlusKentemata", "OligonPlusApostrophosPlusKentemata",
  "OligonPlusHyporoePlusKentemata", "OligonPlusElaphronPlusKentemata",
  "OligonPlusRunningElaphronPlusKentemata",
  "OligonPlusElaphronPlusApostrophosPlusKentemata", "OligonPlusHamiliPlusKentemata",
]);
const GORGON_BOTTOM_ALLOWED = new Set([
  "Apostrophos", "Ison", "Oligon", "OligonPlusKentima",
  "OligonPlusKentimaBelow", "OligonPlusKentimaAbove",
  "OligonPlusHypsiliRight", "OligonPlusHypsiliLeft",
  "OligonPlusKentimaPlusHypsiliRight", "OligonPlusKentimaPlusHypsiliMiddle",
  ...OLIGON_HIGH, ...OLIGON_DESCENDING,
  "Kentemata", "Elaphron", "ElaphronPlusApostrophos", "Hamili",
]);

function defaultKlasma(q: string): string | undefined {
  if (q.startsWith("Petasti") || OLIGON_HIGH.has(q)) return "Klasma_Bottom";
  if (OLIGON_DESCENDING.has(q)) return q === "OligonPlusHyporoe" ? undefined : "Klasma_Bottom";
  if (KENTEMATA_COMPOUNDS.has(q) || q === "Hyporoe" ||
    q === "DoubleApostrophos" || q === "IsonPlusApostrophos") return undefined;
  if (q === "Ison" || q === "Oligon" || q === "OligonPlusKentima" ||
    q === "OligonPlusKentimaBelow" || q === "OligonPlusHypsiliRight" ||
    q === "KentemataPlusOligon" || q === "Apostrophos" || q === "Elaphron" ||
    q === "ElaphronPlusApostrophos" || q === "RunningElaphron" ||
    q.startsWith("Hamili") || q.startsWith("DoubleHamili") || q === "TripleHamili") {
    return "Klasma_Top";
  }
  return "Klasma_Bottom";
}

function defaultGorgon(q: string): string | undefined {
  if (q === "IsonPlusApostrophos") return undefined;
  if (q.startsWith("Petasti") && q !== "PetastiPlusHyporoe") return undefined;
  return GORGON_BOTTOM_ALLOWED.has(q) ? "Gorgon_Bottom" : "Gorgon_Top";
}

// Repoziționarea semnelor deja existente după reguli: gorgonul de
// deasupra coboară dedesubt unde e permis, klasma trece în partea ei.
function repositionElements(elements: Array<Record<string, unknown>>): number {
  let changed = 0;
  for (const el of elements) {
    if (el.type !== "note" || typeof el.q !== "string") continue;
    if (el.gorgon === "Gorgon_Top" && GORGON_BOTTOM_ALLOWED.has(el.q)) {
      el.gorgon = "Gorgon_Bottom";
      changed += 1;
    }
    if (typeof el.time === "string" && el.time.startsWith("Klasma")) {
      const target = defaultKlasma(el.q);
      if (target === undefined) {
        delete el.time;
        changed += 1;
      } else if (el.time !== target) {
        el.time = target;
        changed += 1;
      }
    }
  }
  return changed;
}

const TRANSCRIBE_PROMPT = `Ești un psalt expert care transcrie o pagină de partitură bizantină (notație hrisantică) într-o secvență de neume, rând cu rând, de sus în jos, de la stânga la dreapta.
Pentru fiecare semn cantitativ dă: numele exact din lista permisă (q), silaba de sub el (lyrics, în limba partiturii; null dacă e melismă fără silabă nouă), isonul indicat cu roșu dacă există (ison: Ni/Pa/Vu/Ga/Di/Ke/Zo, altfel null), gorgon/klasma/vareia/stavros dacă sunt prezente, lineBreak=true la ultima neumă a fiecărui rând, martyriaNote dacă după neumă urmează o martirie (Ni/Pa/Vu/Ga/Di/Ke/Zo), și confidence 0..1 (scăzut unde imaginea e neclară sau semnul e ambiguu — nu ghici cu încredere mare).
Titlul, autorul și glasul le citești din pagină dacă sunt vizibile, altfel șir gol. În readingNotes scrie scurt, în română, ce zone sunt incerte și de ce. Nu inventa neume care nu se văd.
${THEORY_TRANSCRIBE_CONSTRAINTS}`;

async function createTranscribedDocument(
  ctx: Ctx,
  images: Array<{ dataBase64: string; mimeType: "image/jpeg" | "image/png"; filename?: string }>,
  filename: string,
  sourceImage?: { dataBase64: string; mimeType: string },
) {
  const db = ctx.db<typeof schema>();
  const allElements: Array<Record<string, unknown>> = [];
  let title = "";
  let author = "";
  let mode = "";
  const notes: string[] = [];
  for (const [pageIndex, image] of images.entries()) {
    const out = await ctx.inference.complete(
      `${TRANSCRIBE_PROMPT}\nAceasta este pagina ${pageIndex + 1} din ${images.length}.`,
      { schema: transcribeSchema, images: [image], timeout_secs: 300 },
    );
    if (!title && out.title) title = out.title;
    if (!author && out.author) author = out.author;
    if (!mode && out.mode) mode = out.mode;
    if (out.readingNotes) notes.push(`Pagina ${pageIndex + 1}: ${out.readingNotes}`);
    for (const el of out.elements) {
      const item: Record<string, unknown> = {
        id: `ai-${pageIndex}-${allElements.length}`,
        type: "note",
        q: el.q,
        confidence: el.confidence,
        uncertain: el.confidence < 0.65,
      };
      if (el.lyrics) item.lyrics = el.lyrics;
      else item.melisma = true;
      if (el.ison) item.ison = el.ison;
      if (el.gorgon) {
        const gorgon = defaultGorgon(el.q);
        if (gorgon) item.gorgon = gorgon;
      }
      if (el.klasma) {
        const klasma = defaultKlasma(el.q);
        if (klasma) item.time = klasma;
      }
      if (el.vareia) item.vareia = true;
      if (el.stavros) item.stavros = true;
      if (el.lineBreak) item.lineBreak = true;
      allElements.push(item);
      if (el.martyriaNote) {
        allElements.push({
          id: `ai-m-${pageIndex}-${allElements.length}`,
          type: "martyria",
          note: el.martyriaNote,
          rootSign: el.martyriaNote === "Pa" ? "Alpha" : el.martyriaNote === "Di" || el.martyriaNote === "Zo" ? "DeltaDotted" : "Alpha",
        });
      }
    }
  }
  // Verificare normativă (Theoreticon Mega): combinațiile interzise de
  // carte se marchează nesigure, ca psaltul să le verifice întâi.
  {
    let prevQ = "";
    let seenNote = false;
    for (const el of allElements) {
      if (el.type !== "note" || typeof el.q !== "string") continue;
      const q = el.q;
      const kentemataBearing = q.includes("Kentemata");
      if ((!seenNote && kentemataBearing) || (prevQ.startsWith("Petasti") && kentemataBearing) ||
          (!seenNote && q === "Hyporoe") || (prevQ.includes("Kentemata") && q === "Hyporoe")) {
        el.uncertain = true;
        if (typeof el.confidence === "number") el.confidence = Math.min(el.confidence, 0.5);
      }
      prevQ = q;
      seenNote = true;
    }
  }
  let sourceImageKey: string | null = null;
  if (sourceImage) {
    sourceImageKey = `source-${Date.now()}.${sourceImage.mimeType === "image/png" ? "png" : "jpg"}`;
    const bytes = Uint8Array.from(atob(sourceImage.dataBase64), (c) => c.charCodeAt(0));
    await ctx.blobs.put(sourceImageKey, bytes, { contentType: sourceImage.mimeType });
  }
  const [inserted] = await db.insert(schema.documents).values({
    title: title || filename.replace(/\.[^.]+$/, "") || "Transcriere din imagine",
    author, mode, language: "el", status: "ai-draft",
    elementsJson: JSON.stringify(allElements),
    sourceImageKey,
    sourceLabel: `Transcriere AI din ${filename} — versiune de lucru, de verificat. ${notes.join(" ")}`.slice(0, 900),
  }).returning();
  if (!inserted) throw new Error("Documentul transcris nu a putut fi salvat.");
  ctx.invalidateQueries();
  return { documentId: inserted.id, title: inserted.title, noteCount: allElements.filter((e) => e.type === "note").length, readingNotes: notes.join("\n") };
}

const corpusExtractSchema = z.object({
  documentTitle: z.string(),
  composer: z.string(),
  mode: z.string(),
  language: z.string(),
  phrases: z.array(z.object({
    greek: z.string(), romanian: z.string(),
    greekSource: z.enum(["vizibil", "text standard cunoscut"]),
  })).max(30),
  glossary: z.array(z.object({
    greek: z.string(), romanian: z.string(), category: z.string(),
  })).max(40),
  notes: z.string(),
});

const CORPUS_PROMPT = `Ești diortositor psaltic. Pagina este dintr-o partitură bizantină, de obicei cu text românesc diortosit sub neume (diortosirea lui Ștefan Psaltul) sau cu text grecesc.
Extrage: titlul piesei, compozitorul, glasul, limba textului de sub neume.
Apoi perechi de fraze greacă–română: reconstituie frazele românești complete din silabele de sub neume (fără repetările melismatice de vocale), frază cu frază, delimitate de martirii/respirații. Pentru fiecare frază românească dă originalul grecesc corespunzător: dacă greaca e vizibilă în pagină, greekSource="vizibil"; dacă pagina e doar în română dar textul e unul liturgic standard cunoscut (Axion, Heruvic, Liturghie), dă originalul grecesc standard și greekSource="text standard cunoscut". Nu inventa fraze care nu sunt în pagină.
Apoi termeni de glosar: cuvinte/expresii grecești importante cu traducerea românească folosită în această diortosire, cu categoria (piesă/context).
În notes scrie scurt, în română, ce ai citit și ce e incert.`;

export const Actions = {
  getState: defineAction({
    description: "Încarcă documentele, glosarul, memoria de fraze, corpusul și statisticile aplicației.",
    request: z.object({}),
    response: z.object({
      documents: z.array(docSummary),
      glossary: z.array(z.object({ id: z.number(), greek: z.string(), romanian: z.string(), category: z.string(), source: z.string(), notes: z.string() })),
      phrases: z.array(z.object({ id: z.number(), greek: z.string(), romanian: z.string(), source: z.string() })),
      corpus: z.array(z.object({ id: z.number(), title: z.string(), composer: z.string(), mode: z.string(), pages: z.number(), language: z.string(), filename: z.string(), note: z.string() })),
      correctionsCount: z.number(),
      theoryRules: z.number(),
      theoryTerms: z.number(),
      recentCorrections: z.array(z.object({ id: z.number(), kind: z.string(), beforeText: z.string(), afterText: z.string(), context: z.string(), createdAt: z.string() })),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const docs = await db.select().from(schema.documents).orderBy(desc(schema.documents.updatedAt));
      const glossary = await db.select().from(schema.glossary).orderBy(asc(schema.glossary.greek));
      const phrases = await db.select().from(schema.phrases).orderBy(asc(schema.phrases.id));
      const corpus = await db.select().from(schema.corpusSources).orderBy(asc(schema.corpusSources.id));
      const corrections = await db.select().from(schema.corrections).orderBy(desc(schema.corrections.id)).limit(30);
      const theory = await theoryCounts(ctx);
      return {
        documents: docs.map(summarize),
        glossary: glossary.map((r) => ({ id: r.id, greek: r.greek, romanian: r.romanian, category: r.category, source: r.source, notes: r.notes })),
        phrases: phrases.map((r) => ({ id: r.id, greek: r.greek, romanian: r.romanian, source: r.source })),
        corpus: corpus.map((r) => ({ id: r.id, title: r.title, composer: r.composer, mode: r.mode, pages: r.pages, language: r.language, filename: r.filename, note: r.note })),
        correctionsCount: corrections.length,
        theoryRules: theory.rules,
        theoryTerms: theory.terms,
        recentCorrections: corrections.map((r) => ({ id: r.id, kind: r.kind, beforeText: r.beforeText, afterText: r.afterText, context: r.context, createdAt: r.createdAt.toISOString() })),
      };
    },
  }),

  populateInitial: defineAction({
    description: "Populează o singură dată Axionul lui Stanitsas, glosarul de pornire, memoria de fraze și inventarul corpusului lot 1.",
    request: z.object({}),
    response: z.object({ documentId: z.number().nullable(), seeded: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.documents).limit(1);
      let documentId: number | null = existing[0]?.id ?? null;
      let seeded = false;
      if (existing.length === 0) {
        const [doc] = await db.insert(schema.documents).values({
          title: "Τῶν Χριστουγέννων — Ἦχος α΄ (Ἀργόν)",
          author: "Θρασύβουλος Στανίτσας",
          mode: "glas 1 argos",
          language: "el",
          status: "draft",
          elementsJson: JSON.stringify((() => {
          const seed = AXION_ELEMENTS.map((el) => ({ ...el })) as Array<Record<string, unknown>>;
          repositionElements(seed);
          return seed;
        })()),
          sourceLabel: "Transcriere de lucru din cele trei imagini trimise de Stefan (24 dec 2026) — de verificat psaltic, mai ales rândul «-στηρίου ξέ-» și fthora de la «ξένον».",
        }).returning();
        documentId = doc?.id ?? null;
        seeded = true;
      }
      const g = await db.select().from(schema.glossary).limit(1);
      if (g.length === 0) {
        await db.insert(schema.glossary).values(
          STARTER_GLOSSARY.map(([greek, romanian, category]) => ({
            greek: greek ?? "", romanian: romanian ?? "", category: category ?? "",
            source: "glosar de pornire (stil Evanghelismos)", notes: "",
          })),
        );
        seeded = true;
      }
      const p = await db.select().from(schema.phrases).limit(1);
      if (p.length === 0) {
        await db.insert(schema.phrases).values(
          STARTER_PHRASES.map(([greek, romanian, source]) => ({
            greek: greek ?? "", romanian: romanian ?? "", source: source ?? "",
          })),
        );
        seeded = true;
      }
      const existingCorpus = await db.select().from(schema.corpusSources);
      const knownFiles = new Set(existingCorpus.map((r) => r.filename));
      const missingCorpus = CORPUS_LOT1.filter((r) => !knownFiles.has(r.filename));
      if (missingCorpus.length > 0) {
        await db.insert(schema.corpusSources).values(missingCorpus);
        seeded = true;
      }
      ctx.invalidateQueries();
      return { documentId, seeded };
    },
  }),

  repositionSigns: defineAction({
    description: "Repoziționează o singură dată gorgoanele și klasma din documentele existente după regulile Neanes (dedesubt unde e permis).",
    request: z.object({}),
    response: z.object({ documents: z.number(), changed: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.documents);
      let changed = 0;
      let documents = 0;
      for (const row of rows) {
        let elements: Array<Record<string, unknown>>;
        try {
          elements = JSON.parse(row.elementsJson) as Array<Record<string, unknown>>;
        } catch { continue; }
        if (!Array.isArray(elements)) continue;
        const count = repositionElements(elements);
        if (count > 0) {
          await db.update(schema.documents)
            .set({ elementsJson: JSON.stringify(elements), updatedAt: new Date() })
            .where(eq(schema.documents.id, row.id));
          changed += count;
          documents += 1;
        }
      }
      ctx.invalidateQueries();
      return { documents, changed };
    },
  }),

  getDocument: defineAction({
    description: "Deschide un document cu elementele partiturii, imaginea originală și istoricul chatului.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      document: docSummary.extend({ elementsJson: z.string(), pageSetupJson: z.string(), sourceImageUrl: z.string().nullable() }),
      chat: z.array(z.object({ id: z.number(), role: z.string(), content: z.string(), selectionLabel: z.string(), createdAt: z.string() })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.documents).where(eq(schema.documents.id, args.id)).limit(1);
      if (!row) throw new Error("Documentul nu a fost găsit.");
      const chat = await db.select().from(schema.chatMessages)
        .where(eq(schema.chatMessages.documentId, args.id))
        .orderBy(asc(schema.chatMessages.id)).limit(120);
      return {
        document: {
          ...summarize(row),
          elementsJson: row.elementsJson,
          pageSetupJson: row.pageSetupJson,
          sourceImageUrl: row.sourceImageKey ? await ctx.blobs.getUrl(row.sourceImageKey) : null,
        },
        chat: chat.map((r) => ({ id: r.id, role: r.role, content: r.content, selectionLabel: r.selectionLabel, createdAt: r.createdAt.toISOString() })),
      };
    },
  }),

  saveDocument: defineAction({
    description: "Salvează un document nou sau existent (titlu, autor, glas, elemente).",
    request: z.object({
      id: z.number().int().positive().nullable(),
      title: z.string().trim().min(1).max(220),
      author: z.string().max(160),
      mode: z.string().max(80),
      language: z.string().max(12),
      status: z.string().max(24),
      elementsJson: z.string().max(900000),
      pageSetupJson: z.string().max(4000).optional(),
      sourceLabel: z.string().max(900),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const parsed = JSON.parse(args.elementsJson) as unknown;
      if (!Array.isArray(parsed) || parsed.length > 4000) {
        throw new Error("Elementele partiturii nu sunt valide.");
      }
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.title, author: args.author, mode: args.mode,
        language: args.language, status: args.status,
        elementsJson: args.elementsJson, sourceLabel: args.sourceLabel,
        updatedAt: new Date(),
      };
      if (args.id) {
        await db.update(schema.documents)
          .set(args.pageSetupJson !== undefined
            ? { ...values, pageSetupJson: args.pageSetupJson }
            : values)
          .where(eq(schema.documents.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [inserted] = await db.insert(schema.documents)
        .values({ ...values, pageSetupJson: args.pageSetupJson ?? "{}" }).returning();
      if (!inserted) throw new Error("Documentul nu a putut fi creat.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteDocument: defineAction({
    description: "Șterge un document și chatul lui.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.chatMessages).where(eq(schema.chatMessages.documentId, args.id));
      await db.delete(schema.documents).where(eq(schema.documents.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveGlossaryEntry: defineAction({
    description: "Adaugă sau actualizează o intrare în glosarul greacă–română.",
    request: z.object({
      id: z.number().int().positive().nullable(),
      greek: z.string().trim().min(1).max(220),
      romanian: z.string().trim().min(1).max(320),
      category: z.string().max(90),
      source: z.string().max(220),
      notes: z.string().max(500),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = { greek: args.greek, romanian: args.romanian, category: args.category, source: args.source, notes: args.notes };
      if (args.id) {
        await db.update(schema.glossary).set(values).where(eq(schema.glossary.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [inserted] = await db.insert(schema.glossary).values(values).returning();
      if (!inserted) throw new Error("Intrarea nu a putut fi salvată.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteGlossaryEntry: defineAction({
    description: "Șterge o intrare din glosar.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().delete(schema.glossary).where(eq(schema.glossary.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  savePhrase: defineAction({
    description: "Adaugă sau actualizează o pereche de fraze greacă–română în memoria de fraze.",
    request: z.object({
      id: z.number().int().positive().nullable(),
      greek: z.string().trim().min(1).max(900),
      romanian: z.string().trim().min(1).max(900),
      source: z.string().max(300),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = { greek: args.greek, romanian: args.romanian, source: args.source };
      if (args.id) {
        await db.update(schema.phrases).set(values).where(eq(schema.phrases.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [inserted] = await db.insert(schema.phrases).values(values).returning();
      if (!inserted) throw new Error("Fraza nu a putut fi salvată.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deletePhrase: defineAction({
    description: "Șterge o pereche de fraze din memorie.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().delete(schema.phrases).where(eq(schema.phrases.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  recordCorrection: defineAction({
    description: "Înregistrează o corecție a psaltului în jurnalul de învățare (dataset pentru dezvoltarea modelului).",
    request: z.object({
      documentId: z.number().int().positive().nullable(),
      kind: z.string().trim().min(1).max(60),
      beforeText: z.string().max(2000),
      afterText: z.string().max(2000),
      context: z.string().max(1000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().insert(schema.corrections).values({
        documentId: args.documentId, kind: args.kind,
        beforeText: args.beforeText, afterText: args.afterText, context: args.context,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  chat: defineAction({
    description: "Chat psaltic alături de partitură: răspunde ținând cont de selecția vizibilă, glosar și memoria de fraze.",
    request: z.object({
      documentId: z.number().int().positive().nullable(),
      message: z.string().trim().min(1).max(3000),
      selectionLabel: z.string().max(500),
      selectionDetail: z.string().max(4000),
      documentTitle: z.string().max(300),
    }),
    response: z.object({
      answer: z.string(),
      suggestedSyllables: z.array(z.string()).nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.documentId) {
        await db.insert(schema.chatMessages).values({
          documentId: args.documentId, role: "user",
          content: args.message, selectionLabel: args.selectionLabel,
        });
      }
      const context = await glossaryContext(ctx);
      const theory = await theoryContext(ctx, `${args.message} ${args.selectionLabel} ${args.selectionDetail}`);
      const out = await ctx.inference.complete(
        `Document deschis: ${args.documentTitle || "(niciunul)"}\nSelecția vizibilă în partitură: ${args.selectionLabel || "(nicio selecție)"}\nDetalii selecție: ${args.selectionDetail || "-"}\n\nÎntrebarea psaltului: ${args.message}\n\n${context}${theory ? `\n\n${theory}` : ""}`,
        {
          schema: z.object({
            answer: z.string(),
            suggestedSyllables: z.array(z.string()).nullable(),
          }),
          system: `Ești asistentul psaltic al lui Stefan (Ștefan Psaltul, Ergasterionul Theoskepasti), în aplicația Kratima (editor de transcriere tip Neanes). Răspunzi în română, concret și cu terminologie psaltică corectă (neumă, martirie, ison, fthora, gorgon, klasma, vareia, glas, diortosire). Ții cont de selecția vizibilă: dacă psaltul spune „aici”, „semnul acesta”, „fraza aceasta”, te referi la selecție. Pentru traduceri folosești glosarul și memoria de fraze date, în stilul edițiilor Evanghelismos și al diortosirilor lui Stefan; nu inventa traduceri libere pentru texte cunoscute. Dacă propui silabe românești pentru neumele selectate, pune-le în suggestedSyllables, câte una per neumă selectată, în ordine, cu șir gol pentru melismă (neumă fără silabă nouă); altfel suggestedSyllables=null. Corpusul normativ Theoreticon Mega dat în context e baza de verificare: când răspunzi despre semne, ortografie, martirii, fthore, glasuri, scări, cadențe sau formule, sprijină-te pe regulile date și citează id-ul regulii și pagina (ex. TM-II-B-120-2, PDF 70, §120); dacă regula are încredere mică sau diferă de practica Neanes, spune-o explicit. Nu pretinde că ai aplicat o schimbare în partitură: propui, psaltul confirmă. Fii scurt când întrebarea e simplă, detaliat când e despre diortosire sau verificare.`,
          timeout_secs: 180,
        },
      );
      if (args.documentId) {
        await db.insert(schema.chatMessages).values({
          documentId: args.documentId, role: "assistant",
          content: out.answer, selectionLabel: args.selectionLabel,
        });
      }
      ctx.invalidateQueries();
      return out;
    },
  }),

  diortosi: defineAction({
    description: "Diortosește o frază grecească în română și aliniază silabele românești pe neumele selectate.",
    request: z.object({
      greekText: z.string().trim().min(1).max(2000),
      noteCount: z.number().int().min(1).max(400),
      currentSyllables: z.array(z.string().max(60)).max(400),
      mode: z.string().max(80),
    }),
    response: z.object({
      romanianText: z.string(),
      syllables: z.array(z.object({ slot: z.number(), syllable: z.string() })),
      explanation: z.string(),
      confidence: z.number(),
    }),
    async handler(ctx, args) {
      const context = await glossaryContext(ctx);
      const theory = await theoryContext(ctx, `${args.greekText} ${args.mode} diortosire cadență formulă glas`, { diortosire: true, limit: 8 });
      const out = await ctx.inference.complete(
        `Fraza grecească de diortosit: ${args.greekText}\nGlas: ${args.mode || "nespecificat"}\nNumăr de neume în fraza melodică selectată: ${args.noteCount} (sloturi 0..${args.noteCount - 1})\nSilabele actuale sub neume, în ordine (șir gol = melismă): ${JSON.stringify(args.currentSyllables)}\n\n${context}${theory ? `\n\n${theory}` : ""}`,
        {
          schema: z.object({
            romanianText: z.string(),
            syllables: z.array(z.object({ slot: z.number().int().min(0), syllable: z.string() })),
            explanation: z.string(),
            confidence: z.number().min(0).max(1),
          }),
          system: `Ești diortositor psaltic grec→român, în stilul edițiilor Evanghelismos și al diortosirilor lui Ștefan Psaltul. Reguli: (1) Dacă fraza e în memoria de fraze, folosești acea traducere. (2) Glosarul dat e obligatoriu pentru termeni. (3) Aliniază silabele românești pe sloturile de neume: fiecare intrare syllables are slotul neumei și silaba românească de sub ea; neumele fără intrare rămân melismă. Silaba finală a frazei românești trebuie să cadă pe ultima neumă importantă (cadența/martiria de încheiere). Accentul românesc să cadă pe neume accentuate (petasti, vareia, început de grup), nu pe gorgon slab. Dacă româna are mai puține silabe decât greaca, întinde melismele pe vocale deschise; dacă are mai multe, folosește neumele melismatice ca silabe noi, fără să schimbi melodia. Păstrează cratimele de despărțire în silabe prin forma silabei (ex. „Mă-”, „reș-”, „te”). (4) explanation: scurt, în română, ce ai făcut cu melismele și accentul și unde e nesigur. (5) Corpusul normativ Theoreticon Mega din context e baza de verificare pentru cadențe, formule și glas: respectă regulile date și citează în explanation id-ul regulii aplicate, când e cazul.`,
          timeout_secs: 180,
        },
      );
      return out;
    },
  }),

  transcribeImage: defineAction({
    description: "Transcrie o imagine de partitură psaltică într-un document nou, cu semne incerte marcate.",
    request: z.object({
      dataBase64: z.string().min(100),
      mimeType: z.string(),
      filename: z.string().max(200),
    }),
    response: z.object({
      documentId: z.number(), title: z.string(), noteCount: z.number(), readingNotes: z.string(),
    }),
    async handler(ctx, args) {
      if (args.mimeType !== "image/jpeg" && args.mimeType !== "image/png") {
        throw new Error("Imaginea trebuie să fie JPG sau PNG.");
      }
      return createTranscribedDocument(
        ctx,
        [{ dataBase64: args.dataBase64, mimeType: args.mimeType, filename: args.filename }],
        args.filename,
        { dataBase64: args.dataBase64, mimeType: args.mimeType },
      );
    },
  }),

  transcribePdf: defineAction({
    description: "Transcrie primele pagini ale unui PDF de partitură într-un document nou.",
    request: z.object({
      dataBase64: z.string().min(100),
      filename: z.string().max(200),
      maxPages: z.number().int().min(1).max(4).default(3),
    }),
    response: z.object({
      documentId: z.number(), title: z.string(), noteCount: z.number(), readingNotes: z.string(),
    }),
    privileged: [pdfContracts.pdfToImages],
    async handler(ctx, args) {
      const rendered = await ctx.executePrivileged(pdfContracts.pdfToImages, {
        dataBase64: args.dataBase64, maxPages: args.maxPages,
      });
      return createTranscribedDocument(
        ctx,
        rendered.pages.map((p) => ({ dataBase64: p.dataBase64, mimeType: "image/png" as const, filename: `${args.filename} p.${p.page}` })),
        args.filename,
        rendered.pages[0] ? { dataBase64: rendered.pages[0].dataBase64, mimeType: "image/png" } : undefined,
      );
    },
  }),

  extractCorpusImage: defineAction({
    description: "Extrage perechi de fraze și termeni de glosar dintr-o poză de partitură tradusă, spre aprobare.",
    request: z.object({
      dataBase64: z.string().min(100),
      mimeType: z.string(),
      filename: z.string().max(200),
    }),
    response: corpusExtractSchema.extend({ sourceLabel: z.string() }),
    async handler(ctx, args) {
      if (args.mimeType !== "image/jpeg" && args.mimeType !== "image/png") {
        throw new Error("Imaginea trebuie să fie JPG sau PNG.");
      }
      const out = await ctx.inference.complete(CORPUS_PROMPT, {
        schema: corpusExtractSchema,
        images: [{ dataBase64: args.dataBase64, mimeType: args.mimeType, filename: args.filename }],
        timeout_secs: 300,
      });
      return { ...out, sourceLabel: args.filename };
    },
  }),

  extractCorpusPdf: defineAction({
    description: "Extrage perechi de fraze și termeni de glosar dintr-un PDF de partitură tradusă, spre aprobare.",
    request: z.object({
      dataBase64: z.string().min(100),
      filename: z.string().max(200),
      maxPages: z.number().int().min(1).max(4).default(3),
    }),
    response: corpusExtractSchema.extend({ sourceLabel: z.string() }),
    privileged: [pdfContracts.pdfToImages],
    async handler(ctx, args) {
      const rendered = await ctx.executePrivileged(pdfContracts.pdfToImages, {
        dataBase64: args.dataBase64, maxPages: args.maxPages,
      });
      const out = await ctx.inference.complete(
        `${CORPUS_PROMPT}\nSunt ${rendered.pages.length} pagini din același document (din ${rendered.pageCount} în total); combină frazele în ordine, fără duplicate.`,
        {
          schema: corpusExtractSchema,
          images: rendered.pages.map((p) => ({
            dataBase64: p.dataBase64, mimeType: "image/png" as const,
            filename: `${args.filename} p.${p.page}`, caption: `Pagina ${p.page}`,
          })),
          timeout_secs: 300,
        },
      );
      return { ...out, sourceLabel: args.filename };
    },
  }),

  approveCorpus: defineAction({
    description: "Salvează perechile de fraze și termenii aprobați de psalt, plus sursa în inventarul corpusului.",
    request: z.object({
      sourceLabel: z.string().max(300),
      documentTitle: z.string().max(220),
      composer: z.string().max(160),
      mode: z.string().max(80),
      language: z.string().max(40),
      phrases: z.array(z.object({ greek: z.string().min(1).max(900), romanian: z.string().min(1).max(900) })).max(40),
      glossary: z.array(z.object({ greek: z.string().min(1).max(220), romanian: z.string().min(1).max(320), category: z.string().max(90) })).max(60),
    }),
    response: z.object({ phrasesAdded: z.number(), glossaryAdded: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const source = `corpus încărcat: ${args.sourceLabel}`;
      let phrasesAdded = 0;
      let glossaryAdded = 0;
      const existingPhrases = await db.select().from(schema.phrases);
      const phraseKeys = new Set(existingPhrases.map((r) => `${r.greek}||${r.romanian}`));
      for (const p of args.phrases) {
        if (phraseKeys.has(`${p.greek}||${p.romanian}`)) continue;
        await db.insert(schema.phrases).values({ greek: p.greek, romanian: p.romanian, source });
        phrasesAdded += 1;
      }
      const existingGlossary = await db.select().from(schema.glossary);
      const glossaryKeys = new Set(existingGlossary.map((r) => `${r.greek}||${r.romanian}`));
      for (const g of args.glossary) {
        if (glossaryKeys.has(`${g.greek}||${g.romanian}`)) continue;
        await db.insert(schema.glossary).values({
          greek: g.greek, romanian: g.romanian, category: g.category, source, notes: "",
        });
        glossaryAdded += 1;
      }
      if (args.documentTitle) {
        await db.insert(schema.corpusSources).values({
          title: args.documentTitle, composer: args.composer, mode: args.mode,
          pages: 0, language: args.language, filename: args.sourceLabel,
          note: "extras cu AI și aprobat de psalt",
        });
      }
      ctx.invalidateQueries();
      return { phrasesAdded, glossaryAdded };
    },
  }),

  exportWorkspace: defineAction({
    description: "Exportă toate datele (documente cu elemente, glosar, fraze, corpus, corecții) pentru workspace-ul local de pe desktop.",
    request: z.object({}),
    response: z.object({
      exportedAt: z.string(),
      documents: z.array(z.object({
        id: z.number(), title: z.string(), author: z.string(), mode: z.string(),
        language: z.string(), status: z.string(), sourceLabel: z.string(),
        elementsJson: z.string(), pageSetupJson: z.string(), updatedAt: z.string(),
      })),
      glossary: z.array(z.object({ id: z.number(), greek: z.string(), romanian: z.string(), category: z.string(), source: z.string(), notes: z.string() })),
      phrases: z.array(z.object({ id: z.number(), greek: z.string(), romanian: z.string(), source: z.string() })),
      corpus: z.array(z.object({ id: z.number(), title: z.string(), composer: z.string(), mode: z.string(), pages: z.number(), language: z.string(), filename: z.string(), note: z.string() })),
      corrections: z.array(z.object({ id: z.number(), kind: z.string(), beforeText: z.string(), afterText: z.string(), context: z.string(), createdAt: z.string() })),
      theoryRules: z.array(z.object({
        id: z.string(), capitol: z.string(), sectiune: z.string(), categorie: z.string(),
        titlu: z.string(), regula: z.string(), termeniJson: z.string(), semneJson: z.string(),
        tipVerificare: z.string(), actiuneEditor: z.string(), constrangereOcr: z.string(),
        relevantaDiortosire: z.string(), exceptii: z.string(), paginaPdf: z.string(),
        paginaTiparita: z.string(), paragraf: z.string(), incredere: z.string(),
        conflicteNeanes: z.string(),
      })),
      theoryTerms: z.array(z.object({
        termenGrec: z.string(), transliterare: z.string(), echivalentRoman: z.string(),
        definitie: z.string(), paginiPdf: z.string(), paginiTiparite: z.string(),
        aparitii: z.number(),
      })),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const docs = await db.select().from(schema.documents).orderBy(desc(schema.documents.updatedAt));
      const glossary = await db.select().from(schema.glossary).orderBy(asc(schema.glossary.greek));
      const phrases = await db.select().from(schema.phrases).orderBy(asc(schema.phrases.id));
      const corpus = await db.select().from(schema.corpusSources).orderBy(asc(schema.corpusSources.id));
      const corrections = await db.select().from(schema.corrections).orderBy(asc(schema.corrections.id));
      const theoryRuleRows = await db.select().from(schema.theoryRules).orderBy(asc(schema.theoryRules.id));
      const theoryTermRows = await db.select().from(schema.theoryTerms).orderBy(asc(schema.theoryTerms.termenGrec));
      return {
        exportedAt: new Date().toISOString(),
        documents: docs.map((r) => ({
          id: r.id, title: r.title, author: r.author, mode: r.mode,
          language: r.language, status: r.status, sourceLabel: r.sourceLabel,
          elementsJson: r.elementsJson, pageSetupJson: r.pageSetupJson,
          updatedAt: r.updatedAt.toISOString(),
        })),
        glossary: glossary.map((r) => ({ id: r.id, greek: r.greek, romanian: r.romanian, category: r.category, source: r.source, notes: r.notes })),
        phrases: phrases.map((r) => ({ id: r.id, greek: r.greek, romanian: r.romanian, source: r.source })),
        corpus: corpus.map((r) => ({ id: r.id, title: r.title, composer: r.composer, mode: r.mode, pages: r.pages, language: r.language, filename: r.filename, note: r.note })),
        corrections: corrections.map((r) => ({ id: r.id, kind: r.kind, beforeText: r.beforeText, afterText: r.afterText, context: r.context, createdAt: r.createdAt.toISOString() })),
        theoryRules: theoryRuleRows.map((r) => ({
          id: r.id, capitol: r.capitol, sectiune: r.sectiune, categorie: r.categorie,
          titlu: r.titlu, regula: r.regula, termeniJson: r.termeniJson, semneJson: r.semneJson,
          tipVerificare: r.tipVerificare, actiuneEditor: r.actiuneEditor,
          constrangereOcr: r.constrangereOcr, relevantaDiortosire: r.relevantaDiortosire,
          exceptii: r.exceptii, paginaPdf: r.paginaPdf, paginaTiparita: r.paginaTiparita,
          paragraf: r.paragraf, incredere: r.incredere, conflicteNeanes: r.conflicteNeanes,
        })),
        theoryTerms: theoryTermRows.map((r) => ({
          termenGrec: r.termenGrec, transliterare: r.transliterare,
          echivalentRoman: r.echivalentRoman, definitie: r.definitie,
          paginiPdf: r.paginiPdf, paginiTiparite: r.paginiTiparite, aparitii: r.aparitii,
        })),
      };
    },
  }),

  importWorkspace: defineAction({
    description: "Importă înapoi datele editate în workspace-ul local (date.json): actualizează documentele după id și adaugă intrările noi de glosar/fraze/corpus.",
    request: z.object({ dataJson: z.string().max(4000000) }),
    response: z.object({
      documentsUpdated: z.number(), documentsAdded: z.number(),
      glossaryAdded: z.number(), phrasesAdded: z.number(), corpusAdded: z.number(),
    }),
    async handler(ctx, args) {
      let data: {
        documents?: Array<Record<string, unknown>>;
        glossary?: Array<Record<string, unknown>>;
        phrases?: Array<Record<string, unknown>>;
        corpus?: Array<Record<string, unknown>>;
      };
      try {
        data = JSON.parse(args.dataJson) as typeof data;
      } catch {
        throw new Error("Fișierul nu este un date.json valid din workspace-ul local.");
      }
      if (!Array.isArray(data.documents)) {
        throw new Error("Fișierul nu conține documente — alege date.json exportat din workspace-ul local.");
      }
      const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
      const db = ctx.db<typeof schema>();
      let documentsUpdated = 0;
      let documentsAdded = 0;
      for (const doc of data.documents.slice(0, 200)) {
        const elementsJson = str(doc.elementsJson, 900000);
        let parsed: unknown;
        try { parsed = JSON.parse(elementsJson) as unknown; } catch { continue; }
        if (!Array.isArray(parsed) || parsed.length > 4000) continue;
        const values = {
          title: str(doc.title, 220) || "Document importat din workspace",
          author: str(doc.author, 160),
          mode: str(doc.mode, 80),
          language: str(doc.language, 12) || "el",
          status: str(doc.status, 24) || "draft",
          elementsJson,
          pageSetupJson: str(doc.pageSetupJson, 4000) || "{}",
          sourceLabel: str(doc.sourceLabel, 900),
          updatedAt: new Date(),
        };
        const id = typeof doc.id === "number" && Number.isInteger(doc.id) && doc.id > 0 ? doc.id : null;
        const existing = id
          ? await db.select({ id: schema.documents.id }).from(schema.documents)
              .where(eq(schema.documents.id, id)).limit(1)
          : [];
        if (id && existing.length > 0) {
          await db.update(schema.documents).set(values).where(eq(schema.documents.id, id));
          documentsUpdated += 1;
        } else {
          await db.insert(schema.documents).values(values);
          documentsAdded += 1;
        }
      }
      let glossaryAdded = 0;
      if (Array.isArray(data.glossary)) {
        const current = await db.select().from(schema.glossary);
        const known = new Set(current.map((r) => `${r.greek} ${r.romanian}`));
        for (const entry of data.glossary.slice(0, 2000)) {
          const greek = str(entry.greek, 220).trim();
          const romanian = str(entry.romanian, 320).trim();
          if (!greek || !romanian || known.has(`${greek} ${romanian}`)) continue;
          await db.insert(schema.glossary).values({
            greek, romanian,
            category: str(entry.category, 90),
            source: str(entry.source, 220) || "workspace local",
            notes: str(entry.notes, 500),
          });
          known.add(`${greek} ${romanian}`);
          glossaryAdded += 1;
        }
      }
      let phrasesAdded = 0;
      if (Array.isArray(data.phrases)) {
        const current = await db.select().from(schema.phrases);
        const known = new Set(current.map((r) => `${r.greek} ${r.romanian}`));
        for (const entry of data.phrases.slice(0, 2000)) {
          const greek = str(entry.greek, 900).trim();
          const romanian = str(entry.romanian, 900).trim();
          if (!greek || !romanian || known.has(`${greek} ${romanian}`)) continue;
          await db.insert(schema.phrases).values({
            greek, romanian, source: str(entry.source, 300) || "workspace local",
          });
          known.add(`${greek} ${romanian}`);
          phrasesAdded += 1;
        }
      }
      let corpusAdded = 0;
      if (Array.isArray(data.corpus)) {
        const current = await db.select().from(schema.corpusSources);
        const known = new Set(current.map((r) => `${r.title} ${r.filename}`));
        for (const entry of data.corpus.slice(0, 500)) {
          const title = str(entry.title, 220).trim();
          const filename = str(entry.filename, 300);
          if (!title || known.has(`${title} ${filename}`)) continue;
          await db.insert(schema.corpusSources).values({
            title,
            composer: str(entry.composer, 160),
            mode: str(entry.mode, 80),
            pages: typeof entry.pages === "number" ? Math.max(0, Math.floor(entry.pages)) : 0,
            language: str(entry.language, 40),
            filename,
            note: str(entry.note, 500),
          });
          known.add(`${title} ${filename}`);
          corpusAdded += 1;
        }
      }
      ctx.invalidateQueries();
      return { documentsUpdated, documentsAdded, glossaryAdded, phrasesAdded, corpusAdded };
    },
  }),

  installTheoryCorpus: defineAction({
    description: "Instalează corpusul normativ Theoreticon Mega (1.664 de reguli + 794 de termeni, cu pagina sursă) în baza de date, ca bază de verificare a aplicației.",
    request: z.object({}),
    response: z.object({ rules: z.number(), terms: z.number(), installed: z.boolean() }),
    async handler(ctx) {
      return installTheoryCorpus(ctx);
    },
  }),

  theoryStats: defineAction({
    description: "Statistici ale corpusului normativ Theoreticon Mega: reguli, termeni, categorii, tipuri de verificare, încredere, conflicte cu Neanes.",
    request: z.object({}),
    response: z.object({
      installed: z.boolean(), rules: z.number(), terms: z.number(),
      expectedRules: z.number(), expectedTerms: z.number(), conflicts: z.number(),
      byCategory: z.array(z.object({ name: z.string(), count: z.number() })),
      byTip: z.array(z.object({ name: z.string(), count: z.number() })),
      byActiune: z.array(z.object({ name: z.string(), count: z.number() })),
      byIncredere: z.array(z.object({ name: z.string(), count: z.number() })),
      sourceLabel: z.string(),
    }),
    async handler(ctx) {
      return theoryStats(ctx);
    },
  }),

  searchTheory: defineAction({
    description: "Caută în corpusul normativ Theoreticon Mega după cuvinte-cheie, categorie, tip de verificare și acțiune în editor; întoarce reguli și termeni de glosar teoretic cu pagina sursă.",
    request: z.object({
      query: z.string().max(200),
      categorie: z.string().max(60),
      tipVerificare: z.string().max(30),
      actiuneEditor: z.string().max(30),
      limit: z.number().int().min(1).max(80),
      offset: z.number().int().min(0).max(10000),
    }),
    response: z.object({
      total: z.number(),
      rules: z.array(z.object({
        id: z.string(), capitol: z.string(), sectiune: z.string(), categorie: z.string(),
        titlu: z.string(), regula: z.string(), termeni: z.array(z.string()),
        semne: z.array(z.string()), tipVerificare: z.string(), actiuneEditor: z.string(),
        constrangereOcr: z.string(), relevantaDiortosire: z.string(), exceptii: z.string(),
        paginaPdf: z.string(), paginaTiparita: z.string(), paragraf: z.string(),
        incredere: z.string(), conflicteNeanes: z.string(),
      })),
      terms: z.array(z.object({
        id: z.number(), termenGrec: z.string(), transliterare: z.string(),
        echivalentRoman: z.string(), definitie: z.string(), paginiPdf: z.string(),
        paginiTiparite: z.string(), aparitii: z.number(),
      })),
    }),
    async handler(ctx, args) {
      return searchTheory(ctx, args);
    },
  }),

  getTheoryRule: defineAction({
    description: "Deschide o regulă din corpusul normativ după id (ex. TM-II-B-120-2), cu citarea completă a paginii sursă.",
    request: z.object({ id: z.string().trim().min(1).max(40) }),
    response: z.object({
      rule: z.object({
        id: z.string(), capitol: z.string(), sectiune: z.string(), categorie: z.string(),
        titlu: z.string(), regula: z.string(), termeni: z.array(z.string()),
        semne: z.array(z.string()), tipVerificare: z.string(), actiuneEditor: z.string(),
        constrangereOcr: z.string(), relevantaDiortosire: z.string(), exceptii: z.string(),
        paginaPdf: z.string(), paginaTiparita: z.string(), paragraf: z.string(),
        incredere: z.string(), conflicteNeanes: z.string(), citation: z.string(),
      }).nullable(),
    }),
    async handler(ctx, args) {
      const rule = await theoryRuleById(ctx, args.id);
      return { rule: rule ? { ...rule, citation: ruleCitation(rule) } : null };
    },
  }),

  exportDataset: defineAction({
    description: "Exportă datasetul de învățare (corecții, fraze, glosar) ca JSONL pentru dezvoltarea modelului.",
    request: z.object({}),
    response: z.object({ jsonl: z.string(), lines: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const corrections = await db.select().from(schema.corrections).orderBy(asc(schema.corrections.id));
      const phrases = await db.select().from(schema.phrases).orderBy(asc(schema.phrases.id));
      const glossary = await db.select().from(schema.glossary).orderBy(asc(schema.glossary.id));
      const theoryRuleRows = await db.select().from(schema.theoryRules).orderBy(asc(schema.theoryRules.id));
      const theoryTermRows = await db.select().from(schema.theoryTerms).orderBy(asc(schema.theoryTerms.id));
      const rows: string[] = [];
      for (const c of corrections) {
        rows.push(JSON.stringify({ type: "correction", kind: c.kind, before: c.beforeText, after: c.afterText, context: c.context, at: c.createdAt.toISOString() }));
      }
      for (const p of phrases) {
        rows.push(JSON.stringify({ type: "phrase_pair", greek: p.greek, romanian: p.romanian, source: p.source }));
      }
      for (const g of glossary) {
        rows.push(JSON.stringify({ type: "glossary", greek: g.greek, romanian: g.romanian, category: g.category, source: g.source }));
      }
      for (const r of theoryRuleRows) {
        rows.push(JSON.stringify({
          type: "theory_rule", id: r.id, capitol: r.capitol, sectiune: r.sectiune,
          categorie: r.categorie, titlu: r.titlu, regula: r.regula,
          tip_verificare: r.tipVerificare, actiune_editor: r.actiuneEditor,
          constrangere_ocr_model: r.constrangereOcr,
          relevanta_diortosire: r.relevantaDiortosire, exceptii: r.exceptii,
          pagina_pdf: r.paginaPdf, pagina_tiparita: r.paginaTiparita,
          paragraf: r.paragraf, incredere: r.incredere,
          conflicte_neanes: r.conflicteNeanes,
          source: "Theoreticon Mega — Hrisant din Madytos, Trieste 1832",
        }));
      }
      for (const t of theoryTermRows) {
        rows.push(JSON.stringify({
          type: "theory_term", termen_grec: t.termenGrec,
          transliterare: t.transliterare, echivalent_roman: t.echivalentRoman,
          definitie: t.definitie, pagini_pdf: t.paginiPdf,
          pagini_tiparite: t.paginiTiparite, aparitii: t.aparitii,
          source: "Theoreticon Mega — Hrisant din Madytos, Trieste 1832",
        }));
      }
      return { jsonl: rows.join("\n"), lines: rows.length };
    },
  }),
} satisfies ActionsModule;

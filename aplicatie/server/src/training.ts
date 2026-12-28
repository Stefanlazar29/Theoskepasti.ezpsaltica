// Subagenții de analiză și antrenare ai Kratimei — lucrează în spate
// (fila Dezvoltator), nu în față. Fiecare are domeniul lui și învață
// constant din: cărțile de teorie încărcate, documentele cu cântări
// liturgice, încărcările din aplicație și corecțiile confirmate de
// Stefan. Teoria și stilul neumelor din materiale avizate academic
// intră AUTOMAT în corpusul normativ de lucru și în lecțiile
// agenților, fără confirmare manuală — cu sursa și pagina păstrate,
// iar contradicțiile între surse se semnalează, nu se ascund.
// Confirmarea lui Stefan rămâne pentru corecțiile concrete pe
// partitura lui.
//
// Analiza constantă e pe declanșatori, nu re-citire oarbă periodică:
// fiecare document încărcat primește un articol viu (fișă cu
// structură, ehuri/martirii, reguli cu pagină, stil, contradicții,
// lecții), actualizat la încărcare nouă, corecție confirmată sau
// lecție nouă care îl atinge, cu versiuni și jurnal „ce s-a
// schimbat”.
//
// Ciclul programat la 30 de minute e simultan, automat și curent:
// pistele Sintaxă, Cadențe, Martirii, Text, Formatare, Teorie,
// Neanes și Citire și copie pornesc împreună, fără aprobare la
// fiecare ciclu. Scopul datelor e capacitatea de a citi partitura
// (imagine/PDF → structură) și de a genera copia editabilă randată
// funcțional; eficiența scrierii rămâne întâi, iar scrierea după
// imagini începe serios după antrenament. Fiecare
// pistă își pregătește candidatul din datele noi (lotul liturgic pe
// domeniu, toate cărțile cu fișier din coadă, documentele/corecțiile
// curente), îl măsoară pe setul-test sau pe evaluarea obiectivă și
// aplică doar componentele al căror scor nu scade. O componentă
// ținută nu blochează celelalte piste. Scrierile în baza de date se
// comit controlat, pe rând, ca să nu se calce între ele; antrenarea
// și evaluarea candidatelor sunt cele simultane.
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z, type Ctx } from "@hatch/space-sdk";
import * as schema from "./schema";
import { normalizeSearch, theoryContext } from "./theory";
import trainingData from "./training-data.json";
import liturgyData from "./liturgy-data.json";
import familyImportData from "./family-import-data.json";
import familySvgData1 from "./family-svg-data-1.json";
import familySvgData2 from "./family-svg-data-2.json";
import familySvgData3 from "./family-svg-data-3.json";
import familySvgData4 from "./family-svg-data-4.json";
import readingDatasetData from "./reading-dataset-data.json";
import positioningData from "./positioning-data.json";
import { pdfContracts } from "@space/privileged";
import { ensureCodeCurriculum } from "./codeCurriculum";

export const AGENT_ROSTER = [
  // Scriere / eficiență — servesc direct paleta și sugestiile discrete.
  { id: "sintaxa", family: "Scriere și eficiență", name: "Sintaxă neumatică", task: "succesiuni de neume și legătura silabă–neumă; sugerează discret la scriere" },
  { id: "formule-cadenta", family: "Scriere și eficiență", name: "Formule de cadență", task: "formulele de încheiere a frazelor, pe glasuri" },
  { id: "text", family: "Scriere și eficiență", name: "Silabe și melisme", task: "alinierea silabă–neumă, melisme, cratime" },
  { id: "ortografie-greaca", family: "Scriere și eficiență", name: "Ortografie greacă", task: "silabele grecești sub neume, accente și spirite" },
  { id: "ortografie-romana", family: "Scriere și eficiență", name: "Ortografie română", task: "diortosirea românească, diacritice și stilul edițiilor" },
  { id: "paleta-contextuala", family: "Scriere și eficiență", name: "Paletă contextuală", task: "ce semn urmează: temporale/auxiliare aplicabile neumei selectate" },
  { id: "structura", family: "Scriere și eficiență", name: "Structură/fraze", task: "nodurile de analiză: sunete, pauze, fraze și cadențe" },
  // Semne / așezare.
  { id: "asezare", family: "Semne și așezare", name: "Așezare semne temporale", task: "partea semnelor temporale și combinațiile permise/interzise" },
  { id: "gorgon-klasma", family: "Semne și așezare", name: "Gorgon/klasma", task: "regula lui Stefan: gorgon sus, sub oligon doar fără sprijin dedesubt" },
  { id: "semne-compuse", family: "Semne și așezare", name: "Semne compuse", task: "oligon/petasti compuse, kentima/kentemata, ipsili" },
  { id: "spatiere-justify", family: "Semne și așezare", name: "Spațiere 2mm/justify", task: "2 mm între neume, rânduri justify, paginație curată" },
  { id: "martirii-initiale", family: "Semne și așezare", name: "Martirii inițiale", task: "ihosul și rădăcina genului la începutul cântării" },
  { id: "martirii", family: "Semne și așezare", name: "Martirii mediane/finale", task: "martiriile față de sunetul calculat și cadența finală" },
  { id: "fthore-hroai", family: "Semne și așezare", name: "Fthore și hroai", task: "fthore diatonice/cromatice/enarmonice, zigos/kliton/spathi" },
  { id: "diesis-yfesis", family: "Semne și așezare", name: "Diesis/yfesis", task: "alterațiile pe trepte, mărimi 2/4/6/8" },
  // Formatare și randare — scot partitura funcțional randată, la
  // cerere în chat, cu scor de calitate măsurat pe documentele lui.
  { id: "paginatie-neanes", family: "Formatare și randare", name: "Paginație Neanes", task: "pagină, margini, rânduri, capete de rând/pagină, justify, fără neume împrăștiate" },
  { id: "asezare-neume", family: "Formatare și randare", name: "Așezare neume", task: "semne compuse parte cu parte, temporale/auxiliare la locul lor (regula lui Stefan), 2 mm, fără suprapuneri/strivire" },
  { id: "text-silabe-formatare", family: "Formatare și randare", name: "Text/silabe (formatare)", task: "silabe sub neume aliniate, melisme, cratime, inițiale decorative, titluri" },
  { id: "randare-finala", family: "Formatare și randare", name: "Randare finală", task: "verificare vizuală automată înainte de afișare/export PDF/.byzx: suprapuneri, goluri, rânduri rupte, text tăiat, scor de calitate" },
  // Glas / teorie.
  { id: "glasuri-diatonice", family: "Glas și teorie", name: "Glasuri diatonice", task: "glasurile 1, 3, 4, plagal 1 și 4, variantele lor" },
  { id: "glasuri-cromatice", family: "Glas și teorie", name: "Glasuri cromatice", task: "glasul 2, plagal 2, nenano și mixturile cromatice" },
  { id: "scari-morii", family: "Glas și teorie", name: "Scări și morii", task: "intervalele scărilor, tetracorduri, sisteme" },
  { id: "ison-dominanti", family: "Glas și teorie", name: "Ison și dominanți", task: "isonul glasului, sunetele dominante, indicatorii de ison" },
  { id: "ritm-timpi", family: "Glas și teorie", name: "Ritm și timpi", task: "durate, apli/dipli, leime, agogi, argon" },
  { id: "genuri-cantare", family: "Glas și teorie", name: "Genuri de cântare", task: "irmologic, stihiraric, papadic și tempo-ul lor" },
  { id: "cadente", family: "Glas și teorie", name: "Cadențe/glas", task: "cadențele incomplete/complete/finale ale glasurilor" },
  // Corpus / antrenare.
  { id: "corpus", family: "Corpus și antrenare", name: "Corpus/diortosire", task: "așezarea față de corpus, diortosirea și memoria de fraze" },
  { id: "glosar", family: "Corpus și antrenare", name: "Glosar greacă–română", task: "termenii și frazele de diortosire, cu sursa" },
  { id: "citire-carti", family: "Corpus și antrenare", name: "Citirea cărților scanate", task: "Konstantinou, Ionașcu și cărțile încărcate, pe loturi de pagini" },
  { id: "contradictii", family: "Corpus și antrenare", name: "Contradicții între cărți", task: "semnalarea contradicțiilor, fără ascundere" },
  { id: "evaluare", family: "Corpus și antrenare", name: "Evaluare obiectivă", task: "setul-test, scorurile subagenților, blocarea la scădere" },
  { id: "articole-vii", family: "Corpus și antrenare", name: "Articole vii", task: "fișele documentelor, versiuni și jurnalul schimbărilor" },
] as const;

export type AgentId = (typeof AGENT_ROSTER)[number]["id"];

// Cele opt piste care pornesc împreună la fiecare ciclu. Un
// subagent poate participa la mai multe piste; pista principală îi
// dă progresul și starea afișate în Dezvoltator.
export const TRAINING_TRACKS = [
  { id: "sintaxa", label: "Sintaxă", agents: ["sintaxa", "paleta-contextuala", "structura"] },
  { id: "cadente", label: "Cadențe", agents: ["formule-cadenta", "cadente", "genuri-cantare", "structura"] },
  { id: "martirii", label: "Martirii", agents: ["martirii", "martirii-initiale", "fthore-hroai", "diesis-yfesis", "ison-dominanti"] },
  { id: "text", label: "Text", agents: ["text", "text-silabe-formatare", "ortografie-greaca", "ortografie-romana", "glosar", "corpus"] },
  { id: "formatare", label: "Formatare", agents: ["asezare", "gorgon-klasma", "spatiere-justify", "paginatie-neanes", "asezare-neume", "text-silabe-formatare", "randare-finala", "semne-compuse"] },
  { id: "teorie", label: "Teorie", agents: ["glasuri-diatonice", "glasuri-cromatice", "scari-morii", "ritm-timpi", "citire-carti", "contradictii", "evaluare", "articole-vii", "corpus", "glosar"] },
  { id: "neanes", label: "Neanes", agents: ["sintaxa", "paleta-contextuala", "structura", "semne-compuse", "asezare", "gorgon-klasma", "martirii", "text", "corpus"] },
  { id: "citire-copie", label: "Citire și copie", agents: ["evaluare", "corpus", "sintaxa", "martirii", "text", "paginatie-neanes", "asezare-neume", "randare-finala"] },
] as const;

export type TrainingTrackId = (typeof TRAINING_TRACKS)[number]["id"];

const AGENT_TRACK: Record<AgentId, TrainingTrackId> = {
  "sintaxa": "sintaxa",
  "formule-cadenta": "cadente",
  "text": "text",
  "ortografie-greaca": "text",
  "ortografie-romana": "text",
  "paleta-contextuala": "neanes",
  "structura": "sintaxa",
  "asezare": "formatare",
  "gorgon-klasma": "formatare",
  "semne-compuse": "neanes",
  "spatiere-justify": "formatare",
  "martirii-initiale": "martirii",
  "martirii": "martirii",
  "fthore-hroai": "martirii",
  "diesis-yfesis": "martirii",
  "paginatie-neanes": "formatare",
  "asezare-neume": "formatare",
  "text-silabe-formatare": "formatare",
  "randare-finala": "formatare",
  "glasuri-diatonice": "teorie",
  "glasuri-cromatice": "teorie",
  "scari-morii": "teorie",
  "ison-dominanti": "martirii",
  "ritm-timpi": "teorie",
  "genuri-cantare": "cadente",
  "cadente": "cadente",
  "corpus": "neanes",
  "glosar": "text",
  "citire-carti": "teorie",
  "contradictii": "teorie",
  "evaluare": "citire-copie",
  "articole-vii": "teorie",
};

type CandidateLesson = {
  sourceId: number | null;
  agent: string;
  kind: string;
  title: string;
  body: string;
  sourcePage: string;
  citation: string;
  status: string;
  contradictionWith: string;
  searchText: string;
};

type CandidateMemory = {
  agent: string;
  kind: string;
  title: string;
  body: string;
  source: string;
};

type SourceAdvance = {
  sourceId: number;
  title: string;
  startPage: number;
  endPage: number;
  pagesRead: number;
};

type TrackStatus = "aplicat" | "partial" | "tinut" | "eroare" | "la_zi" | "asteptare";

type TrackCandidate = {
  id: TrainingTrackId;
  label: string;
  agents: string[];
  status: TrackStatus;
  summary: string;
  progressPercent: number;
  scoreBefore: number | null;
  scoreAfter: number | null;
  scoreKind: string;
  held: boolean;
  lessons: CandidateLesson[];
  memories: CandidateMemory[];
  sourceAdvances: SourceAdvance[];
  failedSources: Array<{ sourceId: number; title: string; error: string }>;
  pagesRead: number;
  examples: number;
  lessonsAdded: number;
  memoriesAdded: number;
};

function emptyTrackCandidate(
  id: TrainingTrackId,
): TrackCandidate {
  const track = TRAINING_TRACKS.find((t) => t.id === id);
  return {
    id,
    label: track?.label ?? id,
    agents: [...(track?.agents ?? [])],
    status: "la_zi",
    summary: "",
    progressPercent: 0,
    scoreBefore: null,
    scoreAfter: null,
    scoreKind: "",
    held: false,
    lessons: [],
    memories: [],
    sourceAdvances: [],
    failedSources: [],
    pagesRead: 0,
    examples: 0,
    lessonsAdded: 0,
    memoriesAdded: 0,
  };
}

type SeedSource = {
  slug: string; kind: string; title: string; author: string;
  language: string; filename: string; pages: number; note: string;
};
type SeedLesson = {
  sourceSlug: string; agent: string; kind: string; title: string;
  body: string; page: string;
};
const SEED_SOURCES = trainingData.sources as SeedSource[];
const SEED_LESSONS = trainingData.lessons as SeedLesson[];

// Pachetul celor patru familii antrenate simultan (Theoreticon,
// Konstantinou, Ionașcu, cântări liturgice cu vocabular Neanes),
// generat reproductibil de scripts/generate-family-import.py din
// manifestele din ~/workspace/psaltic-corpus/. Ciclul automat îl
// importă fără aprobare, idempotent pe versiune; SVG-urile mari sunt
// împărțite în patru fișiere și ajung în blob-uri, nu în corpul lecției.
type FamilyPackage = {
  id: string; label: string; source: string; summary: string;
  progressLabel: string; progressPercent: number;
  articlesTotal: number; articlesCore: number; svgTotal: number;
  rulesTotal: number; contradictionsTotal: number;
  scoreLabel: string; scoreBefore: number | null; scoreAfter: number | null;
  sourceSlug?: string; pagesProcessed?: number; pagesTotal?: number;
};
type FamilyArticle = {
  id: string; family: string; file: string; title: string; body: string;
  page: string; agent: string; index: boolean; words: number;
};
type FamilyRule = {
  id: string; family: string; agent: string; kind: string;
  category: string; title: string; body: string; page: string;
  pdfPage: string; confidence: string; note: string; citation: string;
};
type FamilyContradiction = {
  id: string; family: string; title: string; body: string;
  citation: string; contradictionWith: string;
};
type FamilySvgMeta = {
  id: string; family: string; file: string; title: string; page: string;
  explanation: string; agent: string; method: string; inventoryId: string;
  originalBytes: number; optimizedBytes: number; originalHash: string;
};
type FamilyVocabularyEntry = {
  font: string; code: string; key: string; frequency: number;
  nameRo: string; nameGreek: string; category: string; confidence: string;
  tokenConfidence: number; neanesType: string; neanesBase: string;
  simpleSigns: string[]; modifiers: Record<string, unknown>;
  attachment: string; interval: number | null; alternatives: unknown[];
  method: string;
};
type FamilyImportData = {
  version: string; generated: string; families: FamilyPackage[];
  articles: FamilyArticle[]; rules: FamilyRule[];
  contradictions: FamilyContradiction[];
  vocabulary: FamilyVocabularyEntry[];
  liturgyNeanes: {
    stats: Record<string, unknown>;
    domains: Record<string, {
      train: number; testExcluded: number;
      patterns: Array<{
        pattern: string; count: number; weighted: number; page: number;
      }>;
    }>;
    manifest: string;
  };
  svgMetadata: FamilySvgMeta[];
};
const FAMILY_DATA = familyImportData as unknown as FamilyImportData;
const FAMILY_SVG_BODIES = new Map<string, string>(
  [familySvgData1, familySvgData2, familySvgData3, familySvgData4]
    .flatMap((part) => (part as { items: Array<{ id: string; svg: string }> }).items)
    .map((item) => [item.id, item.svg]),
);
const FAMILY_AGENTS: Record<string, string[]> = {
  theoreticon: ["scari-morii", "glasuri-diatonice", "glasuri-cromatice",
    "martirii", "martirii-initiale", "fthore-hroai", "ritm-timpi",
    "ison-dominanti", "semne-compuse", "structura", "corpus", "articole-vii"],
  konstantinou: ["glasuri-diatonice", "glasuri-cromatice", "scari-morii",
    "martirii", "martirii-initiale", "fthore-hroai", "ritm-timpi",
    "sintaxa", "asezare", "asezare-neume", "citire-carti", "contradictii"],
  ionascu: ["scari-morii", "glasuri-diatonice", "glasuri-cromatice",
    "ritm-timpi", "sintaxa", "semne-compuse", "structura",
    "ison-dominanti", "corpus", "contradictii"],
  "cantari-liturgice": ["sintaxa", "paleta-contextuala", "formule-cadenta",
    "cadente", "martirii", "martirii-initiale", "text", "semne-compuse",
    "corpus", "evaluare"],
};


// Setul imagine→structură pentru citire/generare copie, agregat de
// scripts/generate-reading-dataset.py din manifestul local
// ~/workspace/kratima-antrenare/citire-generare/perechi.jsonl.
// Imaginile (~520 MB) rămân local; aici intră inventarul, splitul
// antrenare/test, încrederea ca pondere și metricile structurii de
// test. Conținutul de test nu intră în memorii de antrenare.
type ReadingDatasetData = {
  version: string; manifest: string; report: string;
  imagesLocalMb: number; pairsTotal: number; pairsUsable: number;
  pairsExcluded: number; excludedReason: string;
  originals: number; augmented: number;
  trainPairs: number; testPairs: number;
  bySource: Record<string, {
    pairs: number; originals: number; augmented: number;
    train: number; test: number; confidenceMean: number;
  }>;
  works: Array<{
    id: string; title: string; pages: number; notes: number;
    split: string; pairs: number;
  }>;
  augmentations: Record<string, number>;
  train: ReadingDatasetSplit; test: ReadingDatasetSplit;
  limits: string[];
};
type ReadingDatasetSplit = {
  neanes: {
    pages: number; notes: number; martyriae: number; syllables: number;
    renderOk: number; renderTotal: number;
  };
  liturgy: {
    pages: number; rows: number; columns: number; baseColumns: number;
    syllableColumns: number; martyriaColumns: number;
    martyriaNoteColumns: number; elements: number;
    confidenceWeighted: number; confidenceMean: number | null;
  };
  structureScore: {
    neumePercent: number | null; neumeOk: number; neumeTotal: number;
    martyriaPercent: number | null; martyriaOk: number;
    martyriaTotal: number; syllablePercent: number | null;
    syllableOk: number; syllableTotal: number;
    overallPercent: number | null; renderPercent: number | null;
    renderOk: number; renderTotal: number;
  };
};
const READING_DATASET = readingDatasetData as unknown as ReadingDatasetData;
const READING_DATASET_AGENTS = [
  "evaluare", "corpus", "sintaxa", "martirii", "text",
  "paginatie-neanes", "asezare-neume", "randare-finala",
];

function hashText(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) {
    h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

function slugify(text: string): string {
  return normalizeSearch(text)
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)
    || "incarcare";
}

// Ciclurile nu se suprapun între ele (programare + încărcare nouă +
// cerere manuală din agent): al doilea așteaptă și apoi pornește pe
// datele rămase curente. În interiorul unui ciclu, pistele lucrează
// simultan.
let trainingQueue: Promise<unknown> = Promise.resolve();
function withTrainingLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = trainingQueue.then(fn, fn);
  trainingQueue = run.then(() => undefined, () => undefined);
  return run;
}

// Commitul unui candidat deja evaluat. Lecțiile și memoriile sunt
// deduplicate prin conținut, ca reluarea aceluiași ciclu să nu
// dubleze nimic. Componentele ținute la evaluare nu ajung aici.
async function commitTrackCandidate(
  ctx: Ctx, candidate: TrackCandidate,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const now = new Date();

  if (candidate.lessons.length > 0) {
    const existing = await db.select({
      sourceId: schema.trainingLessons.sourceId,
      agent: schema.trainingLessons.agent,
      title: schema.trainingLessons.title,
      sourcePage: schema.trainingLessons.sourcePage,
      body: schema.trainingLessons.body,
    }).from(schema.trainingLessons);
    const known = new Set(existing.map((row) =>
      `${row.sourceId ?? ""}|${row.agent}|${row.title}|${row.sourcePage}|${hashText(row.body)}`));
    const fresh: CandidateLesson[] = [];
    for (const lesson of candidate.lessons) {
      const normalized: CandidateLesson = {
        ...lesson,
        title: lesson.title.slice(0, 220),
        body: lesson.body.slice(0, 1600),
        sourcePage: lesson.sourcePage.slice(0, 40),
        citation: lesson.citation.slice(0, 320),
        contradictionWith: lesson.contradictionWith.slice(0, 600),
      };
      const key = `${normalized.sourceId ?? ""}|${normalized.agent}|${normalized.title}|${normalized.sourcePage}|${hashText(normalized.body)}`;
      if (known.has(key)) continue;
      known.add(key);
      fresh.push(normalized);
    }
    for (let i = 0; i < fresh.length; i += 80) {
      const chunk = fresh.slice(i, i + 80);
      const inserted = await db.insert(schema.trainingLessons).values(
        chunk.map((lesson) => ({ ...lesson, createdAt: now })),
      ).returning({ id: schema.trainingLessons.id });
      candidate.lessonsAdded += inserted.length;
    }
  }

  if (candidate.memories.length > 0) {
    const existing = await db.select({ hash: schema.agentMemory.hash })
      .from(schema.agentMemory);
    const known = new Set(existing.map((row) => row.hash));
    const fresh: Array<{
      agent: string; kind: string; title: string; body: string;
      source: string; hash: string; createdAt: Date; updatedAt: Date;
    }> = [];
    for (const memory of candidate.memories) {
      const title = memory.title.slice(0, 240);
      const body = memory.body.slice(0, 1600);
      const hash = hashText(`${memory.agent}|${memory.kind}|${title}|${body}`);
      if (known.has(hash)) continue;
      known.add(hash);
      fresh.push({
        agent: memory.agent, kind: memory.kind, title, body,
        source: memory.source.slice(0, 240), hash,
        createdAt: now, updatedAt: now,
      });
    }
    for (let i = 0; i < fresh.length; i += 80) {
      const chunk = fresh.slice(i, i + 80);
      await db.insert(schema.agentMemory).values(chunk);
      candidate.memoriesAdded += chunk.length;
    }
  }

  for (const advance of candidate.sourceAdvances) {
    const [source] = await db.select().from(schema.trainingSources)
      .where(eq(schema.trainingSources.id, advance.sourceId)).limit(1);
    if (!source) continue;
    const processed = Math.max(source.pagesProcessed, advance.endPage);
    await db.update(schema.trainingSources).set({
      pagesProcessed: processed,
      status: processed >= source.pages ? "citit" : "in_citire",
      updatedAt: now,
    }).where(eq(schema.trainingSources.id, source.id));
    await db.update(schema.uploadJobs).set({
      pagesProcessed: processed,
      status: processed >= source.pages ? "gata" : "in_citire",
      updatedAt: now,
    }).where(eq(schema.uploadJobs.sourceId, source.id));
  }

  for (const failed of candidate.failedSources) {
    await db.update(schema.trainingSources).set({
      status: "eroare_citire", updatedAt: now,
    }).where(eq(schema.trainingSources.id, failed.sourceId));
  }
}

// ---- Importul automat al celor patru familii ----------------------
// Theoreticon, Konstantinou, Ionașcu și cântările liturgice cu
// vocabular Neanes au fost antrenate simultan în afara aplicației;
// pachetul lor verificat intră aici la următorul ciclu, fără acordul
// lui Stefan la fiecare ciclu. Pregătirea familiilor e simultană,
// commitul e controlat pe rând (SQLite + blob-uri), idempotent pe
// versiune. Teoria avizată intră automat cu sursa/pagina;
// contradicțiile se semnalează. Vocabularul Neanes intră paralel
// pentru citire/copie: pe setul-test al antologiei scorul lui e
// ușor sub modelul vechi, deci nu-l înlocuiește până la măsurarea
// pe corpusul lui Stefan.
type FamilyCandidate = {
  family: FamilyPackage;
  alreadyImported: boolean;
  lessons: CandidateLesson[];
  memories: CandidateMemory[];
  articles: FamilyArticle[];
  svgs: FamilySvgMeta[];
  examples: number;
  summary: string;
  lessonsAdded: number;
  memoriesAdded: number;
  articlesAdded: number;
  svgAdded: number;
};

function familyLesson(
  sourceId: number | null, family: string, agent: string, kind: string,
  title: string, body: string, sourcePage: string, citation: string,
  status = "automat", contradictionWith = "",
): CandidateLesson {
  return {
    sourceId, agent, kind, title: title.slice(0, 220), body,
    sourcePage: sourcePage.slice(0, 40), citation: citation.slice(0, 320),
    status, contradictionWith: contradictionWith.slice(0, 600),
    searchText: normalizeSearch(`familie:${family} ${title} ${body.slice(0, 2400)}`),
  };
}

function groupedMemories(
  agent: string, kind: string, titlePrefix: string,
  lines: string[], source: string, chunkSize = 12,
): CandidateMemory[] {
  const memories: CandidateMemory[] = [];
  for (let i = 0; i < lines.length; i += chunkSize) {
    const chunk = lines.slice(i, i + chunkSize);
    memories.push({
      agent, kind,
      title: `${titlePrefix} (${i + 1}–${i + chunk.length}/${lines.length})`,
      body: chunk.join("\n").slice(0, 4000),
      source,
    });
  }
  return memories;
}

async function prepareFamilyCandidate(
  ctx: Ctx, family: FamilyPackage,
  sourceIdBySlug: Map<string, number>,
  importedVersions: Map<string, string>,
): Promise<FamilyCandidate> {
  const candidate: FamilyCandidate = {
    family,
    alreadyImported: importedVersions.get(family.id) === FAMILY_DATA.version,
    lessons: [], memories: [], articles: [], svgs: [], examples: 0,
    summary: "", lessonsAdded: 0, memoriesAdded: 0,
    articlesAdded: 0, svgAdded: 0,
  };
  if (candidate.alreadyImported) {
    candidate.summary = `${family.label}: pachetul ${FAMILY_DATA.version} e deja importat; ${family.summary}`;
    return candidate;
  }
  const sourceId = family.sourceSlug
    ? sourceIdBySlug.get(family.sourceSlug) ?? null : null;
  const citation = family.source;
  candidate.articles = FAMILY_DATA.articles.filter(
    (article) => article.family === family.id);
  candidate.svgs = FAMILY_DATA.svgMetadata.filter(
    (svg) => svg.family === family.id);
  const rules = FAMILY_DATA.rules.filter((rule) => rule.family === family.id);
  const contradictions = FAMILY_DATA.contradictions.filter(
    (item) => item.family === family.id);

  for (const article of candidate.articles) {
    candidate.lessons.push(familyLesson(
      sourceId, family.id, article.agent, "articol_familie",
      `Articol ${article.id} · ${article.title}`,
      article.body.slice(0, 6000), article.page, citation));
  }
  for (const rule of rules) {
    candidate.lessons.push(familyLesson(
      sourceId, family.id, rule.agent, "regula_familie",
      rule.title,
      `${rule.body}${rule.note ? `\nNotă: ${rule.note}` : ""}`
        + `\nÎncredere citire: ${rule.confidence || "nespecificată"}; `
        + `pagina tipărită ${rule.page || "—"}, PDF ${rule.pdfPage || "—"}.`,
      rule.page, rule.citation));
  }
  for (const item of contradictions) {
    candidate.lessons.push(familyLesson(
      sourceId, family.id, "contradictii", "contradictie_familie",
      `${family.label} · ${item.title}`, item.body, "",
      item.citation, "contradictie", item.contradictionWith));
  }
  for (const svg of candidate.svgs) {
    candidate.lessons.push(familyLesson(
      sourceId, family.id, svg.agent, "ilustratie_svg",
      `SVG ${svg.id}`,
      JSON.stringify({
        ...svg, family: family.id, sourceLabel: family.label,
        blobKey: `family-svg/${svg.id.replace(":", "/")}.svg`,
        paragraph: svg.page, svg: "",
      }),
      svg.page, citation));
  }

  const byAgent = <T,>(items: T[], agentOf: (item: T) => string) => {
    const map = new Map<string, T[]>();
    for (const item of items) {
      const agent = agentOf(item);
      map.set(agent, [...(map.get(agent) ?? []), item]);
    }
    return map;
  };
  for (const [agent, articles] of byAgent(candidate.articles, (a) => a.agent)) {
    candidate.memories.push(...groupedMemories(
      agent, "articol_familie", `${family.label}: articole pentru ${agent}`,
      articles.map((a) => `- ${a.title}${a.page ? ` (${a.page})` : ""}`),
      citation));
  }
  for (const [agent, agentRules] of byAgent(rules, (r) => r.agent)) {
    candidate.memories.push(...groupedMemories(
      agent, "regula_familie", `${family.label}: reguli pentru ${agent}`,
      agentRules.map((r) => `- [${r.id}, p. ${r.page || "—"}] ${r.body.slice(0, 220)}`),
      citation, 8));
  }
  for (const [agent, svgs] of byAgent(candidate.svgs, (s) => s.agent)) {
    candidate.memories.push(...groupedMemories(
      agent, "ilustratie_svg", `${family.label}: SVG pentru ${agent}`,
      svgs.map((s) => `- ${s.title}${s.page ? ` (${s.page})` : ""}`),
      citation));
  }
  for (const item of contradictions) {
    candidate.memories.push({
      agent: "contradictii", kind: "contradictie_familie",
      title: `${family.label} · ${item.title}`,
      body: item.body.slice(0, 4000), source: item.citation,
    });
  }

  if (family.id === "cantari-liturgice") {
    const categoryAgents: Record<string, string[]> = {
      "fthora": ["fthore-hroai", "martirii"],
      "cantitativă compusă": ["semne-compuse", "sintaxa"],
      "martirie": ["martirii", "martirii-initiale"],
      "temporală": ["asezare", "paleta-contextuala"],
      "auxiliară": ["asezare", "semne-compuse"],
      "ison": ["ison-dominanti", "martirii"],
      "spațiator": ["structura", "corpus"],
      "altul": ["corpus", "evaluare"],
      "cantitativă simplă": ["sintaxa", "semne-compuse"],
    };
    const byCategory = byAgent(FAMILY_DATA.vocabulary, (entry) => entry.category);
    for (const [category, entries] of byCategory) {
      const lines = entries.map((entry) =>
        `- ${entry.font} ${entry.code} «${entry.key}» ${entry.nameRo}`
        + ` → Neanes ${entry.neanesBase || entry.neanesType || "—"}`
        + `${entry.simpleSigns.length ? ` + ${entry.simpleSigns.join("+")}` : ""}`
        + `; atașare ${entry.attachment || "—"}; încredere token `
        + `${entry.tokenConfidence}; frecvență ${entry.frequency}`
        + `${entry.alternatives.length ? `; alternative ${JSON.stringify(entry.alternatives).slice(0, 180)}` : ""}`);
      for (let i = 0; i < lines.length; i += 24) {
        candidate.lessons.push(familyLesson(
          sourceId, family.id,
          (categoryAgents[category] ?? ["corpus"])[0] ?? "corpus",
          "vocabular_neanes",
          `Vocabular Neanes · ${category} (${i + 1}–${Math.min(i + 24, lines.length)}/${lines.length})`,
          lines.slice(i, i + 24).join("\n"), "812 pagini", citation));
      }
      for (const agent of categoryAgents[category] ?? ["corpus"]) {
        candidate.memories.push(...groupedMemories(
          agent, "vocabular_neanes",
          `Vocabular Neanes ${category} pentru ${agent}`, lines, citation, 16));
      }
    }
    const domainAgents: Record<string, string[]> = {
      sintaxa: ["sintaxa", "paleta-contextuala"],
      cadente: ["formule-cadenta", "cadente"],
      martirii: ["martirii", "martirii-initiale"],
      text: ["text", "corpus"],
      secvente: ["structura", "evaluare"],
    };
    for (const [domain, data] of Object.entries(FAMILY_DATA.liturgyNeanes.domains)) {
      candidate.examples += data.train;
      const lines = data.patterns.map((pattern) =>
        `- ${pattern.pattern} (${pattern.count}×, pondere ${pattern.weighted}, prima pagină ${pattern.page})`);
      for (const agent of domainAgents[domain] ?? ["corpus"]) {
        candidate.memories.push(...groupedMemories(
          agent, "exemplu_neanes",
          `Exemple Neanes ${domain} pentru ${agent} `
            + `(${data.train} antrenare, ${data.testExcluded} test excluse)`,
          lines, citation, 12));
      }
    }
  }

  for (const agent of FAMILY_AGENTS[family.id] ?? ["corpus"]) {
    candidate.memories.push({
      agent, kind: "import_familie",
      title: `${family.label}: pachet importat automat`,
      body: `${family.summary} Progres: ${family.progressLabel}. `
        + `Scor/acoperire: ${family.scoreLabel} Sursa: ${family.source}. `
        + "Datele servesc citirii partiturii și generării copiei "
        + "editabile randate; eficiența scrierii rămâne întâi.",
      source: citation,
    });
  }
  candidate.summary = `${family.label}: ${family.summary} `
    + `${candidate.articles.length} articole, ${candidate.svgs.length} SVG, `
    + `${rules.length} reguli, ${contradictions.length} contradicții semnalate`
    + (family.id === "cantari-liturgice"
      ? `, ${FAMILY_DATA.vocabulary.length} intrări de vocabular și `
        + `${candidate.examples} exemple Neanes reprezentate prin tipare `
        + "(setul-test exclus)"
      : "")
    + " intră automat, fără aprobare.";
  void ctx;
  return candidate;
}

async function commitFamilyCandidate(
  ctx: Ctx, candidate: FamilyCandidate,
): Promise<void> {
  if (candidate.alreadyImported) return;
  const db = ctx.db<typeof schema>();
  const now = new Date();
  const family = candidate.family;

  // SVG-urile mari stau în blob-uri; lecția păstrează metadatele.
  for (let i = 0; i < candidate.svgs.length; i += 12) {
    await Promise.all(candidate.svgs.slice(i, i + 12).map(async (svg) => {
      const body = FAMILY_SVG_BODIES.get(svg.id);
      if (!body) throw new Error(`SVG lipsă din pachet: ${svg.id}`);
      await ctx.blobs.put(
        `family-svg/${svg.id.replace(":", "/")}.svg`,
        new TextEncoder().encode(body),
        { contentType: "image/svg+xml" });
    }));
  }
  candidate.svgAdded = candidate.svgs.length;

  const existingLessons = await db.select().from(schema.trainingLessons);
  const lessonByTitle = new Map(existingLessons.map((row) => [row.title, row]));
  const freshLessons: CandidateLesson[] = [];
  for (const lesson of candidate.lessons) {
    const existing = lessonByTitle.get(lesson.title);
    if (!existing) {
      freshLessons.push(lesson);
    } else if (hashText(existing.body) !== hashText(lesson.body)
      || existing.agent !== lesson.agent || existing.kind !== lesson.kind) {
      await db.update(schema.trainingLessons).set({
        sourceId: lesson.sourceId, agent: lesson.agent, kind: lesson.kind,
        body: lesson.body, sourcePage: lesson.sourcePage,
        citation: lesson.citation, status: lesson.status,
        contradictionWith: lesson.contradictionWith,
        searchText: lesson.searchText,
      }).where(eq(schema.trainingLessons.id, existing.id));
      candidate.lessonsAdded += 1;
    }
  }
  for (let i = 0; i < freshLessons.length; i += 60) {
    const chunk = freshLessons.slice(i, i + 60);
    await db.insert(schema.trainingLessons).values(
      chunk.map((lesson) => ({ ...lesson, createdAt: now })));
    candidate.lessonsAdded += chunk.length;
  }

  const existingArticles = await db.select().from(schema.documentArticles);
  const articleByHash = new Map(existingArticles.map((row) => [
    row.contentHash.split(":").slice(0, 3).join(":"), row,
  ]));
  for (const article of candidate.articles) {
    const contentHash = `family:${article.id}:${hashText(article.body)}`;
    const key = `family:${article.id}`;
    const existing = articleByHash.get(key);
    const summary = `${family.label} · ${article.words} cuvinte`
      + `${article.page ? ` · ${article.page}` : ""}`
      + `${article.index ? " · index" : ""}`;
    const statsJson = JSON.stringify({
      familyImport: FAMILY_DATA.version, family: family.id,
      articleId: article.id, file: article.file, index: article.index,
      words: article.words, agent: article.agent,
    });
    if (!existing) {
      const [inserted] = await db.insert(schema.documentArticles).values({
        sourceId: null, documentId: null, title: article.title,
        summary, body: article.body, statsJson, contentHash,
        version: 1, stale: 0, staleReason: "",
        createdAt: now, updatedAt: now,
      }).returning();
      if (inserted) {
        await db.insert(schema.articleChanges).values({
          articleId: inserted.id, version: 1,
          triggerKind: "import_familie_automat",
          summary: `Articolul a intrat automat din pachetul ${family.label}, fără aprobare.`,
          createdAt: now,
        });
        candidate.articlesAdded += 1;
      }
    } else if (existing.contentHash !== contentHash) {
      const version = existing.version + 1;
      await db.update(schema.documentArticles).set({
        title: article.title, summary, body: article.body, statsJson,
        contentHash, version, stale: 0, staleReason: "", updatedAt: now,
      }).where(eq(schema.documentArticles.id, existing.id));
      await db.insert(schema.articleChanges).values({
        articleId: existing.id, version,
        triggerKind: "import_familie_automat",
        summary: `Articolul s-a actualizat automat din pachetul ${family.label}.`,
        createdAt: now,
      });
      candidate.articlesAdded += 1;
    }
  }

  const existingMemories = await db.select({ hash: schema.agentMemory.hash })
    .from(schema.agentMemory);
  const known = new Set(existingMemories.map((row) => row.hash));
  const freshMemories = [];
  for (const memory of candidate.memories) {
    const title = memory.title.slice(0, 240);
    const body = memory.body.slice(0, 4000);
    const hash = hashText(`${memory.agent}|${memory.kind}|${title}|${body}`);
    if (known.has(hash)) continue;
    known.add(hash);
    freshMemories.push({
      agent: memory.agent, kind: memory.kind, title, body,
      source: memory.source.slice(0, 240), hash,
      createdAt: now, updatedAt: now,
    });
  }
  for (let i = 0; i < freshMemories.length; i += 60) {
    const chunk = freshMemories.slice(i, i + 60);
    await db.insert(schema.agentMemory).values(chunk);
    candidate.memoriesAdded += chunk.length;
  }

  if (family.sourceSlug && family.pagesProcessed !== undefined) {
    const [source] = await db.select().from(schema.trainingSources)
      .where(eq(schema.trainingSources.slug, family.sourceSlug)).limit(1);
    if (source) {
      const processed = Math.max(source.pagesProcessed, family.pagesProcessed);
      await db.update(schema.trainingSources).set({
        pagesProcessed: processed,
        status: processed >= source.pages ? "citit" : "in_citire",
        note: `${family.summary} ${family.scoreLabel}`,
        updatedAt: now,
      }).where(eq(schema.trainingSources.id, source.id));
    }
  }

  const markerBody = JSON.stringify({
    family: family.id, version: FAMILY_DATA.version,
    articles: candidate.articles.length, svg: candidate.svgs.length,
    lessons: candidate.lessons.length, memories: candidate.memories.length,
    examples: candidate.examples, summary: candidate.summary,
    importedAt: now.toISOString(),
  });
  const markerAgent = `familie:${family.id}`;
  const markerTitle = `${family.label}: import ${FAMILY_DATA.version}`;
  const markerHash = hashText(
    `${markerAgent}|import_familie|${markerTitle}|${markerBody}`);
  const [existingMarker] = await db.select().from(schema.agentMemory)
    .where(and(
      eq(schema.agentMemory.kind, "import_familie"),
      eq(schema.agentMemory.agent, markerAgent),
    )).limit(1);
  if (existingMarker) {
    await db.update(schema.agentMemory).set({
      title: markerTitle, body: markerBody, source: family.source,
      hash: markerHash, updatedAt: now,
    }).where(eq(schema.agentMemory.id, existingMarker.id));
  } else {
    await db.insert(schema.agentMemory).values({
      agent: markerAgent, kind: "import_familie", title: markerTitle,
      body: markerBody, source: family.source, hash: markerHash,
      createdAt: now, updatedAt: now,
    });
  }
}

export type FamilyImportResult = {
  version: string;
  families: Array<{
    id: string; label: string; status: string; summary: string;
    progressPercent: number; progressLabel: string;
    scoreBefore: number | null; scoreAfter: number | null;
    scoreLabel: string; agents: string[];
    articlesAdded: number; svgAdded: number;
    lessonsAdded: number; memoriesAdded: number; examples: number;
  }>;
  familiesImported: number;
  lessonsAdded: number;
  memoriesAdded: number;
  articlesAdded: number;
  svgAdded: number;
  examples: number;
};

async function importFamilyPackages(ctx: Ctx): Promise<FamilyImportResult> {
  const db = ctx.db<typeof schema>();
  const [sources, markers] = await Promise.all([
    db.select().from(schema.trainingSources),
    db.select().from(schema.agentMemory)
      .where(eq(schema.agentMemory.kind, "import_familie")),
  ]);
  const sourceIdBySlug = new Map(sources.map((source) => [source.slug, source.id]));
  const importedVersions = new Map<string, string>();
  for (const marker of markers) {
    try {
      const parsed = JSON.parse(marker.body) as {
        family?: string; version?: string;
      };
      if (parsed.family && parsed.version) {
        importedVersions.set(parsed.family, parsed.version);
      }
    } catch { /* marker vechi */ }
  }
  // Cele patru familii se pregătesc simultan; commitul e controlat.
  const candidates = await Promise.all(FAMILY_DATA.families.map((family) =>
    prepareFamilyCandidate(ctx, family, sourceIdBySlug, importedVersions)));
  const families: FamilyImportResult["families"] = [];
  for (const candidate of candidates) {
    let status = candidate.alreadyImported ? "la_zi" : "importat";
    try {
      await commitFamilyCandidate(ctx, candidate);
    } catch (error) {
      status = "eroare";
      candidate.summary += ` Importul a eșuat acum (${error instanceof Error ? error.message : "eroare"}); se reia automat la ciclul următor, fără aprobare.`;
    }
    families.push({
      id: candidate.family.id, label: candidate.family.label, status,
      summary: candidate.summary,
      progressPercent: candidate.family.progressPercent,
      progressLabel: candidate.family.progressLabel,
      scoreBefore: candidate.family.scoreBefore,
      scoreAfter: candidate.family.scoreAfter,
      scoreLabel: candidate.family.scoreLabel,
      agents: FAMILY_AGENTS[candidate.family.id] ?? [],
      articlesAdded: candidate.articlesAdded, svgAdded: candidate.svgAdded,
      lessonsAdded: candidate.lessonsAdded,
      memoriesAdded: candidate.memoriesAdded, examples: candidate.examples,
    });
  }
  return {
    version: FAMILY_DATA.version,
    families,
    familiesImported: families.filter((family) => family.status === "importat").length,
    lessonsAdded: families.reduce((sum, family) => sum + family.lessonsAdded, 0),
    memoriesAdded: families.reduce((sum, family) => sum + family.memoriesAdded, 0),
    articlesAdded: families.reduce((sum, family) => sum + family.articlesAdded, 0),
    svgAdded: families.reduce((sum, family) => sum + family.svgAdded, 0),
    examples: families.reduce((sum, family) => sum + family.examples, 0),
  };
}


export type ReadingDatasetImportResult = {
  status: string; summary: string;
  lessonsAdded: number; memoriesAdded: number;
  trainPairs: number; testPairs: number;
};

function readingDatasetSummary(status: string): string {
  const d = READING_DATASET;
  const test = d.test.structureScore;
  return `Set imagine→structură ${status}: ${d.pairsTotal} perechi `
    + `(${d.originals} originale, `
    + `${d.augmented} augmentate; ${d.pairsUsable} utilizabile, `
    + `${d.pairsExcluded} excluse fără note), ${d.trainPairs} antrenare / `
    + `${d.testPairs} test utilizabile. Neanes Stefan: 64 pagini, 8.814 note, `
    + `încredere 1,0, split pe lucrări; cântări liturgice: 763 pagini, `
    + `încredere medie 0,771 ca pondere. Scor structură test `
    + `${test.overallPercent === null ? "nemăsurat" : `${formatScore(test.overallPercent)}%`} `
    + `(neume ${test.neumePercent === null ? "—" : `${formatScore(test.neumePercent)}%`}, `
    + `martirii ${test.martyriaPercent === null ? "—" : `${formatScore(test.martyriaPercent)}%`}, `
    + `silabe ${test.syllablePercent === null ? "—" : `${formatScore(test.syllablePercent)}%`}, `
    + `copie randabilă Neanes ${test.renderPercent === null ? "—" : `${formatScore(test.renderPercent)}%`}); `
    + `nu e acuratețea modelului de citire. Imaginile (~${d.imagesLocalMb} MB) rămân local.`;
}

function readingDatasetState(memoryRows: Array<{
  kind: string; agent: string; body: string; updatedAt: Date;
}>) {
  const marker = memoryRows.find((row) =>
    row.kind === "import_citire_generare"
    && row.agent === "dataset:citire-generare");
  let importedAt: string | null = null;
  let version = "";
  if (marker) {
    try {
      const parsed = JSON.parse(marker.body) as {
        version?: string; importedAt?: string;
      };
      version = parsed.version ?? "";
      importedAt = parsed.importedAt ?? marker.updatedAt.toISOString();
    } catch { importedAt = marker.updatedAt.toISOString(); }
  }
  const imported = version === READING_DATASET.version;
  return {
    ...READING_DATASET,
    status: imported ? "importat" : marker ? "partial" : "urmeaza",
    importedAt: imported ? importedAt : null,
    progressPercent: imported ? 100 : 0,
    summary: readingDatasetSummary(imported ? "importat automat, fără aprobare"
      : "urmează automat la ciclul următor, fără aprobare"),
    agents: READING_DATASET_AGENTS,
  };
}

// Importul setului imagine→structură în același ciclu simultan, fără
// aprobare, idempotent pe versiune. În memorii intră doar inventarul
// și agregatele de antrenare; testul dă numărători/scoruri, nu conținut.
async function importReadingDataset(
  ctx: Ctx,
): Promise<ReadingDatasetImportResult> {
  const db = ctx.db<typeof schema>();
  const d = READING_DATASET;
  const [marker] = await db.select().from(schema.agentMemory).where(and(
    eq(schema.agentMemory.kind, "import_citire_generare"),
    eq(schema.agentMemory.agent, "dataset:citire-generare"),
  )).limit(1);
  if (marker) {
    try {
      const parsed = JSON.parse(marker.body) as { version?: string };
      if (parsed.version === d.version) {
        return {
          status: "la_zi",
          summary: readingDatasetSummary("deja importat, la zi"),
          lessonsAdded: 0, memoriesAdded: 0,
          trainPairs: d.trainPairs, testPairs: d.testPairs,
        };
      }
    } catch { /* marker vechi: se reimportă idempotent */ }
  }
  const now = new Date();
  const citation = "manifest imagine→structură citire-generare "
    + "(perechi.jsonl + RAPORT.md, local)";
  const lessons: CandidateLesson[] = [
    {
      sourceId: null, agent: "evaluare", kind: "citire_generare",
      title: "Set imagine→structură: inventar și split",
      body: readingDatasetSummary("pentru citire și generarea copiei")
        + ` Excluse: ${d.excludedReason}. Augmentări utilizabile: `
        + Object.entries(d.augmentations)
          .map(([kind, count]) => `${kind} ${count}`).join(", ") + ".",
      sourcePage: "", citation, status: "automat",
      contradictionWith: "",
      searchText: normalizeSearch("citire generare copie imagine structura "
        + "perechi antrenare test augmentare"),
    },
    {
      sourceId: null, agent: "sintaxa", kind: "citire_generare",
      title: "Citire Neanes Stefan: adevăr exact pe lucrări",
      body: `Antrenare Neanes: ${d.train.neanes.pages} pagini, `
        + `${d.train.neanes.notes} note exacte, ${d.train.neanes.martyriae} `
        + `martirii, ${d.train.neanes.syllables} silabe, încredere 1,0. `
        + "Lucrările de antrenare și test sunt separate pe lucrări, nu pe "
        + "pagini: " + d.works.map((work) =>
          `${work.title} (${work.pages} pagini, ${work.notes} note, ${work.split})`)
          .join("; ") + ".",
      sourcePage: "", citation, status: "automat",
      contradictionWith: "",
      searchText: normalizeSearch("neanes stefan citire structura exacta lucrari"),
    },
    {
      sourceId: null, agent: "corpus", kind: "citire_generare",
      title: "Citire cântări liturgice: volum ponderat cu încrederea",
      body: `Antrenare liturgică: ${d.train.liturgy.pages} pagini, `
        + `${d.train.liturgy.rows} rânduri, ${d.train.liturgy.columns} coloane, `
        + `${d.train.liturgy.baseColumns} coloane cu bază cantitativă, `
        + `${d.train.liturgy.syllableColumns} silabe aliniate, `
        + `${d.train.liturgy.martyriaNoteColumns}/${d.train.liturgy.martyriaColumns} `
        + `coloane de martirie cu notă identificată. Încredere medie `
        + `${d.train.liturgy.confidenceMean ?? "—"} ca pondere, nu filtru; `
        + "fthorele doar pe familie, tokenii compuși cer mapare spre Neanes.",
      sourcePage: "", citation, status: "automat",
      contradictionWith: "",
      searchText: normalizeSearch("cantari liturgice citire coloane incredere pondere"),
    },
    {
      sourceId: null, agent: "martirii", kind: "citire_generare",
      title: "Martirii în setul de citire: acoperire test",
      body: `Pe test, martiriile structurii verificabile: `
        + `${d.test.structureScore.martyriaOk}/${d.test.structureScore.martyriaTotal} `
        + `(${d.test.structureScore.martyriaPercent ?? "—"}%). Neanes test: `
        + `${d.test.neanes.martyriae} martirii exacte; liturgic test: `
        + `${d.test.liturgy.martyriaNoteColumns}/${d.test.liturgy.martyriaColumns} `
        + "coloane cu notă identificată. Testul măsoară, nu antrenează.",
      sourcePage: "", citation, status: "automat",
      contradictionWith: "",
      searchText: normalizeSearch("martirii citire test acoperire nota identificata"),
    },
    {
      sourceId: null, agent: "text", kind: "citire_generare",
      title: "Silabe în setul de citire: aliniere și melisme",
      body: `Antrenare: ${d.train.neanes.syllables} silabe Neanes exacte și `
        + `${d.train.liturgy.syllableColumns} silabe liturgice aliniate. `
        + `Test: silabe ${d.test.structureScore.syllablePercent ?? "—"}% `
        + `(${d.test.structureScore.syllableOk}/${d.test.structureScore.syllableTotal}, `
        + "liturgicul ponderat cu încrederea). Augmentările foto/scan/tăiată "
        + "păstrează setul sursei; cele de test evaluează imagini degradate.",
      sourcePage: "", citation, status: "automat",
      contradictionWith: "",
      searchText: normalizeSearch("silabe melisme citire aliniere augmentare foto scan"),
    },
    {
      sourceId: null, agent: "randare-finala", kind: "citire_generare",
      title: "Generarea copiei: completitudine randabilă pe test",
      body: `Copia editabilă randată funcțional se măsoară separat de `
        + `citire: pe Neanes test, structură completă pentru randare `
        + `${d.test.structureScore.renderPercent ?? "—"}% `
        + `(${d.test.structureScore.renderOk}/${d.test.structureScore.renderTotal}). `
        + d.limits.join(" "),
      sourcePage: "", citation, status: "automat",
      contradictionWith: "",
      searchText: normalizeSearch("generare copie randare completa editabila byzx"),
    },
  ];
  let lessonsAdded = 0;
  const existingLessons = await db.select().from(schema.trainingLessons)
    .where(eq(schema.trainingLessons.kind, "citire_generare"));
  const byTitle = new Map(existingLessons.map((row) => [row.title, row]));
  for (const lesson of lessons) {
    const existing = byTitle.get(lesson.title);
    if (!existing) {
      await db.insert(schema.trainingLessons).values({
        sourceId: null, agent: lesson.agent, kind: lesson.kind,
        title: lesson.title, body: lesson.body.slice(0, 1600),
        sourcePage: "", citation, status: "automat",
        contradictionWith: "", searchText: lesson.searchText,
        createdAt: now,
      });
      lessonsAdded += 1;
    } else if (existing.body !== lesson.body.slice(0, 1600)) {
      await db.update(schema.trainingLessons).set({
        agent: lesson.agent, body: lesson.body.slice(0, 1600),
        citation, searchText: lesson.searchText,
      }).where(eq(schema.trainingLessons.id, existing.id));
      lessonsAdded += 1;
    }
  }
  const memories: CandidateMemory[] = READING_DATASET_AGENTS.map((agent) => ({
    agent,
    kind: "citire_generare",
    title: `Set imagine→structură ${d.version}`,
    body: readingDatasetSummary("în memoria activă pentru citire/copie")
      + " Antrenarea folosește doar splitul de antrenare; testul rămâne "
      + "neatins pentru măsurare.",
    source: citation,
  }));
  const existingMemories = await db.select({ hash: schema.agentMemory.hash })
    .from(schema.agentMemory);
  const known = new Set(existingMemories.map((row) => row.hash));
  let memoriesAdded = 0;
  for (const memory of memories) {
    const title = memory.title.slice(0, 240);
    const body = memory.body.slice(0, 1600);
    const hash = hashText(`${memory.agent}|${memory.kind}|${title}|${body}`);
    if (known.has(hash)) continue;
    known.add(hash);
    await db.insert(schema.agentMemory).values({
      agent: memory.agent, kind: memory.kind, title, body,
      source: citation, hash, createdAt: now, updatedAt: now,
    });
    memoriesAdded += 1;
  }
  const markerBody = JSON.stringify({
    version: d.version, pairsTotal: d.pairsTotal,
    pairsUsable: d.pairsUsable, trainPairs: d.trainPairs,
    testPairs: d.testPairs, testStructureScore: d.test.structureScore,
    importedAt: now.toISOString(),
  });
  const markerTitle = `Citire/generare: import ${d.version}`;
  const markerHash = hashText(
    `dataset:citire-generare|import_citire_generare|${markerTitle}|${markerBody}`);
  if (marker) {
    await db.update(schema.agentMemory).set({
      title: markerTitle, body: markerBody, source: citation,
      hash: markerHash, updatedAt: now,
    }).where(eq(schema.agentMemory.id, marker.id));
  } else {
    await db.insert(schema.agentMemory).values({
      agent: "dataset:citire-generare", kind: "import_citire_generare",
      title: markerTitle, body: markerBody, source: citation,
      hash: markerHash, createdAt: now, updatedAt: now,
    });
  }
  return {
    status: "importat",
    summary: readingDatasetSummary("importat automat, fără aprobare"),
    lessonsAdded, memoriesAdded,
    trainPairs: d.trainPairs, testPairs: d.testPairs,
  };
}

export async function ensureAgents(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.trainingAgents);
  const known = new Set(existing.map((r) => r.id));
  const now = new Date();
  for (const agent of AGENT_ROSTER) {
    if (known.has(agent.id)) continue;
    await db.insert(schema.trainingAgents).values({
      id: agent.id, name: agent.name, task: agent.task,
      lessons: 0, runs: 0, status: "asteptare", lastSummary: "",
      updatedAt: now,
    });
  }
}

async function refreshAgentCounts(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const lessons = await db.select({ agent: schema.trainingLessons.agent })
    .from(schema.trainingLessons);
  const counts = new Map<string, number>();
  for (const row of lessons) {
    counts.set(row.agent, (counts.get(row.agent) ?? 0) + 1);
  }
  for (const agent of AGENT_ROSTER) {
    await db.update(schema.trainingAgents)
      .set({ lessons: counts.get(agent.id) ?? 0, updatedAt: new Date() })
      .where(eq(schema.trainingAgents.id, agent.id));
  }
}

function citationFor(sourceTitle: string, page: string): string {
  return page ? `${sourceTitle}, p. ${page}` : sourceTitle;
}

// Instalarea cărților încărcate de Stefan (25 dec 2026): sursele și
// lecțiile extrase intră automat, idempotent — rularea din nou nu
// dublează nimic și nu atinge lecțiile deja învățate din pagini.
export async function installTrainingSources(ctx: Ctx): Promise<{
  sources: number; lessonsAdded: number; articles: number;
}> {
  await ensureAgents(ctx);
  const db = ctx.db<typeof schema>();
  const now = new Date();
  let lessonsAdded = 0;
  const sourceIdBySlug = new Map<string, number>();
  for (const seed of SEED_SOURCES) {
    const [existing] = await db.select().from(schema.trainingSources)
      .where(eq(schema.trainingSources.slug, seed.slug)).limit(1);
    if (existing) {
      sourceIdBySlug.set(seed.slug, existing.id);
      continue;
    }
    const [inserted] = await db.insert(schema.trainingSources).values({
      slug: seed.slug, title: seed.title, author: seed.author,
      kind: seed.kind, language: seed.language, filename: seed.filename,
      // Sursele cu strat de text extragibil au fost citite integral
      // la extragerea lecțiilor; cele scanate așteaptă loturile.
      pages: seed.pages,
      pagesProcessed: seed.slug === "tabele-psaltica"
        || seed.slug === "louka-liturghier-grec" ? seed.pages : 0,
      status: seed.slug === "tabele-psaltica"
        || seed.slug === "louka-liturghier-grec" ? "citit" : "in_coada",
      note: seed.note, createdAt: now, updatedAt: now,
    }).returning();
    if (inserted) sourceIdBySlug.set(seed.slug, inserted.id);
    // Oglindă în inventarul corpusului, ca sursa să se vadă și acolo.
    const corpusRows = await db.select().from(schema.corpusSources);
    if (!corpusRows.some((r) => r.filename === seed.filename)) {
      await db.insert(schema.corpusSources).values({
        title: seed.title, composer: seed.author, mode: "",
        pages: seed.pages, language: seed.language,
        filename: seed.filename,
        note: "sursă de antrenare a subagenților; teoria/stilul intră automat, cu pagina",
      });
    }
  }
  const existingLessons = await db.select({
    sourceId: schema.trainingLessons.sourceId,
    title: schema.trainingLessons.title,
    sourcePage: schema.trainingLessons.sourcePage,
  }).from(schema.trainingLessons);
  const known = new Set(existingLessons.map(
    (r) => `${r.sourceId}|${r.title}|${r.sourcePage}`));
  const seedTitle = new Map(SEED_SOURCES.map((s) => [s.slug, s.title]));
  for (const lesson of SEED_LESSONS) {
    const sourceId = sourceIdBySlug.get(lesson.sourceSlug);
    if (!sourceId) continue;
    const key = `${sourceId}|${lesson.title.slice(0, 220)}|${lesson.page}`;
    if (known.has(key)) continue;
    await db.insert(schema.trainingLessons).values({
      sourceId, agent: lesson.agent, kind: lesson.kind,
      title: lesson.title.slice(0, 220), body: lesson.body.slice(0, 1600),
      sourcePage: lesson.page,
      citation: citationFor(seedTitle.get(lesson.sourceSlug) ?? "", lesson.page),
      status: "automat", contradictionWith: "",
      searchText: normalizeSearch(`${lesson.title} ${lesson.body}`),
      createdAt: now,
    });
    lessonsAdded += 1;
  }
  await refreshAgentCounts(ctx);
  await evaluateAgents(ctx);
  let articles = 0;
  for (const sourceId of sourceIdBySlug.values()) {
    const result = await regenerateSourceArticle(
      ctx, sourceId, "instalare_sursa",
      "Articolul a fost creat din sursa încărcată și lecțiile extrase automat.");
    if (result) articles += 1;
  }
  return { sources: sourceIdBySlug.size, lessonsAdded, articles };
}

// ---- Articolele vii -------------------------------------------------

type ArticleStats = Record<string, number | string>;

async function upsertArticle(
  ctx: Ctx,
  target: { sourceId?: number; documentId?: number },
  title: string,
  summary: string,
  body: string,
  stats: ArticleStats,
  triggerKind: string,
  changeSummary: string,
): Promise<{ id: number; version: number; changed: boolean } | null> {
  const db = ctx.db<typeof schema>();
  const hash = hashText(`${title}\n${summary}\n${body}`);
  const rows = await db.select().from(schema.documentArticles);
  const existing = rows.find((r) =>
    (target.sourceId !== undefined && r.sourceId === target.sourceId)
    || (target.documentId !== undefined && r.documentId === target.documentId));
  const now = new Date();
  if (!existing) {
    const [inserted] = await db.insert(schema.documentArticles).values({
      sourceId: target.sourceId ?? null,
      documentId: target.documentId ?? null,
      title, summary, body, statsJson: JSON.stringify(stats),
      contentHash: hash, version: 1, stale: 0, staleReason: "",
      createdAt: now, updatedAt: now,
    }).returning();
    if (!inserted) return null;
    await db.insert(schema.articleChanges).values({
      articleId: inserted.id, version: 1, triggerKind,
      summary: changeSummary, createdAt: now,
    });
    return { id: inserted.id, version: 1, changed: true };
  }
  if (existing.contentHash === hash) {
    if (existing.stale) {
      await db.update(schema.documentArticles)
        .set({ stale: 0, staleReason: "", updatedAt: now })
        .where(eq(schema.documentArticles.id, existing.id));
    }
    return { id: existing.id, version: existing.version, changed: false };
  }
  const version = existing.version + 1;
  await db.update(schema.documentArticles).set({
    title, summary, body, statsJson: JSON.stringify(stats),
    contentHash: hash, version, stale: 0, staleReason: "", updatedAt: now,
  }).where(eq(schema.documentArticles.id, existing.id));
  await db.insert(schema.articleChanges).values({
    articleId: existing.id, version, triggerKind,
    summary: changeSummary, createdAt: now,
  });
  return { id: existing.id, version, changed: true };
}

function lessonLines(
  lessons: Array<typeof schema.trainingLessons.$inferSelect>,
  limit: number,
): string {
  if (lessons.length === 0) return "- (încă nimic extras aici)";
  return lessons.slice(0, limit).map((l) =>
    `- **${l.title}** — ${l.body.slice(0, 280)} [${l.citation}]`).join("\n")
    + (lessons.length > limit
      ? `\n- … și încă ${lessons.length - limit} lecții, în baza subagenților.`
      : "");
}

export async function regenerateSourceArticle(
  ctx: Ctx, sourceId: number, triggerKind: string, changeSummary: string,
): Promise<{ id: number; version: number; changed: boolean } | null> {
  const db = ctx.db<typeof schema>();
  const [source] = await db.select().from(schema.trainingSources)
    .where(eq(schema.trainingSources.id, sourceId)).limit(1);
  if (!source) return null;
  const lessons = await db.select().from(schema.trainingLessons)
    .where(eq(schema.trainingLessons.sourceId, sourceId))
    .orderBy(asc(schema.trainingLessons.id));
  const byAgent = new Map<string, typeof lessons>();
  for (const lesson of lessons) {
    const list = byAgent.get(lesson.agent) ?? [];
    list.push(lesson);
    byAgent.set(lesson.agent, list);
  }
  const contradictions = lessons.filter((l) => l.status === "contradictie");
  const agentCounts = AGENT_ROSTER
    .map((a) => `${a.name}: ${byAgent.get(a.id)?.length ?? 0}`)
    .join(" · ");
  const summary = `${source.kind} · ${source.pages} pagini · `
    + `${lessons.length} lecții intrate automat · citit `
    + `${source.pagesProcessed}/${source.pages} pagini pe loturi`;
  const body = [
    `# ${source.title}`,
    "",
    "## Ce este",
    `${source.author ? `${source.author}. ` : ""}${source.note}`,
    `Fișier: ${source.filename || "-"} · limbă: ${source.language || "-"} · `
      + `stare: ${source.status}. Teoria și stilul neumelor din această `
      + "sursă sunt avizate academic și intră automat în corpus și în "
      + "lecțiile subagenților, fără confirmare manuală; fiecare lecție "
      + "păstrează sursa și pagina.",
    "",
    "## Structură",
    lessonLines(byAgent.get("structura") ?? [], 14),
    "",
    "## Ehuri, glasuri și martirii",
    lessonLines(
      [...(byAgent.get("cadente") ?? []), ...(byAgent.get("martirii") ?? [])],
      12),
    "",
    "## Reguli extrase (cu pagină)",
    lessonLines(lessons.filter((l) => l.kind === "regula"), 12),
    "",
    "## Stilul neumelor",
    lessonLines(byAgent.get("asezare") ?? [], 10),
    "",
    "## Contradicții semnalate",
    contradictions.length === 0
      ? "- Nicio contradicție semnalată până acum între această sursă și celelalte."
      : contradictions.map((l) =>
          `- **${l.title}** [${l.citation}] — contrazice: ${l.contradictionWith}`,
        ).join("\n"),
    "",
    "## Lecții învățate de subagenți",
    agentCounts,
    "",
    "## Progresul citirii",
    source.blobKey
      ? `Citite pe loturi ${source.pagesProcessed} din ${source.pages} pagini; `
        + "fiecare lot nou adaugă lecții automat și actualizează acest articol."
      : "Structura și lecțiile de mai sus sunt extrase; citirea pagină cu "
        + "pagină pornește când fișierul e încărcat din aplicație (poarta de "
        + "încărcare îl acceptă și îl pune în coada subagenților).",
  ].join("\n");
  return upsertArticle(ctx, { sourceId }, source.title, summary, body, {
    lessons: lessons.length, pages: source.pages,
    pagesProcessed: source.pagesProcessed,
    contradictions: contradictions.length,
  }, triggerKind, changeSummary);
}

type ScoreEl = {
  type?: string; q?: string; lyrics?: string; note?: string;
  melisma?: boolean; uncertain?: boolean;
  gorgon?: string; time?: string; fthora?: string; accidental?: string;
  vocal?: string; ison?: string; vareia?: boolean;
};

export async function regenerateDocumentArticle(
  ctx: Ctx, documentId: number, triggerKind: string, changeSummary: string,
): Promise<{ id: number; version: number; changed: boolean } | null> {
  const db = ctx.db<typeof schema>();
  const [doc] = await db.select().from(schema.documents)
    .where(eq(schema.documents.id, documentId)).limit(1);
  if (!doc) return null;
  let elements: ScoreEl[] = [];
  try {
    const parsed = JSON.parse(doc.elementsJson) as unknown;
    if (Array.isArray(parsed)) elements = parsed as ScoreEl[];
  } catch { elements = []; }
  const notes = elements.filter((e) => e.type === "note");
  const martyriae = elements.filter(
    (e) => e.type === "martyria" || e.type === "modekey");
  const syllables = notes.filter((e) => e.lyrics).length;
  const uncertain = notes.filter((e) => e.uncertain).length;
  const rests = notes.filter((e) => e.q === "Cross" || e.q === "Breath").length;
  // Fraze: tăiate la stavros/respirație, martirii și bare.
  let phrases = 0;
  let inPhrase = false;
  const succession = new Map<string, number>();
  let prevQ = "";
  for (const el of elements) {
    if (el.type === "note" && el.q && el.q !== "Cross" && el.q !== "Breath") {
      if (!inPhrase) { phrases += 1; inPhrase = true; }
      if (prevQ) {
        const key = `${prevQ} → ${el.q}`;
        succession.set(key, (succession.get(key) ?? 0) + 1);
      }
      prevQ = el.q;
    } else if (el.type === "martyria" || el.type === "barline"
      || el.q === "Cross" || el.q === "Breath") {
      inPhrase = false;
      prevQ = "";
    }
  }
  const topSuccessions = [...succession.entries()]
    .sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([key, count]) => `- ${key} (${count}×)`).join("\n");
  const lessons = await db.select({ agent: schema.trainingLessons.agent })
    .from(schema.trainingLessons);
  const lessonCounts = new Map<string, number>();
  for (const row of lessons) {
    lessonCounts.set(row.agent, (lessonCounts.get(row.agent) ?? 0) + 1);
  }
  const corrections = await db.select().from(schema.corrections)
    .where(eq(schema.corrections.documentId, documentId));
  const summary = `${doc.mode || "glas nesetat"} · ${notes.length} neume · `
    + `${martyriae.length} martirii · ${phrases} fraze`;
  const body = [
    `# ${doc.title}`,
    "",
    "## Ce este",
    `${doc.author ? `Autor: ${doc.author}. ` : ""}Glas: ${doc.mode || "-"} · `
      + `limbă: ${doc.language} · stare: ${doc.status}.`
      + (doc.sourceLabel ? `\nSursa: ${doc.sourceLabel}` : ""),
    "",
    "## Structură",
    `- ${notes.length} neume, ${syllables} cu silabă, ${uncertain} nesigure (de verificat).`,
    `- ${phrases} fraze (tăiate la stavros/respirație, martirii și bare); `
      + `${rests} pauze ca neume separate (Cross/Breath).`,
    "",
    "## Ehuri și martirii",
    martyriae.length === 0
      ? "- Nicio martirie scrisă încă în document."
      : `- Martirii în document: ${martyriae.map((m) => m.note ?? "?").join(", ")}.`,
    "",
    "## Sintaxă neumatică (succesiuni frecvente în acest document)",
    topSuccessions || "- Prea puține neume pentru succesiuni.",
    "",
    "## Reguli și lecții aplicabile",
    AGENT_ROSTER.map((a) =>
      `- ${a.name}: ${lessonCounts.get(a.id) ?? 0} lecții în baza subagentului`,
    ).join("\n"),
    "",
    "## Corecții confirmate pe acest document",
    corrections.length === 0
      ? "- Nicio corecție confirmată încă."
      : corrections.slice(-8).map((c) =>
          `- ${c.kind}: «${c.beforeText}» → «${c.afterText}»`).join("\n"),
    "",
    "## Contradicții semnalate",
    "- Contradicțiile între sursele de teorie se semnalează în articolele surselor; "
      + "corecțiile concrete pe această partitură se aplică doar cu confirmarea lui Stefan.",
  ].join("\n");
  return upsertArticle(ctx, { documentId }, doc.title, summary, body, {
    notes: notes.length, martyriae: martyriae.length, phrases,
    syllables, uncertain, corrections: corrections.length,
    lessonsTotal: lessons.length,
  }, triggerKind, changeSummary);
}

// Declanșator: marchează articolele atinse ca învechite; ciclul de
// antrenare (sau regenerarea imediată) le rescrie cu versiune nouă.
export async function markArticlesStale(
  ctx: Ctx, reason: string,
  target?: { sourceId?: number; documentId?: number },
): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.documentArticles);
  let marked = 0;
  for (const row of rows) {
    // Articolele de familie sunt texte sursă importate; nu se
    // regenerează din lecții și nu rămân marcate învechite.
    if (row.contentHash.startsWith("family:")) continue;
    if (target?.sourceId !== undefined && row.sourceId !== target.sourceId) continue;
    if (target?.documentId !== undefined && row.documentId !== target.documentId) continue;
    await db.update(schema.documentArticles)
      .set({ stale: 1, staleReason: reason, updatedAt: new Date() })
      .where(eq(schema.documentArticles.id, row.id));
    marked += 1;
  }
  return marked;
}

async function regenerateStaleArticles(ctx: Ctx): Promise<number> {
  const db = ctx.db<typeof schema>();
  const stale = await db.select().from(schema.documentArticles)
    .where(eq(schema.documentArticles.stale, 1));
  let changed = 0;
  for (const article of stale) {
    if (article.contentHash.startsWith("family:")) {
      await db.update(schema.documentArticles)
        .set({ stale: 0, staleReason: "", updatedAt: new Date() })
        .where(eq(schema.documentArticles.id, article.id));
      continue;
    }
    const reason = article.staleReason || "actualizare pe declanșator";
    const result = article.sourceId
      ? await regenerateSourceArticle(ctx, article.sourceId, "declansator", reason)
      : article.documentId
        ? await regenerateDocumentArticle(ctx, article.documentId, "declansator", reason)
        : null;
    if (result?.changed) changed += 1;
  }
  return changed;
}

// ---- Poarta de încărcare (algoritmul de intrare) --------------------

const THEORY_HINTS = /teoria|teoretikon|theoreticon|gramatica|manual|tratat|teorie|psaltic/i;
const TABLE_HINTS = /tabele|tabel|table/i;

export type IntakeResult = {
  jobId: number; kind: string; route: string; pages: number;
  sourceId: number | null; message: string;
};

export async function acceptUpload(
  ctx: Ctx,
  args: {
    filename: string; mimeType: string; sizeBytes: number;
    dataBase64: string; pages: number; textSample: string;
  },
): Promise<IntakeResult> {
  await ensureAgents(ctx);
  const db = ctx.db<typeof schema>();
  const now = new Date();
  const lower = args.filename.toLowerCase();
  const isPdf = args.mimeType === "application/pdf" || lower.endsWith(".pdf");
  const isImage = args.mimeType.startsWith("image/");
  const isByzx = lower.endsWith(".byzx") || lower.endsWith(".byztex") || lower.endsWith(".byz");
  const isJsonl = lower.endsWith(".jsonl");
  const isJson = lower.endsWith(".json");
  const isText = lower.endsWith(".txt") || lower.endsWith(".md")
    || args.mimeType.startsWith("text/");

  let kind = "necunoscut";
  let route = "antrenare";
  let message = "";
  if (isJsonl) {
    kind = "exemple"; route = "antrenare";
    const bytes = Uint8Array.from(atob(args.dataBase64), (c) => c.charCodeAt(0));
    const result = await importLiturgyExamples(ctx, {
      jsonl: new TextDecoder("utf-8").decode(bytes), filename: args.filename,
    });
    message = result.message;
  } else if (isByzx || isJson) {
    kind = "neanes"; route = "import";
    message = "Fișier Neanes/date: se importă ca document editabil.";
  } else if (isImage) {
    kind = "partitura"; route = "transcriere";
    message = "Imagine de partitură: merge la transcriere, cu semnele nesigure marcate.";
  } else if (isText) {
    kind = "text"; route = "antrenare";
    message = "Text liturgic/teoretic: intră automat în lecțiile subagenților, pe paragrafe.";
  } else if (isPdf) {
    const hintText = `${args.filename} ${args.textSample.slice(0, 600)}`;
    if (TABLE_HINTS.test(args.filename)) {
      kind = "tabel"; route = "antrenare";
      message = `Tabel psaltic (${args.pages} pagini): intră automat în antrenare, citit pe loturi.`;
    } else if (args.pages >= 20 || THEORY_HINTS.test(hintText)) {
      kind = "teorie"; route = "antrenare";
      message = `Carte/material de teorie (${args.pages} pagini): teoria și stilul neumelor intră automat în corpus și în lecțiile subagenților, citite pe loturi, cu pagina.`;
    } else {
      kind = "partitura"; route = "transcriere";
      message = args.pages > 3
        ? `Partitură de ${args.pages} pagini: transcriu primele pagini acum, restul rămâne în coadă pentru loturile următoare.`
        : `Partitură de ${args.pages} pagini: merge la transcriere.`;
    }
  } else {
    kind = "necunoscut"; route = "antrenare";
    message = "Format necunoscut: îl păstrez în coada subagenților spre clasificare, nu îl resping.";
  }

  let sourceId: number | null = null;
  if (route === "antrenare" && (isPdf || isText)) {
    const slug = `${slugify(args.filename.replace(/\.[^.]+$/, ""))}-${hashText(args.filename + args.sizeBytes)}`;
    const [existing] = await db.select().from(schema.trainingSources)
      .where(eq(schema.trainingSources.slug, slug)).limit(1);
    const blobKey = `training/${slug}`;
    const bytes = Uint8Array.from(atob(args.dataBase64), (c) => c.charCodeAt(0));
    await ctx.blobs.put(blobKey, bytes, {
      contentType: isPdf ? "application/pdf" : "text/plain",
    });
    if (existing) {
      sourceId = existing.id;
      await db.update(schema.trainingSources).set({
        blobKey, pages: args.pages || existing.pages,
        status: existing.pagesProcessed >= (args.pages || existing.pages)
          ? existing.status : "in_coada",
        updatedAt: now,
      }).where(eq(schema.trainingSources.id, existing.id));
    } else {
      const [inserted] = await db.insert(schema.trainingSources).values({
        slug, title: args.filename.replace(/\.[^.]+$/, ""),
        author: "", kind, language: "", filename: args.filename,
        pages: args.pages, pagesProcessed: 0, status: "in_coada",
        blobKey,
        note: "Încărcat din aplicație prin poarta de încărcare; teoria/stilul intră automat, cu pagina.",
        createdAt: now, updatedAt: now,
      }).returning();
      sourceId = inserted?.id ?? null;
    }
    if (isText && sourceId) {
      await ingestTextLessons(ctx, sourceId, args.dataBase64, args.filename);
    }
    if (sourceId) {
      await regenerateSourceArticle(ctx, sourceId, "incarcare_noua",
        `Sursa a fost încărcată din aplicație (${args.filename}) și a primit articolul ei viu.`);
    }
  }

  const [job] = await db.insert(schema.uploadJobs).values({
    filename: args.filename, mimeType: args.mimeType,
    sizeBytes: args.sizeBytes, kind, route,
    status: route === "antrenare" ? "in_coada" : "primit",
    pages: args.pages, pagesProcessed: 0, sourceId,
    message, createdAt: now, updatedAt: now,
  }).returning();
  return {
    jobId: job?.id ?? 0, kind, route, pages: args.pages, sourceId, message,
  };
}

async function ingestTextLessons(
  ctx: Ctx, sourceId: number, dataBase64: string, filename: string,
): Promise<number> {
  const db = ctx.db<typeof schema>();
  const bytes = Uint8Array.from(atob(dataBase64), (c) => c.charCodeAt(0));
  const text: string = new TextDecoder("utf-8").decode(bytes);
  const paragraphs = text.split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length >= 60).slice(0, 120);
  let added = 0;
  const now = new Date();
  for (const [index, paragraph] of paragraphs.entries()) {
    const agent = /martiri/i.test(paragraph) ? "martirii"
      : /caden|glas|scară|fthora/i.test(paragraph) ? "cadente"
      : /neum|gorgon|klasma|ison|semn/i.test(paragraph) ? "asezare"
      : /silab|paralagh/i.test(paragraph) ? "text"
      : /fraz|formul/i.test(paragraph) ? "structura" : "corpus";
    await db.insert(schema.trainingLessons).values({
      sourceId, agent, kind: "regula",
      title: paragraph.slice(0, 90),
      body: paragraph.slice(0, 1600),
      sourcePage: `paragraful ${index + 1}`,
      citation: citationFor(filename, `paragraful ${index + 1}`),
      status: "automat", contradictionWith: "",
      searchText: normalizeSearch(paragraph), createdAt: now,
    });
    added += 1;
  }
  await db.update(schema.trainingSources).set({
    pages: Math.max(1, paragraphs.length),
    pagesProcessed: paragraphs.length, status: "citit",
    updatedAt: now,
  }).where(eq(schema.trainingSources.id, sourceId));
  await refreshAgentCounts(ctx);
  return added;
}

// ---- Memoria activă a subagenților ----------------------------------
// Persistentă în agent_memory: lecții, corecții ale lui Stefan,
// preseturi, decizii acceptate/respinse, scoruri. Consultată înainte
// de sugestii (sintaxă/paletă/gorgon) și actualizată la fiecare
// corecție confirmată și la fiecare ciclu orar.
export async function rememberAgent(
  ctx: Ctx, agent: string, kind: string, title: string,
  body: string, source: string,
): Promise<boolean> {
  // Poarta acordului creatorului: propunerile de cod și rapoartele de
  // aprobare/respingere se creează DOAR prin acțiunile dedicate
  // (proposeCodePatch / decideCodeProposal, creator verificat), niciodată
  // prin memoria generică sau importul workspace — altfel o intrare
  // importată ar putea purta direct starea aprobat_creator/commit.
  if (agent === "administrator-cod" || kind === "propunere_cod" ||
      kind === "raport_aprobare_cod" ||
      kind === "lectie_respingere_cod") return false;
  const db = ctx.db<typeof schema>();
  const cleanTitle = title.slice(0, 240);
  const cleanBody = body.slice(0, 1600);
  const hash = hashText(`${agent}|${kind}|${cleanTitle}|${cleanBody}`);
  const existing = await db.select({ id: schema.agentMemory.id })
    .from(schema.agentMemory)
    .where(eq(schema.agentMemory.hash, hash)).limit(1);
  // Aceeași memorie nu își reîmprospătează data: „actualizat” în
  // Dezvoltator înseamnă conținut nou, nu doar un ciclu care a trecut.
  if (existing[0]) return false;
  const now = new Date();
  await db.insert(schema.agentMemory).values({
    agent, kind, title: cleanTitle, body: cleanBody,
    source: source.slice(0, 240), hash, createdAt: now, updatedAt: now,
  });
  return true;
}

const EVENT_AGENTS: Array<[RegExp, string[]]> = [
  [/neanes_martirii/, ["martirii", "martirii-initiale", "cadente", "sintaxa"]],
  [/neanes_silaba/, ["text", "ortografie-greaca", "ortografie-romana", "sintaxa"]],
  [/neanes_asezare/, ["asezare", "gorgon-klasma", "paleta-contextuala", "sintaxa"]],
  [/neanes/, ["sintaxa", "paleta-contextuala", "asezare", "text"]],
  [/sintaxa_acceptata/, ["sintaxa", "paleta-contextuala"]],
  [/sintaxa_ignorata|sugestie_respinsa|propunere_respinsa/, ["sintaxa", "paleta-contextuala", "corpus"]],
  [/sugestie_acceptata|propunere_confirmata/, ["sintaxa", "corpus"]],
  [/martiri/, ["martirii", "martirii-initiale", "cadente"]],
  [/preset|reglaj|asezare/, ["asezare", "gorgon-klasma", "paleta-contextuala"]],
  [/formatare_pagina/, ["paginatie-neanes", "asezare-neume", "text-silabe-formatare", "randare-finala"]],
  [/asezare_pagina|justify/, ["spatiere-justify", "paginatie-neanes"]],
  [/silaba|text/, ["text", "ortografie-greaca", "ortografie-romana"]],
  [/corect/, ["asezare", "text", "corpus"]],
  [/neuma_|inserat|stergere|mutat/, ["sintaxa", "paleta-contextuala"]],
  [/diortos|glosar|fraza/, ["corpus", "glosar"]],
];

export async function rememberFromLearningEvent(
  ctx: Ctx, kind: string, summary: string,
): Promise<void> {
  const rejected = /respins|ignorata/.test(kind);
  const accepted = /acceptata|confirmata/.test(kind);
  const memoryKind = rejected ? "decizie_respinsa"
    : accepted ? "decizie_acceptata"
    : /preset/.test(kind) ? "preset" : "corectie";
  const agents = new Set<string>();
  for (const [pattern, ids] of EVENT_AGENTS) {
    if (pattern.test(kind)) ids.forEach((id) => agents.add(id));
  }
  if (agents.size === 0) agents.add("corpus");
  for (const agent of agents) {
    await rememberAgent(ctx, agent, memoryKind,
      `${kind}: ${summary.slice(0, 160)}`, summary,
      "corecție/alegere confirmată de Stefan");
  }
}

export async function syncAgentMemory(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const lessons = await db.select().from(schema.trainingLessons)
    .orderBy(desc(schema.trainingLessons.id)).limit(400);
  for (const lesson of lessons) {
    await rememberAgent(ctx, lesson.agent, "lectie", lesson.title,
      lesson.body, lesson.citation);
  }
  const presets = await db.select().from(schema.placementPresets);
  for (const preset of presets) {
    if (preset.status !== "confirmat" && preset.status !== "corectat") continue;
    const body = `${preset.comboKey}: ${preset.offsetSteps} trepte (${preset.status}, ${preset.samples} probe)`;
    await rememberAgent(ctx, "asezare", "preset", `Preset ${preset.comboKey}`, body, "preset confirmat de Stefan");
    await rememberAgent(ctx, "gorgon-klasma", "preset", `Preset ${preset.comboKey}`, body, "preset confirmat de Stefan");
    await rememberAgent(ctx, "paleta-contextuala", "preset", `Preset ${preset.comboKey}`, body, "preset confirmat de Stefan");
  }
  const agents = await db.select().from(schema.trainingAgents);
  for (const agent of agents) {
    if (agent.evalScore === null) continue;
    await rememberAgent(ctx, agent.id, "scor",
      `Scor ${agent.evalScore}% — ${agent.evalLabel}`,
      `Nivel ${agent.level}; scor anterior ${agent.prevEvalScore ?? "nemăsurat"}; ${agent.lessons} lecții, ${agent.runs} cicluri.`,
      "evaluare obiectivă pe date reale");
  }
  const events = await db.select().from(schema.learningEvents)
    .orderBy(desc(schema.learningEvents.id)).limit(80);
  for (const event of events) {
    await rememberFromLearningEvent(ctx, event.kind, event.summary);
  }
}

export async function agentMemoryEntries(
  ctx: Ctx, agents: string[], limit = 60,
) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.agentMemory)
    .orderBy(desc(schema.agentMemory.updatedAt)).limit(600);
  return rows.filter((r) => agents.length === 0 || agents.includes(r.agent))
    .slice(0, limit).map((r) => ({
      id: r.id, agent: r.agent, kind: r.kind, title: r.title,
      body: r.body, source: r.source,
      updatedAt: r.updatedAt.toISOString(),
    }));
}

// ---- Antologia liturgică (812 p.): antrenare simultană pe domenii --
// Stefan: „Cere să se antreneze pe documentul cu cântările liturgice”
// și apoi antrenarea simultană, fără acord la fiecare ciclu, dar
// curentă. Datele reale: ~/workspace/psaltic-corpus/cantari-liturgice/
// — maparea fonturilor BZ/MK (sigur 54,22%, probabil 45,77%;
// încrederea e pondere, nu filtru: sigur=1, probabil=0,5) și
// exemplele extrase (sintaxă 82.066, cadențe 9.437, martirii 16.254,
// silabă–neumă 99.600, formatare 7.191). scripts/aggregate-liturgy.py
// le agregă în server/src/liturgy-data.json pe loturi de 50 de
// pagini, cu tiparele frecvente, pagina sursă și scorul cumulat
// măsurat pe setul-test (paginile %10==0, neatins la antrenare).
//
// Fiecare domeniu avansează în același ciclu, cu marker și progres
// proprii. Dacă scorul unui domeniu scade pe setul-test, doar lotul
// acelui domeniu e ținut; celelalte domenii se aplică în continuare.
export const LITURGY_SLUG = "louka-liturghier-grec";
export const LITURGY_PRIORITY_AGENTS = [
  "sintaxa", "formule-cadenta", "martirii", "text",
  "paginatie-neanes", "asezare-neume", "text-silabe-formatare",
  "randare-finala",
];

type LiturgyDomain = "sintaxa" | "cadente" | "martirii" | "text" | "formatare";
const LITURGY_DOMAINS: Array<{
  domain: LiturgyDomain; label: string; agents: string[];
}> = [
  { domain: "sintaxa", label: "Sintaxă", agents: ["sintaxa", "paleta-contextuala"] },
  { domain: "cadente", label: "Cadențe", agents: ["formule-cadenta", "cadente"] },
  { domain: "martirii", label: "Martirii", agents: ["martirii", "martirii-initiale"] },
  { domain: "text", label: "Text (silabă–neumă)", agents: ["text", "text-silabe-formatare"] },
  { domain: "formatare", label: "Formatare", agents: ["paginatie-neanes", "asezare-neume", "randare-finala"] },
];

type LiturgyBatch = {
  index: number; pageStart: number; pageEnd: number; scorePages: number;
  counts: Record<LiturgyDomain, {
    examples: number; weighted: number; sigur: number;
    probabil: number; testExcluded: number;
  }>;
  patterns: Record<LiturgyDomain, Array<{
    pattern: string; count: number; weighted: number; page: number;
  }>>;
  scores: Record<LiturgyDomain, {
    before: number; after: number; testSamples: number; label: string;
  }>;
};
const LITURGY = liturgyData as unknown as {
  meta: {
    pages: number; batchPages: number; scorePages: number;
    testPages: number; trainTotal: number; testTotal: number;
    confidence: {
      sigurPct: number; probabilPct: number;
      weightSigur: number; weightProbabil: number;
    };
    totals: Record<LiturgyDomain, { train: number; test: number }>;
  };
  batches: LiturgyBatch[];
};

type LiturgyLegacyMarker = {
  batch: number; pageStart: number; pageEnd: number; scorePages: number;
  examples: number; testExcluded: number;
  counts: LiturgyBatch["counts"]; scores: LiturgyBatch["scores"];
};

type LiturgyDomainMarker = {
  domain: LiturgyDomain;
  batch: number; pageStart: number; pageEnd: number; scorePages: number;
  examples: number; testExcluded: number;
  count: LiturgyBatch["counts"][LiturgyDomain];
  score: LiturgyBatch["scores"][LiturgyDomain];
};

type LiturgyDomainCandidate = {
  domain: LiturgyDomain;
  label: string;
  agents: string[];
  batch: LiturgyBatch | null;
  batchesImportedBefore: number;
  batchesImportedAfter: number;
  pagesProcessedBefore: number;
  pagesProcessedAfter: number;
  examplesBefore: number;
  examplesAfter: number;
  examplesApplied: number;
  testExcludedApplied: number;
  scoreBefore: number;
  scoreAfter: number;
  held: boolean;
  complete: boolean;
  progressPercent: number;
  memories: CandidateMemory[];
  summary: string;
};

function formatScore(value: number): string {
  return value.toLocaleString("ro-RO", { maximumFractionDigits: 2 });
}

// Markerii vechi (`lot_liturgic`) acopereau toate domeniile deodată;
// sunt citiți ca progres pentru fiecare domeniu. Markerii noi
// (`lot_liturgic_domeniu`) permit avansarea și ținerea separată.
async function liturgyDomainMarkers(
  ctx: Ctx,
): Promise<Map<LiturgyDomain, LiturgyDomainMarker[]>> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.agentMemory)
    .where(inArray(schema.agentMemory.kind, ["lot_liturgic", "lot_liturgic_domeniu"]));
  const byDomain = new Map<LiturgyDomain, Map<number, LiturgyDomainMarker>>();
  for (const { domain } of LITURGY_DOMAINS) {
    byDomain.set(domain, new Map());
  }
  // Întâi markerii pe domeniu, apoi cei vechi: la același lot,
  // markerul pe domeniu e cel precis.
  const ordered = [...rows].sort((a, b) =>
    (a.kind === "lot_liturgic_domeniu" ? 0 : 1)
    - (b.kind === "lot_liturgic_domeniu" ? 0 : 1));
  for (const row of ordered) {
    try {
      if (row.kind === "lot_liturgic_domeniu") {
        const marker = JSON.parse(row.body) as LiturgyDomainMarker;
        const domainMap = byDomain.get(marker.domain);
        if (domainMap && !domainMap.has(marker.batch)) {
          domainMap.set(marker.batch, marker);
        }
      } else {
        const legacy = JSON.parse(row.body) as LiturgyLegacyMarker;
        for (const { domain } of LITURGY_DOMAINS) {
          const domainMap = byDomain.get(domain);
          if (!domainMap || domainMap.has(legacy.batch)) continue;
          domainMap.set(legacy.batch, {
            domain,
            batch: legacy.batch,
            pageStart: legacy.pageStart,
            pageEnd: legacy.pageEnd,
            scorePages: legacy.scorePages,
            examples: legacy.counts[domain].examples,
            testExcluded: legacy.counts[domain].testExcluded,
            count: legacy.counts[domain],
            score: legacy.scores[domain],
          });
        }
      }
    } catch { /* marker vechi, fără JSON */ }
  }
  const result = new Map<LiturgyDomain, LiturgyDomainMarker[]>();
  for (const { domain } of LITURGY_DOMAINS) {
    result.set(domain, [...(byDomain.get(domain)?.values() ?? [])]
      .sort((a, b) => a.batch - b.batch));
  }
  return result;
}

function prepareLiturgyDomain(
  domain: LiturgyDomain,
  markersByDomain: Map<LiturgyDomain, LiturgyDomainMarker[]>,
): LiturgyDomainCandidate {
  const meta = LITURGY_DOMAINS.find((d) => d.domain === domain);
  const label = meta?.label ?? domain;
  const agents = meta?.agents ?? [];
  const markers = markersByDomain.get(domain) ?? [];
  const last = markers[markers.length - 1];
  const examplesBefore = markers.reduce((sum, marker) => sum + marker.examples, 0);
  const pagesProcessedBefore = last?.pageEnd ?? 0;
  const nextIndex = markers.length > 0
    ? Math.max(...markers.map((marker) => marker.batch)) + 1 : 0;
  const batch = LITURGY.batches[nextIndex] ?? null;
  const total = LITURGY.meta.totals[domain].train;
  if (!batch) {
    const score = last?.score.after
      ?? LITURGY.batches[LITURGY.batches.length - 1]?.scores[domain].after ?? 0;
    return {
      domain, label, agents, batch: null,
      batchesImportedBefore: markers.length,
      batchesImportedAfter: markers.length,
      pagesProcessedBefore,
      pagesProcessedAfter: pagesProcessedBefore,
      examplesBefore,
      examplesAfter: examplesBefore,
      examplesApplied: 0,
      testExcludedApplied: 0,
      scoreBefore: score,
      scoreAfter: score,
      held: false,
      complete: true,
      progressPercent: total > 0 ? Math.min(100, examplesBefore / total * 100) : 100,
      memories: [],
      summary: `${label}: import integral (${markers.length}/${LITURGY.batches.length} loturi, scor test ${formatScore(score)}%).`,
    };
  }

  const count = batch.counts[domain];
  const score = batch.scores[domain];
  const held = score.after < score.before - 0.001;
  const examplesAfter = held ? examplesBefore : examplesBefore + count.examples;
  const memories: CandidateMemory[] = [];
  if (!held) {
    for (const pattern of batch.patterns[domain]) {
      const body = JSON.stringify({
        page: pattern.page, batch: batch.index, domain,
        pattern: pattern.pattern, count: pattern.count,
        weighted: pattern.weighted, notes: pattern.count,
        lotExamples: count.examples,
      });
      for (const agent of agents) {
        memories.push({
          agent,
          kind: "exemplu_liturgic",
          title: `Cântări liturgice p.${pattern.page} (${label}): ${pattern.pattern}`,
          body,
          source: `antologia grecească a cântărilor liturgice (812 p.), p. ${pattern.page}; `
            + `tipar din ${pattern.count} exemple (pondere ${pattern.weighted}; `
            + "încrederea mapării BZ/MK e pondere: sigur=1, probabil=0,5)",
        });
      }
    }
    const marker: LiturgyDomainMarker = {
      domain,
      batch: batch.index,
      pageStart: batch.pageStart,
      pageEnd: batch.pageEnd,
      scorePages: batch.scorePages,
      examples: count.examples,
      testExcluded: count.testExcluded,
      count,
      score,
    };
    memories.push({
      agent: "corpus",
      kind: "lot_liturgic_domeniu",
      title: `Lot ${batch.index + 1}/${LITURGY.batches.length} cântări liturgice (${label}): paginile ${batch.pageStart}–${batch.pageEnd}, ${count.examples} exemple`,
      body: JSON.stringify(marker),
      source: `antologia grecească a cântărilor liturgice (812 p.), paginile ${batch.pageStart}–${batch.pageEnd}; domeniu ${label}`,
    });
  }

  return {
    domain, label, agents, batch,
    batchesImportedBefore: markers.length,
    batchesImportedAfter: held ? markers.length : markers.length + 1,
    pagesProcessedBefore,
    pagesProcessedAfter: held ? pagesProcessedBefore : batch.pageEnd,
    examplesBefore,
    examplesAfter,
    examplesApplied: held ? 0 : count.examples,
    testExcludedApplied: held ? 0 : count.testExcluded,
    scoreBefore: score.before,
    scoreAfter: score.after,
    held,
    complete: false,
    progressPercent: total > 0 ? Math.min(100, examplesAfter / total * 100) : 100,
    memories,
    summary: held
      ? `${label}: lotul ${batch.index + 1}/${LITURGY.batches.length} (paginile ${batch.pageStart}–${batch.pageEnd}) e ținut, fiindcă scorul pe setul-test ar scădea ${formatScore(score.before)}% → ${formatScore(score.after)}%; celelalte domenii continuă.`
      : `${label}: lotul ${batch.index + 1}/${LITURGY.batches.length} (paginile ${batch.pageStart}–${batch.pageEnd}) aplicat, ${count.examples.toLocaleString("ro-RO")} exemple, scor test ${formatScore(score.before)}% → ${formatScore(score.after)}%.`,
  };
}

async function importLiturgyBatchNow(ctx: Ctx): Promise<{
  imported: boolean; batch: number; batchesTotal: number;
  pageStart: number; pageEnd: number; examples: number;
  testExcluded: number; message: string;
  appliedDomains: string[]; heldDomains: string[];
  scores: Array<{ domain: string; label: string; before: number; after: number }>;
}> {
  await ensureAgents(ctx);
  await installTrainingSources(ctx);
  const markers = await liturgyDomainMarkers(ctx);
  // Toate domeniile își pregătesc candidatul în același ciclu.
  const candidates = await Promise.all(LITURGY_DOMAINS.map(async ({ domain }) =>
    prepareLiturgyDomain(domain, markers)));
  for (const candidate of candidates) {
    if (candidate.memories.length === 0) continue;
    const track = emptyTrackCandidate(candidate.domain);
    track.memories = candidate.memories;
    track.examples = candidate.examplesApplied;
    await commitTrackCandidate(ctx, track);
  }
  await refreshAgentCounts(ctx);
  const applied = candidates.filter((candidate) => candidate.examplesApplied > 0);
  const held = candidates.filter((candidate) => candidate.held);
  const completeBatches = Math.min(...candidates.map(
    (candidate) => candidate.batchesImportedAfter));
  const activeBatches = candidates.map((candidate) => candidate.batch)
    .filter((batch): batch is LiturgyBatch => batch !== null);
  const examples = applied.reduce((sum, candidate) => sum + candidate.examplesApplied, 0);
  const testExcluded = applied.reduce(
    (sum, candidate) => sum + candidate.testExcludedApplied, 0);
  const scores = candidates.map((candidate) => ({
    domain: candidate.domain,
    label: candidate.label,
    before: candidate.scoreBefore,
    after: candidate.scoreAfter,
  }));
  const allComplete = candidates.every((candidate) => candidate.complete);
  return {
    imported: applied.length > 0,
    batch: completeBatches,
    batchesTotal: LITURGY.batches.length,
    pageStart: activeBatches.length > 0
      ? Math.min(...activeBatches.map((batch) => batch.pageStart)) : 0,
    pageEnd: activeBatches.length > 0
      ? Math.max(...activeBatches.map((batch) => batch.pageEnd))
      : LITURGY.meta.pages,
    examples,
    testExcluded,
    appliedDomains: applied.map((candidate) => candidate.domain),
    heldDomains: held.map((candidate) => candidate.domain),
    scores,
    message: allComplete
      ? `Cântările liturgice sunt importate integral pe toate domeniile: `
        + `${LITURGY.batches.length} loturi, paginile 1–${LITURGY.meta.pages}, `
        + `${LITURGY.meta.trainTotal.toLocaleString("ro-RO")} exemple de antrenare; `
        + `setul-test (${LITURGY.meta.testTotal.toLocaleString("ro-RO")} exemple, paginile %10==0) rămâne neatins.`
      : `Cântări liturgice, simultan pe domenii: ${candidates.map((candidate) => candidate.summary).join(" ")} `
        + `${testExcluded.toLocaleString("ro-RO")} exemple de test excluse (paginile %10==0, neatins).`,
  };
}

// Importul lotului liturgic pe toate domeniile deodată, cu ținerea
// separată a domeniului al cărui scor ar scădea. Ciclul programat îl
// folosește prin piste; acțiunea rămâne pentru agent/verificare.
export async function importLiturgyBatch(ctx: Ctx) {
  return withTrainingLock(() => importLiturgyBatchNow(ctx));
}

// Import manual de exemple JSONL în schema reală a extracției
// (exemple-sintaxa/cadente/martirii/silaba-neuma/formatare.jsonl) sau
// generică (page/pagina + sequence). Setul-test se exclude întotdeauna.
export async function importLiturgyExamples(
  ctx: Ctx, args: { jsonl: string; filename?: string },
): Promise<{
  examples: number; notes: number; pages: number[]; skipped: number;
  testSkipped: number;
  scores: Array<{ agent: string; before: number | null; after: number | null }>;
  message: string;
}> {
  await ensureAgents(ctx);
  const db = ctx.db<typeof schema>();
  const scoreOf = async () => {
    const rows = await db.select().from(schema.trainingAgents);
    return new Map(rows.map((r) => [r.id, r.evalScore]));
  };
  const before = await scoreOf();
  const filename = (args.filename ?? "").toLowerCase();
  const fileDomain: LiturgyDomain | null = filename.includes("sintaxa")
    ? "sintaxa" : filename.includes("cadente") ? "cadente"
    : filename.includes("martirii") ? "martirii"
    : filename.includes("silaba") ? "text"
    : filename.includes("formatare") ? "formatare" : null;
  let examples = 0;
  let notesTotal = 0;
  let skipped = 0;
  let testSkipped = 0;
  const pagesSeen = new Set<number>();
  const lines = args.jsonl.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    .slice(0, 2000);
  for (const line of lines) {
    let row: Record<string, unknown>;
    try {
      row = JSON.parse(line) as Record<string, unknown>;
    } catch {
      skipped += 1;
      continue;
    }
    const pageRaw = row.pagina ?? row.page ?? row.sourcePage;
    const page = typeof pageRaw === "number" ? Math.round(pageRaw)
      : Number.parseInt(String(pageRaw ?? ""), 10);
    if (!Number.isFinite(page) || page < 1) {
      skipped += 1;
      continue;
    }
    if (row.set === "test" || page % 10 === 0) {
      testSkipped += 1;
      continue;
    }
    const domain: LiturgyDomain = fileDomain
      ?? (Array.isArray(row.formula) ? "cadente"
        : Array.isArray(row.coloane) ? "formatare"
        : row.eticheta_normalizata || row.token && row.zona ? "martirii"
        : row.silaba_curata || row.tip === "melisma" ? "text"
        : "sintaxa");
    const conf = String(row.incredere_minima ?? row.incredere ?? "probabil");
    const weight = conf === "sigur" ? 1 : 0.5;
    const asText = (value: unknown) => Array.isArray(value)
      ? value.filter(Boolean).map(String).join(" → ")
      : typeof value === "string" ? value : "";
    const pattern = domain === "sintaxa"
      ? `${asText(row.baza_context ?? row.context)} → ${String(row.baza_tinta ?? row.tinta ?? "")}`
      : domain === "cadente"
        ? `cadență pe ${String(row.nota_martirie ?? "fără notă")}: ${asText(row.formula_baza ?? row.formula)}`
        : domain === "martirii"
          ? `${String(row.eticheta_normalizata ?? row.token ?? "martirie")} (nota ${String(row.nota ?? "fără notă")}, ${String(row.zona ?? "?")} de rând)`
          : domain === "text"
            ? row.tip === "melisma"
              ? `melismă de ${String(row.melisma_lungime_rulare ?? "?")} coloane pe ${String(row.baza_cantitativa ?? "")}`
              : `silaba «${String(row.silaba_curata ?? row.silaba ?? "")}» pe ${String(row.baza_cantitativa ?? row.neuma ?? "")}`
            : `rând de ${String(row.n_coloane ?? "?")} coloane, dx median ${String(row.dx_median_pt ?? "?")} pt`;
    const notes = domain === "formatare"
      ? Number(row.n_coloane ?? 0) || 0 : 1;
    const agents = LITURGY_DOMAINS.find((d) => d.domain === domain)?.agents
      ?? ["sintaxa"];
    const body = JSON.stringify({
      page, domain, pattern: pattern.slice(0, 600), notes,
      weight, confidence: conf,
    });
    for (const agent of agents) {
      await rememberAgent(ctx, agent, "exemplu_liturgic",
        `Cântări liturgice p.${page}: ${pattern}`.slice(0, 240), body,
        `antologia grecească a cântărilor liturgice (812 p.), p. ${page}; `
        + `încredere ${conf} (pondere ${weight})`);
    }
    examples += 1;
    notesTotal += notes;
    pagesSeen.add(page);
  }
  if (examples > 0) {
    const [source] = await db.select().from(schema.trainingSources)
      .where(eq(schema.trainingSources.slug, LITURGY_SLUG)).limit(1);
    if (source) {
      await db.update(schema.trainingSources).set({
        pagesProcessed: Math.max(source.pagesProcessed,
          Math.min(LITURGY.meta.pages, Math.max(...pagesSeen))),
        status: "in_citire", updatedAt: new Date(),
      }).where(eq(schema.trainingSources.id, source.id));
    }
    await evaluateAgents(ctx);
  }
  const after = await scoreOf();
  return {
    examples, notes: notesTotal,
    pages: [...pagesSeen].sort((a, b) => a - b), skipped, testSkipped,
    scores: LITURGY_PRIORITY_AGENTS.map((agent) => ({
      agent, before: before.get(agent) ?? null,
      after: after.get(agent) ?? null,
    })),
    message: examples > 0
      ? `Antologie liturgică: ${examples} exemple din ${pagesSeen.size} pagini `
        + `au intrat în memoria activă a subagenților prioritari`
        + `${testSkipped ? `; ${testSkipped} exemple de test excluse (paginile %10==0, neatins)` : ""}`
        + `${skipped ? `; ${skipped} rânduri sărite (fără pagină/JSON invalid)` : ""}.`
      : "Niciun exemplu valid de antrenare: fiecare rând JSONL trebuie să aibă "
        + "pagina sursă (pagina/page) și să nu fie din setul-test (paginile %10==0).",
  };
}

// ---- Pistele simultane: documente curente, teorie, Neanes ----------
// Fiecare pistă își pregătește candidatul fără să scrie în baza de
// date. Ciclul le pornește pe toate împreună, le evaluează și abia
// apoi comite componentele al căror scor nu scade.

async function currentLessonCandidate(
  ctx: Ctx,
  lesson: Omit<CandidateLesson, "searchText">,
): Promise<CandidateLesson | null> {
  const db = ctx.db<typeof schema>();
  const hash = hashText(lesson.body);
  const existing = await db.select().from(schema.trainingLessons)
    .where(eq(schema.trainingLessons.title, lesson.title))
    .orderBy(desc(schema.trainingLessons.id)).limit(1);
  if (existing[0]?.searchText.includes(`hash:${hash}`)) return null;
  return {
    ...lesson,
    searchText: `${normalizeSearch(`${lesson.title} ${lesson.body}`)} hash:${hash}`,
  };
}

// ---- Citire și copie: perechi imagine/PDF → structură ---------------
// Scopul datelor, precizat de Stefan: capacitatea de a citi
// partitura și de a genera copia ei editabilă, randată funcțional.
// Eficiența scrierii rămâne întâi; scrierea după imagini începe
// serios după antrenament. Acum datele se pregătesc corect:
// predicția inițială e înghețată la transcriere, copia verificată de
// Stefan e adevărul de comparație, splitul train/test se alege la
// intrarea perechii, iar setul-test nu intră niciodată în antrenare.

type ReadingPairView = {
  id: number | null;
  documentId: number;
  title: string;
  mode: string;
  documentStatus: string;
  verified: boolean;
  split: "train" | "test";
  sourceKind: string;
  filename: string;
  pageCount: number;
  prediction: ScoreEl[] | null;
  elements: ScoreEl[];
  legacy: boolean;
};

function parseScoreElements(json: string): ScoreEl[] {
  try {
    const parsed = JSON.parse(json) as unknown;
    return Array.isArray(parsed) ? parsed as ScoreEl[] : [];
  } catch {
    return [];
  }
}

async function readingPairViews(ctx: Ctx): Promise<ReadingPairView[]> {
  const db = ctx.db<typeof schema>();
  const [pairs, docs] = await Promise.all([
    db.select().from(schema.readingPairs).orderBy(asc(schema.readingPairs.id)),
    db.select().from(schema.documents).orderBy(asc(schema.documents.id)),
  ]);
  const docById = new Map(docs.map((doc) => [doc.id, doc]));
  const views: ReadingPairView[] = [];
  const pairedDocumentIds = new Set<number>();
  for (const pair of pairs) {
    const doc = docById.get(pair.documentId);
    if (!doc) continue;
    pairedDocumentIds.add(doc.id);
    views.push({
      id: pair.id,
      documentId: doc.id,
      title: doc.title,
      mode: doc.mode,
      documentStatus: doc.status,
      verified: doc.status === "verified",
      split: pair.split === "test" ? "test" : "train",
      sourceKind: pair.sourceKind,
      filename: pair.filename,
      pageCount: pair.pageCount,
      prediction: pair.predictionJson ? parseScoreElements(pair.predictionJson) : null,
      elements: parseScoreElements(doc.elementsJson),
      legacy: false,
    });
  }
  // Documentele transcrise înainte de tabelul perechilor au imaginea
  // sursă, dar nu predicția înghețată. Intră ca perechi vechi,
  // candidate pentru verificare și antrenare viitoare, fără scor
  // inventat din structura curentă.
  const legacyDocs = docs.filter((doc) =>
    doc.sourceImageKey && !pairedDocumentIds.has(doc.id));
  legacyDocs.forEach((doc, index) => {
    const sequence = pairs.length + index;
    views.push({
      id: null,
      documentId: doc.id,
      title: doc.title,
      mode: doc.mode,
      documentStatus: doc.status,
      verified: doc.status === "verified",
      split: sequence % 5 === 4 ? "test" : "train",
      sourceKind: "image",
      filename: doc.sourceLabel,
      pageCount: 1,
      prediction: null,
      elements: parseScoreElements(doc.elementsJson),
      legacy: true,
    });
  });
  return views.sort((a, b) => a.documentId - b.documentId);
}

async function ensureReadingPairs(ctx: Ctx): Promise<ReadingPairView[]> {
  const db = ctx.db<typeof schema>();
  const views = await readingPairViews(ctx);
  const now = new Date();
  for (const view of views) {
    if (view.legacy) {
      const [doc] = await db.select().from(schema.documents)
        .where(eq(schema.documents.id, view.documentId)).limit(1);
      await db.insert(schema.readingPairs).values({
        documentId: view.documentId,
        sourceKind: view.sourceKind,
        filename: view.filename.slice(0, 300),
        sourcePagesJson: JSON.stringify(doc?.sourceImageKey ? [doc.sourceImageKey] : []),
        pageCount: view.pageCount,
        predictionJson: "",
        predictionHash: "",
        split: view.split,
        status: view.verified ? "verificat" : "candidat",
        createdAt: now,
        updatedAt: now,
      });
    } else if (view.id !== null) {
      await db.update(schema.readingPairs).set({
        status: view.verified ? "verificat" : "candidat",
        updatedAt: now,
      }).where(eq(schema.readingPairs.id, view.id));
    }
  }
  return readingPairViews(ctx);
}

async function readingTestDocumentIds(ctx: Ctx): Promise<Set<number>> {
  const views = await readingPairViews(ctx);
  return new Set(views.filter((view) => view.split === "test")
    .map((view) => view.documentId));
}

type ReadingScore = {
  neumeOk: number; neumeTotal: number;
  martyriaOk: number; martyriaTotal: number;
  syllableOk: number; syllableTotal: number;
};

function compareReadingPrediction(
  verified: ScoreEl[], prediction: ScoreEl[],
): ReadingScore {
  const verifiedNotes = verified.filter((el) => el.type === "note");
  const predictedNotes = prediction.filter((el) => el.type === "note");
  const verifiedMartyriae = verified.filter(
    (el) => el.type === "martyria" || el.type === "modekey");
  const predictedMartyriae = prediction.filter(
    (el) => el.type === "martyria" || el.type === "modekey");
  const normSyllable = (value?: string) =>
    (value ?? "").normalize("NFC").trim().toLowerCase();
  const score: ReadingScore = {
    neumeOk: 0,
    neumeTotal: Math.max(verifiedNotes.length, predictedNotes.length),
    martyriaOk: 0,
    martyriaTotal: Math.max(verifiedMartyriae.length, predictedMartyriae.length),
    syllableOk: 0,
    syllableTotal: 0,
  };
  verifiedNotes.forEach((el, index) => {
    if (predictedNotes[index]?.q === el.q) score.neumeOk += 1;
    if (el.lyrics?.trim()) {
      score.syllableTotal += 1;
      if (normSyllable(predictedNotes[index]?.lyrics) === normSyllable(el.lyrics)) {
        score.syllableOk += 1;
      }
    }
  });
  verifiedMartyriae.forEach((el, index) => {
    if ((predictedMartyriae[index]?.note || "Pa") === (el.note || "Pa")) {
      score.martyriaOk += 1;
    }
  });
  return score;
}

function readingPercent(ok: number, total: number): number | null {
  return total > 0 ? Math.round(ok / total * 1000) / 10 : null;
}

function summarizeReadingPairs(views: ReadingPairView[]) {
  const verified = views.filter((view) => view.verified);
  const train = views.filter((view) => view.split === "train");
  const test = views.filter((view) => view.split === "test");
  const verifiedTrain = train.filter((view) => view.verified);
  const verifiedTest = test.filter((view) => view.verified);
  const scoreFor = (items: ReadingPairView[]) => {
    const total: ReadingScore = {
      neumeOk: 0, neumeTotal: 0, martyriaOk: 0, martyriaTotal: 0,
      syllableOk: 0, syllableTotal: 0,
    };
    let measuredPairs = 0;
    for (const view of items) {
      if (!view.prediction) continue;
      measuredPairs += 1;
      const score = compareReadingPrediction(view.elements, view.prediction);
      total.neumeOk += score.neumeOk;
      total.neumeTotal += score.neumeTotal;
      total.martyriaOk += score.martyriaOk;
      total.martyriaTotal += score.martyriaTotal;
      total.syllableOk += score.syllableOk;
      total.syllableTotal += score.syllableTotal;
    }
    const ok = total.neumeOk + total.martyriaOk + total.syllableOk;
    const all = total.neumeTotal + total.martyriaTotal + total.syllableTotal;
    return {
      measuredPairs,
      neumePercent: readingPercent(total.neumeOk, total.neumeTotal),
      martyriaPercent: readingPercent(total.martyriaOk, total.martyriaTotal),
      syllablePercent: readingPercent(total.syllableOk, total.syllableTotal),
      overallPercent: readingPercent(ok, all),
      neumeOk: total.neumeOk, neumeTotal: total.neumeTotal,
      martyriaOk: total.martyriaOk, martyriaTotal: total.martyriaTotal,
      syllableOk: total.syllableOk, syllableTotal: total.syllableTotal,
    };
  };
  const testScore = scoreFor(verifiedTest);
  const trainScore = scoreFor(verifiedTrain);
  // Generarea copiei: structura verificată trebuie să fie completă
  // pentru randare funcțională (neume cunoscute prin q, martirii cu
  // notă/rădăcină, silabă sau melismă pe fiecare neumă).
  let renderOk = 0;
  let renderTotal = 0;
  for (const view of verified) {
    for (const el of view.elements) {
      if (el.type === "note") {
        renderTotal += 2;
        if (el.q && !el.uncertain) renderOk += 1;
        if (el.lyrics || el.melisma || el.q === "Cross" || el.q === "Breath") {
          renderOk += 1;
        }
      } else if (el.type === "martyria" || el.type === "modekey") {
        renderTotal += 1;
        if (el.note && (el as { rootSign?: string }).rootSign) renderOk += 1;
      }
    }
  }
  return {
    pairsTotal: views.length,
    candidatePairs: views.length - verified.length,
    verifiedPairs: verified.length,
    trainPairs: train.length,
    testPairs: test.length,
    verifiedTrainPairs: verifiedTrain.length,
    verifiedTestPairs: verifiedTest.length,
    predictionSnapshots: views.filter((view) => view.prediction).length,
    legacyPairs: views.filter((view) => view.legacy || !view.prediction).length,
    pagesTotal: views.reduce((sum, view) => sum + view.pageCount, 0),
    uncertainNotes: views.filter((view) => !view.verified)
      .reduce((sum, view) => sum + view.elements.filter((el) => el.uncertain).length, 0),
    testScore,
    trainScore,
    renderPercent: readingPercent(renderOk, renderTotal),
    renderOk,
    renderTotal,
    method: testScore.measuredPairs > 0
      ? "predicția inițială înghețată, comparată element cu element cu copia verificată de Stefan, numai pe perechile test"
      : "nemăsurat încă: scorul apare după prima pereche test verificată cu predicție înghețată",
    pairs: views.slice(-12).reverse().map((view) => {
      const score = view.verified && view.prediction
        ? compareReadingPrediction(view.elements, view.prediction) : null;
      const ok = score ? score.neumeOk + score.martyriaOk + score.syllableOk : 0;
      const total = score
        ? score.neumeTotal + score.martyriaTotal + score.syllableTotal : 0;
      return {
        documentId: view.documentId,
        title: view.title,
        split: view.split,
        status: view.verified ? "verificat" : "candidat",
        sourceKind: view.sourceKind,
        pageCount: view.pageCount,
        hasPrediction: Boolean(view.prediction),
        scorePercent: score ? readingPercent(ok, total) : null,
      };
    }),
  };
}

async function prepareReadingTrack(
  ctx: Ctx, views: ReadingPairView[],
  datasetImport: ReadingDatasetImportResult,
): Promise<TrackCandidate> {
  const candidate = emptyTrackCandidate("citire-copie");
  const summary = summarizeReadingPairs(views);
  const db = ctx.db<typeof schema>();
  const [previousMarker] = await db.select().from(schema.agentMemory)
    .where(and(
      eq(schema.agentMemory.kind, "ciclu_antrenare"),
      eq(schema.agentMemory.agent, "pista:citire-copie"),
    )).limit(1);
  let previousScore: number | null = null;
  let previousScoreKind = "";
  if (previousMarker) {
    try {
      const parsed = JSON.parse(previousMarker.body) as {
        scoreAfter?: number | null; scoreKind?: string;
      };
      previousScore = parsed.scoreAfter ?? null;
      previousScoreKind = parsed.scoreKind ?? "";
    } catch { /* marker vechi */ }
  }
  // Două scoruri distincte, niciodată amestecate: acuratețea modelului
  // (predicție înghețată vs copie verificată) când există; altfel
  // acoperirea structurii de test a setului imagine→structură.
  const modelScore = summary.testScore.overallPercent;
  const datasetScore = READING_DATASET.test.structureScore.overallPercent;
  candidate.scoreKind = modelScore !== null
    ? "model-citire" : "structura-test-set";
  candidate.scoreAfter = modelScore ?? datasetScore;
  candidate.scoreBefore = previousScoreKind === candidate.scoreKind
    ? previousScore ?? candidate.scoreAfter : candidate.scoreAfter;
  candidate.progressPercent = datasetImport.status === "eroare" ? 0 : 100;
  candidate.examples = datasetImport.trainPairs;
  candidate.lessonsAdded = datasetImport.lessonsAdded;
  candidate.memoriesAdded = datasetImport.memoriesAdded;
  candidate.held = previousScoreKind === "model-citire"
    && previousScore !== null && modelScore !== null
    && modelScore < previousScore - 0.01;

  const memories: CandidateMemory[] = [];
  for (const view of views.filter((item) => item.verified && item.split === "train")) {
    const notes = view.elements.filter((el) => el.type === "note");
    const martyriae = view.elements.filter(
      (el) => el.type === "martyria" || el.type === "modekey");
    const syllables = notes.filter((el) => el.lyrics).length;
    const sequence = notes.slice(0, 80).map((el) => el.q ?? "?").join(" → ");
    const martyriaNotes = martyriae.map((el) => el.note ?? "?").join(", ");
    const body = `Pereche verificată imagine/PDF → structură pentru citire și generarea copiei editabile: «${view.title}»${view.mode ? `, glas ${view.mode}` : ""}, ${view.pageCount} pagini, ${notes.length} neume, ${martyriae.length} martirii (${martyriaNotes || "fără martirii"}), ${syllables} silabe. Începutul structurii verificate: ${sequence || "gol"}.`;
    for (const agent of candidate.agents) {
      memories.push({
        agent,
        kind: "pereche_citire_verificata",
        title: `Citire verificată: ${view.title}`,
        body,
        source: `${view.filename || "imagine/PDF încărcat"}; pereche train verificată de Stefan`,
      });
    }
  }
  if (summary.candidatePairs > 0) {
    memories.push({
      agent: "evaluare",
      kind: "perechi_citire_candidate",
      title: `Perechi de citire candidate: ${summary.candidatePairs}`,
      body: `${summary.candidatePairs} perechi imagine/PDF → structură așteaptă verificarea lui Stefan; ${summary.verifiedTrainPairs} perechi train verificate pot antrena citirea/generarea, ${summary.verifiedTestPairs} perechi test verificate măsoară scorul fără să intre în antrenare.`,
      source: "inventarul perechilor de citire din Kratima",
    });
  }
  candidate.memories = candidate.held ? [] : memories;
  const scoreText = summary.testScore.overallPercent === null
    ? "acuratețea modelului de citire e nemăsurată încă (trebuie o pereche test verificată cu predicție înghețată)"
    : `acuratețe model test ${formatScore(summary.testScore.overallPercent)}% (neume ${summary.testScore.neumePercent === null ? "—" : `${formatScore(summary.testScore.neumePercent)}%`}, martirii ${summary.testScore.martyriaPercent === null ? "—" : `${formatScore(summary.testScore.martyriaPercent)}%`}, silabe ${summary.testScore.syllablePercent === null ? "—" : `${formatScore(summary.testScore.syllablePercent)}%`})`;
  candidate.summary = `Citire și copie: scopul datelor e citirea imaginii/PDF-ului și generarea copiei editabile randate. `
    + `${datasetImport.summary} `
    + `În aplicație: ${summary.pairsTotal} perechi (${summary.candidatePairs} candidate, ${summary.verifiedTrainPairs} train verificate, ${summary.verifiedTestPairs} test verificate, ${summary.pagesTotal} pagini); ${scoreText}; `
    + `structură verificată completă pentru randare: ${summary.renderPercent === null ? "nemăsurat" : `${formatScore(summary.renderPercent)}%`}. `
    + (candidate.held
      ? `Actualizarea memoriei de citire e ținută, fiindcă scorul test a scăzut ${formatScore(previousScore ?? 0)}% → ${formatScore(summary.testScore.overallPercent ?? 0)}%. `
      : "")
    + "Eficiența scrierii rămâne întâi; scrierea după imagini începe serios după antrenament, datele se pregătesc acum.";
  return candidate;
}

async function prepareDocumentTrack(
  ctx: Ctx, trackId: TrainingTrackId,
  beforeAgents: Array<typeof schema.trainingAgents.$inferSelect>,
  excludedDocumentIds: Set<number> = new Set(),
): Promise<TrackCandidate> {
  const db = ctx.db<typeof schema>();
  const [allDocs, allEvents, presets] = await Promise.all([
    db.select().from(schema.documents),
    db.select().from(schema.learningEvents)
      .orderBy(desc(schema.learningEvents.id)).limit(120),
    db.select().from(schema.placementPresets),
  ]);
  // Setul-test de citire rămâne neatins: nici structura, nici
  // evenimentele lui nu intră în antrenarea celorlalte piste.
  const docs = allDocs.filter((doc) => !excludedDocumentIds.has(doc.id));
  const events = allEvents.filter((event) =>
    event.documentId === null || !excludedDocumentIds.has(event.documentId));
  const candidate = emptyTrackCandidate(trackId);
  const attach = new Map<string, number>();
  const sequences = new Map<string, number>();
  const contexts = new Map<string, number>();
  const finalSequences = new Map<string, number>();
  let notes = 0;
  let aligned = 0;
  let melismas = 0;
  let syllables = 0;
  let uncertain = 0;
  let martyriae = 0;
  let closedPhrases = 0;
  let totalPhrases = 0;
  let gorgonTop = 0;
  let gorgonBottom = 0;
  let spacingOk = 0;
  const bump = (map: Map<string, number>, key: string) => {
    map.set(key, (map.get(key) ?? 0) + 1);
  };
  for (const doc of docs) {
    try {
      const setup = JSON.parse(doc.pageSetupJson || "{}") as Record<string, unknown>;
      if ((setup.neumeGapMm === undefined || setup.neumeGapMm === 2)
        && setup.justify !== false) spacingOk += 1;
    } catch { /* setări vechi, fără JSON valid */ }
    let elements: ScoreEl[] = [];
    try {
      const parsed = JSON.parse(doc.elementsJson) as unknown;
      if (Array.isArray(parsed)) elements = parsed as ScoreEl[];
    } catch { continue; }
    let prevQ = "";
    let phrase: string[] = [];
    let inPhrase = false;
    const flushPhrase = () => {
      if (phrase.length >= 3) bump(finalSequences, phrase.slice(-3).join(" → "));
      phrase = [];
      inPhrase = false;
    };
    for (const el of elements) {
      if (el.type !== "note" || !el.q || el.q === "Cross" || el.q === "Breath") {
        if (el.type === "martyria" || el.type === "modekey") {
          martyriae += 1;
          bump(contexts, `martirie după ${prevQ || "început"}`);
          if (inPhrase) closedPhrases += 1;
        } else if (inPhrase && (el.type === "barline" || el.q === "Cross" || el.q === "Breath")) {
          closedPhrases += 1;
        }
        flushPhrase();
        prevQ = "";
        continue;
      }
      if (!inPhrase) { totalPhrases += 1; inPhrase = true; }
      notes += 1;
      phrase.push(el.q);
      if (prevQ) bump(sequences, `${prevQ} → ${el.q}`);
      for (const [kind, value] of [
        ["gorgon", el.gorgon], ["timp", el.time], ["fthora", el.fthora],
        ["alterație", el.accidental], ["expresie", el.vocal],
        ["ison", el.ison], ["vareia", el.vareia ? "vareia" : undefined],
      ] as Array<[string, string | undefined]>) {
        if (value) bump(attach, `${value} (${kind}) atașat la ${el.q}`);
      }
      if (el.gorgon) {
        if (/bottom/i.test(el.gorgon)) gorgonBottom += 1;
        else gorgonTop += 1;
      }
      if (el.lyrics) { syllables += 1; bump(contexts, `silabă pe ${el.q}`); }
      if (el.melisma) { melismas += 1; bump(contexts, `melismă pe ${el.q}`); }
      if (el.lyrics || el.melisma) aligned += 1;
      if (el.uncertain) uncertain += 1;
      prevQ = el.q;
    }
    flushPhrase();
  }
  const top = (map: Map<string, number>, n: number) =>
    [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
      .map(([key, value]) => `${key}: ${value}`).join("; ");
  const confirmedPresets = presets.filter((preset) =>
    preset.status === "confirmat" || preset.status === "corectat");
  const recentCorrections = events
    .filter((event) => /corect|preset|asezare|mutat|inserat|stergere/.test(event.kind))
    .slice(0, 8).map((event) => event.summary).filter(Boolean).join("; ");

  const lessonByTrack: Partial<Record<TrainingTrackId, Omit<CandidateLesson, "searchText">>> = {
    sintaxa: {
      sourceId: null, agent: "sintaxa", kind: "stil",
      title: "Utilizare și succesiuni măsurate din corpusul de cântări",
      body: `Din ${notes} neume în ${docs.length} documente curente. Succesiuni frecvente: ${top(sequences, 18) || "încă puține"}. Contexte: ${top(contexts, 12) || "încă puține"}. Sugestiile la scriere pornesc din aceste utilizări reale, nu din tipare inventate.`,
      sourcePage: "ciclu simultan",
      citation: "documentele curente ale lui Stefan (analiză automată de sintaxă)",
      status: "automat", contradictionWith: "",
    },
    cadente: {
      sourceId: null, agent: "formule-cadenta", kind: "formula",
      title: "Formule de cadență măsurate din documentele curente",
      body: `Din ${totalPhrases} fraze în ${docs.length} documente, ${closedPhrases} sunt închise cu martirie/pauză/bară. Finaluri frecvente (ultimele 3 neume): ${top(finalSequences, 16) || "încă puține"}. Formulele se învață din încheierile reale, pe context, fără completări inventate.`,
      sourcePage: "ciclu simultan",
      citation: "documentele curente ale lui Stefan (analiză automată de cadențe)",
      status: "automat", contradictionWith: "",
    },
    martirii: {
      sourceId: null, agent: "martirii", kind: "stil",
      title: "Martirii măsurate din documentele curente",
      body: `${martyriae} martirii/martirii inițiale în ${docs.length} documente; ${closedPhrases}/${totalPhrases} fraze închise cu martirie/pauză/bară. Contexte frecvente: ${top(contexts, 14) || "încă puține"}. Verificarea rămâne față de sunetul calculat și cadența glasului.`,
      sourcePage: "ciclu simultan",
      citation: "documentele curente ale lui Stefan (analiză automată de martirii)",
      status: "automat", contradictionWith: "",
    },
    text: {
      sourceId: null, agent: "text", kind: "stil",
      title: "Aliniere silabă–neumă măsurată din documentele curente",
      body: `${aligned}/${notes} neume au silabă sau melismă; ${syllables} silabe scrise, ${melismas} melisme. Contexte silabă–neumă: ${top(contexts, 14) || "încă puține"}. Textul se aliniază sub neume fără a rupe melismele sau cratimele.`,
      sourcePage: "ciclu simultan",
      citation: "documentele curente ale lui Stefan (analiză automată de text)",
      status: "automat", contradictionWith: "",
    },
    formatare: {
      sourceId: null, agent: "asezare", kind: "stil",
      title: "Stil de atașare măsurat din partiturile lui Stefan",
      body: `Din ${notes} neume în ${docs.length} documente. Atașări frecvente: ${top(attach, 18) || "încă puține semne auxiliare"}. Gorgon sus ${gorgonTop}, jos ${gorgonBottom}; ${spacingOk}/${docs.length} documente cu 2 mm și justify; ${uncertain} neume marcate nesigure. Regula lui Stefan rămâne: gorgon sus, sub oligon doar fără sprijin dedesubt, 2 mm între neume, justify. Preseturi confirmate: ${confirmedPresets.length}.`,
      sourcePage: "ciclu simultan",
      citation: "documentele și corecțiile lui Stefan (analiză automată de formatare)",
      status: "automat", contradictionWith: "",
    },
    neanes: {
      sourceId: null, agent: "corpus", kind: "stil",
      title: "Corecții recente ale lui Stefan, memorate la ciclul orar",
      body: recentCorrections
        ? `Documente curente: ${docs.length}, neume: ${notes}, evenimente analizate: ${events.length}, preseturi confirmate: ${confirmedPresets.length}. Ultimele corecții/așezări înregistrate: ${recentCorrections}. Teoria intră automat; corecțiile pe partitura lui rămân doar cu confirmarea lui.`
        : `Documente curente: ${docs.length}, neume: ${notes}, evenimente analizate: ${events.length}, preseturi confirmate: ${confirmedPresets.length}. Nicio corecție recentă înregistrată; subagenții așteaptă lucrul real al lui Stefan, fără să inventeze stil.`,
      sourcePage: "ciclu simultan",
      citation: "documentele, evenimentele Neanes și corecțiile lui Stefan",
      status: "automat", contradictionWith: "",
    },
  };
  const lessonDraft = lessonByTrack[trackId];
  const lesson = lessonDraft ? await currentLessonCandidate(ctx, lessonDraft) : null;
  if (lesson) candidate.lessons.push(lesson);
  const stateBody = lessonDraft?.body
    ?? `${docs.length} documente și ${notes} neume analizate în ciclul curent.`;
  const stateHash = hashText(stateBody);
  for (const agent of candidate.agents) {
    candidate.memories.push({
      agent,
      kind: "ciclu_curent",
      title: `${candidate.label} — stare curentă ${stateHash}`,
      body: stateBody,
      source: "documentele și corecțiile curente ale lui Stefan; ciclu automat simultan",
    });
  }

  if (trackId === "neanes") {
    for (const event of events.slice(0, 80)) {
      const rejected = /respins|ignorata/.test(event.kind);
      const accepted = /acceptata|confirmata/.test(event.kind);
      const memoryKind = rejected ? "decizie_respinsa"
        : accepted ? "decizie_acceptata"
        : /preset/.test(event.kind) ? "preset" : "corectie";
      const agents = new Set<string>();
      for (const [pattern, ids] of EVENT_AGENTS) {
        if (pattern.test(event.kind)) ids.forEach((id) => agents.add(id));
      }
      if (agents.size === 0) agents.add("corpus");
      for (const agent of agents) {
        candidate.memories.push({
          agent,
          kind: memoryKind,
          title: `${event.kind}: ${event.summary.slice(0, 160)}`,
          body: event.summary,
          source: "corecție/alegere confirmată de Stefan",
        });
      }
    }
    for (const preset of confirmedPresets) {
      const body = `${preset.comboKey}: ${preset.offsetSteps} trepte (${preset.status}, ${preset.samples} probe)`;
      for (const agent of ["asezare", "gorgon-klasma", "paleta-contextuala"]) {
        candidate.memories.push({
          agent, kind: "preset",
          title: `Preset ${preset.comboKey}`,
          body,
          source: "preset confirmat de Stefan",
        });
      }
    }
    const syntaxScore = beforeAgents.find((agent) => agent.id === "sintaxa")?.evalScore ?? null;
    candidate.scoreBefore = syntaxScore;
    candidate.scoreAfter = syntaxScore;
    candidate.progressPercent = docs.length > 0 ? 100 : 0;
    candidate.examples = events.length;
  }

  candidate.summary = `${docs.length} documente, ${notes} neume analizate`
    + (trackId === "neanes"
      ? `, ${events.length} evenimente și ${confirmedPresets.length} preseturi confirmate verificate`
      : "")
    + (lesson ? "; stare nouă pregătită pentru memorie" : "; stare neschimbată");
  return candidate;
}

async function prepareLiturgyTrack(
  ctx: Ctx,
  domain: LiturgyDomain,
  markersByDomain: Map<LiturgyDomain, LiturgyDomainMarker[]>,
  beforeAgents: Array<typeof schema.trainingAgents.$inferSelect>,
  excludedDocumentIds: Set<number>,
): Promise<TrackCandidate> {
  const [liturgy, document] = await Promise.all([
    Promise.resolve(prepareLiturgyDomain(domain, markersByDomain)),
    prepareDocumentTrack(ctx, domain, beforeAgents, excludedDocumentIds),
  ]);
  const candidate = document;
  candidate.memories = [...liturgy.memories, ...document.memories];
  candidate.examples = liturgy.examplesApplied;
  candidate.held = liturgy.held;
  candidate.progressPercent = liturgy.progressPercent;
  candidate.scoreBefore = liturgy.scoreBefore;
  candidate.scoreAfter = liturgy.scoreAfter;
  candidate.summary = `${liturgy.summary} Documente curente: ${document.summary}.`;
  return candidate;
}

type CycleSnapshot = {
  beforeAgents: Array<typeof schema.trainingAgents.$inferSelect>;
  sources: Array<typeof schema.trainingSources.$inferSelect>;
  lessonsTotal: number;
  contradictions: number;
  contradictionsComplete: number;
  articlesTotal: number;
  articlesStale: number;
};

const extractSchema = z.object({
  lessons: z.array(z.object({
    agent: z.enum(["sintaxa", "formule-cadenta", "text", "ortografie-greaca", "ortografie-romana", "paleta-contextuala", "structura", "asezare", "gorgon-klasma", "semne-compuse", "spatiere-justify", "martirii-initiale", "martirii", "fthore-hroai", "diesis-yfesis", "glasuri-diatonice", "glasuri-cromatice", "scari-morii", "ison-dominanti", "ritm-timpi", "genuri-cantare", "cadente", "corpus", "glosar", "citire-carti", "contradictii", "evaluare", "articole-vii", "paginatie-neanes", "asezare-neume", "text-silabe-formatare", "randare-finala"]),
    kind: z.enum(["regula", "stil", "termen", "structura", "formula"]),
    title: z.string(),
    body: z.string(),
    page: z.string(),
    contradiction: z.string().nullable(),
  })).max(24),
});

async function prepareTheoryTrack(
  ctx: Ctx,
  options: { maxPages: number },
  snapshot: CycleSnapshot,
): Promise<TrackCandidate> {
  const db = ctx.db<typeof schema>();
  const candidate = emptyTrackCandidate("teorie");
  const theorySources = snapshot.sources.filter((source) => source.slug !== LITURGY_SLUG);
  const pending = theorySources.filter((source) =>
    source.blobKey && source.pages > 0 && source.pagesProcessed < source.pages);
  const waitingForFile = theorySources.filter((source) =>
    !source.blobKey && source.pages > 0 && source.pagesProcessed < source.pages);

  // Lecțiile deja intrate, dar încă nesincronizate în memoria activă,
  // se pregătesc în aceeași pistă. Deduplicarea se face la commit.
  const [recentLessons, memoryHashes] = await Promise.all([
    db.select().from(schema.trainingLessons)
      .orderBy(desc(schema.trainingLessons.id)).limit(400),
    db.select({ hash: schema.agentMemory.hash }).from(schema.agentMemory),
  ]);
  const knownMemory = new Set(memoryHashes.map((row) => row.hash));
  const oldLessonMemories: CandidateMemory[] = [];
  for (const lesson of recentLessons) {
    // Pachetul de familii își creează singur memoriile grupate;
    // SVG-urile/metadatele nu intră ca lecții text în memoria activă.
    if (["ilustratie_svg", "articol_familie", "regula_familie",
      "contradictie_familie", "vocabular_neanes", "progres_theoreticon"]
      .includes(lesson.kind)) continue;
    const title = lesson.title.slice(0, 240);
    const body = lesson.body.slice(0, 1600);
    const hash = hashText(`${lesson.agent}|lectie|${title}|${body}`);
    if (knownMemory.has(hash)) continue;
    knownMemory.add(hash);
    oldLessonMemories.push({
      agent: lesson.agent, kind: "lectie", title, body,
      source: lesson.citation,
    });
  }

  const theory = pending.length > 0
    ? await theoryContext(
      ctx, "martirii glas scară cadență gorgon klasma ison fthora ortografie semne",
      { limit: 6 })
    : "";

  // Toate cărțile cu fișier avansează în același ciclu, în paralel;
  // o carte care eșuează nu le oprește pe celelalte.
  const sourceResults = await Promise.all(pending.map(async (source) => {
    const startPage = source.pagesProcessed + 1;
    const count = Math.min(options.maxPages, source.pages - source.pagesProcessed);
    try {
      if (!source.blobKey) throw new Error("fișierul sursei lipsește");
      const blobUrl = await ctx.blobs.getUrl(source.blobKey);
      const response = await fetch(blobUrl);
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      const rendered = await ctx.executePrivileged(pdfContracts.pdfToImages, {
        dataBase64: btoa(binary), maxPages: count, startPage,
      });
      if (rendered.pages.length === 0) {
        throw new Error("nicio pagină nu a putut fi randată");
      }
      const out = await ctx.inference.complete(
        `Sursa: «${source.title}» (${source.author || "autor necunoscut"}), `
        + `paginile ${startPage}–${startPage + rendered.pages.length - 1} din ${source.pages}. `
        + "Extrage lecțiile de teorie și stil al neumelor din aceste pagini: reguli, stilul de scriere, atașarea fiecărui semn la neuma/componenta lui și utilizarea în context, "
        + "stil de așezare a semnelor, termeni, structură de glasuri/cadențe, formule. "
        + "Fiecare lecție: agentul responsabil, titlu scurt, regula parafrazată fidel, "
        + "pagina exactă. Teoria e avizată academic și intră automat — nu cere "
        + "confirmare. Dacă o regulă contrazice corpusul Theoreticon Mega dat mai jos "
        + "sau altă sursă cunoscută, pune contradicția în câmpul contradiction "
        + "(ce contrazice, cu citare); altfel null. Nu inventa: doar ce se vede în pagini."
        + (theory ? `\n\n${theory}` : ""),
        {
          schema: extractSchema,
          images: rendered.pages.map((page) => ({
            dataBase64: page.dataBase64, mimeType: "image/png" as const,
            filename: `${source.filename} p.${page.page}`,
            caption: `Pagina ${page.page}`,
          })),
          timeout_secs: 300,
        },
      );
      const lessons: CandidateLesson[] = out.lessons.map((lesson) => ({
        sourceId: source.id,
        agent: lesson.agent,
        kind: lesson.kind,
        title: lesson.title,
        body: lesson.body,
        sourcePage: lesson.page,
        citation: citationFor(source.title, lesson.page),
        status: lesson.contradiction ? "contradictie" : "automat",
        contradictionWith: lesson.contradiction ?? "",
        searchText: normalizeSearch(`${lesson.title} ${lesson.body}`),
      }));
      return {
        ok: true as const,
        advance: {
          sourceId: source.id,
          title: source.title,
          startPage,
          endPage: startPage + rendered.pages.length - 1,
          pagesRead: rendered.pages.length,
        },
        lessons,
      };
    } catch (error) {
      return {
        ok: false as const,
        sourceId: source.id,
        title: source.title,
        error: error instanceof Error ? error.message : "eroare de citire",
      };
    }
  }));

  const successful = sourceResults.filter(
    (result): result is Extract<typeof result, { ok: true }> => result.ok);
  const failed = sourceResults.filter(
    (result): result is Extract<typeof result, { ok: false }> => !result.ok);
  candidate.failedSources = failed.map((result) => ({
    sourceId: result.sourceId, title: result.title, error: result.error,
  }));
  const candidateLessons = successful.flatMap((result) => result.lessons);
  const candidatePages = successful.reduce(
    (sum, result) => sum + result.advance.pagesRead, 0);

  // Evaluarea candidatului înainte de aplicare: citirea cărților,
  // contradicțiile și articolele vii sunt componentele pe care
  // candidatul le poate schimba; restul scorurilor de teorie rămân
  // cele măsurate la începutul ciclului.
  const pct = (num: number, den: number): number | null =>
    den > 0 ? Math.round((num / den) * 100) : null;
  const pagesTotal = theorySources.reduce((sum, source) => sum + source.pages, 0);
  const pagesReadBefore = theorySources.reduce(
    (sum, source) => sum + Math.min(source.pages, source.pagesProcessed), 0);
  const candidateContradictions = candidateLessons.filter(
    (lesson) => lesson.status === "contradictie").length;
  const beforeScores = new Map(snapshot.beforeAgents.map(
    (agent) => [agent.id, agent.evalScore]));
  // Aceeași metrică înainte și după, altfel diferența de formulă ar
  // părea o scădere de scor cauzată de candidat.
  beforeScores.set("citire-carti", pct(pagesReadBefore, pagesTotal));
  beforeScores.set("contradictii", snapshot.contradictions > 0
    ? pct(snapshot.contradictionsComplete, snapshot.contradictions) : 100);
  if (snapshot.articlesTotal > 0) {
    beforeScores.set("articole-vii", pct(
      snapshot.articlesTotal - snapshot.articlesStale,
      snapshot.articlesTotal));
  }
  const predictedScores = new Map(beforeScores);
  predictedScores.set("citire-carti", pct(pagesReadBefore + candidatePages, pagesTotal));
  // Subagentul de contradicții e măsurat pe semnalarea completă
  // (sursă + ce contrazice), nu pedepsit că a găsit diferențe reale.
  predictedScores.set("contradictii",
    snapshot.contradictions + candidateContradictions > 0
      ? pct(snapshot.contradictionsComplete + candidateContradictions,
          snapshot.contradictions + candidateContradictions)
      : 100);
  if (snapshot.articlesTotal > 0) {
    predictedScores.set("articole-vii", pct(
      snapshot.articlesTotal, snapshot.articlesTotal));
  }
  const meanScore = (scores: Map<string, number | null>): number | null => {
    const values = candidate.agents
      .map((agent) => scores.get(agent) ?? null)
      .filter((value): value is number => value !== null);
    return values.length > 0
      ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 100) / 100
      : null;
  };
  candidate.scoreBefore = meanScore(beforeScores);
  candidate.scoreAfter = meanScore(predictedScores);
  candidate.held = candidateLessons.length + candidatePages
      + oldLessonMemories.length > 0
    && candidate.scoreBefore !== null
    && candidate.scoreAfter !== null
    && candidate.scoreAfter < candidate.scoreBefore - 0.01;

  candidate.memories = candidate.held ? [] : [...oldLessonMemories];
  if (!candidate.held) {
    candidate.lessons = candidateLessons;
    candidate.sourceAdvances = successful.map((result) => result.advance);
    candidate.pagesRead = candidatePages;
    for (const lesson of candidateLessons) {
      candidate.memories.push({
        agent: lesson.agent, kind: "lectie",
        title: lesson.title, body: lesson.body, source: lesson.citation,
      });
    }
  }
  const pagesReadAfter = pagesReadBefore + (candidate.held ? 0 : candidatePages);
  candidate.progressPercent = pagesTotal > 0
    ? Math.min(100, pagesReadAfter / pagesTotal * 100) : 100;

  const parts: string[] = [];
  if (successful.length > 0 && !candidate.held) {
    parts.push(successful.map((result) =>
      `«${result.advance.title}» paginile ${result.advance.startPage}–${result.advance.endPage}`).join(", ")
      + `; ${candidateLessons.length} lecții noi`);
  } else if (successful.length > 0 && candidate.held) {
    parts.push(`candidatul din ${successful.length} cărți (${candidatePages} pagini, ${candidateLessons.length} lecții) e ținut, fiindcă scorul de teorie ar scădea ${formatScore(candidate.scoreBefore ?? 0)}% → ${formatScore(candidate.scoreAfter ?? 0)}%`);
  } else {
    parts.push("nicio pagină nouă de carte în acest ciclu");
  }
  if (failed.length > 0) {
    parts.push(`nu au putut fi citite acum: ${failed.map((result) => `«${result.title}» (${result.error})`).join(", ")}; rămân în coadă`);
  }
  if (waitingForFile.length > 0) {
    parts.push(`${waitingForFile.length} surse așteaptă fișierul încărcat din aplicație pentru citirea pe loturi`);
  }
  if (oldLessonMemories.length > 0 && !candidate.held) {
    parts.push(`${oldLessonMemories.length} lecții existente sincronizate în memoria activă`);
  } else if (oldLessonMemories.length > 0 && candidate.held) {
    parts.push(`${oldLessonMemories.length} sincronizări în memoria activă ținute la evaluare`);
  }
  candidate.summary = `Teorie: ${parts.join("; ")}.`;
  return candidate;
}

function finalizeTrackStatus(candidate: TrackCandidate): void {
  // Exemplele contează ca activitate doar pe pistele liturgice,
  // unde sunt lotul aplicat; pe Neanes/Citire sunt inventar.
  const liturgyExamples = ["sintaxa", "cadente", "martirii", "text", "formatare"]
    .includes(candidate.id) ? candidate.examples : 0;
  const activity = liturgyExamples + candidate.pagesRead
    + candidate.lessonsAdded + candidate.memoriesAdded;
  if (candidate.held && activity > 0) candidate.status = "partial";
  else if (candidate.held) candidate.status = "tinut";
  else if (candidate.failedSources.length > 0 && activity > 0) candidate.status = "partial";
  else if (candidate.failedSources.length > 0) candidate.status = "eroare";
  else if (activity > 0) candidate.status = "aplicat";
  else candidate.status = "la_zi";
}

async function upsertTrackMarker(
  ctx: Ctx, candidate: TrackCandidate, trigger: string, runAt: Date,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const body = JSON.stringify({
    id: candidate.id,
    label: candidate.label,
    status: candidate.status,
    summary: candidate.summary,
    progressPercent: Math.round(candidate.progressPercent * 10) / 10,
    scoreBefore: candidate.scoreBefore,
    scoreAfter: candidate.scoreAfter,
    scoreKind: candidate.scoreKind,
    held: candidate.held,
    agents: candidate.agents,
    examples: candidate.examples,
    pagesRead: candidate.pagesRead,
    lessonsAdded: candidate.lessonsAdded,
    memoriesAdded: candidate.memoriesAdded,
    trigger,
    lastRunAt: runAt.toISOString(),
  });
  const agent = `pista:${candidate.id}`;
  const title = `${candidate.label}: ${candidate.status}`;
  const hash = hashText(`${agent}|ciclu_antrenare|${title}|${body}`);
  const [existing] = await db.select().from(schema.agentMemory)
    .where(and(
      eq(schema.agentMemory.kind, "ciclu_antrenare"),
      eq(schema.agentMemory.agent, agent),
    )).limit(1);
  if (existing) {
    await db.update(schema.agentMemory).set({
      title, body, source: "ciclu automat simultan de antrenare",
      hash, updatedAt: runAt,
    }).where(eq(schema.agentMemory.id, existing.id));
  } else {
    await db.insert(schema.agentMemory).values({
      agent, kind: "ciclu_antrenare", title, body,
      source: "ciclu automat simultan de antrenare", hash,
      createdAt: runAt, updatedAt: runAt,
    });
  }
}

async function runTrainingCycleNow(
  ctx: Ctx, options: { trigger: string; maxPages: number },
): Promise<{
  ran: boolean; message: string; lessonsAdded: number;
  pagesRead: number; articlesUpdated: number; sourceTitle: string;
  tracks: Array<{
    id: string; label: string; status: string; summary: string;
    progressPercent: number; scoreBefore: number | null;
    scoreAfter: number | null; scoreKind: string;
    held: boolean; agents: string[];
    examples: number; pagesRead: number; lessonsAdded: number;
    memoriesAdded: number;
  }>;
  tracksApplied: number; tracksPartial: number;
  tracksHeld: number; tracksFailed: number;
  families: FamilyImportResult["families"];
  familiesImported: number;
  readingDataset: ReadingDatasetImportResult;
}> {
  await installTrainingSources(ctx);
  // Curriculumul de programare al modelului local intră în același
  // ciclu, pe subsetul nopții (2 din 10 limbaje, rotație), idempotent.
  await ensureCodeCurriculum(ctx).catch(() => 0);
  await evaluateAgents(ctx);
  // Cele patru familii intră în același ciclu, fără aprobare, înaintea
  // snapshotului: pistele văd paginile/articolele/scorurile deja la zi.
  // Pregătirea familiilor e simultană; commitul lor e controlat.
  const [familyImport, readingDatasetImport] = await Promise.all([
    importFamilyPackages(ctx),
    importReadingDataset(ctx).catch((error): ReadingDatasetImportResult => ({
      status: "eroare",
      summary: `Set imagine→structură: importul a eșuat acum (${error instanceof Error ? error.message : "eroare"}); se reia automat la ciclul următor, fără aprobare.`,
      lessonsAdded: 0, memoriesAdded: 0,
      trainPairs: READING_DATASET.trainPairs,
      testPairs: READING_DATASET.testPairs,
    })),
  ]);
  if (familyImport.familiesImported > 0
    || readingDatasetImport.status === "importat") {
    await evaluateAgents(ctx);
  }
  const db = ctx.db<typeof schema>();
  const readingViews = await ensureReadingPairs(ctx);
  const excludedDocumentIds = new Set(readingViews
    .filter((view) => view.split === "test")
    .map((view) => view.documentId));
  const [beforeAgents, sources, lessonRows, articleRows, markers] = await Promise.all([
    db.select().from(schema.trainingAgents),
    db.select().from(schema.trainingSources).orderBy(asc(schema.trainingSources.id)),
    db.select({
      status: schema.trainingLessons.status,
      citation: schema.trainingLessons.citation,
      contradictionWith: schema.trainingLessons.contradictionWith,
    }).from(schema.trainingLessons),
    db.select({ stale: schema.documentArticles.stale }).from(schema.documentArticles),
    liturgyDomainMarkers(ctx),
  ]);
  const snapshot: CycleSnapshot = {
    beforeAgents,
    sources,
    lessonsTotal: lessonRows.length,
    contradictions: lessonRows.filter((row) => row.status === "contradictie").length,
    contradictionsComplete: lessonRows.filter((row) =>
      row.status === "contradictie" && row.citation && row.contradictionWith).length,
    articlesTotal: articleRows.length,
    articlesStale: articleRows.filter((row) => row.stale === 1).length,
  };

  // Momentul simultan: toate cele opt piste pornesc împreună.
  // Niciuna nu așteaptă aprobarea lui Stefan și niciuna nu o blochează
  // pe alta dacă e ținută la evaluare sau întâmpină o eroare.
  const settled = await Promise.allSettled([
    prepareLiturgyTrack(ctx, "sintaxa", markers, beforeAgents, excludedDocumentIds),
    prepareLiturgyTrack(ctx, "cadente", markers, beforeAgents, excludedDocumentIds),
    prepareLiturgyTrack(ctx, "martirii", markers, beforeAgents, excludedDocumentIds),
    prepareLiturgyTrack(ctx, "text", markers, beforeAgents, excludedDocumentIds),
    prepareLiturgyTrack(ctx, "formatare", markers, beforeAgents, excludedDocumentIds),
    prepareTheoryTrack(ctx, options, snapshot),
    prepareDocumentTrack(ctx, "neanes", beforeAgents, excludedDocumentIds),
    prepareReadingTrack(ctx, readingViews, readingDatasetImport),
  ]);
  const candidates = settled.map((result, index) => {
    if (result.status === "fulfilled") return result.value;
    const track = TRAINING_TRACKS[index];
    const candidate = emptyTrackCandidate(track?.id ?? "neanes");
    candidate.status = "eroare";
    candidate.summary = `${candidate.label}: pista nu a putut fi pregătită acum (${result.reason instanceof Error ? result.reason.message : "eroare"}); celelalte piste continuă.`;
    return candidate;
  });

  // Rezultatul importului de familii se atașează pistelor Teorie
  // (Theoreticon/Konstantinou/Ionașcu) și Neanes (vocabular/exemple).
  const theoryCandidate = candidates.find((candidate) => candidate.id === "teorie");
  const neanesCandidate = candidates.find((candidate) => candidate.id === "neanes");
  const theoryFamilies = familyImport.families.filter(
    (family) => family.id !== "cantari-liturgice");
  const liturgyFamily = familyImport.families.find(
    (family) => family.id === "cantari-liturgice");
  if (theoryCandidate) {
    theoryCandidate.lessonsAdded += theoryFamilies.reduce(
      (sum, family) => sum + family.lessonsAdded, 0);
    theoryCandidate.memoriesAdded += theoryFamilies.reduce(
      (sum, family) => sum + family.memoriesAdded, 0);
    theoryCandidate.summary += ` Familii: ${theoryFamilies.map(
      (family) => family.summary).join(" ")}`;
    if (theoryFamilies.some((family) => family.status === "eroare")) {
      theoryCandidate.failedSources.push({
        sourceId: 0, title: "pachet familii teorie",
        error: "import parțial; se reia automat",
      });
    }
  }
  if (neanesCandidate && liturgyFamily) {
    neanesCandidate.lessonsAdded += liturgyFamily.lessonsAdded;
    neanesCandidate.memoriesAdded += liturgyFamily.memoriesAdded;
    neanesCandidate.examples = liturgyFamily.examples;
    neanesCandidate.summary += `. Familie: ${liturgyFamily.summary} `
      + `Scor set-test: ${liturgyFamily.scoreLabel}`;
    if (liturgyFamily.status === "eroare") {
      neanesCandidate.failedSources.push({
        sourceId: 0, title: "pachet cântări liturgice Neanes",
        error: "import parțial; se reia automat",
      });
    }
  }

  // Commit controlat, candidat cu candidat, după evaluare.
  for (const candidate of candidates) {
    if (candidate.status === "eroare" && candidate.lessons.length === 0
      && candidate.memories.length === 0 && candidate.sourceAdvances.length === 0) {
      continue;
    }
    try {
      await commitTrackCandidate(ctx, candidate);
    } catch (error) {
      candidate.examples = 0;
      candidate.pagesRead = 0;
      candidate.summary += ` Aplicarea a eșuat acum (${error instanceof Error ? error.message : "eroare"}); candidatul va fi reevaluat la ciclul următor.`;
      candidate.status = candidate.lessonsAdded + candidate.memoriesAdded > 0
        ? "partial" : "eroare";
      continue;
    }
    finalizeTrackStatus(candidate);
  }

  const lessonsAdded = candidates.reduce(
    (sum, candidate) => sum + candidate.lessonsAdded, 0);
  if (lessonsAdded > 0) {
    await markArticlesStale(ctx,
      `${lessonsAdded} lecții noi din ciclul simultan automat au intrat în baza subagenților.`);
  }
  const articlesUpdated = await regenerateStaleArticles(ctx)
    + familyImport.articlesAdded;
  await refreshAgentCounts(ctx);
  await evaluateAgents(ctx);

  const now = new Date();
  for (const candidate of candidates) {
    await upsertTrackMarker(ctx, candidate, options.trigger, now);
  }
  const agents = await db.select().from(schema.trainingAgents);
  const candidateByTrack = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  for (const agent of agents) {
    const trackId = AGENT_TRACK[agent.id as AgentId] ?? "teorie";
    const candidate = candidateByTrack.get(trackId);
    await db.update(schema.trainingAgents).set({
      runs: agent.runs + 1,
      status: candidate?.status === "aplicat" || candidate?.status === "la_zi"
        ? "gata" : candidate?.status ?? "gata",
      lastRunAt: now,
      lastSummary: (candidate?.summary ?? "ciclu simultan încheiat").slice(0, 700),
      updatedAt: now,
    }).where(eq(schema.trainingAgents.id, agent.id));
  }

  const tracks = candidates.map((candidate) => ({
    id: candidate.id,
    label: candidate.label,
    status: candidate.status,
    summary: candidate.summary,
    progressPercent: Math.round(candidate.progressPercent * 10) / 10,
    scoreBefore: candidate.scoreBefore,
    scoreAfter: candidate.scoreAfter,
    scoreKind: candidate.scoreKind,
    held: candidate.held,
    agents: candidate.agents,
    examples: candidate.examples,
    pagesRead: candidate.pagesRead,
    lessonsAdded: candidate.lessonsAdded,
    memoriesAdded: candidate.memoriesAdded,
  }));
  const tracksApplied = tracks.filter((track) => track.status === "aplicat").length;
  const tracksPartial = tracks.filter((track) => track.status === "partial").length;
  const tracksHeld = tracks.filter((track) => track.status === "tinut").length;
  const tracksFailed = tracks.filter((track) => track.status === "eroare").length;
  const sourceTitles = [...new Set(candidates.flatMap(
    (candidate) => candidate.sourceAdvances.map((advance) => advance.title)))];
  return {
    ran: true,
    message: `Antrenare simultană automată (${options.trigger}): cele 8 piste au pornit împreună, fără aprobare cerută. `
      + `Familii importate în acest ciclu: ${familyImport.familiesImported}/4 `
      + `(${familyImport.articlesAdded} articole, ${familyImport.svgAdded} SVG, `
      + `${familyImport.lessonsAdded} lecții, ${familyImport.memoriesAdded} memorii). `
      + `Set citire/generare: ${readingDatasetImport.status} `
      + `(${readingDatasetImport.trainPairs} antrenare / ${readingDatasetImport.testPairs} test). `
      + `Aplicată integral: ${tracksApplied}, parțial: ${tracksPartial}, ținută la evaluare: ${tracksHeld}, cu eroare: ${tracksFailed}; `
      + `${articlesUpdated} articole actualizate. `
      + tracks.map((track) => track.summary).join(" "),
    lessonsAdded,
    pagesRead: candidates.reduce((sum, candidate) => sum + candidate.pagesRead, 0),
    articlesUpdated,
    sourceTitle: sourceTitles.join(", "),
    tracks,
    tracksApplied,
    tracksPartial,
    tracksHeld,
    tracksFailed,
    families: familyImport.families,
    familiesImported: familyImport.familiesImported,
    readingDataset: readingDatasetImport,
  };
}

// Ciclul de antrenare simultană, automată și curentă. Programarea la
// 30 de minute îl cheamă fără acordul lui Stefan la fiecare ciclu;
// încărcările noi îl pot porni mai devreme, pe aceleași reguli.
export async function runTrainingCycle(
  ctx: Ctx, options: { trigger: string; maxPages: number },
) {
  return withTrainingLock(() => runTrainingCycleNow(ctx, options));
}

// ---- Contextul lecțiilor pentru prompturi ---------------------------

export async function trainingContext(
  ctx: Ctx, query: string, limit = 6,
): Promise<string> {
  const db = ctx.db<typeof schema>();
  const lessons = (await db.select().from(schema.trainingLessons)
    .orderBy(desc(schema.trainingLessons.id)).limit(900))
    .filter((lesson) => !["ilustratie_svg", "progres_theoreticon"]
      .includes(lesson.kind));
  if (lessons.length === 0) return "";
  const words = normalizeSearch(query).split(/[^a-z0-9α-ω]+/)
    .filter((w) => w.length >= 4);
  const scored = lessons.map((lesson) => {
    let score = 0;
    for (const word of words) {
      if (lesson.searchText.includes(word)) score += 1;
    }
    return { lesson, score };
  }).filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score).slice(0, limit);
  if (scored.length === 0) return "";
  const lines = scored.map(({ lesson }) =>
    `- [${lesson.agent}] ${lesson.title}: ${lesson.body.slice(0, 320)} `
    + `[${lesson.citation}]`
    + (lesson.status === "contradictie"
      ? ` ⚠ CONTRADICȚIE semnalată: ${lesson.contradictionWith}` : ""));
  return "LECȚIILE SUBAGENȚILOR din cărțile și încărcările lui Stefan "
    + "(teorie/stil avizate academic, intrate automat, cu sursa și pagina; "
    + "citează sursa când le folosești și semnalează contradicțiile):\n"
    + lines.join("\n");
}

// ---- Modelul de sintaxă neumatică -----------------------------------
// Învață din documentele cu cântări liturgice (Axion, Heruvic,
// Liturghie, Evloghitarii…), din memoria de fraze și din lecțiile de
// formulă: succesiuni de neume, formule de cadență și legătura
// silabă–neumă. Sugestiile la scriere sunt deterministe, cu sursa
// frazei; Stefan acceptă sau ignoră, alegerea devine lecție.

export async function syntaxModel(ctx: Ctx): Promise<{
  documents: number; notes: number;
  transitions: Array<{ from: string; to: string; count: number; total: number; source: string }>;
  trigrams: Array<{ from: string; to: string; count: number; total: number; source: string }>;
  formulas: Array<{ sequence: string[]; count: number; source: string; syllables: string }>;
  syllableNext: Array<{ syllable: string; to: string; count: number; total: number; source: string }>;
  evaluation: {
    top1Percent: number; top3Percent: number;
    samples: number; documents: number;
  };
}> {
  const db = ctx.db<typeof schema>();
  const excludedDocumentIds = await readingTestDocumentIds(ctx);
  const docs = (await db.select().from(schema.documents))
    .filter((doc) => !excludedDocumentIds.has(doc.id));
  type CountMap = Map<string, { count: number; source: string }>;
  const bigram: CountMap = new Map();
  const trigram: CountMap = new Map();
  const formula = new Map<string, { count: number; source: string; syllables: string }>();
  const syllableNext: CountMap = new Map();
  let notes = 0;
  const bump = (map: CountMap, key: string, source: string) => {
    const entry = map.get(key);
    if (entry) entry.count += 1;
    else map.set(key, { count: 1, source });
  };
  // Frazele fiecărui document, păstrate pentru evaluarea obiectivă
  // leave-one-document-out: modelul e măsurat pe documente pe care nu
  // le-a văzut la antrenare, nu pe propriile date.
  const docPhrases: Array<{ title: string; phrases: string[][] }> = [];
  for (const doc of docs) {
    let elements: ScoreEl[] = [];
    try {
      const parsed = JSON.parse(doc.elementsJson) as unknown;
      if (Array.isArray(parsed)) elements = parsed as ScoreEl[];
    } catch { continue; }
    // Identitatea kentemata: documentul salvat cu sensul vechi
    // (fără marcajul qIdentityVersion: 2) intră în model cu numele
    // schimbate, ca tranzițiile să urmeze forma desenată și
    // sugestiile să scrie enum-ul Neanes corect.
    let qVersion = 0;
    try {
      const raw = JSON.parse(doc.pageSetupJson || "{}") as
        Record<string, unknown>;
      if (typeof raw.qIdentityVersion === "number") {
        qVersion = raw.qIdentityVersion;
      }
    } catch { qVersion = 0; }
    if (qVersion < 2) {
      const legacy: Record<string, string> = {
        OligonPlusKentemata: "KentemataPlusOligon",
        KentemataPlusOligon: "OligonPlusKentemata",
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
      elements = elements.map((el) => el.q && legacy[el.q]
        ? { ...el, q: legacy[el.q] } : el);
    }
    const phrases: string[][] = [];
    let phrase: ScoreEl[] = [];
    const flush = () => {
      const qs = phrase.map((e) => e.q ?? "").filter(Boolean);
      if (qs.length > 0) phrases.push(qs);
      notes += qs.length;
      for (let i = 0; i + 1 < qs.length; i += 1) {
        bump(bigram, `${qs[i]}|${qs[i + 1]}`, doc.title);
        const syl = phrase[i]?.lyrics?.trim().toLowerCase();
        if (syl) bump(syllableNext, `${syl}|${qs[i + 1]}`, doc.title);
      }
      for (let i = 0; i + 2 < qs.length; i += 1) {
        bump(trigram, `${qs[i]} ${qs[i + 1]}|${qs[i + 2]}`, doc.title);
      }
      if (qs.length >= 3) {
        const seq = qs.slice(-4);
        const key = seq.join(" ");
        const entry = formula.get(key);
        const syllables = phrase.slice(-4)
          .map((e) => e.lyrics ?? "").join("");
        if (entry) entry.count += 1;
        else formula.set(key, { count: 1, source: doc.title, syllables });
      }
      phrase = [];
    };
    for (const el of elements) {
      if (el.type === "note" && el.q && el.q !== "Cross" && el.q !== "Breath") {
        phrase.push(el);
      } else if (el.type === "martyria" || el.type === "barline"
        || el.type === "modekey" || el.q === "Cross" || el.q === "Breath") {
        flush();
      }
    }
    flush();
    if (phrases.length > 0) docPhrases.push({ title: doc.title, phrases });
  }
  // Evaluare leave-one-document-out a predicției neumei următoare:
  // pentru fiecare document, numărătorile lui se scad din model, apoi
  // se prezice fiecare neumă din ultimele două (trigramă, cu rezervă
  // bigramă). Top-1/top-3 sunt procente măsurate, nu inventate.
  let samples = 0;
  let top1 = 0;
  let top3 = 0;
  for (const held of docPhrases) {
    const heldBigram = new Map<string, number>();
    const heldTrigram = new Map<string, number>();
    for (const qs of held.phrases) {
      for (let i = 0; i + 1 < qs.length; i += 1) {
        const key = `${qs[i]}|${qs[i + 1]}`;
        heldBigram.set(key, (heldBigram.get(key) ?? 0) + 1);
      }
      for (let i = 0; i + 2 < qs.length; i += 1) {
        const key = `${qs[i]} ${qs[i + 1]}|${qs[i + 2]}`;
        heldTrigram.set(key, (heldTrigram.get(key) ?? 0) + 1);
      }
    }
    const candidates = (
      map: CountMap, heldMap: Map<string, number>, prefix: string,
    ) => [...map.entries()]
      .filter(([key]) => key.startsWith(`${prefix}|`))
      .map(([key, v]) => ({
        to: key.slice(prefix.length + 1),
        count: v.count - (heldMap.get(key) ?? 0),
      }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);
    for (const qs of held.phrases) {
      for (let i = 1; i < qs.length; i += 1) {
        const actual = qs[i] ?? "";
        let ranked = i >= 2
          ? candidates(trigram, heldTrigram, `${qs[i - 2]} ${qs[i - 1]}`)
          : [];
        if (ranked.length === 0) {
          ranked = candidates(bigram, heldBigram, qs[i - 1] ?? "");
        }
        if (ranked.length === 0) continue;
        samples += 1;
        if (ranked[0]?.to === actual) top1 += 1;
        if (ranked.slice(0, 3).some((c) => c.to === actual)) top3 += 1;
      }
    }
  }
  const totalsOf = (map: CountMap) => {
    const totals = new Map<string, number>();
    for (const [key, v] of map) {
      const from = key.slice(0, key.lastIndexOf("|"));
      totals.set(from, (totals.get(from) ?? 0) + v.count);
    }
    return totals;
  };
  const top = <T extends { count: number }>(
    entries: Array<[string, T]>, limit: number,
  ) => entries.sort((a, b) => b[1].count - a[1].count).slice(0, limit);
  const withTotals = (map: CountMap, limit: number) => {
    const totals = totalsOf(map);
    return top([...map.entries()], limit).map(([key, v]) => {
      const cut = key.lastIndexOf("|");
      const from = key.slice(0, cut);
      return {
        from, to: key.slice(cut + 1), count: v.count,
        total: totals.get(from) ?? v.count, source: v.source,
      };
    });
  };
  return {
    documents: docs.length,
    notes,
    transitions: withTotals(bigram, 400),
    trigrams: withTotals(trigram, 400),
    formulas: top([...formula.entries()], 60).map(([key, v]) => ({
      sequence: key.split(" "), count: v.count,
      source: v.source, syllables: v.syllables,
    })),
    syllableNext: withTotals(syllableNext, 200).map((row) => ({
      syllable: row.from, to: row.to, count: row.count,
      total: row.total, source: row.source,
    })),
    evaluation: {
      top1Percent: samples > 0 ? Math.round(top1 / samples * 1000) / 10 : 0,
      top3Percent: samples > 0 ? Math.round(top3 / samples * 1000) / 10 : 0,
      samples,
      documents: docPhrases.length,
    },
  };
}

// ---- Starea pentru panoul Dezvoltator -------------------------------

function familyImportState(
  lessonRows: Array<{
    agent: string; kind: string; title: string; body: string;
    searchText: string; status: string;
  }>,
  articleRows: Array<{ statsJson: string; contentHash: string }>,
  memoryRows: Array<typeof schema.agentMemory.$inferSelect>,
) {
  const markers = new Map<string, { version: string; importedAt: string }>();
  for (const row of memoryRows) {
    if (row.kind !== "import_familie" || !row.agent.startsWith("familie:")) continue;
    try {
      const parsed = JSON.parse(row.body) as {
        family?: string; version?: string; importedAt?: string;
      };
      if (parsed.family && parsed.version) {
        markers.set(parsed.family, {
          version: parsed.version, importedAt: parsed.importedAt ?? "",
        });
      }
    } catch { /* marker vechi */ }
  }
  const articleFamily = (row: { statsJson: string; contentHash: string }) => {
    try {
      const stats = JSON.parse(row.statsJson) as { family?: string };
      if (stats.family) return stats.family;
    } catch { /* statistici vechi */ }
    const parts = row.contentHash.split(":");
    return parts[0] === "family" ? parts[1] ?? "" : "";
  };
  const families = FAMILY_DATA.families.map((family) => {
    const marker = markers.get(family.id);
    const imported = marker?.version === FAMILY_DATA.version;
    const articlesImported = articleRows.filter(
      (row) => articleFamily(row) === family.id).length;
    const svgImported = lessonRows.filter((row) => {
      if (row.kind !== "ilustratie_svg") return false;
      try {
        return (JSON.parse(row.body) as { family?: string }).family === family.id;
      } catch { return false; }
    }).length;
    const rulesImported = lessonRows.filter((row) =>
      row.kind === "regula_familie"
      && row.searchText.includes(`familie:${family.id}`)).length;
    const contradictionsImported = lessonRows.filter((row) =>
      row.kind === "contradictie_familie"
      && row.searchText.includes(`familie:${family.id}`)).length;
    const vocabularyImported = family.id === "cantari-liturgice" && imported
      ? FAMILY_DATA.vocabulary.length : 0;
    const examplesImported = family.id === "cantari-liturgice" && imported
      ? Object.values(FAMILY_DATA.liturgyNeanes.domains)
          .reduce((sum, domain) => sum + domain.train, 0)
      : 0;
    const testExcluded = family.id === "cantari-liturgice"
      ? Object.values(FAMILY_DATA.liturgyNeanes.domains)
          .reduce((sum, domain) => sum + domain.testExcluded, 0)
      : 0;
    return {
      id: family.id, label: family.label, source: family.source,
      summary: family.summary,
      status: imported ? "importat"
        : articlesImported + svgImported + rulesImported > 0
          ? "partial" : "urmeaza",
      progressLabel: family.progressLabel,
      progressPercent: family.progressPercent,
      scoreLabel: family.scoreLabel,
      scoreBefore: family.scoreBefore, scoreAfter: family.scoreAfter,
      agents: (FAMILY_AGENTS[family.id] ?? []).map((id) =>
        AGENT_ROSTER.find((agent) => agent.id === id)?.name ?? id),
      agentIds: FAMILY_AGENTS[family.id] ?? [],
      articlesImported, articlesTotal: family.articlesTotal,
      articlesCore: family.articlesCore,
      svgImported, svgTotal: family.svgTotal,
      rulesImported, rulesTotal: family.rulesTotal,
      contradictionsImported,
      contradictionsTotal: family.contradictionsTotal,
      vocabularyImported,
      vocabularyTotal: family.id === "cantari-liturgice"
        ? FAMILY_DATA.vocabulary.length : 0,
      examplesImported, testExcluded,
      importedAt: marker?.importedAt ?? null,
      version: FAMILY_DATA.version,
    };
  });
  return {
    version: FAMILY_DATA.version,
    families,
    familiesImported: families.filter((family) => family.status === "importat").length,
    articlesImported: families.reduce((sum, family) => sum + family.articlesImported, 0),
    articlesTotal: families.reduce((sum, family) => sum + family.articlesTotal, 0),
    svgImported: families.reduce((sum, family) => sum + family.svgImported, 0),
    svgTotal: families.reduce((sum, family) => sum + family.svgTotal, 0),
    rulesImported: families.reduce((sum, family) => sum + family.rulesImported, 0),
    rulesTotal: families.reduce((sum, family) => sum + family.rulesTotal, 0),
    contradictionsImported: families.reduce(
      (sum, family) => sum + family.contradictionsImported, 0),
    vocabularyImported: families.reduce(
      (sum, family) => sum + family.vocabularyImported, 0),
    vocabularyTotal: FAMILY_DATA.vocabulary.length,
  };
}

export async function trainingState(ctx: Ctx) {
  await ensureAgents(ctx);
  const db = ctx.db<typeof schema>();
  const [
    agents, sources, jobs, lessons, contradictions, articles, changes,
    lessonRows, articleRowsAll, memoryRows, markersByDomain, theoreticon,
    readingViews,
  ] = await Promise.all([
    db.select().from(schema.trainingAgents).orderBy(asc(schema.trainingAgents.id)),
    db.select().from(schema.trainingSources).orderBy(asc(schema.trainingSources.id)),
    db.select().from(schema.uploadJobs).orderBy(desc(schema.uploadJobs.id)).limit(12),
    db.select().from(schema.trainingLessons).orderBy(desc(schema.trainingLessons.id)).limit(80),
    db.select().from(schema.trainingLessons)
      .where(eq(schema.trainingLessons.status, "contradictie"))
      .orderBy(desc(schema.trainingLessons.id)).limit(8),
    db.select().from(schema.documentArticles)
      .orderBy(desc(schema.documentArticles.updatedAt)).limit(24),
    db.select().from(schema.articleChanges).orderBy(desc(schema.articleChanges.id)).limit(60),
    db.select({
      agent: schema.trainingLessons.agent,
      kind: schema.trainingLessons.kind,
      title: schema.trainingLessons.title,
      body: schema.trainingLessons.body,
      searchText: schema.trainingLessons.searchText,
      status: schema.trainingLessons.status,
    }).from(schema.trainingLessons),
    db.select({
      statsJson: schema.documentArticles.statsJson,
      contentHash: schema.documentArticles.contentHash,
      stale: schema.documentArticles.stale,
    }).from(schema.documentArticles),
    db.select().from(schema.agentMemory).orderBy(desc(schema.agentMemory.updatedAt)),
    liturgyDomainMarkers(ctx),
    theoreticonProgress(ctx),
    readingPairViews(ctx),
  ]);
  const readingPairs = summarizeReadingPairs(readingViews);
  const readingDataset = readingDatasetState(memoryRows);
  const reading = {
    ...readingPairs, dataset: readingDataset,
    positioning: positioningData,
  };
  const familyState = familyImportState(lessonRows, articleRowsAll, memoryRows);
  const order = new Map(AGENT_ROSTER.map((a, i) => [a.id, i]));
  agents.sort((a, b) => (order.get(a.id as AgentId) ?? 99)
    - (order.get(b.id as AgentId) ?? 99));

  const domainCandidates = new Map(LITURGY_DOMAINS.map(({ domain }) => [
    domain,
    prepareLiturgyDomain(domain, markersByDomain),
  ]));
  const domainState = LITURGY_DOMAINS.map(({ domain, label, agents: ids }) => {
    const markers = markersByDomain.get(domain) ?? [];
    const last = markers[markers.length - 1];
    const candidate = domainCandidates.get(domain);
    const examplesImported = markers.reduce((sum, marker) => sum + marker.examples, 0);
    const examplesTotal = LITURGY.meta.totals[domain].train;
    return {
      domain, label,
      agents: ids.map((id) =>
        AGENT_ROSTER.find((r) => r.id === id)?.name ?? id).join(", "),
      batchesImported: markers.length,
      batchesTotal: LITURGY.batches.length,
      pagesProcessed: last?.pageEnd ?? 0,
      examplesImported,
      examplesTotal,
      testExcluded: markers.reduce((sum, marker) => sum + marker.testExcluded, 0),
      testTotal: LITURGY.meta.totals[domain].test,
      scoreBefore: candidate?.held ? candidate.scoreBefore : last?.score.before ?? null,
      scoreAfter: candidate?.held ? candidate.scoreAfter : last?.score.after ?? null,
      scoreLabel: candidate?.held
        ? "lotul următor e ținut: scorul pe setul-test ar scădea"
        : last?.score.label ?? "se măsoară pe setul-test după primul lot",
      testSamples: candidate?.batch?.scores[domain].testSamples
        ?? last?.score.testSamples ?? 0,
      held: candidate?.held ?? false,
      complete: candidate?.complete ?? false,
      nextBatch: candidate?.batch ? candidate.batch.index + 1 : null,
      status: candidate?.complete ? "integral"
        : candidate?.held ? "tinut" : "in_curs",
      progressPercent: examplesTotal > 0
        ? Math.round(Math.min(100, examplesImported / examplesTotal * 100) * 10) / 10
        : 100,
    };
  });

  const theorySources = sources.filter((source) => source.slug !== LITURGY_SLUG);
  const theoryPagesTotal = theorySources.reduce((sum, source) => sum + source.pages, 0);
  const theoryPagesRead = theorySources.reduce(
    (sum, source) => sum + Math.min(source.pages, source.pagesProcessed), 0);
  const theoryProgress = theoryPagesTotal > 0
    ? Math.round(Math.min(100, theoryPagesRead / theoryPagesTotal * 100) * 10) / 10
    : 100;
  const theoryQueuedPages = Math.max(0, theoryPagesTotal - theoryPagesRead);

  type TrackMarker = {
    id: string; label: string; status: string; summary: string;
    progressPercent: number; scoreBefore: number | null;
    scoreAfter: number | null; scoreKind?: string;
    held: boolean; agents: string[];
    examples: number; pagesRead: number; lessonsAdded: number;
    memoriesAdded: number; trigger: string; lastRunAt: string;
  };
  const trackMarkers = new Map<string, TrackMarker>();
  for (const row of memoryRows) {
    if (row.kind !== "ciclu_antrenare") continue;
    try {
      const marker = JSON.parse(row.body) as TrackMarker;
      if (!trackMarkers.has(marker.id)) trackMarkers.set(marker.id, marker);
    } catch { /* marker vechi, fără JSON */ }
  }
  const meanAgentScore = (ids: readonly string[]): number | null => {
    const values = ids
      .map((id) => agents.find((agent) => agent.id === id)?.evalScore ?? null)
      .filter((value): value is number => value !== null);
    return values.length > 0
      ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 100) / 100
      : null;
  };
  const tracks = TRAINING_TRACKS.map((track) => {
    const marker = trackMarkers.get(track.id);
    if (marker) {
      return {
        id: track.id,
        label: track.label,
        status: marker.status,
        summary: marker.summary,
        progressPercent: marker.progressPercent,
        scoreBefore: marker.scoreBefore,
        scoreAfter: marker.scoreAfter,
        scoreKind: marker.scoreKind ?? "",
        held: marker.held,
        agents: [...track.agents],
        examples: marker.examples,
        pagesRead: marker.pagesRead,
        lessonsAdded: marker.lessonsAdded,
        memoriesAdded: marker.memoriesAdded,
        lastRunAt: marker.lastRunAt,
      };
    }
    const domain = domainState.find((item) => item.domain === track.id);
    const candidate = domainCandidates.get(track.id as LiturgyDomain);
    const score = track.id === "teorie"
      ? meanAgentScore(track.agents)
      : track.id === "neanes"
        ? agents.find((agent) => agent.id === "sintaxa")?.evalScore ?? null
        : track.id === "citire-copie"
          ? reading.testScore.overallPercent
            ?? readingDataset.test.structureScore.overallPercent
          : candidate?.scoreBefore ?? null;
    return {
      id: track.id,
      label: track.label,
      status: "asteptare",
      summary: domain && candidate
        ? candidate.complete || candidate.held
          ? candidate.summary
          : `${track.label}: lotul ${candidate.batch ? candidate.batch.index + 1 : "—"}/${LITURGY.batches.length} urmează automat în ciclul simultan; scor test ${formatScore(candidate.scoreBefore)}% → ${formatScore(candidate.scoreAfter)}%.`
        : track.id === "teorie"
          ? `Teorie: cele patru familii (${familyState.familiesImported}/4 importate) intră automat la ciclul următor, fără aprobare; toate cărțile cu fișier avansează împreună; ${theoryQueuedPages} pagini în coadă.`
          : track.id === "citire-copie"
            ? `Citire și copie: ${readingDataset.summary} În aplicație: ${reading.pairsTotal} perechi (${reading.candidatePairs} candidate, ${reading.verifiedTrainPairs} train verificate, ${reading.verifiedTestPairs} test verificate).`
            : "Neanes: documentele, evenimentele și corecțiile curente se analizează automat la ciclul simultan.",
      progressPercent: domain?.progressPercent
        ?? (track.id === "teorie" ? theoryProgress
          : track.id === "citire-copie"
            ? readingDataset.progressPercent
            : 0),
      scoreBefore: score,
      scoreAfter: candidate?.scoreAfter ?? score,
      scoreKind: track.id === "citire-copie"
        ? reading.testScore.overallPercent !== null
          ? "model-citire" : "structura-test-set" : "",
      held: candidate?.held ?? false,
      agents: [...track.agents],
      examples: 0,
      pagesRead: 0,
      lessonsAdded: 0,
      memoriesAdded: 0,
      lastRunAt: null,
    };
  });
  const trackById = new Map(tracks.map((track) => [track.id, track]));

  const liturgySource = sources.find((source) => source.slug === LITURGY_SLUG);
  const liturgy = {
    title: liturgySource?.title ?? "Antologia grecească a cântărilor liturgice",
    pages: LITURGY.meta.pages,
    pagesProcessed: Math.min(...domainState.map((domain) => domain.pagesProcessed)),
    batchesImported: Math.min(...domainState.map((domain) => domain.batchesImported)),
    batchesTotal: LITURGY.batches.length,
    batchPages: LITURGY.meta.batchPages,
    examplesImported: domainState.reduce(
      (sum, domain) => sum + domain.examplesImported, 0),
    examplesTotal: LITURGY.meta.trainTotal,
    testExcluded: domainState.reduce((sum, domain) => sum + domain.testExcluded, 0),
    testTotal: LITURGY.meta.testTotal,
    testPages: LITURGY.meta.testPages,
    scorePagesImported: Math.min(...LITURGY_DOMAINS.map(({ domain }) =>
      (markersByDomain.get(domain) ?? []).reduce(
        (sum, marker) => sum + marker.scorePages, 0))),
    scorePagesTotal: LITURGY.meta.scorePages,
    confidenceSigurPct: LITURGY.meta.confidence.sigurPct,
    confidenceProbabilPct: LITURGY.meta.confidence.probabilPct,
    weightProbabil: LITURGY.meta.confidence.weightProbabil,
    domains: domainState,
  };

  return {
    tracks,
    families: familyState.families,
    agents: agents.map((a) => {
      const trackId = AGENT_TRACK[a.id as AgentId] ?? "teorie";
      const track = trackById.get(trackId);
      const domain = domainState.find((item) => item.domain === trackId);
      const ownMemory = memoryRows.filter(
        (row) => row.agent === a.id && row.kind !== "ciclu_antrenare");
      return {
        id: a.id, name: a.name, task: a.task,
        family: AGENT_ROSTER.find((r) => r.id === a.id)?.family ?? "Corpus și antrenare",
        track: trackId,
        trackLabel: track?.label ?? trackId,
        trackStatus: track?.status ?? "asteptare",
        cycleSummary: track?.summary ?? "",
        lessons: a.lessons,
        runs: a.runs, status: a.status, lastSummary: a.lastSummary,
        lastRunAt: a.lastRunAt ? a.lastRunAt.toISOString() : null,
        evalScore: a.evalScore, prevEvalScore: a.prevEvalScore,
        evalLabel: a.evalLabel, level: a.level,
        delta: a.evalScore !== null && a.prevEvalScore !== null
          ? a.evalScore - a.prevEvalScore : null,
        progressPercent: track?.progressPercent ?? 0,
        queuedPages: domain
          ? Math.max(0, LITURGY.meta.pages - domain.pagesProcessed)
          : trackId === "teorie" ? theoryQueuedPages : 0,
        memoryCount: ownMemory.length,
        memoryUpdatedAt: ownMemory[0]?.updatedAt.toISOString() ?? null,
        memoryLatest: ownMemory[0]?.title ?? "",
        familyLessons: lessonRows.filter((row) =>
          row.agent === a.id && row.searchText.includes("familie:")).length,
        familyMemories: ownMemory.filter((row) =>
          ["articol_familie", "regula_familie", "contradictie_familie",
            "vocabular_neanes", "exemplu_neanes", "import_familie"]
            .includes(row.kind)).length,
      };
    }),
    sources: sources.map((s) => ({
      id: s.id, slug: s.slug, title: s.title, author: s.author,
      kind: s.kind, language: s.language, filename: s.filename,
      pages: s.pages, pagesProcessed: s.pagesProcessed,
      status: s.status, hasFile: Boolean(s.blobKey), note: s.note,
    })),
    jobs: jobs.map((j) => ({
      id: j.id, filename: j.filename, kind: j.kind, route: j.route,
      status: j.status, pages: j.pages, pagesProcessed: j.pagesProcessed,
      message: j.message, createdAt: j.createdAt.toISOString(),
    })),
    recentLessons: lessons
      .filter((l) => !["ilustratie_svg", "progres_theoreticon"].includes(l.kind))
      .slice(0, 14)
      .map((l) => ({
        id: l.id, agent: l.agent, kind: l.kind, title: l.title,
        citation: l.citation, status: l.status,
        contradictionWith: l.contradictionWith,
      })),
    contradictions: contradictions.map((l) => ({
      id: l.id, agent: l.agent, title: l.title, citation: l.citation,
      contradictionWith: l.contradictionWith,
    })),
    articles: articles.map((a) => ({
      id: a.id, sourceId: a.sourceId, documentId: a.documentId,
      title: a.title, summary: a.summary, body: a.body,
      version: a.version, stale: a.stale === 1,
      updatedAt: a.updatedAt.toISOString(),
      changes: changes.filter((c) => c.articleId === a.id).slice(0, 6)
        .map((c) => ({
          version: c.version, triggerKind: c.triggerKind,
          summary: c.summary, createdAt: c.createdAt.toISOString(),
        })),
    })),
    liturgy,
    reading,
    totals: {
      cadenceMinutes: 30,
      simultaneous: true,
      automatic: true,
      tracksTotal: tracks.length,
      tracksApplied: tracks.filter((track) => track.status === "aplicat").length,
      tracksPartial: tracks.filter((track) => track.status === "partial").length,
      tracksHeld: tracks.filter((track) => track.status === "tinut").length,
      tracksFailed: tracks.filter((track) => track.status === "eroare").length,
      lastRunAt: agents.reduce<string | null>((latest, agent) => {
        const at = agent.lastRunAt?.toISOString() ?? null;
        return at && (!latest || at > latest) ? at : latest;
      }, null),
      lessons: lessonRows.length, sources: sources.length,
      articles: articleRowsAll.length,
      contradictionsTotal: lessonRows.filter(
        (row) => row.status === "contradictie").length,
      familiesImported: familyState.familiesImported,
      familiesTotal: familyState.families.length,
      familyArticlesImported: familyState.articlesImported,
      familyArticlesTotal: familyState.articlesTotal,
      familySvgImported: familyState.svgImported,
      familySvgTotal: familyState.svgTotal,
      familyRulesImported: familyState.rulesImported,
      familyRulesTotal: familyState.rulesTotal,
      vocabularyImported: familyState.vocabularyImported,
      vocabularyTotal: familyState.vocabularyTotal,
      readingPairsTotal: readingDataset.pairsTotal,
      readingPairsUsable: readingDataset.pairsUsable,
      readingTrainPairs: readingDataset.trainPairs,
      readingTestPairs: readingDataset.testPairs,
      readingDatasetImported: readingDataset.status === "importat" ? 1 : 0,
      queuedPages: sources.reduce(
        (sum, s) => sum + Math.max(0, s.pages - Math.min(s.pages, s.pagesProcessed)), 0),
      ...theoreticon,
    },
  };
}

// ---- Evaluarea obiectivă a subagenților -----------------------------
// Nivelul de inteligență nu se inventează: fiecare subagent e măsurat
// pe documentele reale ale lui Stefan (set-test), cu eticheta exactă
// a ce s-a măsurat. Nivelul derivă din scor: ≥80 avansat, ≥55 mediu,
// altfel începător; fără date măsurabile, „nemăsurat încă”.
// Evoluția = scorul curent minus scorul de la actualizarea anterioară.

export async function evaluateAgents(ctx: Ctx): Promise<void> {
  await ensureAgents(ctx);
  const db = ctx.db<typeof schema>();
  const excludedDocumentIds = await readingTestDocumentIds(ctx);
  const docs = (await db.select().from(schema.documents))
    .filter((doc) => !excludedDocumentIds.has(doc.id));
  const glossary = await db.select().from(schema.glossary);
  const phrases = await db.select().from(schema.phrases);
  const events = await db.select({ kind: schema.learningEvents.kind })
    .from(schema.learningEvents);

  type DocEls = { title: string; elements: ScoreEl[] };
  const parsed: DocEls[] = [];
  for (const doc of docs) {
    try {
      const value = JSON.parse(doc.elementsJson) as unknown;
      if (Array.isArray(value)) {
        parsed.push({ title: doc.title, elements: value as ScoreEl[] });
      }
    } catch { /* document fără elemente valide */ }
  }

  let totalPhrases = 0;
  let closedPhrases = 0;
  let martyriaClosed = 0;
  let totalNotes = 0;
  let certainNotes = 0;
  let alignedNotes = 0;
  let docsWithFinalMartyria = 0;
  const docSequences: string[][] = [];
  const syllablesInDocs: string[] = [];
  for (const doc of parsed) {
    let inPhrase = false;
    let lastMartyriaNote = "";
    const sequence: string[] = [];
    for (const el of doc.elements) {
      if (el.type === "note" && el.q && el.q !== "Cross" && el.q !== "Breath") {
        if (!inPhrase) { totalPhrases += 1; inPhrase = true; }
        totalNotes += 1;
        if (!el.uncertain) certainNotes += 1;
        if (el.lyrics || el.melisma) alignedNotes += 1;
        if (el.lyrics) syllablesInDocs.push(el.lyrics.trim().toLowerCase());
        sequence.push(el.q);
      } else if (el.type === "martyria" || el.type === "modekey") {
        if (inPhrase) { closedPhrases += 1; martyriaClosed += 1; inPhrase = false; }
        if (el.note) lastMartyriaNote = el.note;
        sequence.push("|");
      } else if (el.type === "barline" || el.q === "Cross" || el.q === "Breath") {
        if (inPhrase) { closedPhrases += 1; inPhrase = false; }
        sequence.push("|");
      }
    }
    if (lastMartyriaNote) docsWithFinalMartyria += 1;
    docSequences.push(sequence);
  }

  // Sintaxă: evaluare holdout — antrenează succesiunile pe toate
  // documentele în afară de unul, prezice neuma următoare în cel
  // ținut deoparte (top-3). Cu un singur document, jumătăți de fraze.
  const syntaxAccuracy = (): number | null => {
    const usable = docSequences.filter((seq) =>
      seq.filter((q) => q !== "|").length >= 12);
    if (usable.length === 0) return null;
    let correct = 0;
    let total = 0;
    const evaluate = (train: string[][], test: string[]) => {
      const model = new Map<string, Map<string, number>>();
      for (const seq of train) {
        for (let i = 0; i + 1 < seq.length; i += 1) {
          const from = seq[i] ?? "";
          const to = seq[i + 1] ?? "";
          if (from === "|" || to === "|") continue;
          const next = model.get(from) ?? new Map<string, number>();
          next.set(to, (next.get(to) ?? 0) + 1);
          model.set(from, next);
        }
      }
      for (let i = 0; i + 1 < test.length; i += 1) {
        const from = test[i] ?? "";
        const to = test[i + 1] ?? "";
        if (from === "|" || to === "|") continue;
        const candidates = [...(model.get(from)?.entries() ?? [])]
          .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([q]) => q);
        if (candidates.length === 0) continue;
        total += 1;
        if (candidates.includes(to)) correct += 1;
      }
    };
    if (usable.length >= 2) {
      usable.forEach((test, index) => {
        evaluate(usable.filter((_, i) => i !== index), test);
      });
    } else {
      const seq = usable[0] ?? [];
      const half = Math.floor(seq.length / 2);
      evaluate([seq.slice(0, half)], seq.slice(half));
    }
    return total >= 10 ? Math.round((correct / total) * 100) : null;
  };

  const glossaryWords = new Set<string>();
  for (const g of glossary) {
    for (const word of `${g.greek} ${g.romanian}`.toLowerCase().split(/[^a-zα-ωăâîșț]+/)) {
      if (word.length >= 3) glossaryWords.add(word);
    }
  }
  for (const p of phrases) {
    for (const word of `${p.greek} ${p.romanian}`.toLowerCase().split(/[^a-zα-ωăâîșț]+/)) {
      if (word.length >= 3) glossaryWords.add(word);
    }
  }
  const coveredSyllables = syllablesInDocs.filter((syl) =>
    [...glossaryWords].some((word) => word.startsWith(syl.replace(/-$/, ""))
      || syl.replace(/-$/, "").startsWith(word.slice(0, 4)))).length;

  const accepted = events.filter((e) => e.kind === "sintaxa_acceptata").length;
  const ignored = events.filter((e) => e.kind === "sintaxa_ignorata").length;

  const pct = (num: number, den: number): number | null =>
    den > 0 ? Math.round((num / den) * 100) : null;
  // Măsurători înguste pentru rosterul extins (28 de subagenți):
  // fiecare scor e un raport real din documente/corpus/evenimente;
  // unde nu există date, scorul rămâne null = „nemăsurat”.
  const allEls = parsed.flatMap((d) => d.elements);
  const notesEls = allEls.filter((e) => e.type === "note" && e.q
    && e.q !== "Cross" && e.q !== "Breath");
  const certainOf = (els: ScoreEl[]) =>
    els.filter((e) => !e.uncertain).length;
  const compound = notesEls.filter((e) => (e.q ?? "").includes("Plus"));
  const gorgons = notesEls.filter((e) => e.gorgon);
  const gorgonTop = gorgons.filter((e) => !/bottom/i.test(e.gorgon ?? "")).length;
  const fthoras = notesEls.filter((e) => e.fthora);
  const accidentals = notesEls.filter((e) => e.accidental);
  const isonNotes = notesEls.filter((e) => e.ison);
  const rhythmNotes = notesEls.filter((e) => e.time || /(argon|hemiolion)/i.test(e.gorgon ?? ""));
  const greekSyllables = syllablesInDocs.filter((x) => /[α-ω]/.test(x)).length;
  const romanianTerms = glossary.map((g) => g.romanian).filter(Boolean);
  const romanianClean = romanianTerms.filter((x) =>
    !/[ãõşţ]/.test(x)).length;
  const glossaryComplete = glossary.filter((g) =>
    g.greek && g.romanian && (g.category || g.source)).length;
  const modekeys = allEls.filter((e) => e.type === "modekey").length;
  const docsSetup = docs.map((d) => {
    try { return JSON.parse(d.pageSetupJson || "{}") as Record<string, unknown>; }
    catch { return {}; }
  });
  const spacingOk = docsSetup.filter((x) =>
    (x.neumeGapMm === undefined || x.neumeGapMm === 2)
    && x.justify !== false).length;
  const finalSeqs = new Map<string, number>();
  for (const seq of docSequences) {
    const notesOnly = seq.filter((q) => q !== "|");
    if (notesOnly.length >= 3) {
      const key = notesOnly.slice(-3).join(" ");
      finalSeqs.set(key, (finalSeqs.get(key) ?? 0) + 1);
    }
  }
  const repeatedFinals = [...finalSeqs.values()]
    .filter((v) => v >= 2).reduce((a, b) => a + b, 0);
  const sourcesAll = await db.select().from(schema.trainingSources);
  const lessonsAll = await db.select({
    agent: schema.trainingLessons.agent,
    status: schema.trainingLessons.status,
    searchText: schema.trainingLessons.searchText,
    citation: schema.trainingLessons.citation,
    contradictionWith: schema.trainingLessons.contradictionWith,
  }).from(schema.trainingLessons);
  const articlesAll = await db.select().from(schema.documentArticles);
  const theoryAll = await db.select({
    searchText: schema.theoryRules.searchText,
    incredere: schema.theoryRules.incredere,
  }).from(schema.theoryRules);
  const theoryScore = (words: string[]) => {
    const matched = theoryAll.filter((r) =>
      words.some((w) => r.searchText.includes(w)));
    return {
      score: pct(matched.filter((r) => r.incredere !== "mica").length, matched.length),
      label: `reguli din corpus pe domeniu, cu încredere peste mică: ${matched.filter((r) => r.incredere !== "mica").length}/${matched.length}`,
    };
  };
  const paletteEvents = events.filter((e) =>
    /neuma_inserata|semn|paleta|sintaxa/.test(e.kind)).length;
  const pagesTotal = sourcesAll.reduce((a, x) => a + x.pages, 0);
  const pagesReadAll = sourcesAll.reduce((a, x) => a + x.pagesProcessed, 0);
  const contradictionLessons = lessonsAll.filter(
    (l) => l.status === "contradictie");
  const contradictions = contradictionLessons.length;
  const contradictionsComplete = contradictionLessons.filter(
    (l) => l.citation && l.contradictionWith).length;

  // Formatare/randare, măsurat pe documentele reale (așezarea din
  // fișierele Neanes ale lui Stefan = adevărul de învățare):
  // paginație (justify + 2 mm + capete manuale rare), așezare
  // (gorgon conform regulii lui, neume sigure), text (silabă/melismă
  // aliniate, cratime cu silabă), randare finală (fără glife
  // necunoscute/nesigure/neasigurate).
  const KNOWN_Q = new Set([
    "Ison", "Oligon", "Petasti", "Apostrophos", "Hyporoe", "Elaphron",
    "RunningElaphron", "Hamili", "Kentima", "Kentemata",
  ]);
  const unknownQ = notesEls.filter((e) =>
    !KNOWN_Q.has(e.q ?? "") && !(e.q ?? "").includes("Plus")).length;
  const gorgonBadAll = gorgons.filter((e) =>
    /bottom/i.test(e.gorgon ?? "")
    && e.q !== "Kentemata" && e.q !== "Oligon").length;
  const hyphenBad = notesEls.filter((e) =>
    (e as { hyphen?: boolean }).hyphen && !e.lyrics).length;
  const manualBreaks = allEls.filter((e) =>
    (e as { manualBreak?: boolean }).manualBreak).length;
  const paginationScore = docs.length === 0 ? null : Math.round(
    (spacingOk / docs.length) * 70
    + Math.max(0, 30 - Math.round(manualBreaks / Math.max(1, docs.length)) * 3));
  const placementScore = pct(
    notesEls.length - gorgonBadAll - notesEls.filter((e) => e.uncertain).length,
    notesEls.length);
  const textFormatScore = pct(
    alignedNotes - hyphenBad, totalNotes);
  const renderScore = pct(
    notesEls.length - unknownQ * 3 - gorgonBadAll * 2
      - notesEls.filter((e) => e.uncertain).length
      - (totalNotes - alignedNotes),
    notesEls.length);

  const scores: Record<string, { score: number | null; label: string }> = {
    structura: {
      score: pct(closedPhrases, totalPhrases),
      label: `fraze închise corect (martirie/pauză/bară): ${closedPhrases}/${totalPhrases} în documente`,
    },
    martirii: {
      score: pct(martyriaClosed, totalPhrases),
      label: `fraze verificate cu martirie la cadență: ${martyriaClosed}/${totalPhrases}`,
    },
    asezare: {
      score: pct(certainNotes, totalNotes),
      label: `neume sigure (nemarcate nesigure): ${certainNotes}/${totalNotes}`,
    },
    text: {
      score: pct(alignedNotes, totalNotes),
      label: `neume aliniate silabă/melismă: ${alignedNotes}/${totalNotes}`,
    },
    cadente: {
      score: pct(docsWithFinalMartyria, parsed.length),
      label: `documente cu martirie de încheiere: ${docsWithFinalMartyria}/${parsed.length}`,
    },
    corpus: {
      score: pct(coveredSyllables, syllablesInDocs.length),
      label: `silabe acoperite de glosar/memoria de fraze: ${coveredSyllables}/${syllablesInDocs.length}`,
    },
    sintaxa: {
      score: syntaxAccuracy()
        ?? pct(accepted, accepted + ignored),
      label: syntaxAccuracy() !== null
        ? "predicția neumei următoare pe document ținut deoparte (holdout, top-3)"
        : `sugestii acceptate de Stefan: ${accepted}/${accepted + ignored}`,
    },
    "formule-cadenta": {
      score: pct(repeatedFinals, parsed.length),
      label: `documente a căror formulă finală (3 neume) se repetă în corpus: ${repeatedFinals}/${parsed.length}`,
    },
    "ortografie-greaca": {
      score: pct(greekSyllables, syllablesInDocs.length),
      label: `silabe scrise cu litere grecești: ${greekSyllables}/${syllablesInDocs.length}`,
    },
    "ortografie-romana": {
      score: pct(romanianClean, romanianTerms.length),
      label: `termeni românești fără diacritice greșite (ã/ş/ţ): ${romanianClean}/${romanianTerms.length}`,
    },
    "paleta-contextuala": {
      score: pct(accepted, accepted + ignored),
      label: accepted + ignored > 0
        ? `continuări acceptate de Stefan: ${accepted}/${accepted + ignored}`
        : `nemăsurat încă: ${paletteEvents} evenimente de scriere înregistrate, nicio decizie pe sugestie`,
    },
    "gorgon-klasma": {
      score: pct(gorgonTop, gorgons.length),
      label: `gorgon deasupra (regula lui Stefan): ${gorgonTop}/${gorgons.length}`,
    },
    "semne-compuse": {
      score: pct(certainOf(compound), compound.length),
      label: `neume compuse sigure: ${certainOf(compound)}/${compound.length}`,
    },
    "spatiere-justify": {
      score: pct(spacingOk, docs.length),
      label: `documente cu 2 mm între neume și justify: ${spacingOk}/${docs.length}`,
    },
    "martirii-initiale": {
      score: pct(Math.min(modekeys, parsed.length), parsed.length),
      label: `documente cu martirie inițială: ${Math.min(modekeys, parsed.length)}/${parsed.length}`,
    },
    "fthore-hroai": {
      score: pct(certainOf(fthoras), fthoras.length),
      label: fthoras.length
        ? `neume cu fthora, sigure: ${certainOf(fthoras)}/${fthoras.length}`
        : "nemăsurat încă: nicio fthora în documente",
    },
    "diesis-yfesis": {
      score: pct(certainOf(accidentals), accidentals.length),
      label: accidentals.length
        ? `neume cu diesis/yfesis, sigure: ${certainOf(accidentals)}/${accidentals.length}`
        : "nemăsurat încă: niciun diesis/yfesis în documente",
    },
    "glasuri-diatonice": theoryScore(["diatonic"]),
    "glasuri-cromatice": theoryScore(["cromatic", "nenano"]),
    "scari-morii": theoryScore(["scara", "morie", "tetracord"]),
    "ison-dominanti": {
      score: pct(certainOf(isonNotes), isonNotes.length),
      label: isonNotes.length
        ? `neume cu indicator de ison, sigure: ${certainOf(isonNotes)}/${isonNotes.length}`
        : "nemăsurat încă: niciun indicator de ison în documente",
    },
    "ritm-timpi": {
      score: pct(certainOf(rhythmNotes), rhythmNotes.length),
      label: rhythmNotes.length
        ? `neume cu semn de timp/argon, sigure: ${certainOf(rhythmNotes)}/${rhythmNotes.length}`
        : "nemăsurat încă: niciun semn de timp în documente",
    },
    "genuri-cantare": theoryScore(["irmologic", "stihiraric", "papadic"]),
    glosar: {
      score: pct(glossaryComplete, glossary.length),
      label: `intrări de glosar complete (greacă, română, categorie/sursă): ${glossaryComplete}/${glossary.length}`,
    },
    "citire-carti": {
      score: pct(pagesReadAll, pagesTotal),
      label: `pagini citite din cărțile de antrenare: ${pagesReadAll}/${pagesTotal}`,
    },
    contradictii: {
      score: contradictions > 0
        ? Math.round(contradictionsComplete / contradictions * 100)
        : lessonsAll.length > 0 ? 100 : null,
      label: contradictions > 0
        ? `contradicții semnalate complet (sursă + ce contrazice): ${contradictionsComplete}/${contradictions}`
        : "nicio contradicție semnalată încă între surse",
    },
    "paginatie-neanes": {
      score: paginationScore === null ? null
        : Math.max(0, Math.min(100, paginationScore)),
      label: `documente cu justify + 2 mm: ${spacingOk}/${docs.length}; capete manuale de rând: ${manualBreaks}`,
    },
    "asezare-neume": {
      score: placementScore,
      label: `neume așezate conform regulii (gorgon jos nepermis ${gorgonBadAll}, nesigure ${notesEls.filter((e) => e.uncertain).length}): ${notesEls.length - gorgonBadAll - notesEls.filter((e) => e.uncertain).length}/${notesEls.length}`,
    },
    "text-silabe-formatare": {
      score: textFormatScore,
      label: `silabe/melisme aliniate, cratime fără silabă ${hyphenBad}: ${alignedNotes - hyphenBad}/${totalNotes}`,
    },
    "randare-finala": {
      score: renderScore === null ? null : Math.max(0, renderScore),
      label: `scor calitate randare pe ${notesEls.length} neume (glife necunoscute ${unknownQ}, gorgon jos nepermis ${gorgonBadAll})`,
    },
    "articole-vii": {
      score: pct(articlesAll.filter((a) => a.stale !== 1).length, articlesAll.length),
      label: `articole la zi (nu învechite): ${articlesAll.filter((a) => a.stale !== 1).length}/${articlesAll.length}`,
    },
  };
  // Evaluarea obiectivă: cât din roster e măsurat cu cifre reale.
  const measured = Object.values(scores).filter((x) => x.score !== null).length;
  scores.evaluare = {
    score: pct(measured, AGENT_ROSTER.length - 1),
    label: `subagenți cu scor măsurat pe date reale: ${measured}/${AGENT_ROSTER.length - 1}`,
  };

  const agents = await db.select().from(schema.trainingAgents);
  for (const agent of agents) {
    const entry = scores[agent.id];
    if (!entry) continue;
    const score = entry.score;
    const level = score === null ? "nemasurat"
      : score >= 80 ? "avansat" : score >= 55 ? "mediu" : "incepator";
    await db.update(schema.trainingAgents).set({
      prevEvalScore: agent.evalScore ?? null,
      evalScore: score,
      evalLabel: entry.label,
      level,
      updatedAt: new Date(),
    }).where(eq(schema.trainingAgents.id, agent.id));
  }
}

// ---- Import Theoreticon: ilustrații SVG + articole traduse ----
// Antrenarea, în sensul lui Stefan: extragerea grafică a
// ilustrațiilor din Theoreticon Mega ca SVG-uri și traducerea
// textului în articole românești. Manifestul de import (loturi, la
// ciclul de 30 de minute) aduce ilustrații și articole; SVG-urile
// intră în Figurine, articolele ca articole vii + lecții în memoria
// activă a subagentului potrivit, cu progres în Dezvoltator.
export interface TheoreticonManifest {
  illustrations: Array<{
    id: string; title: string; svg: string; page: string;
    paragraph: string; explanation: string; agent: string;
  }>;
  articles: Array<{
    id: string; title: string; bodyRo: string; page: string;
    paragraph: string; agent: string;
  }>;
  totals: { illustrations: number; chapters: number };
}

export async function importTheoreticonAssets(
  ctx: Ctx, manifest: TheoreticonManifest,
): Promise<{ illustrations: number; articles: number; message: string }> {
  const db = ctx.db<typeof schema>();
  let illustrations = 0;
  let articles = 0;
  for (const ill of manifest.illustrations) {
    const existing = await db.select().from(schema.trainingLessons)
      .where(eq(schema.trainingLessons.title, `SVG ${ill.id}`)).limit(1);
    if (existing.length > 0) continue;
    await db.insert(schema.trainingLessons).values({
      agent: ill.agent || "scari-morii", kind: "ilustratie_svg",
      title: `SVG ${ill.id}`,
      body: JSON.stringify(ill),
      sourcePage: ill.page,
      citation: `Theoreticon Mega, p. ${ill.page}, ${ill.paragraph}`,
      status: "automat",
      searchText: `${ill.title} ${ill.explanation}`.toLowerCase(),
    });
    await rememberAgent(ctx, ill.agent || "scari-morii", "lectie",
      `Ilustrație Theoreticon: ${ill.title}`,
      ill.explanation,
      `Theoreticon Mega, p. ${ill.page}, ${ill.paragraph}`);
    illustrations++;
  }
  for (const art of manifest.articles) {
    const existing = await db.select().from(schema.trainingLessons)
      .where(eq(schema.trainingLessons.title, `Articol ${art.id}`)).limit(1);
    if (existing.length > 0) continue;
    await db.insert(schema.trainingLessons).values({
      agent: art.agent || "corpus", kind: "articol_tradus",
      title: `Articol ${art.id}`,
      body: art.bodyRo.slice(0, 20000),
      sourcePage: art.page,
      citation: `Theoreticon Mega, p. ${art.page}, ${art.paragraph}`,
      status: "automat",
      searchText: `${art.title} ${art.bodyRo.slice(0, 2000)}`.toLowerCase(),
    });
    await db.insert(schema.documentArticles).values({
      title: art.title,
      summary: art.bodyRo.slice(0, 300),
      body: art.bodyRo.slice(0, 20000),
      statsJson: JSON.stringify({ source: "Theoreticon Mega", page: art.page, paragraph: art.paragraph }),
      contentHash: art.id, version: 1, stale: 0, staleReason: "",
    });
    await rememberAgent(ctx, art.agent || "corpus", "lectie",
      `Articol tradus: ${art.title}`, art.bodyRo.slice(0, 1500),
      `Theoreticon Mega, p. ${art.page}, ${art.paragraph}`);
    articles++;
  }
  // Totalurile manifestului, pentru progresul din Dezvoltator.
  const progressTitle = "Progres Theoreticon (totaluri manifest)";
  const progressBody = JSON.stringify(manifest.totals);
  const existingProgress = await db.select().from(schema.trainingLessons)
    .where(eq(schema.trainingLessons.title, progressTitle)).limit(1);
  if (existingProgress.length > 0) {
    await db.update(schema.trainingLessons)
      .set({ body: progressBody })
      .where(eq(schema.trainingLessons.id, existingProgress[0]!.id));
  } else {
    await db.insert(schema.trainingLessons).values({
      agent: "citire-carti", kind: "progres_theoreticon",
      title: progressTitle, body: progressBody, status: "automat",
      searchText: "progres theoreticon ilustratii capitole",
    });
  }
  return {
    illustrations, articles,
    message: `Import Theoreticon: ${illustrations} ilustrații SVG noi în Figurine, ${articles} articole traduse ca articole vii + lecții în memoria activă.`,
  };
}

export async function theoreticonAssets(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.trainingLessons)
    .where(eq(schema.trainingLessons.kind, "ilustratie_svg"))
    .orderBy(asc(schema.trainingLessons.id)).limit(300);
  const illustrations = [];
  for (const row of rows) {
    try {
      const ill = JSON.parse(row.body) as TheoreticonManifest["illustrations"][number]
        & { family?: string; sourceLabel?: string; blobKey?: string };
      illustrations.push({
        id: ill.id, title: ill.title, svg: ill.svg ?? "",
        url: ill.blobKey ? await ctx.blobs.getUrl(ill.blobKey) : null,
        family: ill.family ?? "theoreticon",
        sourceLabel: ill.sourceLabel ?? "Theoreticon Mega",
        page: ill.page, paragraph: ill.paragraph ?? ill.page,
        explanation: ill.explanation,
      });
    } catch { /* lecție SVG veche, fără JSON valid */ }
  }
  const familyOrder = new Map(FAMILY_DATA.families.map(
    (family, index) => [family.id, index]));
  illustrations.sort((a, b) =>
    (familyOrder.get(a.family) ?? 99) - (familyOrder.get(b.family) ?? 99)
    || a.id.localeCompare(b.id));
  return { illustrations };
}

export async function theoreticonProgress(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const [lessons, articles] = await Promise.all([
    db.select().from(schema.trainingLessons),
    db.select().from(schema.documentArticles),
  ]);
  const illustrationsImported = lessons.filter((l) => {
    if (l.kind !== "ilustratie_svg") return false;
    try {
      const parsed = JSON.parse(l.body) as { family?: string };
      return !parsed.family || parsed.family === "theoreticon";
    } catch { return false; }
  }).length;
  const chaptersTranslated = articles.filter((article) => {
    try {
      const stats = JSON.parse(article.statsJson) as {
        family?: string; index?: boolean;
      };
      return stats.family === "theoreticon" && !stats.index;
    } catch { return false; }
  }).length
    + lessons.filter((l) => l.kind === "articol_tradus").length;
  const theoreticon = FAMILY_DATA.families.find(
    (family) => family.id === "theoreticon");
  let totals = {
    illustrations: theoreticon?.svgTotal ?? 71,
    chapters: theoreticon?.articlesCore ?? 62,
  };
  const progress = lessons.find((l) => l.kind === "progres_theoreticon");
  if (progress) {
    try {
      const parsed = JSON.parse(progress.body) as typeof totals;
      totals = {
        illustrations: Math.max(totals.illustrations, parsed.illustrations || 0),
        chapters: Math.max(totals.chapters, parsed.chapters || 0),
      };
    } catch { /* gol */ }
  }
  const docs = await db.select().from(schema.documents);
  const neanesDocs = docs.filter((d) => d.sourceLabel.startsWith("Importat din Neanes"));
  let neanesNotes = 0;
  for (const doc of neanesDocs) {
    try {
      const els = JSON.parse(doc.elementsJson) as Array<{ type: string }>;
      neanesNotes += els.filter((e) => e.type === "note").length;
    } catch { /* ignoră */ }
  }
  return {
    illustrationsImported, illustrationsTotal: totals.illustrations,
    chaptersTranslated, chaptersTotal: totals.chapters,
    neanesNotes, neanesDocuments: neanesDocs.length,
  };
}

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
// schimbat”. Ciclul programat procesează doar coada de declanșatori
// și loturile de pagini necitite încă.
import { asc, desc, eq } from "drizzle-orm";
import { z, type Ctx } from "@hatch/space-sdk";
import * as schema from "./schema";
import { normalizeSearch, theoryContext } from "./theory";
import trainingData from "./training-data.json";
import liturgyData from "./liturgy-data.json";
import { pdfContracts } from "@space/privileged";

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
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const hash = hashText(`${agent}|${kind}|${title}|${body}`);
  const existing = await db.select({ id: schema.agentMemory.id })
    .from(schema.agentMemory)
    .where(eq(schema.agentMemory.hash, hash)).limit(1);
  const now = new Date();
  if (existing[0]) {
    await db.update(schema.agentMemory).set({ updatedAt: now })
      .where(eq(schema.agentMemory.id, existing[0].id));
    return;
  }
  await db.insert(schema.agentMemory).values({
    agent, kind, title: title.slice(0, 240), body: body.slice(0, 1600),
    source: source.slice(0, 240), hash, createdAt: now, updatedAt: now,
  });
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

// ---- Antologia liturgică (812 p.): antrenare prioritară -------------
// Stefan: „Cere să se antreneze pe documentul cu cântările liturgice.”
// Datele reale: ~/workspace/psaltic-corpus/cantari-liturgice/ —
// maparea fonturilor BZ/MK (sigur 54,22%, probabil 45,77%; încrederea
// e pondere, nu filtru: sigur=1, probabil=0,5) și exemplele extrase
// (sintaxă 82.066, cadențe 9.437, martirii 16.254, silabă–neumă
// 99.600, formatare 7.191). scripts/aggregate-liturgy.py le agregă în
// server/src/liturgy-data.json pe loturi de 50 de pagini, cu tiparele
// frecvente, pagina sursă și scorul cumulat măsurat pe setul-test
// (paginile %10==0, neatins la antrenare). Fiecare ciclu de 30 de
// minute importă lotul următor în memoria activă a subagenților
// (sintaxă, cadențe, martirii, text, formatare); progresul, exemplele
// pe subagent și scorul înainte/după se văd în Dezvoltator.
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

type LiturgyMarker = {
  batch: number; pageStart: number; pageEnd: number; scorePages: number;
  examples: number; testExcluded: number;
  counts: LiturgyBatch["counts"]; scores: LiturgyBatch["scores"];
};

async function liturgyMarkers(ctx: Ctx): Promise<LiturgyMarker[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.agentMemory)
    .where(eq(schema.agentMemory.kind, "lot_liturgic"));
  const markers: LiturgyMarker[] = [];
  for (const row of rows) {
    try {
      markers.push(JSON.parse(row.body) as LiturgyMarker);
    } catch { /* marker vechi, fără JSON */ }
  }
  return markers.sort((a, b) => a.batch - b.batch);
}

// Importă lotul următor (50 de pagini) din cântările liturgice în
// memoria activă. Idempotent: lotul se deduce din markerii deja
// importați, iar tiparele sunt deduplicate prin hash. Setul-test
// (paginile %10==0) nu intră niciodată; e doar numărat ca exclus.
export async function importLiturgyBatch(ctx: Ctx): Promise<{
  imported: boolean; batch: number; batchesTotal: number;
  pageStart: number; pageEnd: number; examples: number;
  testExcluded: number; message: string;
  scores: Array<{ domain: string; label: string; before: number; after: number }>;
}> {
  await ensureAgents(ctx);
  await installTrainingSources(ctx);
  const db = ctx.db<typeof schema>();
  const markers = await liturgyMarkers(ctx);
  const nextIndex = markers.length > 0
    ? Math.max(...markers.map((m) => m.batch)) + 1 : 0;
  const batch = LITURGY.batches[nextIndex];
  if (!batch) {
    return {
      imported: false, batch: LITURGY.batches.length,
      batchesTotal: LITURGY.batches.length,
      pageStart: 0, pageEnd: LITURGY.meta.pages, examples: 0,
      testExcluded: 0, scores: [],
      message: `Cântările liturgice sunt importate integral: `
        + `${LITURGY.batches.length} loturi, paginile 1–${LITURGY.meta.pages}, `
        + `${LITURGY.meta.trainTotal.toLocaleString("ro-RO")} exemple de `
        + `antrenare; setul-test (${LITURGY.meta.testTotal.toLocaleString("ro-RO")} `
        + "exemple, paginile %10==0) rămâne neatins, doar pentru măsurare.",
    };
  }
  let examples = 0;
  let testExcluded = 0;
  for (const { domain, label, agents } of LITURGY_DOMAINS) {
    const count = batch.counts[domain];
    examples += count.examples;
    testExcluded += count.testExcluded;
    for (const pattern of batch.patterns[domain]) {
      const body = JSON.stringify({
        page: pattern.page, batch: batch.index, domain,
        pattern: pattern.pattern, count: pattern.count,
        weighted: pattern.weighted, notes: pattern.count,
        lotExamples: count.examples,
      });
      for (const agent of agents) {
        await rememberAgent(ctx, agent, "exemplu_liturgic",
          `Cântări liturgice p.${pattern.page} (${label}): ${pattern.pattern}`.slice(0, 240),
          body,
          `antologia grecească a cântărilor liturgice (812 p.), p. ${pattern.page}; `
          + `tipar din ${pattern.count} exemple (pondere ${pattern.weighted}; `
          + "încrederea mapării BZ/MK e pondere: sigur=1, probabil=0,5)");
      }
    }
  }
  const marker: LiturgyMarker = {
    batch: batch.index, pageStart: batch.pageStart,
    pageEnd: batch.pageEnd, scorePages: batch.scorePages,
    examples, testExcluded, counts: batch.counts, scores: batch.scores,
  };
  await rememberAgent(ctx, "corpus", "lot_liturgic",
    `Lot ${batch.index + 1}/${LITURGY.batches.length} cântări liturgice: `
    + `paginile ${batch.pageStart}–${batch.pageEnd}, ${examples} exemple`,
    JSON.stringify(marker),
    `antologia grecească a cântărilor liturgice (812 p.), paginile `
    + `${batch.pageStart}–${batch.pageEnd}`);
  const [source] = await db.select().from(schema.trainingSources)
    .where(eq(schema.trainingSources.slug, LITURGY_SLUG)).limit(1);
  if (source) {
    await db.update(schema.trainingSources).set({
      pagesProcessed: Math.max(source.pagesProcessed, batch.pageEnd),
      status: batch.pageEnd >= LITURGY.meta.pages ? "citit" : "in_citire",
      updatedAt: new Date(),
    }).where(eq(schema.trainingSources.id, source.id));
  }
  const scores = LITURGY_DOMAINS.map(({ domain, label }) => ({
    domain, label,
    before: batch.scores[domain].before,
    after: batch.scores[domain].after,
  }));
  return {
    imported: true, batch: batch.index + 1,
    batchesTotal: LITURGY.batches.length,
    pageStart: batch.pageStart, pageEnd: batch.pageEnd,
    examples, testExcluded, scores,
    message: `Cântări liturgice, lotul ${batch.index + 1}/${LITURGY.batches.length} `
      + `(paginile ${batch.pageStart}–${batch.pageEnd}/${LITURGY.meta.pages}): `
      + `${examples.toLocaleString("ro-RO")} exemple au intrat în memoria activă `
      + `(sintaxă ${batch.counts.sintaxa.examples.toLocaleString("ro-RO")}, `
      + `cadențe ${batch.counts.cadente.examples.toLocaleString("ro-RO")}, `
      + `martirii ${batch.counts.martirii.examples.toLocaleString("ro-RO")}, `
      + `text ${batch.counts.text.examples.toLocaleString("ro-RO")}, `
      + `formatare ${batch.counts.formatare.examples.toLocaleString("ro-RO")}); `
      + `${testExcluded.toLocaleString("ro-RO")} exemple de test excluse `
      + "(paginile %10==0, neatins). Scor măsurat pe test, înainte → după: "
      + scores.map((s) => `${s.label} ${s.before}% → ${s.after}%`).join(", ")
      + ".",
  };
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

// ---- Studiul orar de stil, atașare și utilizare ---------------------
// La fiecare ciclu (programat la 30 de minute) subagenții recitesc corpusul
// atașat prin lotul următor de pagini și, determinist, stilul real de
// scriere din documentele și corecțiile lui Stefan: ce semn se atașează
// la ce neumă/componentă, pe ce parte, în ce succesiuni și contexte.
// Lecția se scrie doar când stilul măsurat s-a schimbat (hash), ca
// ciclul orar să memoreze, nu să dubleze.
async function studyStyleAndUse(ctx: Ctx): Promise<number[]> {
  const db = ctx.db<typeof schema>();
  const docs = await db.select().from(schema.documents);
  const events = await db.select().from(schema.learningEvents)
    .orderBy(desc(schema.learningEvents.id)).limit(120);
  const presets = await db.select().from(schema.placementPresets);
  const attach = new Map<string, number>();
  const sequences = new Map<string, number>();
  const contexts = new Map<string, number>();
  let notes = 0;
  const bump = (map: Map<string, number>, key: string) => {
    map.set(key, (map.get(key) ?? 0) + 1);
  };
  for (const doc of docs) {
    let elements: ScoreEl[] = [];
    try {
      const parsed = JSON.parse(doc.elementsJson) as unknown;
      if (Array.isArray(parsed)) elements = parsed as ScoreEl[];
    } catch { continue; }
    let prevQ = "";
    for (const el of elements) {
      if (el.type !== "note" || !el.q || el.q === "Cross" || el.q === "Breath") {
        if (el.type === "martyria") bump(contexts, `martirie după ${prevQ || "început"}`);
        prevQ = "";
        continue;
      }
      notes += 1;
      if (prevQ) bump(sequences, `${prevQ} → ${el.q}`);
      for (const [kind, value] of [
        ["gorgon", el.gorgon], ["timp", el.time], ["fthora", el.fthora],
        ["alterație", el.accidental], ["expresie", el.vocal],
        ["ison", el.ison], ["vareia", el.vareia ? "vareia" : undefined],
      ] as Array<[string, string | undefined]>) {
        if (value) bump(attach, `${value} (${kind}) atașat la ${el.q}`);
      }
      if (el.lyrics) bump(contexts, `silabă pe ${el.q}`);
      if (el.melisma) bump(contexts, `melismă pe ${el.q}`);
      prevQ = el.q;
    }
  }
  const top = (map: Map<string, number>, n: number) =>
    [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
      .map(([k, v]) => `${k}: ${v}`).join("; ");
  const confirmed = presets.filter((x) =>
    x.status === "confirmat" || x.status === "corectat");
  const recentCorrections = events
    .filter((e) => /corect|preset|asezare|mutat|inserat|stergere/.test(e.kind))
    .slice(0, 8).map((e) => e.summary).filter(Boolean).join("; ");
  const bodies: Array<{ agent: string; title: string; body: string }> = [
    { agent: "asezare", title: "Stil de atașare măsurat din partiturile lui Stefan",
      body: `Din ${notes} neume în ${docs.length} documente. Atașări frecvente: ${top(attach, 18) || "încă puține semne auxiliare"}. Regula lui Stefan rămâne: gorgon sus, sub oligon doar fără sprijin dedesubt, 2 mm între neume, justify. Preseturi confirmate: ${confirmed.length}.` },
    { agent: "sintaxa", title: "Utilizare și succesiuni măsurate din corpusul de cântări",
      body: `Succesiuni frecvente: ${top(sequences, 18) || "încă puține"}. Contexte: ${top(contexts, 12) || "încă puține"}. Sugestiile la scriere pornesc din aceste utilizări reale, nu din tipare inventate.` },
    { agent: "corpus", title: "Corecții recente ale lui Stefan, memorate la ciclul orar",
      body: recentCorrections
        ? `Ultimele corecții/așezări înregistrate: ${recentCorrections}. Teoria intră automat; corecțiile pe partitura lui rămân doar cu confirmarea lui.`
        : "Nicio corecție recentă înregistrată; subagenții așteaptă lucrul real al lui Stefan, fără să inventeze stil." },
  ];
  const added: number[] = [];
  const now = new Date();
  for (const lesson of bodies) {
    const hash = hashText(lesson.body);
    const existing = await db.select().from(schema.trainingLessons)
      .where(eq(schema.trainingLessons.title, lesson.title))
      .orderBy(desc(schema.trainingLessons.id)).limit(1);
    if (existing[0]?.searchText.includes(`hash:${hash}`)) continue;
    const inserted = await db.insert(schema.trainingLessons).values({
      sourceId: null, agent: lesson.agent, kind: "stil",
      title: lesson.title, body: lesson.body.slice(0, 1600),
      sourcePage: "studiu orar",
      citation: "documentele și corecțiile lui Stefan (studiu orar de stil/atașare/utilizare)",
      status: "automat", contradictionWith: "",
      searchText: `${normalizeSearch(`${lesson.title} ${lesson.body}`)} hash:${hash}`,
      createdAt: now,
    }).returning({ id: schema.trainingLessons.id });
    if (inserted[0]) added.push(inserted[0].id);
  }
  return added;
}

// ---- Ciclul de antrenare constant -----------------------------------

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

export async function runTrainingCycle(
  ctx: Ctx, options: { trigger: string; maxPages: number },
): Promise<{
  ran: boolean; message: string; lessonsAdded: number;
  pagesRead: number; articlesUpdated: number; sourceTitle: string;
}> {
  await installTrainingSources(ctx);
  const db = ctx.db<typeof schema>();
  // Evaluarea de dinainte: actualizarea ciclului orar se aplică doar
  // dacă evaluarea de după nu scade față de ea.
  await evaluateAgents(ctx);
  const beforeAgents = await db.select().from(schema.trainingAgents);
  const addedLessonIds: number[] = [];
  let lessonsAdded = 0;
  let pagesRead = 0;
  let sourceTitle = "";

  // 1) Prioritar, la fiecare ciclu: lotul următor (50 de pagini) din
  //    antologia cântărilor liturgice, în memoria activă. Exemplele
  //    extrase înlocuiesc citirea PDF-ului ei pagină cu pagină.
  const liturgyBatch = await importLiturgyBatch(ctx);

  // 2) Lotul următor de pagini necitite din prima sursă în coadă
  //    (fără antologia liturgică: ea intră pe loturi de exemple).
  const sources = await db.select().from(schema.trainingSources)
    .orderBy(asc(schema.trainingSources.id));
  const pending = sources.find((s) => s.slug !== LITURGY_SLUG
    && s.blobKey && s.pages > 0 && s.pagesProcessed < s.pages);
  if (pending?.blobKey) {
    sourceTitle = pending.title;
    const startPage = pending.pagesProcessed + 1;
    const count = Math.min(options.maxPages, pending.pages - pending.pagesProcessed);
    try {
      const blobUrl = await ctx.blobs.getUrl(pending.blobKey);
      const response = await fetch(blobUrl);
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      const dataBase64 = btoa(binary);
      const rendered = await ctx.executePrivileged(pdfContracts.pdfToImages, {
        dataBase64, maxPages: count, startPage,
      });
      pagesRead = rendered.pages.length;
      if (pagesRead > 0) {
        const theory = await theoryContext(
          ctx, "martirii glas scară cadență gorgon klasma ison fthora ortografie semne",
          { limit: 6 });
        const out = await ctx.inference.complete(
          `Sursa: «${pending.title}» (${pending.author || "autor necunoscut"}), `
          + `paginile ${startPage}–${startPage + pagesRead - 1} din ${pending.pages}. `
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
            images: rendered.pages.map((p) => ({
              dataBase64: p.dataBase64, mimeType: "image/png" as const,
              filename: `${pending.filename} p.${p.page}`,
              caption: `Pagina ${p.page}`,
            })),
            timeout_secs: 300,
          },
        );
        const now = new Date();
        for (const lesson of out.lessons) {
          const insertedLesson = await db.insert(schema.trainingLessons).values({
            sourceId: pending.id, agent: lesson.agent, kind: lesson.kind,
            title: lesson.title.slice(0, 220),
            body: lesson.body.slice(0, 1600),
            sourcePage: lesson.page.slice(0, 40),
            citation: citationFor(pending.title, lesson.page),
            status: lesson.contradiction ? "contradictie" : "automat",
            contradictionWith: lesson.contradiction?.slice(0, 600) ?? "",
            searchText: normalizeSearch(`${lesson.title} ${lesson.body}`),
            createdAt: now,
          }).returning({ id: schema.trainingLessons.id });
          if (insertedLesson[0]) addedLessonIds.push(insertedLesson[0].id);
          lessonsAdded += 1;
        }
        const processed = pending.pagesProcessed + pagesRead;
        await db.update(schema.trainingSources).set({
          pagesProcessed: processed,
          status: processed >= pending.pages ? "citit" : "in_citire",
          updatedAt: now,
        }).where(eq(schema.trainingSources.id, pending.id));
        await db.update(schema.uploadJobs).set({
          pagesProcessed: processed,
          status: processed >= pending.pages ? "gata" : "in_citire",
          updatedAt: now,
        }).where(eq(schema.uploadJobs.sourceId, pending.id));
        await regenerateSourceArticle(ctx, pending.id, "lot_pagini_citit",
          `Lot nou citit: paginile ${startPage}–${startPage + pagesRead - 1}, `
          + `${lessonsAdded} lecții noi intrate automat.`);
        if (lessonsAdded > 0) {
          // Lecțiile noi ating articolele documentelor: se actualizează
          // pe declanșator, cu versiune nouă doar dacă s-a schimbat ceva.
          await markArticlesStale(ctx,
            `${lessonsAdded} lecții noi din «${pending.title}» (paginile `
            + `${startPage}–${startPage + pagesRead - 1}) au intrat automat `
            + "în baza subagenților.");
        }
      }
    } catch (error) {
      sourceTitle = pending.title;
      await db.update(schema.trainingSources).set({
        status: "eroare_citire", updatedAt: new Date(),
      }).where(eq(schema.trainingSources.id, pending.id));
      const articlesUpdated = await regenerateStaleArticles(ctx);
      return {
        ran: true, lessonsAdded, pagesRead, articlesUpdated, sourceTitle,
        message: `${liturgyBatch.message} Lotul din «${pending.title}» nu a `
          + `putut fi citit acum (${error instanceof Error ? error.message : "eroare"}); rămâne în coadă.`,
      };
    }
  }

  // 2) Studiul orar de stil/atașare/utilizare din documente și
  //    corecții, apoi articolele atinse de declanșatori.
  const styleLessonIds = await studyStyleAndUse(ctx);
  addedLessonIds.push(...styleLessonIds);
  lessonsAdded += styleLessonIds.length;
  const articlesUpdated = await regenerateStaleArticles(ctx);
  await refreshAgentCounts(ctx);
  await evaluateAgents(ctx);
  const afterAgents = await db.select().from(schema.trainingAgents);
  const dropped = afterAgents.filter((agent) => {
    const before = beforeAgents.find((x) => x.id === agent.id);
    return before?.evalScore !== null && before?.evalScore !== undefined
      && agent.evalScore !== null && agent.evalScore < before.evalScore;
  });
  let blockedNote = "";
  if (dropped.length > 0 && addedLessonIds.length > 0) {
    for (const id of addedLessonIds) {
      await db.delete(schema.trainingLessons)
        .where(eq(schema.trainingLessons.id, id));
    }
    lessonsAdded = Math.max(0, lessonsAdded - addedLessonIds.length);
    for (const before of beforeAgents) {
      await db.update(schema.trainingAgents).set({
        evalScore: before.evalScore, prevEvalScore: before.prevEvalScore,
        evalLabel: before.evalLabel, level: before.level,
        updatedAt: new Date(),
      }).where(eq(schema.trainingAgents.id, before.id));
    }
    await refreshAgentCounts(ctx);
    blockedNote = ` Actualizarea lecțiilor a fost blocată: evaluarea a scăzut `
      + `la ${dropped.map((x) => x.name).join(", ")}; profilul vechi rămâne activ.`;
  }

  await syncAgentMemory(ctx);
  // 3) Starea subagenților după ciclu.
  const now = new Date();
  const agents = await db.select().from(schema.trainingAgents);
  for (const agent of agents) {
    await db.update(schema.trainingAgents).set({
      runs: agent.runs + 1, status: "gata", lastRunAt: now,
      lastSummary: lessonsAdded > 0
        ? `+${lessonsAdded} lecții din «${sourceTitle}»`
        : articlesUpdated > 0
          ? `${articlesUpdated} articole actualizate pe declanșatori`
          : "coada e goală; aștept încărcări/corecții noi",
      updatedAt: now,
    }).where(eq(schema.trainingAgents.id, agent.id));
  }
  const message = pagesRead > 0
    ? `Antrenare (${options.trigger}): am citit ${pagesRead} pagini din `
      + `«${sourceTitle}», ${lessonsAdded} lecții noi au intrat automat `
      + `(cu sursa și pagina), ${articlesUpdated} articole actualizate.`
    : articlesUpdated > 0
      ? `Antrenare (${options.trigger}): ${articlesUpdated} articole `
        + "actualizate pe declanșatori; nicio pagină nouă de citit în coadă."
      : `Antrenare (${options.trigger}): coada de pagini e goală; am studiat `
        + "stilul, atașarea și utilizarea din documente/corecții și am evaluat subagenții.";
  return {
    ran: true,
    message: `${liturgyBatch.message} ${message}${blockedNote}`,
    lessonsAdded, pagesRead, articlesUpdated, sourceTitle,
  };
}

// ---- Contextul lecțiilor pentru prompturi ---------------------------

export async function trainingContext(
  ctx: Ctx, query: string, limit = 6,
): Promise<string> {
  const db = ctx.db<typeof schema>();
  const lessons = await db.select().from(schema.trainingLessons)
    .orderBy(desc(schema.trainingLessons.id)).limit(600);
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
  const docs = await db.select().from(schema.documents);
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

export async function trainingState(ctx: Ctx) {
  await ensureAgents(ctx);
  const db = ctx.db<typeof schema>();
  const agents = await db.select().from(schema.trainingAgents)
    .orderBy(asc(schema.trainingAgents.id));
  const order = new Map(AGENT_ROSTER.map((a, i) => [a.id, i]));
  agents.sort((a, b) => (order.get(a.id as AgentId) ?? 99)
    - (order.get(b.id as AgentId) ?? 99));
  const sources = await db.select().from(schema.trainingSources)
    .orderBy(asc(schema.trainingSources.id));
  const jobs = await db.select().from(schema.uploadJobs)
    .orderBy(desc(schema.uploadJobs.id)).limit(12);
  const lessons = await db.select().from(schema.trainingLessons)
    .orderBy(desc(schema.trainingLessons.id)).limit(14);
  const contradictions = await db.select().from(schema.trainingLessons)
    .where(eq(schema.trainingLessons.status, "contradictie"))
    .orderBy(desc(schema.trainingLessons.id)).limit(8);
  const articles = await db.select().from(schema.documentArticles)
    .orderBy(desc(schema.documentArticles.updatedAt)).limit(24);
  const changes = await db.select().from(schema.articleChanges)
    .orderBy(desc(schema.articleChanges.id)).limit(60);
  const lessonTotal = (await db.select({ id: schema.trainingLessons.id })
    .from(schema.trainingLessons)).length;
  const memoryRows = await db.select().from(schema.agentMemory)
    .orderBy(desc(schema.agentMemory.updatedAt));
  const totalPages = sources.reduce((sum, x) => sum + x.pages, 0);
  const readPages = sources.reduce((sum, x) => sum + x.pagesProcessed, 0);
  const queueProgress = totalPages > 0
    ? Math.round((readPages / totalPages) * 100) : 100;
  return {
    agents: agents.map((a) => ({
      id: a.id, name: a.name, task: a.task,
      family: AGENT_ROSTER.find((r) => r.id === a.id)?.family ?? "Corpus și antrenare",
      lessons: a.lessons,
      runs: a.runs, status: a.status, lastSummary: a.lastSummary,
      lastRunAt: a.lastRunAt ? a.lastRunAt.toISOString() : null,
      evalScore: a.evalScore, prevEvalScore: a.prevEvalScore,
      evalLabel: a.evalLabel, level: a.level,
      delta: a.evalScore !== null && a.prevEvalScore !== null
        ? a.evalScore - a.prevEvalScore : null,
      // Progresul actualizării: paginile citite din coada surselor.
      progressPercent: queueProgress,
      queuedPages: Math.max(0, totalPages - readPages),
      memoryCount: memoryRows.filter((m) => m.agent === a.id).length,
      memoryUpdatedAt: memoryRows.find((m) => m.agent === a.id)
        ?.updatedAt.toISOString() ?? null,
      memoryLatest: memoryRows.find((m) => m.agent === a.id)?.title ?? "",
    })),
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
    recentLessons: lessons.map((l) => ({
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
    liturgy: await (async () => {
      const source = sources.find((x) => x.slug === LITURGY_SLUG);
      const markers = await liturgyMarkers(ctx);
      const last = markers[markers.length - 1];
      const examplesImported = markers.reduce((a, m) => a + m.examples, 0);
      const testExcluded = markers.reduce((a, m) => a + m.testExcluded, 0);
      return {
        title: source?.title ?? "Antologia grecească a cântărilor liturgice",
        pages: LITURGY.meta.pages,
        pagesProcessed: last?.pageEnd ?? 0,
        batchesImported: markers.length,
        batchesTotal: LITURGY.batches.length,
        batchPages: LITURGY.meta.batchPages,
        examplesImported,
        examplesTotal: LITURGY.meta.trainTotal,
        testExcluded,
        testTotal: LITURGY.meta.testTotal,
        testPages: LITURGY.meta.testPages,
        scorePagesImported: markers.reduce((a, m) => a + m.scorePages, 0),
        scorePagesTotal: LITURGY.meta.scorePages,
        confidenceSigurPct: LITURGY.meta.confidence.sigurPct,
        confidenceProbabilPct: LITURGY.meta.confidence.probabilPct,
        weightProbabil: LITURGY.meta.confidence.weightProbabil,
        domains: LITURGY_DOMAINS.map(({ domain, label, agents: ids }) => ({
          domain, label,
          agents: ids.map((id) =>
            AGENT_ROSTER.find((r) => r.id === id)?.name ?? id).join(", "),
          examplesImported: markers.reduce(
            (a, m) => a + m.counts[domain].examples, 0),
          examplesTotal: LITURGY.meta.totals[domain].train,
          testExcluded: markers.reduce(
            (a, m) => a + m.counts[domain].testExcluded, 0),
          testTotal: LITURGY.meta.totals[domain].test,
          scoreBefore: last ? last.scores[domain].before : null,
          scoreAfter: last ? last.scores[domain].after : null,
          scoreLabel: last ? last.scores[domain].label
            : "se măsoară pe setul-test după primul lot",
          testSamples: last ? last.scores[domain].testSamples : 0,
        })),
      };
    })(),
    totals: {
      cadenceMinutes: 30,
      lastRunAt: agents.reduce<string | null>((latest, agent) => {
        const at = agent.lastRunAt?.toISOString() ?? null;
        return at && (!latest || at > latest) ? at : latest;
      }, null),
      lessons: lessonTotal, sources: sources.length,
      articles: articles.length,
      queuedPages: sources.reduce(
        (sum, s) => sum + Math.max(0, s.pages - s.pagesProcessed), 0),
      ...(await theoreticonProgress(ctx)),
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
  const docs = await db.select().from(schema.documents);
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
  const temporal = notesEls.filter((e) => e.gorgon || e.time);
  const gorgons = notesEls.filter((e) => e.gorgon);
  const gorgonTop = gorgons.filter((e) => !/bottom/i.test(e.gorgon ?? "")).length;
  const fthoras = notesEls.filter((e) => e.fthora);
  const accidentals = notesEls.filter((e) => e.accidental);
  const isonNotes = notesEls.filter((e) => e.ison);
  const rhythmNotes = notesEls.filter((e) => e.time || /argon/i.test(e.gorgon ?? ""));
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
  const contradictions = lessonsAll.filter((l) => l.status === "contradictie").length;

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
      score: lessonsAll.length
        ? Math.round((1 - contradictions / lessonsAll.length) * 100) : null,
      label: `lecții fără contradicție semnalată: ${lessonsAll.length - contradictions}/${lessonsAll.length}`,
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
    .orderBy(asc(schema.trainingLessons.id)).limit(200);
  const illustrations = rows.map((row) => {
    try {
      const ill = JSON.parse(row.body) as TheoreticonManifest["illustrations"][number];
      return {
        id: ill.id, title: ill.title, svg: ill.svg, page: ill.page,
        paragraph: ill.paragraph, explanation: ill.explanation,
      };
    } catch {
      return null;
    }
  }).filter((x): x is NonNullable<typeof x> => x !== null);
  return { illustrations };
}

export async function theoreticonProgress(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const lessons = await db.select().from(schema.trainingLessons);
  const illustrationsImported = lessons.filter((l) => l.kind === "ilustratie_svg").length;
  const chaptersTranslated = lessons.filter((l) => l.kind === "articol_tradus").length;
  let totals = { illustrations: 0, chapters: 0 };
  const progress = lessons.find((l) => l.kind === "progres_theoreticon");
  if (progress) {
    try { totals = JSON.parse(progress.body) as typeof totals; } catch { /* gol */ }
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

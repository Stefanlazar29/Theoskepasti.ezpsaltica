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
import { pdfContracts } from "@space/privileged";

export const AGENT_ROSTER = [
  { id: "structura", name: "Structură/fraze", task: "nodurile de analiză: sunete, pauze (stavros separat), fraze și cadențe" },
  { id: "martirii", name: "Martirii", task: "martiriile față de ihosul glasului" },
  { id: "asezare", name: "Așezare/semne", task: "combinații interzise, partea semnelor și stilul neumelor" },
  { id: "text", name: "Text/silabe", task: "alinierea silabă–neumă, paralaghia și ortografia" },
  { id: "cadente", name: "Cadențe/glas", task: "cadențele frazelor, glasurile, scările și fthorele" },
  { id: "corpus", name: "Corpus/diortosire", task: "așezarea față de corpus, diortosirea și memoria de fraze" },
  { id: "sintaxa", name: "Sintaxă neumatică", task: "formule melodice, succesiuni de neume și legătura silabă–neumă din cântările liturgice; sugerează la scriere" },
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
  const isByzx = lower.endsWith(".byzx");
  const isJson = lower.endsWith(".json");
  const isText = lower.endsWith(".txt") || lower.endsWith(".md")
    || args.mimeType.startsWith("text/");

  let kind = "necunoscut";
  let route = "antrenare";
  let message = "";
  if (isByzx || isJson) {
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

// ---- Ciclul de antrenare constant -----------------------------------

const extractSchema = z.object({
  lessons: z.array(z.object({
    agent: z.enum(["structura", "martirii", "asezare", "text", "cadente", "corpus", "sintaxa"]),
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
  let lessonsAdded = 0;
  let pagesRead = 0;
  let sourceTitle = "";

  // 1) Lotul următor de pagini necitite din prima sursă în coadă.
  const sources = await db.select().from(schema.trainingSources)
    .orderBy(asc(schema.trainingSources.id));
  const pending = sources.find((s) =>
    s.blobKey && s.pages > 0 && s.pagesProcessed < s.pages);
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
          + "Extrage lecțiile de teorie și stil al neumelor din aceste pagini: reguli, "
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
          await db.insert(schema.trainingLessons).values({
            sourceId: pending.id, agent: lesson.agent, kind: lesson.kind,
            title: lesson.title.slice(0, 220),
            body: lesson.body.slice(0, 1600),
            sourcePage: lesson.page.slice(0, 40),
            citation: citationFor(pending.title, lesson.page),
            status: lesson.contradiction ? "contradictie" : "automat",
            contradictionWith: lesson.contradiction?.slice(0, 600) ?? "",
            searchText: normalizeSearch(`${lesson.title} ${lesson.body}`),
            createdAt: now,
          });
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
        message: `Lotul din «${pending.title}» nu a putut fi citit acum `
          + `(${error instanceof Error ? error.message : "eroare"}); rămâne în coadă.`,
      };
    }
  }

  // 2) Articolele atinse de declanșatori se rescriu (versiune nouă
  //    doar la schimbare reală de conținut).
  const articlesUpdated = await regenerateStaleArticles(ctx);
  await refreshAgentCounts(ctx);
  await evaluateAgents(ctx);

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
      : `Antrenare (${options.trigger}): coada e goală — subagenții așteaptă `
        + "încărcări, corecții confirmate sau lecții noi. Nu re-citesc orb tot.";
  return { ran: true, message, lessonsAdded, pagesRead, articlesUpdated, sourceTitle };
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
  transitions: Array<{ from: string; to: string; count: number; source: string }>;
  trigrams: Array<{ from: string; to: string; count: number; source: string }>;
  formulas: Array<{ sequence: string[]; count: number; source: string; syllables: string }>;
  syllableNext: Array<{ syllable: string; to: string; count: number; source: string }>;
}> {
  const db = ctx.db<typeof schema>();
  const docs = await db.select().from(schema.documents);
  const bigram = new Map<string, { count: number; source: string }>();
  const trigram = new Map<string, { count: number; source: string }>();
  const formula = new Map<string, { count: number; source: string; syllables: string }>();
  const syllableNext = new Map<string, { count: number; source: string }>();
  let notes = 0;
  const bump = (
    map: Map<string, { count: number; source: string }>,
    key: string, source: string,
  ) => {
    const entry = map.get(key);
    if (entry) entry.count += 1;
    else map.set(key, { count: 1, source });
  };
  for (const doc of docs) {
    let elements: ScoreEl[] = [];
    try {
      const parsed = JSON.parse(doc.elementsJson) as unknown;
      if (Array.isArray(parsed)) elements = parsed as ScoreEl[];
    } catch { continue; }
    // Fraze melodice: între martirii/bare/pauze.
    let phrase: ScoreEl[] = [];
    const flush = () => {
      const qs = phrase.map((e) => e.q ?? "").filter(Boolean);
      notes += qs.length;
      for (let i = 0; i + 1 < qs.length; i += 1) {
        bump(bigram, `${qs[i]}|${qs[i + 1]}`, doc.title);
        const syl = phrase[i]?.lyrics?.trim().toLowerCase();
        if (syl) bump(syllableNext, `${syl}|${qs[i + 1]}`, doc.title);
      }
      for (let i = 0; i + 2 < qs.length; i += 1) {
        bump(trigram, `${qs[i]} ${qs[i + 1]}|${qs[i + 2]}`, doc.title);
      }
      // Formula de cadență: ultimele 3–4 neume ale frazei.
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
  }
  const top = <T extends { count: number }>(
    entries: Array<[string, T]>, limit: number,
  ) => entries.sort((a, b) => b[1].count - a[1].count).slice(0, limit);
  return {
    documents: docs.length,
    notes,
    transitions: top([...bigram.entries()], 400).map(([key, v]) => {
      const [from = "", to = ""] = key.split("|");
      return { from, to, count: v.count, source: v.source };
    }),
    trigrams: top([...trigram.entries()], 400).map(([key, v]) => {
      const [from = "", to = ""] = key.split("|");
      return { from, to, count: v.count, source: v.source };
    }),
    formulas: top([...formula.entries()], 60).map(([key, v]) => ({
      sequence: key.split(" "), count: v.count,
      source: v.source, syllables: v.syllables,
    })),
    syllableNext: top([...syllableNext.entries()], 200).map(([key, v]) => {
      const [syllable = "", to = ""] = key.split("|");
      return { syllable, to, count: v.count, source: v.source };
    }),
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
  const totalPages = sources.reduce((sum, x) => sum + x.pages, 0);
  const readPages = sources.reduce((sum, x) => sum + x.pagesProcessed, 0);
  const queueProgress = totalPages > 0
    ? Math.round((readPages / totalPages) * 100) : 100;
  return {
    agents: agents.map((a) => ({
      id: a.id, name: a.name, task: a.task, lessons: a.lessons,
      runs: a.runs, status: a.status, lastSummary: a.lastSummary,
      lastRunAt: a.lastRunAt ? a.lastRunAt.toISOString() : null,
      evalScore: a.evalScore, prevEvalScore: a.prevEvalScore,
      evalLabel: a.evalLabel, level: a.level,
      delta: a.evalScore !== null && a.prevEvalScore !== null
        ? a.evalScore - a.prevEvalScore : null,
      // Progresul actualizării: paginile citite din coada surselor.
      progressPercent: queueProgress,
      queuedPages: Math.max(0, totalPages - readPages),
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
    totals: {
      lessons: lessonTotal, sources: sources.length,
      articles: articles.length,
      queuedPages: sources.reduce(
        (sum, s) => sum + Math.max(0, s.pages - s.pagesProcessed), 0),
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

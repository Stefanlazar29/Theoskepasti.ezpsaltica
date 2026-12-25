// Corpusul normativ Theoreticon Mega — baza de verificare și lucru
// normativ a Kratimei. Teoria cărții lui Hrisant din Madytos (Trieste,
// 1832; 306 pagini PDF studiate integral) e parafrazată în 1.664 de
// reguli structurate + 794 de termeni de glosar teoretic, fiecare cu
// pagina PDF, pagina tipărită și paragraful sursă. Datele brute stau în
// theory-data.json și se instalează în baza de date prin acțiunea
// installTheoryCorpus; de acolo alimentează căutarea din panoul Teorie,
// verificarea partiturii, chatul, diortosirea și transcrierea.
import { asc, eq, like, and, or, sql } from "drizzle-orm";
import type { Ctx } from "@hatch/space-sdk";
import * as schema from "./schema";
import theoryData from "./theory-data.json";

type RawRule = {
  id: string; capitol: string; sectiune: string; categorie: string;
  titlu: string; regula: string; termeni_grecesti: string[];
  semne_glasuri_scari: string[]; tip_verificare: string;
  actiune_editor: string; constrangere_ocr_model: string;
  relevanta_diortosire: string; exceptii: string;
  pagina_pdf: string | number; pagina_tiparita: string;
  paragraf: string; incredere: string; conflicte_neanes: string;
};
type RawTerm = {
  termen_grec: string; transliterare: string; echivalent_roman: string;
  definitie_scurta: string; pagini_pdf: string; pagini_tiparite: string;
  numar_aparitii: string;
};

const RAW_RULES = theoryData.rules as RawRule[];
const RAW_TERMS = theoryData.terms as RawTerm[];
export const THEORY_EXPECTED = { rules: RAW_RULES.length, terms: RAW_TERMS.length };
export const THEORY_SOURCE_LABEL =
  "Theoreticon Mega — Hrisant din Madytos, Trieste 1832 (306 pagini PDF studiate integral; reguli parafrazate, cu pagina sursă)";

// Normalizare pentru căutare fără diacritice (română + greacă politonică).
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ς/g, "σ")
    .toLowerCase();
}

function ruleSearchText(r: RawRule): string {
  return normalizeSearch([
    r.id, r.capitol, r.sectiune, r.categorie, r.titlu, r.regula,
    r.termeni_grecesti.join(" "), r.semne_glasuri_scari.join(" "),
    r.tip_verificare, r.actiune_editor, r.exceptii, r.conflicte_neanes,
  ].join(" "));
}

function termSearchText(t: RawTerm): string {
  return normalizeSearch([
    t.termen_grec, t.transliterare, t.echivalent_roman, t.definitie_scurta,
  ].join(" "));
}

export type TheoryRuleRow = typeof schema.theoryRules.$inferSelect;
export type TheoryTermRow = typeof schema.theoryTerms.$inferSelect;

export function ruleOut(r: TheoryRuleRow) {
  const parse = (json: string): string[] => {
    try {
      const value = JSON.parse(json) as unknown;
      return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
    } catch { return []; }
  };
  return {
    id: r.id, capitol: r.capitol, sectiune: r.sectiune, categorie: r.categorie,
    titlu: r.titlu, regula: r.regula,
    termeni: parse(r.termeniJson), semne: parse(r.semneJson),
    tipVerificare: r.tipVerificare, actiuneEditor: r.actiuneEditor,
    constrangereOcr: r.constrangereOcr, relevantaDiortosire: r.relevantaDiortosire,
    exceptii: r.exceptii, paginaPdf: r.paginaPdf, paginaTiparita: r.paginaTiparita,
    paragraf: r.paragraf, incredere: r.incredere, conflicteNeanes: r.conflicteNeanes,
  };
}

export function termOut(t: TheoryTermRow) {
  return {
    id: t.id, termenGrec: t.termenGrec, transliterare: t.transliterare,
    echivalentRoman: t.echivalentRoman, definitie: t.definitie,
    paginiPdf: t.paginiPdf, paginiTiparite: t.paginiTiparite, aparitii: t.aparitii,
  };
}

export function ruleCitation(r: { id: string; paginaPdf: string; paginaTiparita: string; paragraf: string }): string {
  const parts = [`PDF ${r.paginaPdf}`];
  if (r.paginaTiparita && r.paginaTiparita !== "—") parts.push(`tipărit ${r.paginaTiparita}`);
  if (r.paragraf && r.paragraf !== "—") parts.push(r.paragraf);
  return `${r.id} · ${parts.join(" · ")}`;
}

async function theoryCounts(ctx: Ctx): Promise<{ rules: number; terms: number }> {
  const db = ctx.db<typeof schema>();
  const [rules] = await db.select({ n: sql<number>`count(*)` }).from(schema.theoryRules);
  const [terms] = await db.select({ n: sql<number>`count(*)` }).from(schema.theoryTerms);
  return { rules: rules?.n ?? 0, terms: terms?.n ?? 0 };
}

export { theoryCounts };

// Instalare idempotentă: dacă corpusul e complet, nu atinge nimic; dacă
// lipsește sau e parțial, îl (re)instalează integral din theory-data.json
// și trece cartea în inventarul corpusului.
export async function installTheoryCorpus(ctx: Ctx): Promise<{
  rules: number; terms: number; installed: boolean;
}> {
  const db = ctx.db<typeof schema>();
  const before = await theoryCounts(ctx);
  let installed = false;
  if (before.rules < THEORY_EXPECTED.rules || before.terms < THEORY_EXPECTED.terms) {
    await db.delete(schema.theoryRules);
    await db.delete(schema.theoryTerms);
    const ruleRows = RAW_RULES.map((r) => ({
      id: r.id, capitol: r.capitol, sectiune: r.sectiune, categorie: r.categorie,
      titlu: r.titlu, regula: r.regula,
      termeniJson: JSON.stringify(r.termeni_grecesti),
      semneJson: JSON.stringify(r.semne_glasuri_scari),
      tipVerificare: r.tip_verificare, actiuneEditor: r.actiune_editor,
      constrangereOcr: r.constrangere_ocr_model,
      relevantaDiortosire: r.relevanta_diortosire, exceptii: r.exceptii,
      paginaPdf: String(r.pagina_pdf), paginaTiparita: r.pagina_tiparita,
      paragraf: r.paragraf, incredere: r.incredere,
      conflicteNeanes: r.conflicte_neanes, searchText: ruleSearchText(r),
    }));
    for (let i = 0; i < ruleRows.length; i += 150) {
      await db.insert(schema.theoryRules).values(ruleRows.slice(i, i + 150));
    }
    const termRows = RAW_TERMS.map((t) => ({
      termenGrec: t.termen_grec, transliterare: t.transliterare,
      echivalentRoman: t.echivalent_roman, definitie: t.definitie_scurta,
      paginiPdf: t.pagini_pdf, paginiTiparite: t.pagini_tiparite,
      aparitii: Number.parseInt(t.numar_aparitii, 10) || 0,
      searchText: termSearchText(t),
    }));
    for (let i = 0; i < termRows.length; i += 150) {
      await db.insert(schema.theoryTerms).values(termRows.slice(i, i + 150));
    }
    installed = true;
  }
  const corpus = await db.select().from(schema.corpusSources);
  if (!corpus.some((r) => r.filename === "Theoreticon_Mega_copie.pdf")) {
    await db.insert(schema.corpusSources).values({
      title: "Θεωρητικὸν Μέγα τῆς Μουσικῆς (Theoreticon Mega)",
      composer: "Hrisant din Madytos (ed. Panagiotis G. Pelopidis)",
      mode: "teorie — toate glasurile",
      pages: 306,
      language: "greacă",
      filename: "Theoreticon_Mega_copie.pdf",
      note: `Corpus normativ instalat în Kratima: ${THEORY_EXPECTED.rules} reguli + ${THEORY_EXPECTED.terms} termeni de glosar teoretic, parafrazate cu pagina sursă (Trieste, 1832). Baza de verificare a editorului, chatului, diortosirii și transcrierii.`,
    });
    installed = true;
  }
  const after = await theoryCounts(ctx);
  if (installed) ctx.invalidateQueries();
  return { rules: after.rules, terms: after.terms, installed };
}

export async function theoryStats(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select({
    categorie: schema.theoryRules.categorie,
    tipVerificare: schema.theoryRules.tipVerificare,
    actiuneEditor: schema.theoryRules.actiuneEditor,
    incredere: schema.theoryRules.incredere,
    conflicteNeanes: schema.theoryRules.conflicteNeanes,
  }).from(schema.theoryRules);
  const counts = await theoryCounts(ctx);
  const tally = (pick: (r: (typeof rows)[number]) => string) => {
    const map = new Map<string, number>();
    for (const r of rows) map.set(pick(r), (map.get(pick(r)) ?? 0) + 1);
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  };
  return {
    installed: counts.rules >= THEORY_EXPECTED.rules && counts.terms >= THEORY_EXPECTED.terms,
    rules: counts.rules,
    terms: counts.terms,
    expectedRules: THEORY_EXPECTED.rules,
    expectedTerms: THEORY_EXPECTED.terms,
    conflicts: rows.filter((r) => r.conflicteNeanes && r.conflicteNeanes !== "—").length,
    byCategory: tally((r) => r.categorie),
    byTip: tally((r) => r.tipVerificare),
    byActiune: tally((r) => r.actiuneEditor),
    byIncredere: tally((r) => r.incredere),
    sourceLabel: THEORY_SOURCE_LABEL,
  };
}

export async function searchTheory(ctx: Ctx, args: {
  query: string; categorie: string; tipVerificare: string;
  actiuneEditor: string; limit: number; offset: number;
}) {
  const db = ctx.db<typeof schema>();
  const tokens = normalizeSearch(args.query).split(/\s+/).filter((t) => t.length >= 2).slice(0, 6);
  const conditions = [];
  for (const token of tokens) {
    conditions.push(like(schema.theoryRules.searchText, `%${token.replace(/[%_]/g, "")}%`));
  }
  if (args.categorie) conditions.push(eq(schema.theoryRules.categorie, args.categorie));
  if (args.tipVerificare) conditions.push(eq(schema.theoryRules.tipVerificare, args.tipVerificare));
  if (args.actiuneEditor) conditions.push(eq(schema.theoryRules.actiuneEditor, args.actiuneEditor));
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [totalRow] = await db.select({ n: sql<number>`count(*)` })
    .from(schema.theoryRules).where(where);
  const rules = await db.select().from(schema.theoryRules).where(where)
    .orderBy(asc(schema.theoryRules.id))
    .limit(args.limit).offset(args.offset);
  let terms: TheoryTermRow[] = [];
  if (tokens.length > 0) {
    const termConditions = tokens.map((token) =>
      like(schema.theoryTerms.searchText, `%${token.replace(/[%_]/g, "")}%`));
    terms = await db.select().from(schema.theoryTerms)
      .where(or(...termConditions))
      .orderBy(asc(schema.theoryTerms.termenGrec)).limit(40);
  }
  return {
    total: totalRow?.n ?? 0,
    rules: rules.map(ruleOut),
    terms: terms.map(termOut),
  };
}

export async function theoryRuleById(ctx: Ctx, id: string) {
  const db = ctx.db<typeof schema>();
  const [row] = await db.select().from(schema.theoryRules)
    .where(eq(schema.theoryRules.id, id)).limit(1);
  return row ? ruleOut(row) : null;
}

// Reguli relevante pentru o întrebare / o frază, pentru prompturile AI:
// potrivire pe cuvinte-cheie în textul normalizat, cu prioritate pentru
// regulile obligatorii și pentru cele care cer acțiune în editor. Dacă
// corpusul nu e instalat încă, întoarce șir gol (promptul rămâne valid).
export async function theoryContext(
  ctx: Ctx,
  queryText: string,
  options: { limit?: number; diortosire?: boolean } = {},
): Promise<string> {
  const limit = options.limit ?? 10;
  const db = ctx.db<typeof schema>();
  const tokens = [...new Set(
    normalizeSearch(queryText).split(/[^a-zα-ω0-9]+/).filter((t) => t.length >= 4),
  )].slice(0, 24);
  if (tokens.length === 0) return "";
  const conditions = tokens.map((token) =>
    like(schema.theoryRules.searchText, `%${token.replace(/[%_]/g, "")}%`));
  const rows = await db.select().from(schema.theoryRules)
    .where(or(...conditions)).limit(400);
  if (rows.length === 0) return "";
  const scored = rows.map((r) => {
    let score = 0;
    for (const token of tokens) {
      if (r.searchText.includes(token)) score += 1;
      if (normalizeSearch(r.titlu).includes(token)) score += 2;
    }
    if (r.tipVerificare === "obligatorie") score += 2;
    if (r.actiuneEditor === "refuza" || r.actiuneEditor === "avertizeaza") score += 1;
    if (options.diortosire && r.relevantaDiortosire && r.relevantaDiortosire !== "—") score += 3;
    if (r.incredere === "mica") score -= 2;
    return { r, score };
  }).sort((a, b) => b.score - a.score).slice(0, limit);
  const lines = scored.map(({ r }) => {
    const extra = [
      r.exceptii && r.exceptii !== "—" ? `Excepții: ${r.exceptii}` : "",
      r.conflicteNeanes && r.conflicteNeanes !== "—" ? `Diferență față de Neanes: ${r.conflicteNeanes}` : "",
      options.diortosire && r.relevantaDiortosire && r.relevantaDiortosire !== "—"
        ? `Pentru diortosire: ${r.relevantaDiortosire}` : "",
    ].filter(Boolean).join(" ");
    return `- [${ruleCitation(r)}] ${r.titlu}: ${r.regula}${extra ? ` ${extra}` : ""} (tip: ${r.tipVerificare}, încredere: ${r.incredere})`;
  });
  return `CORPUS NORMATIV — Theoreticon Mega (Hrisant din Madytos, 1832), reguli relevante, parafrazate cu pagina sursă. Sunt baza normativă de verificare: respectă-le, citează regula (id + pagină) când o aplici, și semnalează explicit când practica Neanes/modernă diferă de carte:\n${lines.join("\n")}`;
}

// Constrângerile normative tari pentru transcrierea din imagine, din
// regulile cu acțiune «refuza» ale cărții (verificate în corpus).
export const THEORY_TRANSCRIBE_CONSTRAINTS = `Constrângeri normative (Theoreticon Mega, Hrisant din Madytos — baza de verificare a Kratimei):
- În orice melodie stă o martirie care arată de unde se începe (TM-I-E-44-1, PDF 32, §44): caută martiria inițială/de glas și martiriile de frază; nu inventa o pornire fără martirie.
- Kentemata nu se pun la început și nici după petasti (TM-II-D-140-6, PDF 77, §140); kentemata și kentima nu stau singure, ci compuse (TM-I-D-38-6/7, PDF 29-30, §38) — dacă vezi așa ceva, e probabil citire greșită: marchează confidence mic.
- Ipodroea (yporoe) nu se pune la început și urmează tuturor caracterelor afară de kentemata (TM-II-D-142-5/6, PDF 78, §142); doi apostrofi nu țin locul ipodroei (TM-II-D-142-8).
- Klasma se pune la toate caracterele afară de ipodroe și kentemata (TM-II-B-120-2, PDF 70, §120); apli la toate afară de kentemata (TM-II-B-119-9); vareia la toate afară de kentemata (TM-II-C-130-2, PDF 74, §130); omalon la toate afară de kentemata, petasti, ipodroe (TM-II-C-131-2); psifiston sub ison și sub ascendente, afară de kentemata (TM-II-C-133-2, PDF 74-75, §133).
- Argonul se pune numai pe oligon cu kentemata sub el (TM-II-B-126-2, PDF 72, §126); tetragorgonul și pentagorgonul nu se admit (TM-II-B-124-2) — nu citi niciodată mai mult de trigorgon.
- Martiriile, strict: inițială la început (TM-I-IB-102-1, PDF 61, §102), mediane care verifică sunetul calculat (TM-I-IB-103-1, PDF 62, §103), la fiecare cadență martiria sunetului de cadență (TM-121-188, PDF 160, §322), finală pe cadența finală a glasului; transcrie martiria cum o vezi, cu rădăcina genului, și notează în readingNotes dacă nu cade pe sunetul calculat din intervale sau dacă fthora activă schimbă socoteala — corectarea ei o confirmă psaltul, niciodată inventată.
Dacă pagina pare să încalce o constrângere, transcrie ce vezi dar cu confidence mic și notează încălcarea în readingNotes cu id-ul regulii.`;

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const documents = sqliteTable("documents", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  author: text("author").notNull().default(""),
  mode: text("mode").notNull().default(""),
  language: text("language").notNull().default("el"),
  status: text("status").notNull().default("draft"),
  elementsJson: text("elements_json").notNull().default("[]"),
  pageSetupJson: text("page_setup_json").notNull().default("{}"),
  sourceImageKey: text("source_image_key"),
  sourceLabel: text("source_label").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const glossary = sqliteTable("glossary", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  greek: text("greek").notNull(),
  romanian: text("romanian").notNull(),
  category: text("category").notNull().default(""),
  source: text("source").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const phrases = sqliteTable("phrases", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  greek: text("greek").notNull(),
  romanian: text("romanian").notNull(),
  source: text("source").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const corpusSources = sqliteTable("corpus_sources", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  composer: text("composer").notNull().default(""),
  mode: text("mode").notNull().default(""),
  pages: integer("pages").notNull().default(0),
  language: text("language").notNull().default(""),
  filename: text("filename").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id"),
  role: text("role").notNull(),
  content: text("content").notNull(),
  selectionLabel: text("selection_label").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Corpusul normativ Theoreticon Mega (Hrisant din Madytos, Trieste 1832):
// 1.664 de reguli parafrazate cu pagina sursă + 794 de termeni de glosar
// teoretic, instalate din server/src/theory-data.json prin acțiunea
// installTheoryCorpus. Baza de verificare a editorului, chatului,
// diortosirii și transcrierii.
export const theoryRules = sqliteTable("theory_rules", {
  id: text("id").primaryKey(),
  capitol: text("capitol").notNull().default(""),
  sectiune: text("sectiune").notNull().default(""),
  categorie: text("categorie").notNull().default(""),
  titlu: text("titlu").notNull().default(""),
  regula: text("regula").notNull().default(""),
  termeniJson: text("termeni_json").notNull().default("[]"),
  semneJson: text("semne_json").notNull().default("[]"),
  tipVerificare: text("tip_verificare").notNull().default("informativa"),
  actiuneEditor: text("actiune_editor").notNull().default("niciuna"),
  constrangereOcr: text("constrangere_ocr").notNull().default(""),
  relevantaDiortosire: text("relevanta_diortosire").notNull().default(""),
  exceptii: text("exceptii").notNull().default(""),
  paginaPdf: text("pagina_pdf").notNull().default(""),
  paginaTiparita: text("pagina_tiparita").notNull().default(""),
  paragraf: text("paragraf").notNull().default(""),
  incredere: text("incredere").notNull().default(""),
  conflicteNeanes: text("conflicte_neanes").notNull().default(""),
  searchText: text("search_text").notNull().default(""),
});

export const theoryTerms = sqliteTable("theory_terms", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  termenGrec: text("termen_grec").notNull(),
  transliterare: text("transliterare").notNull().default(""),
  echivalentRoman: text("echivalent_roman").notNull().default(""),
  definitie: text("definitie").notNull().default(""),
  paginiPdf: text("pagini_pdf").notNull().default(""),
  paginiTiparite: text("pagini_tiparite").notNull().default(""),
  aparitii: integer("aparitii").notNull().default(0),
  searchText: text("search_text").notNull().default(""),
});

export const corrections = sqliteTable("corrections", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id"),
  kind: text("kind").notNull(),
  beforeText: text("before_text").notNull().default(""),
  afterText: text("after_text").notNull().default(""),
  context: text("context").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

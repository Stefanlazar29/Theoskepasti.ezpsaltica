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

// Perechile imagine/PDF → structură pentru scopul final al
// antrenării: citirea partiturii și generarea copiei editabile
// randate funcțional. Predicția inițială rămâne înghețată aici;
// structura verificată de Stefan stă în document. Splitul se alege
// la intrarea perechii: setul-test rămâne neatins la antrenare și
// servește doar măsurării (neume/martirii/silabe corecte %).
export const readingPairs = sqliteTable("reading_pairs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id").notNull(),
  sourceKind: text("source_kind").notNull().default("image"),
  filename: text("filename").notNull().default(""),
  sourcePagesJson: text("source_pages_json").notNull().default("[]"),
  pageCount: integer("page_count").notNull().default(1),
  predictionJson: text("prediction_json").notNull().default(""),
  predictionHash: text("prediction_hash").notNull().default(""),
  split: text("split").notNull().default("train"),
  status: text("status").notNull().default("candidat"),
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

// Istoricul de învățare al modelului AI: fiecare mișcare/așezare a
// neumelor (inserare, înlocuire, mutare în partitură, reglaj fin
// sus/jos, semne temporale, așezare pagină) și fiecare cerere către AI
// (chat, diortosire, transcriere, propunere confirmată/respinsă) se
// înregistrează cu poziția și contextul exact. Din repetări se nasc
// preseturile de așezare; din tot istoricul, profilul învățat care
// intră în prompturile chatului, diortosirii și transcrierii.
export const learningEvents = sqliteTable("learning_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientEventId: text("client_event_id"),
  documentId: integer("document_id"),
  documentTitle: text("document_title").notNull().default(""),
  kind: text("kind").notNull(),
  summary: text("summary").notNull().default(""),
  detailJson: text("detail_json").notNull().default("{}"),
  beforeJson: text("before_json").notNull().default(""),
  afterJson: text("after_json").notNull().default(""),
  elementId: text("element_id").notNull().default(""),
  elementIndex: integer("element_index"),
  selectionLabel: text("selection_label").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Metode prestabilite de așezare, învățate din repetări: pentru o
// combinație exactă (semn bazic + semn temporal/ajutător + parte
// sus/jos) rețin deplasarea verticală finală aleasă de Stefan.
// Status: observare (o singură probă) → propus (repetări consecvente)
// → confirmat/corectat de Stefan (se aplică automat la inserări).
export const placementPresets = sqliteTable("placement_presets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  comboKey: text("combo_key").notNull(),
  baseQ: text("base_q").notNull().default(""),
  signKind: text("sign_kind").notNull().default("base"),
  signValue: text("sign_value").notNull().default(""),
  side: text("side").notNull().default("automat"),
  offsetSteps: integer("offset_steps").notNull().default(0),
  samples: integer("samples").notNull().default(0),
  status: text("status").notNull().default("observare"),
  source: text("source").notNull().default("invatare"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Instantanee ale profilului învățat, generate de AI din istoric:
// rezumat, preferințe de așezare/diortosire cu dovezi, cereri
// frecvente și recomandări. Cel mai recent intră în prompturi.
export const learningProfiles = sqliteTable("learning_profiles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  summary: text("summary").notNull().default(""),
  preferencesJson: text("preferences_json").notNull().default("[]"),
  requestsJson: text("requests_json").notNull().default("[]"),
  recommendationsJson: text("recommendations_json").notNull().default("[]"),
  basedOnEvents: integer("based_on_events").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Subagenții de analiză și antrenare (în spate, fila Dezvoltator):
// fiecare are domeniul lui, lecțiile învățate din cărți/încărcări și
// istoricul rulărilor. Teoria și stilul neumelor din materiale
// avizate academic intră automat (fără confirmare manuală), cu
// sursa și pagina; confirmarea lui Stefan rămâne pentru corecțiile
// concrete pe partitura lui. Contradicțiile între surse se
// semnalează pe lecție (status=contradictie), nu se ascund.
export const trainingAgents = sqliteTable("training_agents", {
  id: text("id").primaryKey(),
  name: text("name").notNull().default(""),
  task: text("task").notNull().default(""),
  lessons: integer("lessons").notNull().default(0),
  runs: integer("runs").notNull().default(0),
  status: text("status").notNull().default("asteptare"),
  lastSummary: text("last_summary").notNull().default(""),
  // Nivelul de inteligență măsurat obiectiv: scor de evaluare pe
  // documentele reale (set-test), eticheta a ce s-a măsurat și
  // scorul anterior, pentru evoluția +/−. Nimic inventat.
  evalScore: integer("eval_score"),
  prevEvalScore: integer("prev_eval_score"),
  evalLabel: text("eval_label").notNull().default(""),
  level: text("level").notNull().default("nemasurat"),
  lastRunAt: integer("last_run_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Sursele de antrenare: cărți de teorie, tabele, cărți de cântări și
// orice încărcare acceptată de algoritmul de intrare. Paginile
// scanate se citesc pe loturi (pages_processed crește la fiecare
// ciclu de antrenare), nu toate odată.
export const trainingSources = sqliteTable("training_sources", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  author: text("author").notNull().default(""),
  kind: text("kind").notNull().default("teorie"),
  language: text("language").notNull().default(""),
  filename: text("filename").notNull().default(""),
  pages: integer("pages").notNull().default(0),
  pagesProcessed: integer("pages_processed").notNull().default(0),
  status: text("status").notNull().default("in_coada"),
  blobKey: text("blob_key"),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Lecțiile subagenților: reguli, stil de neume, termeni, structură —
// extrase din surse și intrate automat în corpusul normativ de
// lucru, fiecare cu citarea sursei și paginii.
export const trainingLessons = sqliteTable("training_lessons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sourceId: integer("source_id"),
  agent: text("agent").notNull().default("corpus"),
  kind: text("kind").notNull().default("regula"),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""),
  sourcePage: text("source_page").notNull().default(""),
  citation: text("citation").notNull().default(""),
  status: text("status").notNull().default("automat"),
  contradictionWith: text("contradiction_with").notNull().default(""),
  searchText: text("search_text").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Coada de încărcări: algoritmul de intrare clasifică fiecare fișier
// încărcat din aplicație (partitură / teorie / tabel / text /
// Neanes) și îl rutează spre transcriere, antrenare sau import —
// nimic nu se respinge fără drum.
export const uploadJobs = sqliteTable("upload_jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  filename: text("filename").notNull().default(""),
  mimeType: text("mime_type").notNull().default(""),
  sizeBytes: integer("size_bytes").notNull().default(0),
  kind: text("kind").notNull().default("necunoscut"),
  route: text("route").notNull().default(""),
  status: text("status").notNull().default("primit"),
  pages: integer("pages").notNull().default(0),
  pagesProcessed: integer("pages_processed").notNull().default(0),
  sourceId: integer("source_id"),
  documentId: integer("document_id"),
  message: text("message").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Articolul viu al fiecărui document încărcat: ce este, structură,
// ehuri/martirii, reguli extrase cu pagină, stilul neumelor,
// contradicții, lecții învățate. Se actualizează pe declanșatori
// (încărcare nouă, corecție confirmată, lecție nouă care îl atinge),
// cu versiuni și jurnal „ce s-a schimbat” — nu prin re-citire oarbă
// periodică a tot.
export const documentArticles = sqliteTable("document_articles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sourceId: integer("source_id"),
  documentId: integer("document_id"),
  title: text("title").notNull().default(""),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  statsJson: text("stats_json").notNull().default("{}"),
  contentHash: text("content_hash").notNull().default(""),
  version: integer("version").notNull().default(1),
  stale: integer("stale").notNull().default(0),
  staleReason: text("stale_reason").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const articleChanges = sqliteTable("article_changes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  articleId: integer("article_id").notNull(),
  version: integer("version").notNull().default(1),
  triggerKind: text("trigger_kind").notNull().default(""),
  summary: text("summary").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Memoria activă a fiecărui subagent: lecțiile lui, corecțiile lui
// Stefan care îl privesc, preseturile, deciziile acceptate/respinse
// și istoricul scorului — persistentă, consultată înainte de fiecare
// sugestie. Ce e respins se memorează ca respins, ca să nu mai fie
// propus la fel. În copia locală: invatare/memorie-activa/<agent>.json.
export const agentMemory = sqliteTable("agent_memory", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  agent: text("agent").notNull(),
  kind: text("kind").notNull().default("lectie"),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""),
  source: text("source").notNull().default(""),
  hash: text("hash").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

CREATE TABLE theory_rules (
  id TEXT PRIMARY KEY,
  capitol TEXT NOT NULL DEFAULT '',
  sectiune TEXT NOT NULL DEFAULT '',
  categorie TEXT NOT NULL DEFAULT '',
  titlu TEXT NOT NULL DEFAULT '',
  regula TEXT NOT NULL DEFAULT '',
  termeni_json TEXT NOT NULL DEFAULT '[]',
  semne_json TEXT NOT NULL DEFAULT '[]',
  tip_verificare TEXT NOT NULL DEFAULT 'informativa',
  actiune_editor TEXT NOT NULL DEFAULT 'niciuna',
  constrangere_ocr TEXT NOT NULL DEFAULT '',
  relevanta_diortosire TEXT NOT NULL DEFAULT '',
  exceptii TEXT NOT NULL DEFAULT '',
  pagina_pdf TEXT NOT NULL DEFAULT '',
  pagina_tiparita TEXT NOT NULL DEFAULT '',
  paragraf TEXT NOT NULL DEFAULT '',
  incredere TEXT NOT NULL DEFAULT '',
  conflicte_neanes TEXT NOT NULL DEFAULT '',
  search_text TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE INDEX theory_rules_categorie_idx ON theory_rules (categorie);
--> statement-breakpoint
CREATE INDEX theory_rules_tip_idx ON theory_rules (tip_verificare);
--> statement-breakpoint
CREATE TABLE theory_terms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  termen_grec TEXT NOT NULL,
  transliterare TEXT NOT NULL DEFAULT '',
  echivalent_roman TEXT NOT NULL DEFAULT '',
  definitie TEXT NOT NULL DEFAULT '',
  pagini_pdf TEXT NOT NULL DEFAULT '',
  pagini_tiparite TEXT NOT NULL DEFAULT '',
  aparitii INTEGER NOT NULL DEFAULT 0,
  search_text TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE INDEX theory_terms_termen_idx ON theory_terms (termen_grec);

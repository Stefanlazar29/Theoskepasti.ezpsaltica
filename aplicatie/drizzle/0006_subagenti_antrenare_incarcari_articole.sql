CREATE TABLE training_agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  task TEXT NOT NULL DEFAULT '',
  lessons INTEGER NOT NULL DEFAULT 0,
  runs INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'asteptare',
  last_summary TEXT NOT NULL DEFAULT '',
  eval_score INTEGER,
  prev_eval_score INTEGER,
  eval_label TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT 'nemasurat',
  last_run_at INTEGER,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE training_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'teorie',
  language TEXT NOT NULL DEFAULT '',
  filename TEXT NOT NULL DEFAULT '',
  pages INTEGER NOT NULL DEFAULT 0,
  pages_processed INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_coada',
  blob_key TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE training_lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER,
  agent TEXT NOT NULL DEFAULT 'corpus',
  kind TEXT NOT NULL DEFAULT 'regula',
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  source_page TEXT NOT NULL DEFAULT '',
  citation TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'automat',
  contradiction_with TEXT NOT NULL DEFAULT '',
  search_text TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE upload_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'necunoscut',
  route TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'primit',
  pages INTEGER NOT NULL DEFAULT 0,
  pages_processed INTEGER NOT NULL DEFAULT 0,
  source_id INTEGER,
  document_id INTEGER,
  message TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE document_articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER,
  document_id INTEGER,
  title TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  stats_json TEXT NOT NULL DEFAULT '{}',
  content_hash TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  stale INTEGER NOT NULL DEFAULT 0,
  stale_reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE article_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  trigger_kind TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

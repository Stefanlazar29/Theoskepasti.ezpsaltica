DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'el',
  status TEXT NOT NULL DEFAULT 'draft',
  elements_json TEXT NOT NULL DEFAULT '[]',
  source_image_key TEXT,
  source_label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE glossary (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  greek TEXT NOT NULL,
  romanian TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE phrases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  greek TEXT NOT NULL,
  romanian TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE corpus_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  composer TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT '',
  pages INTEGER NOT NULL DEFAULT 0,
  language TEXT NOT NULL DEFAULT '',
  filename TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id INTEGER,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  selection_label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id INTEGER,
  kind TEXT NOT NULL,
  before_text TEXT NOT NULL DEFAULT '',
  after_text TEXT NOT NULL DEFAULT '',
  context TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

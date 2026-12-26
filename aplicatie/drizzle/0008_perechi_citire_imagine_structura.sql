CREATE TABLE reading_pairs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id INTEGER NOT NULL,
  source_kind TEXT NOT NULL DEFAULT 'image',
  filename TEXT NOT NULL DEFAULT '',
  source_pages_json TEXT NOT NULL DEFAULT '[]',
  page_count INTEGER NOT NULL DEFAULT 1,
  prediction_json TEXT NOT NULL DEFAULT '',
  prediction_hash TEXT NOT NULL DEFAULT '',
  split TEXT NOT NULL DEFAULT 'train',
  status TEXT NOT NULL DEFAULT 'candidat',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX reading_pairs_document_id_idx ON reading_pairs (document_id);
--> statement-breakpoint
CREATE INDEX reading_pairs_split_status_idx ON reading_pairs (split, status);

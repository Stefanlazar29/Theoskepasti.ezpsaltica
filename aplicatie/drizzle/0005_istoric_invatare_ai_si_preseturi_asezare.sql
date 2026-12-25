CREATE TABLE learning_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_event_id TEXT,
  document_id INTEGER,
  document_title TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  detail_json TEXT NOT NULL DEFAULT '{}',
  before_json TEXT NOT NULL DEFAULT '',
  after_json TEXT NOT NULL DEFAULT '',
  element_id TEXT NOT NULL DEFAULT '',
  element_index INTEGER,
  selection_label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX learning_events_client_id_idx ON learning_events (client_event_id);
--> statement-breakpoint
CREATE INDEX learning_events_kind_idx ON learning_events (kind);
--> statement-breakpoint
CREATE INDEX learning_events_document_idx ON learning_events (document_id);
--> statement-breakpoint
CREATE TABLE placement_presets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  combo_key TEXT NOT NULL,
  base_q TEXT NOT NULL DEFAULT '',
  sign_kind TEXT NOT NULL DEFAULT 'base',
  sign_value TEXT NOT NULL DEFAULT '',
  side TEXT NOT NULL DEFAULT 'automat',
  offset_steps INTEGER NOT NULL DEFAULT 0,
  samples INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'observare',
  source TEXT NOT NULL DEFAULT 'invatare',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX placement_presets_combo_idx ON placement_presets (combo_key);
--> statement-breakpoint
CREATE TABLE learning_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  summary TEXT NOT NULL DEFAULT '',
  preferences_json TEXT NOT NULL DEFAULT '[]',
  requests_json TEXT NOT NULL DEFAULT '[]',
  recommendations_json TEXT NOT NULL DEFAULT '[]',
  based_on_events INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

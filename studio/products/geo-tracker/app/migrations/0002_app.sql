CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, name TEXT, google_sub TEXT, created_at TEXT NOT NULL);
CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE subscriptions (
  user_id INTEGER PRIMARY KEY, plan TEXT NOT NULL DEFAULT 'starter', status TEXT NOT NULL DEFAULT 'trialing',
  trial_ends_at TEXT, period_end TEXT, provider TEXT NOT NULL DEFAULT 'manual', provider_ref TEXT, updated_at TEXT NOT NULL
);
CREATE TABLE agency_settings (user_id INTEGER PRIMARY KEY, agency_name TEXT, accent TEXT, logo_mime TEXT, logo_b64 TEXT);
CREATE TABLE brands (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, domain TEXT NOT NULL, category TEXT NOT NULL,
  report_token TEXT, created_at TEXT NOT NULL, last_run_at TEXT, last_manual_day TEXT
);
CREATE INDEX idx_brands_user ON brands(user_id);
CREATE UNIQUE INDEX idx_brands_token ON brands(report_token);
CREATE TABLE prompts (id INTEGER PRIMARY KEY AUTOINCREMENT, brand_id INTEGER NOT NULL, text TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0);
CREATE INDEX idx_prompts_brand ON prompts(brand_id);
CREATE TABLE competitors (id INTEGER PRIMARY KEY AUTOINCREMENT, brand_id INTEGER NOT NULL, name TEXT NOT NULL);
CREATE INDEX idx_comp_brand ON competitors(brand_id);
CREATE TABLE runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, brand_id INTEGER NOT NULL, user_id INTEGER NOT NULL, created_at TEXT NOT NULL, finished_at TEXT,
  status TEXT NOT NULL DEFAULT 'pending', trigger TEXT NOT NULL, engines TEXT NOT NULL DEFAULT '[]', attempts INTEGER NOT NULL DEFAULT 0, error TEXT
);
CREATE INDEX idx_runs_brand ON runs(brand_id, id);
CREATE INDEX idx_runs_status ON runs(status);
CREATE TABLE answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, run_id INTEGER NOT NULL, brand_id INTEGER NOT NULL, prompt_id INTEGER NOT NULL, engine TEXT NOT NULL,
  text TEXT, citations TEXT NOT NULL DEFAULT '[]', brand_hit INTEGER NOT NULL DEFAULT 0, competitor_hits TEXT NOT NULL DEFAULT '[]', error INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE INDEX idx_answers_run ON answers(run_id);
CREATE TABLE billing_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, plan TEXT NOT NULL, email TEXT NOT NULL, name TEXT, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL);
CREATE TABLE webhook_events (id TEXT PRIMARY KEY, received_at TEXT NOT NULL);

CREATE TABLE usage (day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, k));
CREATE TABLE checks (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL, ip_hash TEXT,
  brand TEXT NOT NULL, website TEXT, category TEXT NOT NULL, competitors TEXT,
  engines TEXT NOT NULL, result TEXT NOT NULL, mentioned INTEGER NOT NULL, total INTEGER NOT NULL,
  unlocked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE email_leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, check_id TEXT, created_at TEXT NOT NULL,
  consent_text TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'checker'
);
CREATE INDEX idx_leads_email ON email_leads(email);

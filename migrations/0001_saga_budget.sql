-- SAGA MEDIA AI budget ledger.
-- Apply this to the Cloudflare D1 database bound as BUDGET_DB.
CREATE TABLE IF NOT EXISTS saga_budget (
  month_key TEXT PRIMARY KEY,
  storage_bytes INTEGER NOT NULL DEFAULT 0,
  class_a_ops INTEGER NOT NULL DEFAULT 0,
  class_b_ops INTEGER NOT NULL DEFAULT 0,
  api_requests INTEGER NOT NULL DEFAULT 0,
  uploads INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

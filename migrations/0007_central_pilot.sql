CREATE TABLE IF NOT EXISTS gg_central_settings (id INTEGER PRIMARY KEY CHECK(id=1), tariff TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gg_central_orders (checkout TEXT PRIMARY KEY, uid TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('received','transmitted','rejected')), tariff TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS gg_central_events (id TEXT PRIMARY KEY, checkout TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, created INTEGER NOT NULL);

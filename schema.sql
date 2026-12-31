CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  tagline TEXT NOT NULL
);
INSERT OR IGNORE INTO site_settings (id, name, tagline) VALUES (1, 'Dhanvarsha', 'The Satellite');

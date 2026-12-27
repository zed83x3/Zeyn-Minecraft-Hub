CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY, name TEXT NOT NULL, parent_id INTEGER, position INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT, category_id INTEGER, image TEXT, url TEXT NOT NULL, update_info TEXT, label TEXT, position INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS attempts(ip TEXT, at INTEGER);
INSERT OR IGNORE INTO settings VALUES
('title','Zeyn Minecraft Download Hub'),('description','Mods and texture packs, picked by Zeyn.'),
('username','@zedd_ricc1'),('profile','https://www.tiktok.com/@zedd_ricc1');

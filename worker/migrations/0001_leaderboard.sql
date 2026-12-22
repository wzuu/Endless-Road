CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY,
  digest TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  changed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS runs (
  player INTEGER NOT NULL REFERENCES players(id),
  run_id TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  fate TEXT NOT NULL,
  distance INTEGER NOT NULL,
  kills INTEGER NOT NULL,
  bossKills INTEGER NOT NULL,
  playTime INTEGER NOT NULL,
  revives INTEGER NOT NULL,
  PRIMARY KEY (player, run_id)
);
CREATE TABLE IF NOT EXISTS best (
  player INTEGER NOT NULL REFERENCES players(id),
  fate TEXT NOT NULL,
  distance INTEGER NOT NULL,
  kills INTEGER NOT NULL,
  bossKills INTEGER NOT NULL,
  PRIMARY KEY (player, fate)
);
CREATE INDEX IF NOT EXISTS best_distance ON best(fate, distance DESC, player);
CREATE INDEX IF NOT EXISTS best_kills ON best(fate, kills DESC, player);
CREATE INDEX IF NOT EXISTS best_bosses ON best(fate, bossKills DESC, player);
CREATE TRIGGER IF NOT EXISTS run_insert AFTER INSERT ON runs BEGIN
  INSERT INTO best VALUES (NEW.player, NEW.fate, NEW.distance, NEW.kills, NEW.bossKills)
  ON CONFLICT(player, fate) DO UPDATE SET
    distance=max(distance, excluded.distance),
    kills=max(kills, excluded.kills),
    bossKills=max(bossKills, excluded.bossKills);
END;
CREATE TRIGGER IF NOT EXISTS run_update AFTER UPDATE ON runs BEGIN
  INSERT INTO best VALUES (NEW.player, NEW.fate, NEW.distance, NEW.kills, NEW.bossKills)
  ON CONFLICT(player, fate) DO UPDATE SET
    distance=max(distance, excluded.distance),
    kills=max(kills, excluded.kills),
    bossKills=max(bossKills, excluded.bossKills);
END;

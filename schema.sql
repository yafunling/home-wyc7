-- 阿揚世界 (ayang-world-db) Cloudflare D1 資料庫結構
-- 供空白資料庫初始化使用，僅含結構，不含正式資料。

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL DEFAULT '訪客',
  topic TEXT NOT NULL DEFAULT '一般交流',
  content TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  ip_hash TEXT NOT NULL,
  created_ts INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_id_desc ON messages(id DESC);
CREATE INDEX IF NOT EXISTS idx_messages_topic_id ON messages(topic, id DESC);
CREATE INDEX IF NOT EXISTS idx_messages_ip_ts ON messages(ip_hash, created_ts);

-- 會員帳戶表
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  account_id TEXT,
  note TEXT,
  updated_at TEXT NOT NULL
);

-- 登入 Session 表
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 個人私有行事曆表
CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL,
  event_time TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'pine',
  created_at TEXT NOT NULL,
  end_date TEXT,
  end_time TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_calendar_user_date ON calendar_events(user_id, event_date);


-- 每日經文庫
CREATE TABLE IF NOT EXISTS verses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  text TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '平安安慰',
  pinned_date TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_verses_enabled_id ON verses(enabled, id);
CREATE INDEX IF NOT EXISTS idx_verses_pinned_date ON verses(pinned_date);

-- 個人電影收藏清單 (YTS API)
CREATE TABLE IF NOT EXISTS movie_favorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  movie_key TEXT NOT NULL,
  title TEXT NOT NULL,
  zh_title TEXT,
  year INTEGER,
  rating REAL,
  runtime INTEGER,
  genres TEXT,
  slug TEXT,
  summary TEXT,
  cover_image TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, movie_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_movie_favorites_user_id ON movie_favorites(user_id, id DESC);

-- 個人經文收藏清單 (每日經文)
CREATE TABLE IF NOT EXISTS verse_favorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  ref TEXT NOT NULL,
  text TEXT NOT NULL,
  category TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, ref),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_verse_favorites_user_id ON verse_favorites(user_id, id DESC);

-- 導覽助理每日使用量
CREATE TABLE IF NOT EXISTS guide_daily (
  day TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  used INTEGER NOT NULL CHECK (used BETWEEN 1 AND 50),
  PRIMARY KEY (day, ip_hash)
);

CREATE TABLE IF NOT EXISTS stock_events (
  symbol TEXT NOT NULL, kind TEXT NOT NULL, period TEXT NOT NULL,
  day TEXT NOT NULL, title TEXT NOT NULL, source TEXT NOT NULL,
  PRIMARY KEY(symbol,kind,period)
);
CREATE TABLE IF NOT EXISTS stock_preferences (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol TEXT NOT NULL, settings TEXT NOT NULL, PRIMARY KEY(user_id,symbol)
);
CREATE TABLE IF NOT EXISTS stock_sync (
  symbol TEXT PRIMARY KEY, started INTEGER NOT NULL, checked INTEGER, status TEXT
);

CREATE TABLE IF NOT EXISTS stock_feeds (
  feed TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  checked INTEGER NOT NULL
);

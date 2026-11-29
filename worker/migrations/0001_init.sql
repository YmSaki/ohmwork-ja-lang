-- Jim のアカウントサービス（Cloudflare D1 / SQLite）。複数のサイトが 1 つのアカウントを共用し、学習の進捗はサイト（app）ごとに分けて保存する。
-- サイトの一覧はデータベースではなく、wrangler.toml の [vars.APPS] にある。
-- Local:  cd worker && npx wrangler d1 migrations apply jim-account --local
-- Remote: cd worker && npx wrangler d1 migrations apply jim-account --remote

-- username / password_hash は空にできる：将来、外部ログインを足すときは identities テーブルを別に作る。外部ログインだけのアカウントにはパスワードがない。
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT,
  username_lower TEXT UNIQUE,
  password_hash TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- app = 'account'：アカウントセンター自身のセッション。account ドメインの HttpOnly Cookie にだけ置く。
-- それ以外の app：あるサイトのセッション。サイトは Bearer トークンで /v1 API を呼び、そのサイトの進捗だけを読み書きできる。
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

-- アカウントセンターのログイン後にサイトへ発行するワンタイムの認可コード（ハッシュだけ保存）。サイトは 60 秒以内に PKCE の verifier で、自分のセッションに交換する。
CREATE TABLE IF NOT EXISTS auth_codes (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app TEXT NOT NULL,
  item_key TEXT NOT NULL,
  completed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, app, item_key)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits(reset_at);

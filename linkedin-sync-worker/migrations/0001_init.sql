CREATE TABLE IF NOT EXISTS linkedin_posts(id TEXT PRIMARY KEY,text TEXT NOT NULL,created_at INTEGER NOT NULL,url TEXT NOT NULL,visibility TEXT NOT NULL DEFAULT 'PUBLIC',synced_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_linkedin_posts_created_at ON linkedin_posts(created_at DESC);
CREATE TABLE IF NOT EXISTS linkedin_tokens(id INTEGER PRIMARY KEY CHECK(id=1),access_token_enc TEXT NOT NULL,refresh_token_enc TEXT,expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS linkedin_oauth_states(state TEXT PRIMARY KEY,expires_at INTEGER NOT NULL);

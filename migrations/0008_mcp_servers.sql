CREATE TABLE mcp_servers (
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  mode TEXT NOT NULL,
  enabled INTEGER NOT NULL,
  revision TEXT NOT NULL,
  bearer TEXT, registration TEXT, tokens TEXT, discovery TEXT, verifier TEXT,
  state TEXT, expires INTEGER,
  PRIMARY KEY (user_id, id)
);

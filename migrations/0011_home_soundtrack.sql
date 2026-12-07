CREATE TABLE home_soundtrack (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  object_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL CHECK (size > 0)
);

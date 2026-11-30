CREATE TABLE project_art_comments (
  id TEXT PRIMARY KEY,
  version_id TEXT NOT NULL REFERENCES project_art_versions(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  author_role TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX project_art_comments_version ON project_art_comments(version_id, created_at);

CREATE TABLE project_art_activity_mail (
  event_id TEXT NOT NULL,
  version_id TEXT NOT NULL REFERENCES project_art_versions(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  event TEXT NOT NULL CHECK(event IN ('comment', 'approve', 'changes')),
  state TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_try INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(event_id, user_id)
);
CREATE INDEX project_art_activity_mail_due ON project_art_activity_mail(state, next_try);
CREATE INDEX project_art_activity_mail_version ON project_art_activity_mail(version_id);

CREATE TRIGGER project_art_notify_comment AFTER INSERT ON project_art_comments
BEGIN
  INSERT INTO project_art_activity_mail(event_id, version_id, user_id, event)
  SELECT NEW.id, v.id, u.id, 'comment'
  FROM project_art_versions v JOIN users u
  WHERE v.id=NEW.version_id AND u.disabled=0 AND (
    (NEW.author_role='client' AND u.id=v.author_id AND u.role IN ('admin','team'))
    OR (NEW.author_role<>'client' AND u.role='client' AND u.client_id=v.client_id)
  );
END;

CREATE TRIGGER project_art_notify_decision AFTER UPDATE OF decision ON project_art_versions
WHEN OLD.decision IS NULL AND NEW.decision IS NOT NULL
BEGIN
  INSERT INTO project_art_activity_mail(event_id, version_id, user_id, event)
  SELECT NEW.id, NEW.id, u.id, NEW.decision FROM users u
  WHERE u.id=NEW.author_id AND u.disabled=0 AND u.role IN ('admin','team');
END;

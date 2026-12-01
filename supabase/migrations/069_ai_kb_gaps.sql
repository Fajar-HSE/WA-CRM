-- ============================================================
-- 069_ai_kb_gaps.sql — questions the knowledge base could not answer
--
-- When the auto-reply bot hands a conversation to a human, the customer's
-- last question is noted here (shortened; keys, e-mails and long numbers
-- are masked by the app first). Admins read the list in Settings → AI
-- agents → Knowledge base and write the missing documents.
--
-- One row per distinct question (same fingerprint, not yet resolved);
-- a repeat raises `occurrences`. Written only by the server through
-- record_kb_gap(). Idempotent — safe to run multiple times.
-- ============================================================

CREATE TABLE IF NOT EXISTS ai_kb_gaps (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id    uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  question      text NOT NULL,
  fingerprint   text NOT NULL,
  -- Knowledge-base excerpts the bot had for the last occurrence (0 = none matched).
  excerpt_count integer NOT NULL DEFAULT 0,
  occurrences   integer NOT NULL DEFAULT 1,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at   timestamptz,
  resolved_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_kb_gaps_account_last_seen
  ON ai_kb_gaps(account_id, last_seen_at DESC);

ALTER TABLE ai_kb_gaps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ai_kb_gaps_select ON ai_kb_gaps;
CREATE POLICY ai_kb_gaps_select ON ai_kb_gaps FOR SELECT
  USING (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS ai_kb_gaps_update ON ai_kb_gaps;
CREATE POLICY ai_kb_gaps_update ON ai_kb_gaps FOR UPDATE
  USING (is_account_member(account_id, 'admin'))
  WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS ai_kb_gaps_delete ON ai_kb_gaps;
CREATE POLICY ai_kb_gaps_delete ON ai_kb_gaps FOR DELETE
  USING (is_account_member(account_id, 'admin'));

-- An admin may only flip the "resolved" fields.
REVOKE UPDATE ON ai_kb_gaps FROM authenticated;
GRANT UPDATE (resolved_at, resolved_by) ON ai_kb_gaps TO authenticated;

CREATE OR REPLACE FUNCTION public.record_kb_gap(
  p_account_id    uuid,
  p_question      text,
  p_fingerprint   text,
  p_excerpt_count integer
)
RETURNS void AS $$
BEGIN
  UPDATE ai_kb_gaps
     SET occurrences   = occurrences + 1,
         last_seen_at  = now(),
         excerpt_count = coalesce(p_excerpt_count, 0)
   WHERE account_id = p_account_id
     AND fingerprint = p_fingerprint
     AND resolved_at IS NULL;

  IF NOT FOUND THEN
    INSERT INTO ai_kb_gaps (account_id, question, fingerprint, excerpt_count)
    VALUES (p_account_id, left(p_question, 300), p_fingerprint, coalesce(p_excerpt_count, 0));
  END IF;

  -- Housekeeping: now and then drop rows not seen for 90 days.
  IF random() < 0.01 THEN
    DELETE FROM ai_kb_gaps WHERE last_seen_at < now() - interval '90 days';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.record_kb_gap(uuid, text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_kb_gap(uuid, text, text, integer) TO service_role;

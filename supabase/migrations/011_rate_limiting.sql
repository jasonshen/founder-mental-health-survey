-- ============================================================
-- Rate limiting (per-IP / per-key, fixed window)
--
-- Backs lib/rate-limit.ts. A single atomic upsert per request means
-- the counter is correct across all of Vercel's serverless instances
-- (an in-memory limiter would not be — each cold instance would have
-- its own counter, and an attacker sweeping tokens could round-robin
-- past them).
--
-- Only the server (service-role key, via createServerClient) calls
-- check_rate_limit(). RLS is enabled with NO policies so anon /
-- authenticated clients cannot read or write the counter table; the
-- service role bypasses RLS.
-- ============================================================

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket       TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  count        INTEGER     NOT NULL DEFAULT 0
);

ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
-- No policies: anon/authenticated get nothing; service role bypasses RLS.

-- Atomic fixed-window check. Returns TRUE if the request is allowed
-- (count within limit for the current window), FALSE if it should be
-- rejected. The whole read-modify-write happens in one statement so
-- concurrent requests can't race past the limit.
CREATE OR REPLACE FUNCTION check_rate_limit(
  p_bucket         TEXT,
  p_max            INTEGER,
  p_window_seconds INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_now   TIMESTAMPTZ := now();
  v_count INTEGER;
BEGIN
  INSERT INTO rate_limits AS rl (bucket, window_start, count)
  VALUES (p_bucket, v_now, 1)
  ON CONFLICT (bucket) DO UPDATE
    SET
      -- Reset the window if the existing one has expired, else increment.
      count = CASE
                WHEN rl.window_start < v_now - make_interval(secs => p_window_seconds)
                THEN 1
                ELSE rl.count + 1
              END,
      window_start = CASE
                WHEN rl.window_start < v_now - make_interval(secs => p_window_seconds)
                THEN v_now
                ELSE rl.window_start
              END
  RETURNING rl.count INTO v_count;

  RETURN v_count <= p_max;
END;
$$;

-- Optional housekeeping: an admin/cron can prune stale buckets.
--   DELETE FROM rate_limits WHERE window_start < now() - interval '1 day';

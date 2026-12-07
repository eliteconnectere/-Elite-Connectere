-- Shared, multi-replica campaign pacing and Google-returned quota cooldowns.
-- This does NOT reserve or pre-consume Google project quota. It only records
-- actual 403/429 quota responses returned by Google so every worker pauses together.

ALTER TABLE public.workspace_campaigns
  ADD COLUMN IF NOT EXISTS next_worker_send_at timestamptz;

CREATE OR REPLACE FUNCTION public.claim_workspace_campaign_recipients(
  p_campaign_id uuid,
  p_limit integer DEFAULT 1,
  p_lease_seconds integer DEFAULT 180
)
RETURNS SETOF public.workspace_campaign_recipients
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_status text;
  v_delay integer;
  v_next_send_at timestamptz;
  v_claimed integer := 0;
  v_limit integer := greatest(1, least(coalesce(p_limit, 1), 500));
  v_lease integer := greatest(30, least(coalesce(p_lease_seconds, 180), 900));
BEGIN
  IF p_campaign_id IS NULL
     OR p_limit IS NULL OR p_limit < 1 OR p_limit > 500
     OR p_lease_seconds IS NULL OR p_lease_seconds < 30 OR p_lease_seconds > 900 THEN
    RAISE EXCEPTION 'Invalid workspace campaign claim limits';
  END IF;

  -- Serialize claim decisions for this campaign across every Railway replica.
  SELECT c.status, c.delay_seconds, c.next_worker_send_at
    INTO v_status, v_delay, v_next_send_at
    FROM public.workspace_campaigns c
   WHERE c.id = p_campaign_id
   FOR UPDATE;

  IF v_status IS DISTINCT FROM 'running' THEN
    RETURN;
  END IF;

  -- A single shared campaign clock prevents replicas multiplying the user's
  -- configured send cadence. A worker that arrives early simply gets no work.
  IF v_next_send_at IS NOT NULL AND v_next_send_at > clock_timestamp() THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH picked AS (
    SELECT r.id
      FROM public.workspace_campaign_recipients r
     WHERE r.campaign_id = p_campaign_id
       AND r.status = 'pending'
     ORDER BY r.created_at, r.id
     FOR UPDATE SKIP LOCKED
     LIMIT v_limit
  )
  UPDATE public.workspace_campaign_recipients r
     SET status = 'sending',
         attempts = r.attempts + 1,
         claim_token = gen_random_uuid(),
         claim_expires_at = clock_timestamp() + make_interval(secs => v_lease),
         last_error = NULL,
         updated_at = clock_timestamp()
    FROM picked
   WHERE r.id = picked.id
     AND r.status = 'pending'
  RETURNING r.*;

  GET DIAGNOSTICS v_claimed = ROW_COUNT;

  IF v_claimed > 0 THEN
    UPDATE public.workspace_campaigns
       SET next_worker_send_at = clock_timestamp()
             + make_interval(secs => greatest(3, least(8, coalesce(v_delay, 3)))),
           updated_at = clock_timestamp()
     WHERE id = p_campaign_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_workspace_campaign_recipients(uuid, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_workspace_campaign_recipients(uuid, integer, integer)
  TO service_role;

-- Shared project quota state is written ONLY after Google actually returns a
-- project-level daily/rate quota error. No quota reservation or pre-send lock.
CREATE TABLE IF NOT EXISTS public.gmail_project_quota_state (
  project_key text PRIMARY KEY,
  status text NOT NULL DEFAULT 'active',
  reason text,
  resume_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT gmail_project_quota_state_status_check
    CHECK (status IN ('active', 'daily_limit', 'project_rate_limit')),
  CONSTRAINT gmail_project_quota_state_project_key_check
    CHECK (project_key = 'gmail_api')
);

ALTER TABLE public.gmail_project_quota_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gmail_project_quota_state FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.gmail_project_quota_state TO service_role;

INSERT INTO public.gmail_project_quota_state(project_key, status, reason, resume_at)
VALUES ('gmail_api', 'active', NULL, NULL)
ON CONFLICT (project_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.set_gmail_project_quota_state(
  p_status text,
  p_reason text DEFAULT NULL,
  p_resume_at timestamptz DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_resume_at timestamptz := p_resume_at;
BEGIN
  IF p_status NOT IN ('active', 'daily_limit', 'project_rate_limit') THEN
    RAISE EXCEPTION 'Invalid Gmail project quota status';
  END IF;

  -- Google Cloud daily quota resets at midnight US Pacific time. If Google
  -- reports a daily project quota but supplies no reset timestamp, use that
  -- boundary rather than leaving the shared gate paused forever.
  IF p_status = 'daily_limit' AND v_resume_at IS NULL THEN
    v_resume_at := (
      date_trunc('day', clock_timestamp() AT TIME ZONE 'America/Los_Angeles')
      + interval '1 day'
    ) AT TIME ZONE 'America/Los_Angeles';
  ELSIF p_status = 'project_rate_limit' AND v_resume_at IS NULL THEN
    v_resume_at := clock_timestamp() + interval '60 seconds';
  END IF;

  INSERT INTO public.gmail_project_quota_state(project_key, status, reason, resume_at, updated_at)
  VALUES ('gmail_api', p_status, left(p_reason, 300), v_resume_at, clock_timestamp())
  ON CONFLICT (project_key) DO UPDATE
    SET status = EXCLUDED.status,
        reason = EXCLUDED.reason,
        resume_at = EXCLUDED.resume_at,
        updated_at = clock_timestamp();
END;
$$;

REVOKE ALL ON FUNCTION public.set_gmail_project_quota_state(text, text, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_gmail_project_quota_state(text, text, timestamptz)
  TO service_role;

NOTIFY pgrst, 'reload schema';

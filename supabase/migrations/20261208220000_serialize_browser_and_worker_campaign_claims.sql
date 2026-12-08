-- Serialize every sender at the campaign row.
-- Browser claims are allowed only while the campaign is ready.
-- Railway claims are allowed only while it is running.
-- Both modes refuse to claim more recipients while a delivery is already in flight.
-- This preserves the existing campaign/recipient ledger and does not rewrite any rows.

CREATE OR REPLACE FUNCTION public.claim_workspace_campaign_recipient(
  p_campaign_id uuid,
  p_recipient_email text,
  p_lease_seconds integer DEFAULT 240
)
RETURNS SETOF public.workspace_campaign_recipients
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_status text;
BEGIN
  IF p_lease_seconds < 30 OR p_lease_seconds > 900 THEN
    RAISE EXCEPTION 'Invalid workspace campaign claim lease';
  END IF;

  -- The campaign row is the shared mutex for browser and Railway claimers.
  SELECT c.status INTO v_status
    FROM public.workspace_campaigns c
   WHERE c.id = p_campaign_id
   FOR UPDATE;

  IF v_status IS DISTINCT FROM 'ready' THEN
    RETURN;
  END IF;

  -- Only one browser delivery may be in flight for a campaign at a time.
  IF EXISTS (
    SELECT 1 FROM public.workspace_campaign_recipients r
     WHERE r.campaign_id = p_campaign_id AND r.status = 'sending'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE public.workspace_campaign_recipients r
     SET status = 'sending',
         attempts = r.attempts + 1,
         claim_token = gen_random_uuid(),
         claim_expires_at = clock_timestamp() + make_interval(secs => p_lease_seconds),
         last_error = NULL,
         updated_at = clock_timestamp()
   WHERE r.campaign_id = p_campaign_id
     AND r.normalized_email = lower(btrim(p_recipient_email))
     AND r.status = 'pending'
  RETURNING r.*;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_workspace_campaign_recipient_batch(
  p_campaign_id uuid,
  p_recipient_emails text[],
  p_lease_seconds integer DEFAULT 300
)
RETURNS SETOF public.workspace_campaign_recipients
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_status text;
BEGIN
  IF p_lease_seconds < 30 OR p_lease_seconds > 900 THEN
    RAISE EXCEPTION 'Invalid workspace campaign claim lease';
  END IF;

  SELECT c.status INTO v_status
    FROM public.workspace_campaigns c
   WHERE c.id = p_campaign_id
   FOR UPDATE;

  IF v_status IS DISTINCT FROM 'ready' THEN
    RETURN;
  END IF;

  -- A browser group is one Gmail request; do not overlap it with any other send.
  IF EXISTS (
    SELECT 1 FROM public.workspace_campaign_recipients r
     WHERE r.campaign_id = p_campaign_id AND r.status = 'sending'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE public.workspace_campaign_recipients r
     SET status = 'sending',
         attempts = r.attempts + 1,
         claim_token = gen_random_uuid(),
         claim_expires_at = clock_timestamp() + make_interval(secs => p_lease_seconds),
         last_error = NULL,
         updated_at = clock_timestamp()
   WHERE r.campaign_id = p_campaign_id
     AND r.status = 'pending'
     AND r.normalized_email = ANY (
       SELECT lower(btrim(x))
         FROM unnest(coalesce(p_recipient_emails, ARRAY[]::text[])) AS x
     )
  RETURNING r.*;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_workspace_campaign_recipients(
  p_campaign_id uuid,
  p_limit integer DEFAULT 1,
  p_lease_seconds integer DEFAULT 240
)
RETURNS SETOF public.workspace_campaign_recipients
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_status text;
  v_token uuid := gen_random_uuid();
  v_limit integer := greatest(1, least(coalesce(p_limit, 1), 500));
  v_lease integer := greatest(30, least(coalesce(p_lease_seconds, 240), 1800));
BEGIN
  SELECT c.status INTO v_status
    FROM public.workspace_campaigns c
   WHERE c.id = p_campaign_id
   FOR UPDATE;

  IF v_status IS DISTINCT FROM 'running' THEN
    RETURN;
  END IF;

  -- This also serializes multiple Railway replicas and protects against a
  -- stale browser tab trying to claim while Railway owns the campaign.
  IF EXISTS (
    SELECT 1 FROM public.workspace_campaign_recipients r
     WHERE r.campaign_id = p_campaign_id AND r.status = 'sending'
  ) THEN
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
         claim_token = v_token,
         claim_expires_at = clock_timestamp() + make_interval(secs => v_lease),
         last_error = NULL,
         updated_at = clock_timestamp()
    FROM picked
   WHERE r.id = picked.id
     AND r.status = 'pending'
  RETURNING r.*;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_workspace_campaign_recipient(uuid, text, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_workspace_campaign_recipient_batch(uuid, text[], integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_workspace_campaign_recipients(uuid, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_workspace_campaign_recipient(uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_workspace_campaign_recipient_batch(uuid, text[], integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_workspace_campaign_recipients(uuid, integer, integer) TO service_role;

NOTIFY pgrst, 'reload schema';

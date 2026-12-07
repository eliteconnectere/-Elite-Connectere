-- Ensure a campaign has at most one active delivery claim at a time across replicas.
-- A claimed group batch is one active unit; no other replica may claim the next
-- batch until every recipient in the current batch has been settled or quarantined.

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

  -- This row lock serializes all replicas' decisions for this campaign.
  SELECT c.status, c.delay_seconds, c.next_worker_send_at
    INTO v_status, v_delay, v_next_send_at
    FROM public.workspace_campaigns c
   WHERE c.id = p_campaign_id
   FOR UPDATE;

  IF v_status IS DISTINCT FROM 'running' THEN
    RETURN;
  END IF;

  -- Do not let another replica overlap a campaign delivery already in flight.
  -- Expired claims are quarantined by the worker before it attempts this RPC.
  IF EXISTS (
    SELECT 1
      FROM public.workspace_campaign_recipients r
     WHERE r.campaign_id = p_campaign_id
       AND r.status = 'sending'
  ) THEN
    RETURN;
  END IF;

  -- One shared clock preserves the user's configured send cadence globally.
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

NOTIFY pgrst, 'reload schema';

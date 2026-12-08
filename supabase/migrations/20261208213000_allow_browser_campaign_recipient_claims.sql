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

  -- Browser delivery keeps campaigns in 'ready'; Railway delivery explicitly
  -- changes the same campaign to 'running'. Both modes claim from one ledger.
  SELECT c.status INTO v_status
    FROM public.workspace_campaigns c
   WHERE c.id = p_campaign_id
   FOR UPDATE;

  IF v_status NOT IN ('ready', 'running') OR v_status IS NULL THEN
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

REVOKE ALL ON FUNCTION public.claim_workspace_campaign_recipient(uuid, text, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_workspace_campaign_recipient(uuid, text, integer) TO service_role;
NOTIFY pgrst, 'reload schema';

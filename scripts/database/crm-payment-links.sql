-- Run as owner before enabling staff-created links. Keep Preview and Production
-- separate from one another and from the six application tables.
DO $$
DECLARE
  target text;
  runtime text;
  excluded text;
BEGIN
  FOREACH runtime IN ARRAY ARRAY['aet_preview_runtime','aet_runtime'] LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = runtime) THEN CONTINUE; END IF;
    target := CASE runtime WHEN 'aet_runtime' THEN 'aet_links' ELSE 'aet_preview_links' END;
    EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I', target);
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM PUBLIC', target);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.requests (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      token_hash text NOT NULL UNIQUE,
      created_by text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL,
      quote jsonb NOT NULL,
      account text NOT NULL,
      session_id text UNIQUE,
      intent_id text UNIQUE,
      paid_at timestamptz
    )', target);
    EXECUTE format('REVOKE ALL ON %I.requests FROM PUBLIC', target);
    FOREACH excluded IN ARRAY ARRAY['anon','authenticated','aet_crm_runtime','aet_preview_runtime','aet_runtime'] LOOP
      IF EXISTS (SELECT FROM pg_roles WHERE rolname = excluded) THEN
        EXECUTE format('REVOKE ALL ON SCHEMA %I FROM %I',target,excluded);
        EXECUTE format('REVOKE ALL ON %I.requests FROM %I',target,excluded);
      END IF;
    END LOOP;
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I',target,runtime);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE(session_id,intent_id,paid_at) ON %I.requests TO %I',target,runtime);
  END LOOP;
END $$;

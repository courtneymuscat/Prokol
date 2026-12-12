-- Same reasoning as the earlier tab-loading index pass: columns that
-- queries and RLS already filter by, but which had no index.
--
-- These three are the last uncovered foreign keys on the tables Postgres
-- currently reads end to end (profiles alone: 95,984 full scans). That
-- costs nothing at 25 rows — the planner picks a sequential scan because
-- at this size it genuinely is faster — but the cost is rows × scans, so
-- it grows with every client and organisation added. The indexes sit
-- unused until the tables are big enough for the planner to prefer them,
-- which is exactly when they're needed.
--
-- CONCURRENTLY so nothing locks while they build.

-- Every white-label branding lookup filters profiles by org_id
-- (getOrgBrandingForUser), and that runs on request.
create index concurrently if not exists profiles_org_id_idx
  on profiles (org_id)
  where org_id is not null;

-- Org template visibility filters autoflow_templates by org_id.
create index concurrently if not exists autoflow_templates_org_id_idx
  on autoflow_templates (org_id)
  where org_id is not null;

-- checkin_schedules is read per form when working out what's due.
create index concurrently if not exists checkin_schedules_form_id_idx
  on checkin_schedules (form_id)
  where form_id is not null;

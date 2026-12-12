-- Retention, done by indexing rather than deleting.
--
-- The tables that grow without limit are a client's own history: weigh-ins,
-- habit ticks, bookings, check-in answers. Deleting any of it is the wrong
-- lever — it IS the product, clients look back at it, and Court reviews it.
--
-- What keeps those tables fast at any size is a (person, date) index, so a
-- query reads one client's slice for one date range instead of walking the
-- whole table. food_logs, cycle_logs and messages already had one. These
-- four only had the person half, which means the date filter was applied
-- by re-reading every row that client has ever written — fine at 26 rows,
-- not at 2,600.
--
-- Descending on the date column because every caller wants the most recent
-- first, which lets the index satisfy the ORDER BY as well as the filter.
--
-- CONCURRENTLY so nothing locks while they build.

create index concurrently if not exists weight_logs_user_logged_idx
  on weight_logs (user_id, logged_at desc);

create index concurrently if not exists habit_logs_client_date_idx
  on habit_logs (client_id, log_date desc);

create index concurrently if not exists calendar_events_client_date_idx
  on calendar_events (client_id, event_date desc);

create index concurrently if not exists autoflow_responses_client_submitted_idx
  on autoflow_responses (client_id, submitted_at desc);

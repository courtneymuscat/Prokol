-- Records where a food_database row came from.
--
-- The table mixes Court's own entries, rows saved automatically when a
-- client scans a barcode, and (from now) a bulk import of the Australian
-- Open Food Facts catalogue. Without a marker there's no way to tell them
-- apart, so a bad import could only be undone by hand, row by row.
--
-- Null means "was already here" — nothing is backfilled, because we can't
-- know retrospectively which of the existing 1,983 rows came from where.

alter table public.food_database
  add column if not exists source text;

comment on column public.food_database.source is
  'Where the row came from, e.g. ''off-au'' for the Australian Open Food Facts import. Null for rows that predate this column.';

-- Partial: only imported rows carry a value, and the only query that needs
-- it is "find/remove everything from import X".
create index if not exists food_database_source_idx
  on public.food_database (source)
  where source is not null;

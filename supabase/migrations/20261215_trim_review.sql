-- Trim Form Review (trim_review.html) — NEW tables only. Nothing existing is
-- altered or deleted. For review: run in the Supabase SQL editor BEFORE
-- deploying the code. Idempotent. (Fold into supabase/schema.sql once run.)
--
-- Service role only: the browser never touches these (netlify/functions/
-- trim-review.js checks the PIN and the 'trim review' / 'trim review approve'
-- admin columns), so RLS is on with no policies and anon is revoked.

-- Page photos of a trim form. The file stays in Google Drive (private); the
-- app streams it through /api/trim-image/:id.
create table if not exists trim_form_images (
  id            uuid primary key default gen_random_uuid(),
  form_id       uuid not null references operations_forms(id) on delete cascade,
  drive_file_id text not null,
  page_label    text,                 -- stamped page ID, e.g. TR-1214-35-p1
  page_order    int  not null default 1,
  created_at    timestamptz not null default now(),
  unique (form_id, drive_file_id)
);
create index if not exists idx_trim_images_form on trim_form_images (form_id, page_order);

-- One row per form once anyone touches it; no row = not_reviewed.
create table if not exists trim_form_reviews (
  form_id       uuid primary key references operations_forms(id) on delete cascade,
  review_status text not null default 'not_reviewed'
                check (review_status in ('not_reviewed', 'reviewed', 'approved')),
  reviewed_by   text,
  reviewed_at   timestamptz,
  approved_by   text,
  approved_at   timestamptz,
  note          text
);

-- Append-only log of every corrected cell. original_value is always the value
-- before the FIRST correction of that cell (re-correcting keeps it).
create table if not exists trim_form_corrections (
  id              bigint generated always as identity primary key,
  form_id         uuid not null,      -- no FK on purpose: the log outlives a deleted form
  bag_row_key     text not null,      -- the bag row's _id (or 'idx:N' for rows without one)
  field           text not null check (field in ('badge', 'grams')),
  original_value  text,
  corrected_value text,
  corrected_by    text,
  corrected_at    timestamptz not null default now()
);
create index if not exists idx_trim_corr_form on trim_form_corrections (form_id, bag_row_key, field, id);

alter table trim_form_images      enable row level security;
alter table trim_form_reviews     enable row level security;
alter table trim_form_corrections enable row level security;
revoke all on trim_form_images, trim_form_reviews, trim_form_corrections from anon, authenticated;

-- The revoke above also stripped service_role on Supabase; give it back (applied 2026-12-15).
grant select, insert, update, delete on trim_form_images, trim_form_reviews, trim_form_corrections to service_role;
grant usage, select on all sequences in schema public to service_role;

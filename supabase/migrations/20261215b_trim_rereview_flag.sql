-- Trim Review: "needs re-review" flag. The Adobe Paperwork bot can raise it (a page
-- was added to a form that was already reviewed); only a person's review clears it.
-- Adds columns to our own new table only. Idempotent.
alter table trim_form_reviews add column if not exists needs_rereview boolean not null default false;
alter table trim_form_reviews add column if not exists rereview_reason text;
alter table trim_form_reviews add column if not exists rereview_at timestamptz;

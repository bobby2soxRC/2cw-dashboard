# Trim Review (`trim_review.html`)

Lupita checks each hand / machine trim form (`station_key = 'hand_trim'`;
`smalls_trim` and bucking are never touched) against the page photo, types
corrections, and submits the review. A manager ticks **Approved**.

## Pieces
- `supabase/migrations/20261215_trim_review.sql` — new tables `trim_form_images`,
  `trim_form_reviews`, `trim_form_corrections` (service role only). **Run it in
  the Supabase SQL editor before deploying the code**, then fold it into
  `schema.sql`.
- `netlify/functions/trim-review.js` — list / get / save / approve / import,
  all after a PIN check. Tests: `node scripts/test_trim_review.js` (in-memory
  fake database, no real data).
- `netlify/functions/trim-image.js` + `netlify/lib/gdrive.js` — `/api/trim-image/:imageId`
  streams the Drive file to logged-in users with access (PIN in the `x-2cw-pin` header).
- `trim_review.html` — list screen and review screen (`?id=<form uuid>`).
- Access (Admin → user → **Trim Review**): `trim review` = review; `trim review approve`
  = manager sign-off (implies review, and can import page images).

## How a correction works
Typing in **Corrected badge / grams** and pressing **Submit review** writes the new value
into that bag row of `fields.weights` (so payroll and reports use it), marks the row
(`row.corrected = {badge|grams: original}`), recomputes the form's calc fields (totals),
and appends to `trim_form_corrections`. Re-correcting a cell keeps the first original.
A changed weight puts a confirmed Hand Trim back to "Waiting for weight validation"
in the Metrc Queue (existing rule). Approved forms are read-only until a manager un-approves.

## Setting up the Google service account (Robert, one time)
1. Google Cloud console → create/choose a project → enable the **Google Drive API**.
2. IAM → Service Accounts → create one (e.g. `trim-review`) → Keys → Add key → JSON.
3. In Drive, share the **Processing Payroll Reports** folder with the service
   account's email (`…@….iam.gserviceaccount.com`) as **Viewer**. Do not make it
   "anyone with the link".
4. Netlify → Site configuration → Environment variables: add
   `GOOGLE_SERVICE_ACCOUNT_JSON` = the whole JSON key (or its base64).
   (Locally, put a placeholder in `.env`; never commit the key.)
Until this is set the viewer shows "Google service account is not set up yet".
Responses are limited to ~6 MB by Netlify Functions; page photos are normally smaller.

## Linking page photos (CSV)
Review list → **Importar páginas CSV** (managers). Columns:
`form_id, drive_file_id, page_label, page_order` (header row optional), e.g.
`fb05b3ed-…, 1AbC…, TR-1214-35-p1, 1`. Re-importing the same form + file updates it.
The Drive file id is the part of the file's link between `/d/` and `/view`.

## Notes
- WO number isn't a field on the form; the list reads it from "WO ####" in the form notes (blank if absent).
- Pay periods are two weeks, anchored on Monday 2026-12-14.

## Needs re-review flag (for the Adobe Paperwork bot)
`trim_form_reviews.needs_rereview` (+ `rereview_reason`, `rereview_at`), migration
`20261215b_trim_rereview_flag.sql`. The bot raises it when a page arrives for a form that
was already reviewed / approved:

    insert into trim_form_reviews (form_id, needs_rereview, rereview_reason, rereview_at)
    values ('<form id>', true, 'page 3 added', now())
    on conflict (form_id) do update
      set needs_rereview = true, rereview_reason = excluded.rereview_reason, rereview_at = now();

(only those three columns; never review_status). The list shows a "Re-review" badge and keeps the
form in the default view even if approved. An approved form can't be approved again while flagged;
Lupita's next Submit review clears it (a manager un-approves first if it was approved), or
anyone with access can Dismiss it.

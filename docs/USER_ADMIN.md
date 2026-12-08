# User Admin — in-app user management

Replaces the "Users" Google Sheet as the place identity, PINs, and access
live. Everyone's access — which hub cards, which field forms, which
commission rep view, which production stations to edit or view — is now
managed from `/admin.html` instead of editing sheet columns by hand.

**This is a stopgap, not SSO.** See "SSO — short answer: yes, and multiple
domains is not the problem" in `OPERATIONS_APP.md` for the real long-term
direction. Everything below is explicitly the interim step: one shared admin
PIN instead of per-person identity, because the floor still needs to log in
with a 4-digit PIN on a shared tablet, and building real SSO wasn't in scope
yet. Anyone who has the admin PIN can grant themselves (or anyone) any
access in the system, including commissions and executive dashboards —
treat it like a master key, not a login.

## What's here

| File | What it is |
|---|---|
| `admin.html` | The panel itself — PIN gate, user list, add/edit/deactivate, import from sheet |
| `hub_config.js` | Card list, sheet-column mapping, commission mapping, `parseCSV()` — shared by `index.html` and `admin.html` so they can't drift apart |
| `netlify/functions/admin.js` | All writes go through here, using the Supabase service role key server-side |
| `supabase/schema.sql` | `app_users` table — see below |

## How it fits together

`app_users` is a Supabase table: `id`, `name`, `pin`, `active`, `title`,
`reports_to` (self-referencing FK — that person's manager, null at the top
of the chart), `columns` (jsonb), timestamps. `title`/`reports_to` back the
**Org Chart** tab in `admin.html` — set from the same per-user editor as
everything else, visualized as a nested tree there. The "Reports to"
dropdown only offers active users, and excludes the person themself and
anyone already below them on the chart; `netlify/functions/admin.js`
double-checks the same thing server-side on save (walks the proposed
manager's chain and rejects if it leads back to the person being edited),
so a reporting loop can't get saved even via a direct API call.

`admin.html` also has a **Responsibilities** tab — the delegation matrix
(every recurring responsibility, grouped by department/area, with an owner
and backup) that used to live on the Ops Gameplan Tracker. It talks to the
`responsibilities` Supabase table directly with the anon key (not through
`admin.js`), because that table already has an open anon read/write/delete
RLS policy — same posture as `tasks` — so there's nothing extra to lock
down there; the admin PIN gate is what controls who can *reach* the tab,
not the table's own permissions. One side effect worth knowing: moving it
here means only people with the admin PIN can edit responsibilities now
(previously it was gated by the same per-user hub card as the rest of the
Ops Gameplan Tracker, which could be a wider group). `my_responsibilities.html`
still reads the same table with no PIN required — anyone can see what's
assigned to them — it's only editing assignments that now requires the
admin PIN.

## My Tasks — personal task assignment

`my_tasks.html` is a two-tab personal page (no admin PIN needed, gated only
by the `my_tasks` hub card, toggled per person in `admin.html` like any
other card): a **Tasks** tab and a **Job Description & Responsibilities**
tab (the latter is the same data/UI as `my_responsibilities.html`, just
embedded as a second tab so both live in one place).

The Tasks tab is one-on-one task delegation between coworkers — separate
from the org-wide 30/60/90 gameplan on `tasks_dashboard.html` — backed by
two new Supabase tables (`personal_tasks`, `personal_task_notes`), both
with the same open anon read/write/delete RLS as `tasks`/`responsibilities`:
nothing here is more sensitive than what's already on the Gameplan
Tracker, and any logged-in person can create a task and assign it to
anyone else (matched by login name, same string-match approach as
`responsibilities.owner`). The page shows two sections: **Assigned to
you** (tasks where you're the assignee — status, priority, due date,
follow-up date, and a running notes log you can add to) and **You've
handed out** (tasks you created for someone else, so you can follow their
progress). Unlike `responsibilities.notes` (a single overwritten field),
`personal_task_notes` is an append-only log — every note is its own
timestamped row with an author, so a task keeps a visible history instead
of just the latest comment.

If you're setting this up for the first time, re-run `supabase/schema.sql`
in the Supabase SQL editor (idempotent, safe to re-run) to create the two
new tables, then turn on the `my_tasks` card for whoever should have it in
`admin.html`'s per-user editor.

`personal_tasks.completed_at` is set/cleared by a database trigger the
moment `status` flips into or out of `'done'` — not by the app — so it
stays correct no matter which page changed the status. Both `my_tasks.html`
and `task_oversight.html` also write an automatic `kind:'system'` row to
`personal_task_notes` on every status change (e.g. "Status: Not started →
In progress"), so the notes log doubles as a per-task activity trail
alongside whatever people type themselves (`kind:'note'`).

## Task Activity — admin oversight of everyone's tasks

`task_oversight.html` is the manager's-eye view of the same
`personal_tasks`/`personal_task_notes` data behind My Tasks, across every
person at once — not just your own. It's gated by its own hub card
(`task_oversight`, pinned alongside the Ops Gameplan Tracker), toggled per
person in `admin.html`'s per-user editor exactly like every other card —
there's no separate admin PIN for it, so whoever you check the box for can
open it. It shows:

- Org-wide summary tiles (open/blocked/done counts, overdue, average days
  to close).
- An **Activity by person** table — assigned/open/overdue counts and
  average completion time per person, so you can see at a glance who's
  overloaded or falling behind.
- The full task list across everyone, filterable by person/status/priority/
  overdue, with the same expand-to-see-notes, add-note, edit, and delete
  capabilities as `my_tasks.html` — an admin can act on anyone's task since
  the table has no per-row access control (same open-RLS posture as
  everywhere else in this doc).

Turn it on for whoever should have visibility (ops leads, managers) the
same way you'd turn on any other card — no extra setup beyond the schema
already required for My Tasks.

## Task CSV template, export, and re-import

Both `my_tasks.html` and `task_oversight.html` have **Download template**,
**Download … (CSV)**, and **Upload CSV** buttons — available to everyone on
`my_tasks.html` (no PIN or special access needed, same as the rest of that
page), and to whoever has the Task Activity card on `task_oversight.html`.
All three read/write the same columns: `id, title, description,
assigned_to, assigned_by, priority, status, due_date, follow_up_date,
link_url`. `assigned_to` can hold more than one name, comma-separated
(`"Robert, Ned"`) — see the multi-assignee section below. Import still
accepts a column literally named `assignee` too, so older exported files
keep working.

- **Download template** gives a one-row example CSV for creating tasks from
  scratch — `id` is blank, so every row becomes a new task on upload. Only
  `title` is required; `assigned_to` defaults to whoever uploads it on
  `my_tasks.html` (on `task_oversight.html` it's required, since there's no
  "current person" to default to there).
- **Download my tasks / Download all tasks** exports the tasks already
  visible on that page (yours + handed-out on `my_tasks.html`; everyone's on
  `task_oversight.html`) with their `id` filled in.
- **Upload CSV** re-imports either kind of file: a row whose `id` matches an
  existing task updates it in place (including logging a status-change note
  if `status` differs, same as editing it directly); a row with no
  `id`, or one that doesn't match, falls back to matching by
  title+assigned_to, and failing that is inserted as a brand-new task. This
  is what makes the round trip work — download, edit in a spreadsheet,
  re-upload, and the same tasks update instead of duplicating.

Dates accept `YYYY-MM-DD` (what the app itself exports and what `<input
type=date>` produces) or anything else JavaScript's `Date` parser accepts
(e.g. Excel's `9/25/2026`). `status` accepts the raw values
(`not_started`/`in_progress`/`blocked`/`done`) plus a few common spellings
(`Complete`, `In Progress`, `Unsure`→blocked); anything unrecognized falls
back to `not_started`, so a garbled status column never fails the whole
import.

## Who assigned it, and linking a task out to another project

`personal_tasks.assigned_by` (who created/assigned the task) is a full
field on both pages now, not something the app decides for you: the task
editor has an "Assigned by" dropdown next to "Assign to" (defaults to you,
but pick anyone), and `assigned_by` is a real column in the CSV template,
export, and import — same as `assigned_to`. Importing a row with that
column blank still falls back to whoever uploads the file, so old-style
templates/exports without the column keep working, but nothing forces it
anymore. The "Assigned to you" section on `my_tasks.html` shows "assigned
by X" whenever that's someone other than you, and `task_oversight.html`
always shows "from X" since it isn't obvious there otherwise.

## Assigning a task to multiple people

A task can have more than one owner — it's **one shared task** (one
status, one notes/progress thread everyone reads and writes to), not a
separate copy per person. If Robert and Ned are both assigned, marking it
"Done" marks it done for both; a note either of them adds shows up for
both; it counts toward both of their "Assigned to you" lists and both
their rows in Task Activity's "Activity by person" table.

- **In the editor**: "Assign to" is a checklist (check as many people as
  apply), not a single dropdown — "Assigned by" is still one person, since
  only one person actually created/handed out the task.
- **In CSV**: separate names with commas in `assigned_to` (`"Robert,
  Ned"`). Order doesn't matter for matching an existing task on re-upload.
- **Under the hood**: `personal_tasks.assignees` is a Postgres `text[]`
  (array) column — the real source of truth. The old single-value
  `assignee` column still exists for history but is no longer written to;
  nothing reads it either. If you're querying the table directly (SQL
  editor, a script), use `assignees` and array operators (`'Robert' =
  any(assignees)`), not `assignee`.

`personal_tasks.link_url` is a free-form optional URL — a Google Sheet, a
Smartsheet link, a source email, anywhere — set from the editor's "Link"
field, shown as a 🔗 tag on the row and an "Open linked project →" link in
the expanded detail, and included as a `link_url` column in the CSV
template/export/import on both pages. It's never fetched or validated
server-side, just stored and linked.

The notes log (`personal_task_notes`) already serves as both a progress
log and a comment thread — anyone who can see a task (which, given the
open RLS posture described above, is anyone with the My Tasks or Task
Activity card) can add an update, and it's labeled "Progress updates &
comments" in the UI to make that explicit. Automatic status-change entries
(`kind:'system'`) and manual ones (`kind:'note'`) share the same list, so a
task's full history — status changes and comments together — reads as one
timeline.

The important design choice for the rest of the row is that `columns` stores
the **exact same flat shape** `parseCSV()` already produced from the sheet —
lowercase column names, `'TRUE'`/`'FALSE'` strings, comma-list strings for
`production edit stations` / `production view stations`. That means
`index.html`'s `loadDirectory()` is the *only* place that changed:

```
loadDirectory()
  -> try app_users (active=true) via the anon key, mapped to the same shape
  -> falls back to the sheet CSV if Supabase isn't configured, or has no
     active users yet
```

`buildHub()` and every downstream access check are untouched — they still
just read `user['some column name']`, with no idea whether it came from a
sheet row or a database row.

## Setting it up

1. **Run the schema.** In the Supabase SQL editor, run `supabase/schema.sql`
   (idempotent — safe even if you already ran it for the operations app).
   This adds `app_users` alongside the existing `operations_forms` table.
2. **Add four Netlify env vars** (Site configuration → Environment
   variables) — none of these are shipped to the browser:
   - `ADMIN_PIN` — the PIN that unlocks `/admin.html`. Pick something that
     isn't also a staff PIN.
   - `ADMIN_SIGNING_SECRET` — any long random string (e.g. `openssl rand
     -hex 32`). Used to sign the session token issued on admin login; it
     never leaves the server.
   - `SUPABASE_URL` — same Project URL as `config/supabase_config.js`.
   - `SUPABASE_SERVICE_ROLE_KEY` — Project Settings → API → `service_role`
     key. **Never** put this in a browser-served file — it bypasses Row
     Level Security entirely, which is exactly why writes to `app_users` are
     routed through `netlify/functions/admin.js` instead of the client
     talking to Supabase directly.
3. **Deploy**, open `/admin.html`, enter the admin PIN.
4. **Import from Sheet.** The panel has an "Import from Sheet" button that
   fetches the live directory CSV (same URL `index.html` already used) and
   bulk-upserts every row into `app_users`, matched by name — existing rows
   get updated, new names get created. This is meant to be run once during
   migration so you don't have to retype the whole staff list by hand; it's
   safe to run again later (e.g. after adding someone new to the sheet as a
   stopgap before you remember to add them properly).
5. Once you trust the imported data, treat the sheet as retired — new users
   and access changes go through the panel from here on. The sheet fallback
   stays in the code as a safety net (if Supabase is ever unreachable, or
   the project gets torn down, login degrades back to the sheet instead of
   locking everyone out) — it isn't something you need to keep maintaining.

## Contact info: last name, email, phone

Each user has an optional `last_name`, `email`, and `phone`, set from the
per-user editor in `admin.html` and shown on the Users list. `name` stays
the first name — it's what the hub shows and what tasks/responsibilities
are matched on, so don't fold the last name into it. Emails are stored
lowercased and must be unique among active users; phone is stored as typed.
Emailed reports can read recipients straight from `app_users.email`.

### PIN reset by email — built, not turned on

`reset_pin.html` and `netlify/functions/pin-reset.js` are in place but
nothing links to them yet. The sending address is sorted now (it sends as
2cw.reports@gmail.com, see `docs/EMAIL_REPORTS.md`); what's left is
making sure users have emails, then adding the link.
To turn it on, add this under the login button in `index.html`:
`<a class="forgot-link" href="/reset_pin.html">Forgot your PIN?</a>` (the
`.forgot-link` style is already there), and do the setup below.

The person enters their email; if it matches an active user,
`pin-reset.js` emails them a link (from 2cw.reports@gmail.com) that
expires in 30 minutes. The link opens the same page, where they choose a new
4-digit PIN. The link is signed over the user's *current* PIN, so it stops
working once used, or if an admin changes the PIN first. The form always
answers "if that email is on an account…", so it can't be used to check who
has one, and it sends at most one email a minute per person.

**Setup:**
1. Set up the shared sender: `GMAIL_USER` / `GMAIL_APP_PASSWORD` in Netlify
   (steps in `docs/EMAIL_REPORTS.md`).
2. The function also needs `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and
   `ADMIN_SIGNING_SECRET`, which are already set for `admin.js`.
3. Make sure each person has an email in `admin.html`.

**Known limit:** `app_users` is still anon-readable (see below), so PINs, emails
and phone numbers can be read by anyone who opens the site's developer
tools. Moving the PIN check server-side would close that; it hasn't been
done yet.

## Staying logged in across tabs (since 2026-11-05)

The login is kept per tab (sessionStorage `2cw_pin` and the access keys
`buildHub` writes), so a page opened in a new tab used to ask for the PIN and
then land on the hub. Now:

- `session_share.js`, the first script in `<head>` of every page that checks
  `2cw_pin`, copies a logged-in tab's `2cw_*` keys to localStorage
  (`2cw_session`) and copies them into a new tab before the page's own check.
  The copy only counts if a logged-in tab was in use in the last 15 minutes
  (`FRESH`; refreshed every minute while a tab is visible and when one is
  hidden or closed), so closing every tab still logs you out.
- **Sign Out** (`doLogout` → `TwoCWSession.logout()`) drops the copy and sends
  every other open tab to the PIN screen.
- When a page bounces to `index.html` for a PIN, the hub remembers it
  (`rememberReturn`, from the referrer; `2cw_return`) and goes back there
  after the PIN or Google sign-in (`goBackIfBounced`).

A new page that checks `2cw_pin` needs `<script src="/session_share.js"></script>`
at the top of its `<head>`.

## Google sign-in (moving off PINs)

The plan, over a few weeks: Google sign-in runs alongside the PIN, each
person's Google account gets linked to their `app_users` row, then the PIN
login is switched off.

1. **Google button next to the PIN** — done (this section).
2. **Self-serve linking** — not built yet. Until then, link people by hand
   (SQL below).
3. **Server functions accept the Google login instead of the PIN** — not
   built yet. Pages and functions still run on `2cw_pin` in
   `sessionStorage`.
4. **Cutover** — hide the PIN box, drop the `pin` column, close anon read on
   `app_users`. That also makes the parked PIN-reset-by-email work moot.

**How it works today.** "Sign in with Google" on `index.html` goes through
Supabase Auth and comes back to `index.html?code=…`.
`netlify/functions/google-login.js` checks the token with Supabase, finds
the active `app_users` row whose `auth_user_id` is that Google account, and
returns its PIN. From there it's an ordinary PIN login, so no other page has
to change yet. A Google account with no linked row gets "isn't linked yet —
sign in with your PIN". The Supabase session is stored under its own key and
signed out right after the exchange. Under the default key, every other
page's Supabase client would query as `authenticated`, and the tables are
only granted to `anon`.

**Setup (one time):**
1. **Supabase SQL editor:** run `supabase/schema.sql`. This adds
   `app_users.auth_user_id`.
2. **Google Cloud Console** (console.cloud.google.com, signed in with a
   company account):
   - Create a project, e.g. "2CW Dashboard".
   - *Google Auth Platform → Branding / OAuth consent screen:* app name
     "2CW Dashboard", support email, and your site's domain under
     authorized domains. Audience: **Internal** if everyone is on one
     Google Workspace (only that domain can sign in); otherwise
     **External**, then **Publish app**. Left in *Testing*, only listed
     test users can sign in, and logins expire after 7 days. With just
     email/profile scopes, publishing needs no Google review.
   - *Clients → Create client → Web application:*
     - Authorized JavaScript origins: the site URL, e.g.
       `https://<your-site>.netlify.app` (and the custom domain if there
       is one).
     - Authorized redirect URI:
       `https://ugtxmyciyuelxxzqmrdx.supabase.co/auth/v1/callback`
     - Copy the Client ID and Client secret.
3. **Supabase dashboard:**
   - *Authentication → Sign In / Providers → Google:* enable it, then paste
     the Client ID and secret.
   - *Authentication → URL Configuration:* set Site URL to the live site,
     and add `https://<your-site>/index.html` under Redirect URLs (add
     `http://localhost:8888/index.html` too if you test locally with
     `netlify dev`). If the redirect URL isn't listed, Supabase sends people
     to the Site URL instead of `index.html` and the sign-in never finishes.
4. **Netlify:** nothing new. `google-login.js` uses `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY`, which `admin.js` already has.

**Linking someone by hand (until step 2 exists).** They click "Sign in with
Google" once. It will say "not linked yet", but that first sign-in creates
their Supabase Auth user. Then, in the SQL editor:

```sql
update app_users
   set auth_user_id = (select id from auth.users where email = 'their.google@email.com')
 where name = 'Their Name' and active;
```

Check who's linked with
`select name, auth_user_id is not null as linked from app_users where active order by name;`.

**Notes:**
- The button always shows Google's account chooser
  (`prompt=select_account`), so on a shared device the next person doesn't
  land in the previous person's account. They should still sign out of
  Google on shared devices.
- Anyone with a Google account can complete the Google step (it creates a
  row in Supabase's `auth.users`), but without a linked `app_users` row they
  get nothing. The link is what grants access.
- Tested offline by `node scripts/test_google_login.js`.

## Esensia partner dashboard

`esensia.html` (Partners card, column `esensia`) is Ben's view of the
Esensia strains: BBJ, EBD, Grapes & Cream, LJ, LS, Magic Wand (also a
strain named MW), PDST, SAN #10 (Canix `San #10` and `SAN#10`), SWD, OC,
STJ, MAR, and RSP. It follows the Mendo card — a hub checkbox, a partner
page — and the inventory itself is loaded from
`netlify/functions/esensia-inventory.js`, which checks the PIN against
`app_users` and only returns those strains. Tests:
`node scripts/test_esensia.js`.

**Create Ben's login** (Admin → Users → add):

1. Name him so the order sheet shows the right "prepared by" (the hub
   stores `2cw_user_name`). Put his Google address in Email.
2. Set a PIN (4+ digits), the same way as every other user.
3. Tick **only** Esensia Dashboard. Leave sales, inventory, labor,
   commissions, and the other partner cards off. A person with any other
   card is not limited to this page.
4. Save. He can sign in with the PIN immediately.

**Google sign-in** already works for any linked user (the button on
`index.html` and `google-login.js`). There is no self-serve link yet, and
server functions still take the PIN, which is what this one checks. To
turn Google on for him: he clicks Sign in with Google once (it will say
the account isn't linked, and that creates his Supabase Auth user), then
in the SQL editor:

```sql
update app_users
   set auth_user_id = (select id from auth.users where email = 'his.google@email.com')
 where name = 'Ben' and active;
```

The next Google sign-in lands him in the hub, and with only this card the
hub opens the Esensia dashboard. His Google address has to be the one he
actually signs in with. Nothing else is required in Netlify.

**What the page does.** Inventory is current Canix packages for those
strains (tag, item, stage, status, pounds), plus the harvest farm and
plant count when the source harvest name matches one Canix harvest.
Finished flower on the package is labeled ACTUAL. An additional finished
flower figure is shown only when submitted take-down, bucking, and trim
forms can be read, and it is labeled ESTIMATED (same yield model as Raw
Inventory's Est. A flower — not the unshrunk rates in the Nov 20, 2026
yield report). The Order tab builds a table, a CSV, a PNG, and a
`mailto:` draft. It does not send mail and it does not write to Metrc,
Canix, or Supabase.

**What is actually enforced.** The function refuses a missing PIN, an
unknown PIN, and a user without `esensia`, and the JSON it returns has no
other strains and no costs. An Esensia-only login is also sent back to
`esensia.html` from other app pages (`session_share.js`). That redirect
is the browser only. These stay public, the same as before this page
existed: `data/customers.json`, `data/invoices.json`, `data/canix_*.json`,
and the Mendo / sales pages that fetch them. `app_users` is still
anon-readable, so PINs are too. The Esensia page does not request those
files. Do not point it at them.

## Labor rates

The **Labor Rates** tab sets each person's loaded hourly cost for the Labor
Log's cost reports (`labor_log.html`; see "Labor Log" in
`docs/OPERATIONS_APP.md`). People come from the Connecteam roster
(`data/connecteam_roster.json`, written by the hourly sync). Anyone who
already has a rate stays listed after leaving the roster, marked "not in
roster". The **Default** row covers everyone without their own rate,
including people typed into the Labor Log by name.

- **+ Add person** is for people paid by the hour who aren't in Connecteam
  (e.g. trimmers on badge numbers only): name, badge # and optional phone.
  Nothing goes to Connecteam. They get an ID of X1, X2, … that stands in
  for the Connecteam id everywhere (rates, badges, Labor Log entries), so
  their rate, badge and Workforce Log hours work like anyone else's. Their
  row has **edit** (name, phone; a rename updates their badges and rates
  too) and **mark inactive** (drops them from the Labor Log's people list,
  keeps their rates). They're never deleted. Stored in `labor_people`
  (`supabase/schema.sql`, service role only since it holds phones), through
  `admin.js` (`labor_people_add` / `_update`; `labor_rates_list` returns
  them). The Labor Log gets active ones' id + name, never the phone, from
  `badge-names.js`. They have no Connecteam clock, so Crew Check-In,
  Auto-assign and the staff-hours report don't see them; log their hours in
  the Labor Log or the station forms by badge.

- A rate takes effect from its date, or from the start if the date is left
  blank. Entering a raise with a date keeps earlier work at the old rate.
  Saving the same person and date again replaces that rate, and × removes
  one.
- Storage is the `labor_rates` table (`supabase/schema.sql`). It has no anon
  policy, so all reads and writes go through `admin.js`
  (`labor_rates_list` / `_set` / `_delete`), and the Labor Log reads
  through `netlify/functions/labor-rates.js`.
- Who sees costs is the user editor's **Labor Log — see costs** checkbox
  (`labor log costs`, under Special access). It implies the Labor Log card.
  `labor-rates.js` checks it from the PIN before returning any rates.
  Anyone with it can work out each person's rate from the costs shown, so
  give it only to people who could see pay anyway.
- **Inventory Adjustments** (`inventory adjust`, under Special access;
  implies Raw Inventory, sets `2cw_inv_adjust` at login and shows the
  Inventory Adjustments card) lets someone change Raw Inventory's numbers
  to match Metrc / a physical count, with reasons, and undo lines in its
  log. See "Inventory Adjustments" in `docs/OPERATIONS_APP.md`.
- **DCC Regulations** (`dcc regs`, under Special access; sets
  `2cw_dcc_regs` at login and shows the DCC Regulations card under
  Operations) opens the regulations reference. `dcc-ask.js` re-checks it
  from the PIN before writing an answer. See "DCC Regulations" in
  `docs/OPERATIONS_APP.md`.
- **Pre-Roll Dashboard — see labor cost per pre-roll** (`preroll costs`,
  under Special access; implies the Pre-Roll Dashboard card, sets
  `2cw_preroll_costs` at login) adds labor $ to the dashboard's Submitted
  Runs. `netlify/functions/preroll-costs.js` checks it from the PIN and
  returns only each run's totals, never a rate, but a one-person run's
  cost ÷ hours is that rate, so the same caution applies.
- **Badge #** is the Employee ID people type on the station forms (the
  Workforce Log's `crew[].employeeNo`, the weighing worksheets' Employee
  #), e.g. "6" or "76". Type it beside the person and it saves when the box
  changes. Several badges go comma-separated. "06" and "6" are the same
  badge, and a badge belongs to one person at a time: giving it to a second
  person is refused until it's cleared from the first. Search finds a person
  by badge too. With a badge set, that person's Workforce Log hours on the
  Pre-Roll Dashboard get their own rate (`preroll-costs.js` maps badge →
  Connecteam id before `rateFor`), and the station forms' daily summaries
  show their name. Unmapped badges stay at the default rate.
- Badges are stored in `employee_badges` (`supabase/schema.sql`; badge →
  Connecteam id + name), service role only, through `admin.js`
  (`labor_badges_set`, and `labor_rates_list` returns them). The forms
  get badge → name, nothing else, from `netlify/functions/badge-names.js`.
  Connecteam isn't the source because the sync has no badge field to read.
  If badges are kept on Connecteam profiles later, `scripts/connecteam_sync.py`
  could fill this table instead.
- The first 30 badges came from the 10/13–14/26 Bucking / Deshoje hour
  sheets: `supabase/seed_employee_badges.sql`, run after the schema block.
  It never overwrites a badge already set. Its header lists the badges it
  leaves out and the name matches worth a second look.

## Drivers and Trucks

Admin → **Drivers and Trucks**: the Harvest form's Driver and License Plate
dropdowns.

- **Drivers**: name, ID number, who added them and when. **+ Add driver**
  takes first name, last name, ID number and a photo of the ID (all
  required, same as the form). **View ID** shows the photo; **edit** fixes
  the name or ID number; **mark inactive** takes them off the dropdown (old
  Harvest records keep the name). A driver without a photo shows **no
  photo · upload ID photo**; **replace** swaps in a new one (a renewed
  license) — `driver_photo_set`. Drivers can also be added on the Harvest
  form itself (**+ Add a new driver**), through `netlify/functions/drivers.js`,
  which checks the hub PIN.
- **Trucks**: license plate, Truck # and a description. **+ Add truck**,
  **edit**, **mark inactive**. Only added here. On the form the plate shows
  as "PLATE — #truck · description", and picking it fills the form's
  Truck # when blank. Plates typed on past Harvest forms still show on the
  form's list after these.
- Stored in the `drivers` and `trucks` tables (`supabase/schema.sql`),
  service role only, through `admin.js` (`drivers_list`, `driver_add`,
  `driver_update`, `driver_photo`, `driver_photo_set`, `truck_add`,
  `truck_update`). The ID photo
  is a JPEG data URL in the row (`id_photo`), not in the uploads folder the
  other form photos go to, because that folder is public; the list leaves
  photos out and fetches one when asked. ID numbers and plates are unique
  (case-insensitive).
- The first 3 drivers (2026-10-19) were typed in from photos of their
  licenses, without the photos (they can't go in through SQL): Jorge Saul
  Lopez Cruz, Bryan Robert Ogneff, Silverio Mata Chavolla — upload their
  ID photos from the tab.
- The first 6 trucks (2026-10-19) came from photos of the plates: trailers
  4TP2177 (unit 414856) and 4TR3721 (FLXZ 432936), Idealease trucks
  81758Y3, 81371Y3 and 78051C4, and 50683A4.

## Data Syncs (run the Canix sync now)

Admin → **Data Syncs** → **Run Canix Sync now** starts the Canix sync
(`.github/workflows/canix_sync.yml`, normally every 3 hours) right away, and
the tab lists its last 5 runs — scheduled or started by hand, Running /
Success / Failed, how long it took, and a link to the run on GitHub. While a
run is going the list refreshes itself every 15 seconds. A run takes a few
minutes; dashboards show the new data once it says Success.

`netlify/functions/canix-sync.js` checks the admin token, then calls
GitHub's workflow_dispatch API — the sync itself still runs on GitHub with
GitHub's secrets. Setup, once:

1. GitHub → Settings → Developer settings → Fine-grained personal access
   tokens → **Generate new token**: only the `2cw-dashboard` repository,
   permission **Actions: Read and write**. Pick a long expiry and note it —
   when it expires the button says GitHub 401.
2. Netlify → Site configuration → Environment variables: add
   `GITHUB_TOKEN` with that token (and `GITHUB_REPO` only if the repo ever
   moves; it defaults to `bobby2soxRC/2cw-dashboard`). Redeploy.

Until `GITHUB_TOKEN` is set the tab says so instead of listing runs.

## On-Stem Flower (bucking queue and releasing held Take Downs)

Setting the bucking queue's order and releasing a held Take Down to
bucking are a manager's job. The user editor's **On-Stem Flower** card
checkbox (column `buck release`) shows that card on the hub and the ▲ ▼ /
Top and Release buttons on `buck_hold.html` (`2cw_buck_release` in the
session). People with Bucking edit access but not this checkbox can open
the page from the Bucking page, read-only. Like
the other station access, this is checked in the browser only — the
release itself is a direct Supabase update with the anon key.

## Metrc Queue: Confirm weights

The admin user editor's **Metrc Queue** section has a third checkbox,
**Confirm weights** (`metrc confirm weights`, implies View): the manager
sign-off on a Hand Trim's output weights, and (since 2026-10-28) the
second-person **Verify counts** on Pre-Roll and Ground Flower Pouch runs —
the admin label is "Confirm weights / verify counts". Until someone with it taps
**Confirm weights** (or **Verify counts**) on the form in the Metrc Queue, its new tags can't be
entered and it can't be marked Done. `netlify/functions/metrc-queue.js`
re-checks the column from the PIN. Details: "Weight sign-off" in
`docs/OPERATIONS_APP.md`.

## Material Flow (View / Change requests / Manage)

The admin user editor's **Material Flow** section has three checkboxes, each
implying the ones before it:

- **View** (`material_flow` column) — the hub card and the page
  (`material_flow.html`): the chart and the process descriptions.
- **Change requests** (`material flow requests`) — right-click a box (press
  and hold on a phone) or use ✎ Request a change on a description to send a
  change request, and see the Change requests log: who asked, when, the
  change, comments. They can comment on any request.
- **Manage** (`material flow manage`) — the approver. New requests wait
  for approval; Manage approves them (note optional) or declines them (with
  why), then moves approved ones to In progress and Implemented, writing how
  it was implemented, which shows on the request's card. Nothing is worked
  on until it's approved, so give Manage only to whoever approves changes.

Hub login turns them into `2cw_flow_access` (`view` | `request` | `manage`).
That only shows or hides the controls: the requests are read and written
only through `netlify/functions/flow-requests.js`, which looks the person up
from their PIN and re-checks the columns. The `flow_change_requests` table
has no anon access, so people with only View can't read the log. Needs the
table from `supabase/schema.sql` run first.

## Reports (section + a yes/no per report)

The admin user editor's **Reports** section: **Reports section** (column
`ops reports`) turns on the Reports card, then a checkbox per report
(columns `report uid flow`, `report lot yield`, … — `col` on each
`OPS_REPORTS` entry in `hub_config.js`), with **All reports** to tick them
all. With the section off, the report boxes are greyed out and kept but
count for nothing. The card shows with the section and at least one report;
hub login turns them into `2cw_reports` (the report keys), and
`reports.html` lists only those.

That only shows or hides reports — most read the same anon-readable
`operations_forms` as the rest of the app. **Labor Cost per Pound** uses pay
rates: `netlify/functions/labor-rates.js` hands them over for `labor log
costs`, or for the Reports section with `report labor cost`, checked from
the PIN. Trimmer Pay uses each Hand Trim page's own $/lb, which is on the
form. To add a report, add it to `OPS_REPORTS` and a builder in
`ops_reports.js` (see "Reports" in `docs/OPERATIONS_APP.md`).

## Why `app_users` isn't as open as `operations_forms`

`operations_forms`' RLS intentionally allows anonymous read/write — see the
comment in `supabase/schema.sql` — because there's no real identity to
restrict by yet, and a closed policy there would be false security, not
real security. `app_users` is treated differently: it gates access to
commissions and executive data, so:

- **Anon SELECT is allowed** — the same "not secret, just not advertised"
  posture as the sheet it replaces (index.html needs to read it to log
  people in).
- **Anon INSERT/UPDATE/DELETE are blocked.** Every write goes through
  `netlify/functions/admin.js`, which requires a signed token issued only
  after the correct `ADMIN_PIN` was supplied, and does its actual writes
  with the service role key — never the anon key.

## Token mechanics (for the curious / for extending this later)

`POST /.netlify/functions/admin` with `{action:'login', pin}` checks the PIN
against `ADMIN_PIN` and, if it matches, returns a token: `<expiry
timestamp>.<HMAC-SHA256 of the expiry, signed with ADMIN_SIGNING_SECRET>`.
Every other action (`list`, `upsert`, `deactivate`, `reactivate`, `import`)
requires that token in the body; the function recomputes the HMAC and
checks the expiry (6 hours) before doing anything. There's no session
store — the token is self-contained, same idea as a JWT, just without
pulling in a JWT library for one field. `admin.html` keeps it in
`sessionStorage`, same lifetime as the staff PIN session already uses.

This is intentionally simple and has real limits: there's one shared admin
PIN (not per-admin identity or an audit trail of *which* admin made a
change), and a leaked `ADMIN_SIGNING_SECRET` lets anyone mint tokens without
knowing the PIN. Both are acceptable for a small ops team today and both
are the kind of thing real SSO (see `OPERATIONS_APP.md`) would clean up —
rotate `ADMIN_SIGNING_SECRET` in Netlify if you ever suspect it leaked.

## Task translation (English ↔ Spanish)

Both `my_tasks.html` and `task_oversight.html` can machine-translate task
content — titles, descriptions, and every note/progress update — between
English and Spanish, via [DeepL](https://www.deepl.com/pro-api). This is
separate from `ops_common.js`'s `{en, es}` static-label translation used on
the station forms; that covers the app's own fixed UI text, while this
translates whatever people actually typed into a task.

**Setup (one time):**
1. Sign up for the free **DeepL API Free** plan at
   [deepl.com/pro-api](https://www.deepl.com/pro-api) (500,000
   characters/month free). Copy the **Authentication Key** from your DeepL
   account page — it ends in `:fx`.
2. In Netlify (Site configuration → Environment variables), add
   `DEEPL_API_KEY` set to that key. Nothing else to configure — the
   function auto-detects a free-plan key (`:fx` suffix) vs. a paid Pro key
   and hits the matching DeepL host.
3. Redeploy. Until `DEEPL_API_KEY` is set, the Translate buttons show
   "Translation is not set up yet" instead of failing silently.

**How it's wired:** `netlify/functions/translate.js` proxies translation
requests to DeepL so the key never reaches the browser — same reasoning as
every other server-side secret in this doc. It takes `{texts: [...],
target: 'en'|'es'}` and returns translations in the same order, skipping
(and not billing for) any blank strings.

**Where it shows up:**
- Each task's expanded detail has **Translate to Spanish** / **Translate
  to English** buttons. Translating shows the title, description, and
  every note inline below the originals — it never overwrites what
  someone actually typed, and toggling the same button again hides the
  translation. Translations aren't cached beyond the current page load.
- The CSV export toolbar has a language dropdown (**Original language** /
  **Translate to English** / **Translate to Spanish**) that, when set,
  translates the `title`/`description` columns of the exported file before
  download. Uploaded CSVs are never auto-translated on import — translate
  before you edit and re-upload if you want the working copy in a
  different language.

DeepL's free tier is plenty for a small team's task volume; if you ever
outgrow it, upgrading to a paid DeepL plan and swapping in the new key is
the only change needed — the function already auto-detects which DeepL
host to use from the key format.

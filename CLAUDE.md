# 2CW Dashboard — notes for Claude

Static site on Netlify (`netlify/functions/` for server code), Supabase for
live data. Docs live in `docs/` — `OPERATIONS_APP.md` (station forms,
`operations_stations.js`), `USER_ADMIN.md` (users, admin panel) and
`EMAIL_REPORTS.md` (outgoing email, scheduled reports).

- All email goes out as 2cw.reports@gmail.com via `netlify/lib/mailer.js`
  (Gmail SMTP + app password). Shared function code lives in `netlify/lib/`;
  `package.json` holds function deps (nodemailer).

- `sw.js` serves the app shell cache-first: bump `CACHE_VERSION` whenever a
  shell file changes (HTML pages, `operations_stations.js`, `ops_*.js`, …)
  or devices keep running the old version.
- Everything is Pacific time. "Today" is
  `new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' })`,
  never `toISOString().slice(0, 10)` (that's the UTC date — tomorrow after
  4–5 pm). Day arithmetic on `YYYY-MM-DD` uses `T12:00:00Z` + `setUTCDate`.
  Workflows set `TZ: America/Los_Angeles`; SQL date defaults use
  `(now() at time zone 'America/Los_Angeles')::date`. Cron (GitHub, Netlify)
  can only be UTC.
- Schema changes go in `supabase/schema.sql` (idempotent) and must be run in
  the Supabase SQL editor **before** pushing code that reads/writes the new
  columns.
- **Material Flow change requests need Robert's approval.** Only work on
  `flow_change_requests` rows with status `approved` (or `in_progress`).
  Never approve or decline one yourself, and don't build anything for a
  `pending` request — at most point it out. When one is done, set it
  `implemented` with how.

## In progress

### Google sign-in (started 2026-10-10)

Moving everyone from PINs to Google over a few weeks. Step 1 is built: a
"Sign in with Google" button on `index.html` and
`netlify/functions/google-login.js`, which turns a linked Google login into
the user's PIN session (`app_users.auth_user_id`). Still to do: self-serve
linking, server functions accepting the Google login instead of `2cw_pin`,
then cutover. Plan and setup: "Google sign-in" in `docs/USER_ADMIN.md`.

### Esensia partner dashboard (started 2026-11-20)

`esensia.html` (Partners card, column `esensia`): Ben's strains only
(BBJ, EBD, Grapes & Cream, LJ, LS, Magic Wand / MW, PDST, SAN #10 /
San #10 / SAN#10, SWD, OC, STJ, MAR, RSP). Inventory comes from
`netlify/functions/esensia-inventory.js`, which checks the PIN and
returns only those strains — not from the public Canix JSON. The Order
tab makes a table and a PNG; it does not send email or write Metrc.
Google sign-in works once his `auth_user_id` is linked (no self-serve
link yet). How to add him, and what is and isn't enforced:
"Esensia partner dashboard" in `docs/USER_ADMIN.md`.

### Emailed reports (started 2026-10-15)

Operations & Staff Hours report: daily, weekly (Mondays) and on demand
(✉ button on `staff_hours.html`), built in `netlify/lib/ops_report.js`.
Code is done; it sends nothing until the Gmail app password and the
`OPS_REPORT_*_TO` recipient env vars are set in Netlify. Setup and how to
add more reports: `docs/EMAIL_REPORTS.md`.
Since 2026-10-29 (from a review with the owners): hourly vs trimmer piece
pay split out at the top, $/lb per process (Connecteam activity → station,
`PROCESS_RULES`; farm-site hours = Harvest), a Trimming & bucking box, and
overtime with week-to-date hours and who's heading past 40.

### Metrc Queue (started 2026-10-16)

`metrc.html` (hub card under Operations): submitted Wet Intake, Take Down,
Bucking, Hand Trim and Pre-Roll forms with a Metrc status per form, saved
through `netlify/functions/metrc-queue.js`. Needs the `metrc_queue` table
from `supabase/schema.sql` run first. Details: "Metrc Queue" in
`docs/OPERATIONS_APP.md`.

### Wet Intake details from Canix (started 2026-10-17)

The Wet Intake form no longer asks for farm license, CID, manifest # or
driver: scan the UID and weigh. `scripts/canix_sync.py`
(`fill_intakes_from_canix`) fills them in on submitted intakes through the
Supabase function `fill_intake_from_canix`; until then the intake shows
"Waiting for Metrc sync". When Canix's strain for the package isn't the
intake's (allowing Strain Library aliases), Harvest Intakes and the Today
board show "Check strain". Details: "Wet Intake: Metrc details come from the
Canix sync" in `docs/OPERATIONS_APP.md`.

### Crew Check-In (started 2026-10-18)

`crew_checkin.html` (Workforce card, for anyone with Master Schedule or Labor
Log): leads check in their Master Schedule crews once a shift (Here / Not
here / add) and **Move** people to another project at a time, or home. It
saves on the project's day (`overrides[date].here` / `.times`), and
`personSpans` in `operations_stations.js` turns that into each person's
hours, used by Master Schedule (conflicts, timeline, CSV) and the Labor Log's
Auto-assign, which splits clocked time at the move. Checked-in people's
clocked time is also logged automatically every hour
(`scripts/labor_autoassign.js`, last step of the Connecteam Hourly Sync;
shared logic in `labor_auto.js`). No SQL. Details: "Crew Check-In" in
`docs/OPERATIONS_APP.md`.

### Master Schedule: import day plan (started 2026-10-19)

The crew lead plans the day in `templates/Plan_Proyectos_Template.xlsx`
(one block per project, a responsibility beside each name); **⇪ Import day
plan** on Master Schedule's Projects tab reads it (`day_plan.js`), matches
names to the Connecteam roster, previews, and creates that day's projects.
Rebuild the template with `scripts/make_day_plan_template.py`; tests:
`node scripts/test_day_plan.js`. Details: "Import day plan" in
`docs/OPERATIONS_APP.md`.

### Raw Materials Inventory (started 2026-10-19)

`raw_inventory.html` (Operations card, admin column `raw inventory`): on-hand
material by stage from the station forms — All / Drying / On-Stem / Bucked /
Flower / Smalls / Trim / Fresh Frozen — with search and CSV export. Finished
stock that leaves without a form is marked Used up (shared
`operations_forms` row `raw_inventory_marks`). No SQL. Details: "Raw
Materials Inventory" in `docs/OPERATIONS_APP.md`. Since 2026-10-22 it also
has a **History** view (`?view=history`, `buildHistory`): every record each
stage ever had, linked stage to stage down to the transfer customer; and
downstream forms match an output's lot UID as well as its new tag.
Since 2026-10-29: a **2CW / Client / All** switch (CID AGP = 2CW, other CIDs and non-Canix
farm licenses = client; `isClientRow` in `raw_stock.js`), and
**→ 2CW** on a client row takes ownership when a farm can't pay (shared
`operations_forms` row `raw_inventory_ownership`; covers everything traced
from that UID). No SQL.
Since 2026-10-29 there's no All card (Drying is the default tab); the Drying,
On-Stem and Bucked cards show their **Est. A flower** (drying now estimated
too, from Take Down dry-down yields in `flower_yield.js`) and Flower shows
**If all processed** (flower on hand + those three).
Since 2026-11-03 every on-hand row has a **Location**: the form's (drying
room, Take Down storage, freezer) until **✎** sets where it is now — the only
way Bucked / Flower / Smalls / Trim get one. Saved by row key in the shared
`operations_forms` row `raw_inventory_locations` (`applyLocations` in
`raw_stock.js`). No SQL.

### Hourly people not in Connecteam (started 2026-10-19)

Admin → Labor Rates → **+ Add person**: name, badge #, phone, for hourly
workers (e.g. trimmers) who aren't in Connecteam. They get ID X1, X2, … in
place of a Connecteam id, so rates, badges and the Labor Log work for them.
Needs the `labor_people` table from `supabase/schema.sql` run first.
Details: "Labor rates" in `docs/USER_ADMIN.md`.

### Harvest form: license tables, plate & driver dropdowns (started 2026-10-19)

Harvest (`operations_stations.js`) lost farm site / license / round /
harvest style / destination; it has a Fresh Frozen checkbox, a License Plate
dropdown (the `trucks` table + plates used on past Harvest forms + Other —
Canix transfers carry no plates) and a Driver dropdown from the `drivers`
table (`netlify/functions/drivers.js`; add a driver with name, ID # and ID
photo). The worksheet is license → strain box (scan a plant tag; strain from
Canix plant batches; location, Transfer UID) → bins (weight, plant count) —
`buildLotSheet` in `ops_form.html`. After submit it offers a picture + CSV
of the load to send on WhatsApp (`openShare`). Admin → Drivers and Trucks
adds and edits both and shows the ID photos. The `drivers` and `trucks`
tables are already created in Supabase. Details: "Harvest" in
`docs/OPERATIONS_APP.md`, "Drivers and Trucks" in `docs/USER_ADMIN.md`.

### Hand Trim output tags from the Metrc Queue (started 2026-10-19)

Hand Trim's outputs (finished flower, smalls, Normal / A+ trim) each get a new
Metrc tag, which only exists once the package is made in Metrc — so they're
entered in the Metrc Queue's opened form ("New Metrc tags"), not on the floor
form, and saved onto the record by `netlify/functions/metrc-queue.js`. Waste
stays on the source tag. The list is `metrcTags` on the station in
`operations_stations.js`. No SQL. Details: "New Metrc tags" in
`docs/OPERATIONS_APP.md`.

### Run Canix Sync from Admin (started 2026-10-19)

Admin → **Data Syncs**: **Run Canix Sync now** starts the
`canix_sync.yml` GitHub workflow and lists its last runs, through
`netlify/functions/canix-sync.js`. Needs a `GITHUB_TOKEN` (fine-grained,
Actions read/write on this repo) in Netlify. Details: "Data Syncs" in
`docs/USER_ADMIN.md`.

### Incoming transfers deadline (started 2026-10-20)

Metrc Queue (`metrc.html`) has an **Incoming transfers to accept** section:
transfers to our licenses not yet accepted, from the Canix sync, with the
24-hour accept deadline (4 CCR § 15049(b), counted from departure) — Urgent
at ≤ 8 h left, Overdue past it. Logic in `metrc_transfers.js`; tests:
`node scripts/test_metrc_transfers.js`. Outside farms' transfers aren't in
Canix until accepted, so those come from Wet Intakes whose package isn't in
our Canix inventory yet (clock from the intake). No SQL. Details: "Incoming transfers to accept" in
`docs/OPERATIONS_APP.md`.

### Bucked tags only when held; mixed trim; outgoing transfers (started 2026-10-20)

From a process talk with Kevin and Alonzo. Bucking makes no new Metrc tag
unless the lot is ticked **Holding as bucked flower** (`holdBucked`; the
Metrc Queue then asks for `newBuckedUid`). Hand Trim's trim outputs no
longer get per-strain tags (`when: () => false` in its `metrcTags`); a new
**Mixed Trim Package** form (`trim_package`) lists the trim packaged
together and gets one tag. New **Product Transfer — Outgoing** form
(`transfer_out`, from the paper v7 form; product codes `TRANSFER_TYPES`).
Both new forms are in the Metrc Queue and take stock off Raw Inventory. No
SQL. Users need the new stations ticked in Admin to see them. Details in
`docs/OPERATIONS_APP.md` ("Holding as bucked flower", "Mixed Trim Package",
"Product Transfer — Outgoing").

Since 2026-10-27 each transfer row has a **Batch** dropdown: the on-hand
packages for its product type, from Raw Inventory's math (moved into
`raw_stock.js`, shared with `raw_inventory.html`); picking one fills strain,
PID, CID and UID and shows Available (lbs).

Since 2026-10-29 the floor form no longer asks for DCC license, destination,
order / invoice #, manifest #, terms or the office checklist (`editOnly`,
still in Fix form): the Metrc Queue record ("From Metrc" box) and the
Transfers report show manifest, license, sales order and accepted status
from the form's Canix manifest (`outgoingTransfers` / `transferForForm` in
`metrc_transfers.js`).

Since 2026-10-29 Raw Inventory has a **Pre-Rolls & Pouches** tab
(`finished`, units as Metrc counts them — not in All or the pound totals):
Adobe's pre-roll / pouch packages from Canix plus submitted runs not in
Metrc yet (`finishedGoodsRows` in `raw_stock.js`). The outgoing form has type
9 Ground Flower Pouches; types 8 / 9 pick batches from that tab.

### Ground Flower Pouches (started 2026-10-20)

New Manufacturing form `pouch_production` (`operations_stations.js`), a copy
of Pre-Roll Production for pouches of ground flower (Howie Roll 14 g for
now): Pouch Output log, `totalPouches`, `newPouchUid`. Its work orders share
the pre-roll queue so the team ranks both in one list — `QUEUE_LINES` /
`queueLine` in `preroll_queue.js`: a product or Sheet request whose name says
"Ground" is pouches. Needs a "Ground" product added in the Pre-Roll
Dashboard's Products (with the Sheet's BSKU) to queue pouches by hand. No
SQL. Users need the station ticked in Admin. Details: "Ground Flower
Pouches" in `docs/OPERATIONS_APP.md`.

Since 2026-10-22 a run's input is a table (`lines`: material — flower,
smalls, A / A+ / Normal trim — UID, grams), and work orders (Edit plan / + Add
to queue) have an **Inputs** list (`inputs` jsonb on `preroll_plans` /
`preroll_queue_items`, already added in Supabase) that Start batch copies
into it. Details: "Work order inputs" in `docs/OPERATIONS_APP.md`.

### Hand Trim — Past Records (started 2026-10-20)

New Processing form `hand_trim_history` for typing in old paper hand trim
sheets: a copy of Hand Trim in `STANDALONE_STATIONS` (`operations_stations.js`),
kept out of `OPERATIONS_STATIONS` / `STATION_BY_KEY` so no inventory, Metrc,
labor, dashboard or report code sees it (only the hub, admin access and
`ops_form.html` use `ALL_STATIONS`). Report: `hand_trim_history.html` (by lot,
by trimmer, CSV, print). No SQL. Users need the station ticked in Admin.
Details: "Hand Trim — Past Records" in `docs/OPERATIONS_APP.md`.

### Metrc Queue: Needs form for outgoing manifests (started 2026-10-22)

An outgoing Metrc manifest from Adobe (CCL22-0001284) of raw material (lb/kg
packages) or pre-rolls (pieces), to someone else's license, since 2026-10-20, with no Product Transfer — Outgoing form
shows at the top of `metrc.html` as **Needs form**; clicking it opens the form
filled in from the transfer (`?set_` link prefill). Logic:
`outgoingNeedingForm` in `metrc_transfers.js` (tests:
`node scripts/test_metrc_transfers.js`); the form got a `manifestNo` field
for matching; the Canix sync now puts item/strain/sales order on
`canix_transfers_recent.json` (`label_transfer`). No SQL. Details: "Needs
form" in `docs/OPERATIONS_APP.md`.

### Material Flow page and change requests (started 2026-10-23)

`material_flow.html` (Operations card): a chart of the forms farm to
customer, a description of each with its math, and change requests —
right-click a box or ✎ on a description, edit its text, submit; the Change
requests tab is the log with diffs, comments and "how it was implemented".
New requests wait for approval (`pending`); Manage approves or declines
them, and only approved ones get worked on (see the rule at the top).
Admin → Material Flow: View / Change requests / Manage. Requests in the
`flow_change_requests` table (no anon access) through
`netlify/functions/flow-requests.js` — needs the table from
`supabase/schema.sql` run first. The descriptions are hand-written, not
generated from `operations_stations.js`: update them when a form changes.
Details: "Material Flow" in `docs/OPERATIONS_APP.md`.

### Hand Trim weight sign-off (started 2026-10-23)

From a Material Flow change request. A Hand Trim in the Metrc Queue shows
**Waiting for weight validation** until a manager (Admin → Metrc Queue →
**Confirm weights**, `metrc confirm weights`) taps **Confirm weights**;
until then its tags and Done are locked (page and `metrc-queue.js`). Stored
on the form as `fields.weightsConfirmed`; `weightCheckState` /
`weightCheck` in `operations_stations.js` — a weight changed later puts it
back to waiting. No SQL. Details: "Weight sign-off" in
`docs/OPERATIONS_APP.md`. Since 2026-10-28 Pre-Roll and Ground Flower
Pouches use the same check on their counts (`checkKind: 'count'`: **Needs
count verification** / **Verify counts**); their floor forms dropped the
required Secondary Verification, so operators submit runs themselves.

### Raw Inventory bulk menu (started 2026-10-25)

**☰ Bulk menu** on `raw_inventory.html` (`bulk_menu.js`): pick sections,
leave out batches, change a batch's lbs, set $/lb per category (trim by
kind) or per batch, and Generate PDF draws a menu in the Soma Rosa Farms
flyer style. Prices and batch changes are shared in the `operations_forms`
row `raw_inventory_menu`. No SQL. Details: "Bulk menu" in
`docs/OPERATIONS_APP.md`. Since 2026-10-25 it has a **Flower — 5-day lead**
section: bucked / on-stem stock as estimated A flower, from Raw Inventory's
new Est. A Flower column (`flower_yield.js`: yields learned per lot, strain
and overall from submitted Bucking and Hand Trim; tests:
`node scripts/test_flower_yield.js`).

### Reports (started 2026-10-26)

`reports.html` (Operations card `ops_reports`): 16 reports for any date
range, each exportable as PDF, Excel or CSV — yield & loss by lot,
throughput, yield by strain, pre-roll & pouch production, drying, fresh
frozen, trimmer pay, bucker output, labor cost per lb, wet intake log, Metrc
tag activity, transfers, waste, customer / farm summary, operations
summary, and a **UID Flow** Sankey (`ops_flow.js`: pick UIDs, starting
stage, downstream or both). List and access columns: `OPS_REPORTS` in
`hub_config.js` (admin → Reports: the section, then yes/no per report);
builders: `ops_reports.js`; tests: `node scripts/test_ops_reports.js`.
Labor Cost per Pound gets pay rates from `labor-rates.js`, which now also
accepts `report labor cost`. No SQL. Details: "Reports" in
`docs/OPERATIONS_APP.md` and `docs/USER_ADMIN.md`.

Since 2026-10-27: **Hand Trim — Metrc Reconciliation** (`trim_metrc_recon`,
access column `report trim metrc recon`), for accounting to reconcile
trimming payroll: trimmers' weighed lb per lot / date / trimmer against the
finished flower and smalls packages created in Metrc (Canix
`original_weight`). The Canix sync now also writes
`data/canix_packages_recent.json` (last 180 days of packages, sold too).

### Wet Intake: one package per form (started 2026-10-28)

From Kevin's Material Flow change request. Harvest Intake — Wet is one form
per package: picked from a dropdown of packages on their way to us in Canix
(`incomingPackages` in `metrc_transfers.js`) or scanned, strain locked from
Canix; automatic daily Truck # per manifest, a farm's later manifests
joining its truck (`truckPicker`, since 2026-11-02); Weighmaster
dropdown (`weighmasters` in `data/operations/reference.json`); tare dropdown with presets + Other (`intake_tares`
shared row). No Fresh Frozen checkbox (location decides), no Project, no
Completed by (submitter), no Metrc adjustment at the door (`editOnly`). No
SQL. Details: "Stations" in `docs/OPERATIONS_APP.md`.

### Product Transfer — Incoming (started 2026-10-29)

New Shipping form `transfer_in` (`operations_stations.js`) for dry / finished
material from another facility (returned smalls, product trimmed at another
site): one form per manifest, a row per package (types 3–6,
`TRANSFER_INTAKE_TYPES`). Raw Inventory lists each row as stock under its
UID (`d.received` in `raw_stock.js`, source "Incoming transfer"), so
downstream forms and outgoing transfers take it off. Not in the Metrc Queue,
Reports or UID Flow. No SQL. Users need the station ticked in Admin.
Details: "Product Transfer — Incoming" in `docs/OPERATIONS_APP.md`.

### Partial bucking and work-order amounts (started 2026-10-29)

Work Orders (`work_orders.html`) Bucking rows have **To buck** (manager
sets lbs; `targets` on the `buck_queue` row) and an **Est. A flower** from
it, badged as lot / strain data or the average (`flower_yield.js`). A
Bucking whose boxes leave Dry Unbucked Left keeps the rest in the queue
under the same tag (`buckablePackages` / `buckLeftLb`, by weight since
2026-11-12) unless **Package finished** (`lotDone`) is ticked, and Hand
Trim gets each round
(`buckedLots(…, trims)`, `chain`). Both Bucking and Hand Trim tabs have an
Open table above the ranked Up next list. No SQL. Details: "Bucking only
part of a package" and "Work Orders" in `docs/OPERATIONS_APP.md`.

### Unfinished smalls (started 2026-10-31)

Every small pulled on Hand Trim is unfinished: category `smalls_unfinished`,
Raw Inventory tab **Unfinished Smalls** (`smalls_unf`). Smalls Hand Trim
picks its package from that tab and its finished smalls go on **Smalls**
(`smalls_b`, with Machine Trim's B-buds). Takers fall back between the two
smalls tabs (`ALSO_TAB` in `raw_stock.js`) so older forms still balance. No
SQL. Details: "Unfinished smalls" in `docs/OPERATIONS_APP.md`.

### Take Downs page (started 2026-11-04)

From Kevin: `take_downs.html` (Processing card, shown with Harvest Intakes
View) lists every Take Down like Harvest Intakes does intakes, with a
Bucking status per Dry UID (from the Bucking forms) and tabs Waiting for
bucking / On hold / Bucked. No SQL. Details: "Take
Downs" in `docs/OPERATIONS_APP.md`.

### Inventory Adjustments (started 2026-11-10)

`inventory_adjust.html` (Operations card, Special access `inventory adjust`,
also **⚖ Adjustments** on Raw Inventory): after a physical count (forms
weren't filled out), compare Raw Inventory to Metrc — Canix sync or an
uploaded CSV / Excel count — per UID, give each change a reason and the batch
an explanation, and apply. Batches are `operations_forms` rows
`raw_inventory_adjustment`; `applyAdjusted` in `raw_stock.js` applies each at
its time (earlier forms first, later forms after). Log with Undo. Logic in
`inv_adjust.js`; tests: `node scripts/test_inv_adjust.js`. Used up now asks
for a reason too. No SQL. Details: "Inventory Adjustments" in
`docs/OPERATIONS_APP.md`.

### DCC Regulations (started 2026-12-03)

`dcc_regs.html` (Operations card, Special access `dcc regs`): all of 4 CCR
Division 19 from `dcc_regs.json` (built from Cornell LII by
`scripts/fetch_dcc_regs.py` + `build_dcc_regs.py`), contents tree, paged,
English / Spanish (Spanish text translated on demand with DeepL). Search takes
plain questions (`dcc_search.js`, tests: `node scripts/test_dcc_search.js`);
**✦ Ask** writes an answer through `netlify/functions/dcc-ask.js` once
`ANTHROPIC_API_KEY` is set in Netlify. No SQL. Details: "DCC Regulations" in
`docs/OPERATIONS_APP.md`.

## Parked work

### PIN reset by email (on hold since 2026-10-01)

Built and deployed, but not linked from anywhere:
- `reset_pin.html` — request-a-link page, and the choose-a-new-PIN page the
  emailed link opens.
- `netlify/functions/pin-reset.js` — sends the link (shared mailer, as
  2cw.reports@gmail.com), verifies it, sets the new PIN.
- `app_users.email` and `app_users.pin_reset_sent_at` columns already exist.

The sender was the blocker; as of 2026-10-15 it uses the shared Gmail mailer,
so it works once `GMAIL_USER` / `GMAIL_APP_PASSWORD` are set in Netlify.

To finish: make sure users have emails in `admin.html`, then add
`<a class="forgot-link" href="/reset_pin.html">Forgot your PIN?</a>` under the
login button in `index.html` (the style already exists) and bump
`CACHE_VERSION` in `sw.js`. Full details: "PIN reset by email" in
`docs/USER_ADMIN.md`.

Related, also deferred: `app_users` is anon-readable, so PINs, emails and
phones are visible from the browser. Moving the PIN check server-side would
fix that.

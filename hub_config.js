// 2CW Operations Hub — shared config.
//
// Pulled out of index.html so admin.html (user management) can reuse the
// exact same card list / sheet-column mapping / commission mapping without
// drifting out of sync. Loaded as a plain <script> (no build step, no
// modules) — everything here is a global, same as operations_stations.js.

// ── MEMBER DIRECTORY CSV URL ──────────────────────────────
// Still used as the fallback source when Supabase (app_users) isn't
// configured, and by admin.html's "Import from Sheet" one-time migration.
const DIRECTORY_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTvUb2y2US1Qcyf12mngWEcvdCU3Yh9vgIzN_5-6x1psQRCIkG9Y4velrdcBB9zEw/pub?gid=165442896&single=true&output=csv';

// ── CARD DEFINITIONS ─────────────────────────────────────
// key must match column headers in the sheet (lowercase, spaces→ as-is)
// ── DEPARTMENT TREE ───────────────────────────────────────
// `dept` places a card in the new folder-structured hub (see index.html's
// buildTree()/resolvePath()): a card with `pinned: true` (e.g. 'executive',
// 'tasks_dashboard') sits at the root and is never nested — any number of
// cards can be pinned, they all show up together; everything else lives
// under its dept, optionally one level deeper
// under `subdept` (Operations is the only department with subdepts today —
// Cultivation/Processing/Manufacturing, plus Workforce (Labor Log, Master Schedule), matching operations_stations.js's
// own `dept` field on each station, which buildTree() merges in alongside
// these cards). A department with zero visible cards for a user simply
// doesn't appear — Marketing and Finance aren't referenced anywhere yet
// because there's nothing to put in them.
const CARD_DEFS = [
  {
    key: 'kss_dashboard',
    color: 'green',
    label: 'Sales',
    dept: 'sales',
    title: 'KSS Leaderboard',
    desc: 'KSS account performance, territory coverage, and sales activity across the distribution network.',
    href: '/kss_dashboard.html'
  },
  {
    key: 'twocw_dashboard',
    color: 'green',
    label: 'Sales',
    dept: 'sales',
    title: 'Sales Leaderboard',
    desc: 'Rep performance, account status, upsell opportunities, and coverage across all 2CW accounts.',
    href: '/twocw_dashboard.html'
  },
  {
    key: 'pipeline',
    color: 'blue',
    label: 'Sales',
    dept: 'sales',
    title: 'Pipeline',
    desc: 'Live view of what\'s currently in production — by stage, brand, and strain. Updated from the production sheet.',
    href: '/pipeline.html'
  },
  {
    key: 'inventory',
    color: 'gold',
    label: 'Manufacturing',
    dept: 'operations',
    subdept: 'manufacturing',
    title: 'Inventory & Production',
    desc: 'Current inventory levels, days of supply, and production planning recommendations by product group.',
    href: '/inventory.html'
  },
  {
    key: 'canix_inventory',
    color: 'green',
    label: 'Operations',
    dept: 'operations',
    title: 'Canix Inventory',
    desc: 'Live on-hand cultivation/manufacturing/distribution inventory across all 16 Canix licenses, by farm and stage.',
    href: '/canix_inventory.html'
  },
  {
    key: 'raw_inventory',
    color: 'green',
    label: 'Operations',
    dept: 'operations',
    // Plain card column ('raw inventory', CARD_SHEET_COLS). Marking stock
    // used up on the page is for 'buck release' or Metrc Queue edit.
    title: 'Raw Materials Inventory',
    desc: 'What’s on hand from the station forms — drying, on-stem, bucked, flower, smalls, trim and fresh frozen — searchable by strain, UID, license, farm or CID, with CSV export.',
    href: '/raw_inventory.html'
  },
  {
    key: 'inventory_adjust',
    color: 'gold',
    label: 'Operations',
    dept: 'operations',
    // Not a sheet column: shown with 'inventory adjust' (Admin → Special
    // access), which also brings Raw Inventory (see buildHub in index.html).
    title: 'Inventory Adjustments',
    desc: 'Make Raw Inventory match Metrc after a physical count — or fix one package — with a reason for every change and a log of who made it.',
    href: '/inventory_adjust.html'
  },
  {
    key: 'ops_reports',
    color: 'blue',
    label: 'Operations',
    dept: 'operations',
    // Shown with 'ops reports' (the section) ticked and at least one of the
    // OPS_REPORTS below (admin panel → Reports; see buildHub in index.html).
    title: 'Reports',
    desc: 'Operations reports for any date range — yield and loss, throughput, trimmer pay, labor cost, Metrc, transfers, waste and a pound-by-pound flow diagram — with PDF, Excel and CSV export.',
    href: '/reports.html'
  },
  {
    key: 'sales',
    color: 'green',
    label: 'Sales',
    dept: 'sales',
    title: 'Sales Dashboard',
    desc: 'Monthly revenue by brand, MTD pacing and trajectory, product mix, and 12-month trend analysis.',
    href: '/sales.html'
  }
,
  {
    key: 'mendo',
    color: 'mendo',
    label: 'Partners',
    dept: 'partners',
    title: 'Mendo Dashboard',
    desc: 'Mendo brand sales performance, inventory levels, and production pipeline — dedicated partner view.',
    href: '/mendo.html'
  },
  {
    key: 'executive',
    color: 'purple',
    label: 'Executive',
    dept: 'executive',
    pinned: true,
    title: 'Executive Dashboard',
    desc: 'High-level sales pacing, inventory health, and rep leaderboards — the one-page view for leadership.',
    href: '/executive.html'
  },
  {
    key: 'field_forms',
    color: 'gold',
    label: 'Sales',
    dept: 'sales',
    title: 'Field Forms',
    desc: 'Log budtender trainings, buyer meetings, staff samples, and store visits from the field.',
    href: '/field_forms.html'
  },
  {
    key: 'menu_health',
    color: 'gold',
    label: 'Manufacturing',
    dept: 'operations',
    subdept: 'manufacturing',
    title: 'Menu Health',
    desc: 'Mix, freshness, and volume scores rolled up from T-SKU to B-SKU to Brand — with a trend over time.',
    href: '/menu_health.html'
  },
  {
    key: 'production_requests',
    color: 'gold',
    label: 'Manufacturing',
    dept: 'operations',
    subdept: 'manufacturing',
    title: 'Production Requests',
    desc: 'Weekly production requests and material sourcing slots for Howie Roll, Soma Rosa Farms, and Mendo — read-only, synced hourly from the Production Requests Sheet.',
    href: '/production.html'
  },
  {
    key: 'preroll_dashboard',
    color: 'purple',
    label: 'Manufacturing',
    dept: 'operations',
    subdept: 'manufacturing',
    title: 'Pre-Roll Dashboard',
    desc: 'Pre-roll and ground flower pouch requests from the Sheet in one ranked queue — assign the strain, schedule start and finish dates, and see each batch’s progress.',
    href: '/preroll_dashboard.html'
  },
  {
    key: 'menu',
    color: 'green',
    label: 'Sales',
    dept: 'sales',
    title: 'Menu',
    desc: 'This week\'s Howie Roll, Soma Rosa, and Mendo menu — toggle NorCal (Alameda) and SoCal (Van Nuys) to see what each warehouse has on hand.',
    href: '/menu.html'
  },
  {
    key: 'production_dashboard',
    color: 'blue',
    label: 'Processing',
    dept: 'operations',
    subdept: 'processing',
    ambient: true, // auto-granted alongside any station edit/view access (see index.html buildHub) —
                   // doesn't count toward the "only one real option" auto-collapse check, so a person
                   // with exactly one station still lands straight on it instead of a 2-tile chooser.
    title: 'Processing Dashboard',
    desc: 'Where every lot is, yield and loss by stage and strain, biomass on hand, and trimmer output.',
    href: '/operations_dashboard.html'
  },
  {
    key: 'drying_schedule',
    color: 'blue',
    label: 'Processing',
    dept: 'operations',
    subdept: 'processing',
    title: 'Drying Schedule',
    desc: 'Outside farms we dry for — farm, license, size, estimated intake dates and wet weight, on a timeline with the weekly load.',
    href: '/drying_schedule.html'
  },
  {
    key: 'buck_hold',
    color: 'gold',
    label: 'Processing',
    dept: 'operations',
    subdept: 'processing',
    // A manager's job: ordering the bucking queue and releasing a held Take
    // Down to bucking. The admin panel checkbox ('buck release') shows this
    // card and the controls on buck_hold.html. Bucking crew can still open
    // it from the Bucking page, read-only.
    title: 'On-Stem Flower',
    desc: 'The bucking queue — set the order packages get bucked in — and what’s on hold, with Release to bucking.',
    href: '/buck_hold.html'
  },
  {
    key: 'work_orders',
    color: 'purple',
    label: 'Operations',
    dept: 'operations',
    // Not a sheet column: shown to anyone who works or manages Bucking,
    // Hand Trim or Pre-Roll (see buildHub in index.html). Ambient, so a
    // trimmer with just Hand Trim still lands straight on their form.
    ambient: true,
    title: 'Work Orders',
    desc: 'The work queues in one place — Bucking, Hand Trim and Pre-Roll & Ground Flower — in the order to work them, with Start or Open for each.',
    href: '/work_orders.html'
  },
  {
    key: 'harvest_intakes',
    color: 'blue',
    label: 'Processing',
    dept: 'operations',
    subdept: 'processing',
    // Gated by the admin panel's "Harvest Intakes" view/edit checkboxes
    // ('harvest_intakes' / 'harvest intakes edit' — edit implies view; see
    // buildHub in index.html). Edit lets someone change a submitted intake.
    title: 'Harvest Intakes',
    desc: 'Every wet harvest intake — open one to see the full record, or fix it and record the Metrc adjustment if you have edit access.',
    href: '/harvest_intakes.html'
  },
  {
    key: 'take_downs',
    color: 'blue',
    label: 'Processing',
    dept: 'operations',
    subdept: 'processing',
    // Not a sheet column: shown with Harvest Intakes view (see buildHub in
    // index.html). Edit / delete follow the station's Fix / Delete
    // submitted forms access.
    title: 'Take Downs',
    desc: 'Every Take Down — dry weights, moisture loss and where each dry package stands with bucking. Open one for the full record.',
    href: '/take_downs.html'
  },
  {
    key: 'metrc_queue',
    color: 'green',
    label: 'Operations',
    dept: 'operations',
    // Gated by the admin panel's "Metrc Queue" View/Edit checkboxes
    // ('metrc_queue' / 'metrc queue edit' — edit implies view; see buildHub
    // in index.html). Edit lets someone set a form's Metrc status and note.
    title: 'Metrc Queue',
    desc: 'Every submitted Wet Intake, Take Down, Bucking, Hand Trim, Mixed Trim, Pre-Roll and Outgoing Transfer form waiting on Metrc — open one, copy its values, and mark where it stands.',
    href: '/metrc.html'
  },
  {
    key: 'trim_review',
    color: 'purple',
    label: 'Operations',
    dept: 'operations',
    // Gated by the admin panel's "Trim Review" checkboxes ('trim_review' /
    // 'trim review' = review, 'trim review approve' = manager sign-off, which
    // implies review; see buildHub in index.html).
    title: 'Trim Review',
    desc: 'Check each hand / machine trim form against the page photo, correct badges and gram weights, and submit the review; a manager signs off.',
    href: '/trim_review.html'
  },
  {
    key: 'material_flow',
    color: 'gold',
    label: 'Operations',
    dept: 'operations',
    // Gated by the admin panel's "Material Flow" View / Change requests /
    // Manage checkboxes ('material_flow' / 'material flow requests' /
    // 'material flow manage' — each implies the ones before; see buildHub in
    // index.html).
    title: 'Material Flow',
    desc: 'How material moves from farm to customer — every form, what it records and the math it does — with change requests on any step.',
    href: '/material_flow.html'
  },
  {
    key: 'dcc_regs',
    color: 'gold',
    label: 'Operations',
    dept: 'operations',
    // Not a sheet column: shown with 'dcc regs' (Admin → Special access; see
    // buildHub in index.html).
    title: 'DCC Regulations',
    desc: 'The full DCC cannabis regulations (4 CCR Division 19) — browse by chapter and article, or ask a question in plain words, in English or Spanish.',
    href: '/dcc_regs.html'
  },
  {
    key: 'information_hub',
    color: 'green',
    label: 'Operations',
    dept: 'operations',
    // Shown to anyone with View on at least one INFO_HUB_SECTIONS entry
    // (admin panel → Information Hub; see buildHub in index.html). Each
    // section inside has its own View/Edit.
    title: 'Information Hub',
    desc: 'Reference lists the rest of the app runs on — strains, Canix facilities, yield forecasts, farm licenses and customer IDs.',
    href: '/information_hub.html'
  },
  {
    key: 'production_today',
    color: 'gold',
    label: 'Operations',
    dept: 'operations',
    ambient: true, // same reasoning as production_dashboard above
    title: 'Today — Live',
    desc: 'Every form in progress or finished today, updating live as it happens — for anyone with view access, whether or not they can edit it.',
    href: '/operations_today.html'
  },
  {
    key: 'brand_assets',
    color: 'blue',
    label: 'Sales',
    dept: 'sales',
    title: 'Brand Assets',
    desc: 'Logos, photography, and brand guidelines for 2CW and partner brands — shared Drive folder.',
    href: 'https://drive.google.com/drive/folders/1pb3zbrnUVXp1tBou8yIFSBFGON32df4T',
    external: true
  },
  {
    key: 'labor_log',
    color: 'gold',
    label: 'Workforce',
    dept: 'operations',
    subdept: 'workforce',
    title: 'Labor Log',
    desc: 'Put people’s hours against the UIDs they worked on — pick the process, the crew from Connecteam, and one UID or several to split the time across.',
    href: '/labor_log.html'
  },
  {
    key: 'crew_checkin',
    color: 'gold',
    label: 'Workforce',
    dept: 'operations',
    subdept: 'workforce',
    title: 'Crew Check-In',
    desc: 'Check in your crew once a shift from the Master Schedule — who’s here, who isn’t, anyone extra — and move people between stations during the day.',
    href: '/crew_checkin.html'
  },
  {
    key: 'scheduling',
    color: 'gold',
    label: 'Workforce',
    dept: 'operations',
    subdept: 'workforce',
    title: 'Master Schedule',
    desc: 'Projects like Smalls Trimming or Fresh Frozen Harvest — where, when, the responsibilities and who’s on them — and from that the daily and weekly work schedule.',
    href: '/master_schedule.html'
  },
  {
    key: 'staff_hours',
    color: 'blue',
    label: 'Operations',
    dept: 'operations',
    title: 'Staff Hours',
    desc: 'Live clock-in status, daily/weekly hours, and schedule adherence — synced hourly from Connecteam.',
    href: '/staff_hours.html'
  },
  {
    key: 'tasks_dashboard',
    color: 'purple',
    label: 'Executive',
    dept: 'executive',
    pinned: true,
    title: 'Ops Gameplan Tracker',
    desc: 'The VP-of-Ops 30/60/90 plan as editable tasks and subtasks — status, owners, due dates, and CSV import.',
    href: '/tasks_dashboard.html'
  },
  {
    key: 'task_oversight',
    color: 'purple',
    label: 'Executive',
    dept: 'executive',
    pinned: true,
    title: 'Task Activity (All Staff)',
    desc: 'Every My Tasks assignment across the whole team — who has what, status, overdue, and how long tasks take to close. Grant per person in the admin panel.',
    href: '/task_oversight.html'
  },
  {
    key: 'my_responsibilities',
    color: 'blue',
    label: 'Operations',
    dept: 'operations',
    pinned: true,
    title: 'My Responsibilities',
    desc: 'What you personally own or back up, pulled live from the Responsibilities Matrix — updates the moment something gets assigned to you.',
    href: '/my_responsibilities.html'
  },
  {
    key: 'my_tasks',
    color: 'blue',
    label: 'Operations',
    dept: 'operations',
    pinned: true,
    title: 'My Tasks',
    desc: 'Tasks assigned to you and tasks you\'ve handed out — statuses, notes, due dates, and follow-up dates. Plus your job description & responsibilities.',
    href: '/my_tasks.html'
  }
  // Commission card is handled separately (see commCardDef in index.html) —
  // it's dept: 'sales' too.
  //
  // The old 'production' card (Processing Stations, → operations.html) is
  // gone on purpose: its job — picking a Cultivation/Processing/Manufacturing
  // station — is now what the Operations department branch of the tree does
  // natively, so a separate flat "station picker" card would just duplicate it.
];

// ── SPANISH HUB TEXT ──────────────────────────────────────
// The hub's EN/ES toggle (index.html) swaps card titles/descriptions, the
// small dept labels, and folder names from these maps. CARD_DEFS above stays
// the English source of truth (admin.html reads it); a card missing here just
// shows in English. Station cards already carry {en, es} in
// operations_stations.js and don't need entries.
const CARD_ES = {
  kss_dashboard:       { title: 'Clasificación KSS', desc: 'Rendimiento de cuentas KSS, cobertura de territorio y actividad de ventas en toda la red de distribución.' },
  twocw_dashboard:     { title: 'Clasificación de Ventas', desc: 'Rendimiento por vendedor, estado de cuentas, oportunidades de venta adicional y cobertura en todas las cuentas de 2CW.' },
  pipeline:            { title: 'Producción en Curso', desc: 'Vista en vivo de lo que está en producción — por etapa, marca y cepa. Actualizado desde la hoja de producción.' },
  inventory:           { title: 'Inventario y Producción', desc: 'Niveles de inventario actuales, días de suministro y recomendaciones de producción por grupo de producto.' },
  ops_reports:         { title: 'Reportes', desc: 'Reportes de operaciones para cualquier rango de fechas — rendimiento y pérdida, producción, pago de cortadores, costo laboral, Metrc, transferencias, desecho y un diagrama del flujo libra por libra — con exportación a PDF, Excel y CSV.' },
  raw_inventory:       { title: 'Inventario de Materia Prima', desc: 'Lo disponible según los formularios de estación — secando, en tallo, desvarado, flor, smalls, recorte y fresco congelado — con búsqueda por variedad, UID, licencia, rancho o CID, y exportación CSV.' },
  inventory_adjust:    { title: 'Ajustes de Inventario', desc: 'Haga que el inventario coincida con Metrc después de un conteo físico — o arregle un paquete — con un motivo para cada cambio y un registro de quién lo hizo.' },
  canix_inventory:     { title: 'Inventario Canix', desc: 'Inventario en vivo de cultivo/manufactura/distribución en las 16 licencias de Canix, por granja y etapa.' },
  sales:               { title: 'Panel de Ventas', desc: 'Ingresos mensuales por marca, ritmo y tendencia del mes, mezcla de productos y análisis de 12 meses.' },
  mendo:               { title: 'Panel de Mendo', desc: 'Ventas, inventario y producción de la marca Mendo — vista dedicada para el socio.' },
  executive:           { title: 'Panel Ejecutivo', desc: 'Ritmo de ventas, salud del inventario y clasificación de vendedores — la vista de una página para la dirección.' },
  field_forms:         { title: 'Formularios de Campo', desc: 'Registra capacitaciones de budtenders, reuniones con compradores, muestras al personal y visitas a tiendas.' },
  menu_health:         { title: 'Salud del Menú', desc: 'Puntajes de mezcla, frescura y volumen de T-SKU a B-SKU a Marca — con la tendencia en el tiempo.' },
  production_requests: { title: 'Solicitudes de Producción', desc: 'Solicitudes semanales de producción y espacios de abastecimiento para Howie Roll, Soma Rosa Farms y Mendo — solo lectura, sincronizado cada hora.' },
  preroll_dashboard:   { title: 'Panel de Pre-Rolls', desc: 'Solicitudes de pre-rolls y de bolsas de flor molida en una sola fila — asigna la cepa, programa fechas de inicio y fin, y ve el avance de cada lote.' },
  menu:                { title: 'Menú', desc: 'El menú de esta semana de Howie Roll, Soma Rosa y Mendo — cambia entre NorCal (Alameda) y SoCal (Van Nuys) para ver qué hay en cada almacén.' },
  production_dashboard:{ title: 'Panel de Procesamiento', desc: 'Dónde está cada lote, rendimiento y merma por etapa y cepa, biomasa disponible y producción de los trimmers.' },
  drying_schedule:     { title: 'Calendario de Secado', desc: 'Granjas externas para las que secamos — granja, licencia, tamaño, fechas estimadas de entrada y peso húmedo, con la carga semanal.' },
  work_orders:         { title: 'Órdenes de Trabajo', desc: 'Las filas de trabajo en un solo lugar — desvarado, corte a mano y prerolls y flor molida — en el orden de trabajo, con Empezar o Abrir para cada uno.' },
  harvest_intakes:     { title: 'Recepciones de Cosecha', desc: 'Todas las recepciones de cosecha húmeda — abre una para ver el registro completo, o corrígela y registra el ajuste en Metrc si tienes acceso de edición.' },
  take_downs:          { title: 'Bajadas', desc: 'Todas las bajadas — pesos secos, pérdida de humedad y en qué va cada paquete seco con el desvarado. Abre una para ver el registro completo.' },
  metrc_queue:         { title: 'Cola de Metrc', desc: 'Cada recepción húmeda, bajada, desvarado, corte a mano, recorte mixto, preroll y transferencia de salida enviado que espera en Metrc — ábralo, copie sus valores y marque en qué va.' },
  dcc_regs:            { title: 'Regulaciones del DCC', desc: 'Las regulaciones completas del DCC sobre cannabis (4 CCR División 19) — explore por capítulo y artículo, o haga una pregunta con sus propias palabras, en inglés o español.' },
  material_flow:       { title: 'Flujo de Material', desc: 'Cómo se mueve el material del rancho al cliente — cada formulario, lo que registra y sus cálculos — con solicitudes de cambio en cualquier paso.' },
  information_hub:     { title: 'Centro de Información', desc: 'Las listas de referencia que usa el resto de la app — variedades, instalaciones de Canix, pronósticos de rendimiento, licencias de ranchos e IDs de clientes.' },
  production_today:    { title: 'Hoy — En Vivo', desc: 'Cada formulario en progreso o terminado hoy, actualizado en vivo — para quien tenga acceso de vista, pueda editarlo o no.' },
  brand_assets:        { title: 'Recursos de Marca', desc: 'Logotipos, fotografía y guías de marca de 2CW y marcas socias — carpeta compartida de Drive.' },
  scheduling:          { title: 'Plan Maestro', desc: 'Proyectos como Recorte de Pequeñas o Cosecha Fresca Congelada — dónde, cuándo, las responsabilidades y quién está en ellas — y de ahí el horario diario y semanal.' },
  crew_checkin:        { title: 'Registro de Personal', desc: 'Registre a su equipo una vez por turno desde el Plan Maestro — quién está, quién no, quién más — y mueva gente entre estaciones durante el día.' },
  labor_log:           { title: 'Registro de Mano de Obra', desc: 'Asigna las horas de cada persona a los UIDs que trabajó — elige el proceso, el equipo de Connecteam, y uno o varios UIDs para dividir el tiempo.' },
  staff_hours:         { title: 'Horas del Personal', desc: 'Quién está marcado en este momento, horas diarias/semanales y cumplimiento del horario — sincronizado cada hora desde Connecteam.' },
  tasks_dashboard:     { title: 'Plan de Operaciones', desc: 'El plan 30/60/90 del VP de Operaciones como tareas y subtareas editables — estado, responsables, fechas y carga de CSV.' },
  task_oversight:      { title: 'Actividad de Tareas (Todo el Personal)', desc: 'Todas las tareas asignadas en el equipo — quién tiene qué, estado, vencidas y cuánto tardan en cerrarse.' },
  my_responsibilities: { title: 'Mis Responsabilidades', desc: 'Lo que te toca a ti o lo que respaldas, en vivo desde la Matriz de Responsabilidades.' },
  my_tasks:            { title: 'Mis Tareas', desc: 'Tareas asignadas a ti y las que tú asignaste — estados, notas y fechas. Además tu descripción de puesto y responsabilidades.' },
  commission_mine:     { title: 'Mis Comisiones', desc: 'Tu reporte de comisiones — selecciona las cuentas que trabajaste para generar el resumen de tu periodo de pago.' },
  commission_all:      { title: 'Comisiones', desc: 'Reportes de comisiones de todos los vendedores. Selecciona vendedor y periodo para generar el resumen.' }
};

// Small dept labels on cards, and folder names, English → Spanish.
const HUB_WORDS_ES = {
  'Sales': 'Ventas',
  'Partners': 'Socios',
  'Operations': 'Operaciones',
  'Executive': 'Ejecutivo',
  'Cultivation': 'Cultivo',
  'Processing': 'Procesamiento',
  'Manufacturing': 'Manufactura',
  'Workforce': 'Personal',
  'Folder': 'Carpeta'
};

// Per-user override: force a specific card order on the hub screen for
// that person (matched against the "user" column, case-insensitive).
// Cards the user doesn't have access to are skipped automatically;
// any of their cards not listed here fall in after these, in default order.
const CARD_ORDER_OVERRIDES = {
  'ned': ['executive', 'sales', 'inventory', 'twocw_dashboard', 'kss_dashboard', 'pipeline', 'mendo']
};

// The sections of information_hub.html, each with its own View / Edit
// columns in app_users.columns (edit implies view). index.html turns them
// into sessionStorage '2cw_info_access' ({ strains: 'edit', canix: 'view' …})
// at login; admin.html draws the checkboxes from this list; and the
// canix-facilities / canix-forecast functions re-check the edit column
// server-side before saving for a non-admin. Strain Library keeps the column
// names it had as its own card, so existing grants carry over.
const INFO_HUB_SECTIONS = [
  { key: 'strains',  view: 'strain_library',  edit: 'strain library edit',
    title: { en: 'Strain Library', es: 'Biblioteca de Variedades' }, editNote: 'add, rename and retire strains' },
  { key: 'canix',    view: 'canix facilities', edit: 'canix facilities edit',
    title: { en: 'Canix Facilities', es: 'Instalaciones de Canix' }, editNote: 'nicknames, stage, farm group' },
  { key: 'forecast', view: 'yield forecasts',  edit: 'yield forecasts edit',
    title: { en: 'Yield Forecasts', es: 'Pronósticos de Rendimiento' }, editNote: 'lbs/plant estimates and harvest plans' },
  { key: 'licenses', view: 'farm licenses',    edit: 'farm licenses edit',
    title: { en: 'Farm Licenses', es: 'Licencias de Ranchos' }, editNote: 'the forms’ Farm License list' },
  { key: 'cids',     view: 'customer ids',     edit: 'customer ids edit',
    title: { en: 'Customer IDs (CIDs)', es: 'IDs de Clientes (CIDs)' }, editNote: 'the forms’ CID list' },
  // Not a tab of its own: the signed MSA / licenses / W-9 attached to each
  // customer, shown inside the Customer IDs tab (which it opens up read-only
  // if the person can't otherwise see it). Separate from CIDs because a W-9
  // carries a tax ID. Enforced server-side in netlify/functions/customer-docs.js.
  { key: 'custdocs', view: 'customer documents', edit: 'customer documents edit', tab: false,
    title: { en: 'Customer Documents', es: 'Documentos de Clientes' }, editNote: 'upload and remove MSA, licenses, W-9' }
];

// The reports on reports.html. Access is the 'ops reports' column (the
// section) plus a yes/no column per report (`col`) in app_users.columns;
// index.html turns them into sessionStorage '2cw_reports' (the keys this
// person can run) and admin.html draws the checkboxes from this list.
// `costs` reports use pay rates, which netlify/functions/labor-rates.js
// re-checks from the PIN before handing them over.
const OPS_REPORT_GROUPS = [
  { key: 'production', title: { en: 'Production & yield', es: 'Producción y rendimiento' } },
  { key: 'people',     title: { en: 'People & labor', es: 'Personal y mano de obra' } },
  { key: 'compliance', title: { en: 'Compliance & Metrc', es: 'Cumplimiento y Metrc' } },
  { key: 'inventory',  title: { en: 'Inventory & customers', es: 'Inventario y clientes' } },
  { key: 'summary',    title: { en: 'Summary', es: 'Resumen' } }
];
const OPS_REPORTS = [
  { key: 'uid_flow', group: 'production', col: 'report uid flow',
    title: { en: 'UID Flow (Sankey)', es: 'Flujo por UID (Sankey)' },
    desc: { en: 'Where every pound of one or more UIDs went, stage by stage — pick the starting stage and upstream / downstream.',
            es: 'A dónde fue cada libra de uno o varios UIDs, etapa por etapa — elija la etapa inicial y hacia arriba / abajo.' } },
  { key: 'lot_yield', group: 'production', col: 'report lot yield',
    title: { en: 'Yield & Loss by Lot', es: 'Rendimiento y pérdida por lote' },
    desc: { en: 'Each lot from Wet Intake through Take Down, Bucking and Trim: weight at each stage, % lost and the finished split.',
            es: 'Cada lote desde la recepción húmeda, bajada, desvarado y corte: peso en cada etapa, % perdido y el reparto final.' } },
  { key: 'station_throughput', group: 'production', col: 'report station throughput',
    title: { en: 'Throughput by Station', es: 'Producción por estación' },
    desc: { en: 'Pounds in and out of each station, forms submitted and still open, by day.',
            es: 'Libras que entran y salen de cada estación, formularios enviados y abiertos, por día.' } },
  { key: 'strain_yield', group: 'production', col: 'report strain yield',
    title: { en: 'Yield by Strain', es: 'Rendimiento por variedad' },
    desc: { en: 'Dry %, bucked % and the flower / smalls / trim split per strain.',
            es: 'Seco %, desvarado % y el reparto de flor / smalls / recorte por variedad.' } },
  { key: 'preroll_pouch', group: 'production', col: 'report preroll pouch',
    title: { en: 'Pre-Roll & Pouch Production', es: 'Producción de prerolls y bolsas' },
    desc: { en: 'Units made by brand and strain, grams in, grams per unit against target, and the work orders.',
            es: 'Unidades hechas por marca y variedad, gramos usados, gramos por unidad contra la meta y las órdenes de trabajo.' } },
  { key: 'drying', group: 'production', col: 'report drying',
    title: { en: 'Drying Report', es: 'Reporte de secado' },
    desc: { en: 'Lots into drying, days on the rack and % weight lost, by farm.',
            es: 'Lotes a secado, días colgados y % de peso perdido, por rancho.' } },
  { key: 'fresh_frozen', group: 'production', col: 'report fresh frozen',
    title: { en: 'Fresh Frozen & Biomass', es: 'Fresco congelado y biomasa' },
    desc: { en: 'Pounds frozen and biomass requested or transferred, by strain and farm.',
            es: 'Libras congeladas y biomasa solicitada o transferida, por variedad y rancho.' } },
  { key: 'trimmer_pay', group: 'people', col: 'report trimmer pay',
    title: { en: 'Trimmer Pay & Output', es: 'Pago y producción de cortadores' },
    desc: { en: 'Each trimmer’s finished pounds × the lot’s $/lb, totaled for the pay period.',
            es: 'Las libras terminadas de cada cortador × el $/lb del lote, sumado por periodo de pago.' } },
  { key: 'trim_metrc_recon', group: 'people', col: 'report trim metrc recon',
    title: { en: 'Hand Trim — Metrc Reconciliation', es: 'Corte a mano — conciliación con Metrc' },
    desc: { en: 'By date, batch / UID and trimmer: the pounds trimmers weighed and are paid on, against the finished flower and smalls packages created in Metrc.',
            es: 'Por fecha, lote / UID y cortador: las libras que pesaron y se pagan, contra los paquetes de flor terminada y smalls creados en Metrc.' } },
  { key: 'bucker_output', group: 'people', col: 'report bucker output',
    title: { en: 'Bucker Output', es: 'Producción de desvaradores' },
    desc: { en: 'Pounds bucked per person per day.', es: 'Libras desvaradas por persona por día.' } },
  { key: 'labor_cost', group: 'people', col: 'report labor cost', costs: true,
    title: { en: 'Labor Cost per Pound', es: 'Costo laboral por libra' },
    desc: { en: 'Labor $ (hourly and trimmer piece pay) over pounds, by lot and by station. Uses pay rates.',
            es: 'Mano de obra $ (por hora y pago por pieza) entre libras, por lote y por estación. Usa las tarifas de pago.' } },
  { key: 'intake_log', group: 'compliance', col: 'report intake log',
    title: { en: 'Wet Intake Log', es: 'Registro de recepciones húmedas' },
    desc: { en: 'Every intake with farm, license, manifest #, UID, scale and Metrc weight, and what still needs checking.',
            es: 'Cada recepción con rancho, licencia, n.º de manifiesto, UID, peso de báscula y de Metrc, y lo que falta revisar.' } },
  { key: 'metrc_activity', group: 'compliance', col: 'report metrc activity',
    title: { en: 'Metrc Tag Activity', es: 'Actividad de etiquetas Metrc' },
    desc: { en: 'Forms in the Metrc Queue by status, new tags made, and what’s still pending.',
            es: 'Formularios en la Cola de Metrc por estado, etiquetas nuevas y lo pendiente.' } },
  { key: 'transfers', group: 'compliance', col: 'report transfers',
    title: { en: 'Transfers', es: 'Transferencias' },
    desc: { en: 'Incoming transfers and how fast they were accepted; outgoing transfers by customer and product.',
            es: 'Transferencias de entrada y qué tan rápido se aceptaron; de salida por cliente y producto.' } },
  { key: 'waste_log', group: 'compliance', col: 'report waste log',
    title: { en: 'Waste Log', es: 'Registro de desecho' },
    desc: { en: 'Waste, mold and stems by station, lot and reason.', es: 'Desecho, moho y tallos por estación, lote y motivo.' } },
  { key: 'customer_summary', group: 'inventory', col: 'report customer summary',
    title: { en: 'Customer / Farm Summary', es: 'Resumen por cliente / rancho' },
    desc: { en: 'For one farm or CID: everything received, processed and shipped.',
            es: 'Para un rancho o CID: todo lo recibido, procesado y enviado.' } },
  { key: 'ops_summary', group: 'summary', col: 'report ops summary',
    title: { en: 'Operations Summary', es: 'Resumen de operaciones' },
    desc: { en: 'The daily / weekly email report for any date range: pounds by station, runs, transfers and staff hours.',
            es: 'El reporte diario / semanal del correo para cualquier rango: libras por estación, corridas, transferencias y horas.' } }
];
const OPS_REPORTS_SECTION_COL = 'ops reports';

// Card keys whose sheet column name doesn't match the key verbatim (e.g. has
// spaces). Card keys not listed here are looked up as-is.
const CARD_SHEET_COLS = {
  menu_health: 'menu health',
  brand_assets: 'brand assets',
  staff_hours: 'staff hours',
  labor_log: 'labor log',
  buck_hold: 'buck release',
  raw_inventory: 'raw inventory'
};
// production, production_dashboard, and production_today are not sheet
// columns — they're derived from 'production edit stations' / 'production
// view stations', the same way field_forms is derived per-form.

// Commission columns in the sheet
const COMMISSION_COLS = ['commission niki','commission billy','commission john','commission jonathan','commission mac','commission emily'];
const COMMISSION_REP_MAP = {
  'commission niki': 'niki',
  'commission billy': 'billy',
  'commission john': 'john',
  'commission jonathan': 'jonathan',
  'commission mac': 'mac',
  'commission emily': 'emily'
};

// Sheet column (lowercased) -> form key, matches data/form_submissions/<key>.json
const FORM_ACCESS_COLS = {
  budtender_training: 'budtender training form',
  buyer_meeting: 'buyer meeting form',
  staff_sample: 'staff sample form',
  store_visit: 'merchandising form'
};

// ── SHARED USER DIRECTORY (for owner/assignee dropdowns) ──────────────────
// Same source/fallback story as index.html's login directory (Supabase
// app_users first, legacy sheet second), but returns the full row list
// rather than gating a login — used anywhere a page needs to let someone
// pick a person by name (Responsibilities tab's owner/backup dropdowns,
// my_responsibilities.html's "who am I" lookup). Kept separate from
// index.html's own loadDirectorySupabase()/loadDirectory() so the login
// path is never at risk of a change made for a dropdown.
async function loadUserDirectory(){
  try {
    if (typeof SUPABASE_URL === 'string' && SUPABASE_URL &&
        typeof SUPABASE_ANON_KEY === 'string' && SUPABASE_ANON_KEY &&
        typeof supabase !== 'undefined') {
      const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const { data, error } = await client.from('app_users').select('*').eq('active', true);
      if (!error && data) {
        return data.map(row => ({ ...(row.columns || {}), user: row.name, pin: row.pin }));
      }
    }
  } catch(e) {
    console.warn('Supabase directory fetch failed, falling back to sheet', e);
  }
  try {
    const res = await fetch(DIRECTORY_URL + '&t=' + Date.now());
    const text = await res.text();
    return parseCSV(text);
  } catch(e) {
    console.warn('Directory fetch failed', e);
    return [];
  }
}

// ── PARSE CSV ────────────────────────────────────────────
function parseCSV(text){
  const lines = text.trim().split('\n').map(l => l.trim()).filter(Boolean);
  if(lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const users = [];
  for(let i = 1; i < lines.length; i++){
    const vals = lines[i].split(',').map(v => v.trim());
    if(!vals[0]) continue; // skip blank rows
    const row = {};
    headers.forEach((h, idx) => { row[h] = vals[idx] || ''; });
    users.push(row);
  }
  return users;
}

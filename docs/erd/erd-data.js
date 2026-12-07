// AlgoLens ERD data: shared by algolens-erd.html (PDF) and generate-drawio.mjs (.drawio).
// Edit here, then re-print the PDF and re-run: node generate-drawio.mjs
// ---------------------------------------------------------------------------
// Data. key: PK | FK | UQ | '' ; '?' at the end of a name = optional ; new: true = highlighted
// ---------------------------------------------------------------------------
const SUBTITLE = 'MongoDB data model: 13 entities in three groups — accounts & administration, course content, learning activity · v2, updated 8 Dec 2026 to match the backend models';

const COL = { a: 32, b: 360, c: 690, d: 1052 };
const ENTITIES = {
  AUTH_TOKEN: { x: COL.a, y: 90, w: 236, rows: [
    ['PK', 'token_id', 'ObjectId'], ['FK', 'user_id', 'ObjectId'], ['UQ', 'token_hash', 'string'],
    ['', 'type', 'VERIFY | RESET | REFRESH | TWO_FACTOR'],
    ['', 'purpose ?', 'LOGIN|ENABLE|DISABLE|DELETE', true],
    ['', 'code_hash ?', 'string (HMAC)', true], ['', 'attempts', 'int', true],
    ['', 'expires_at', 'date (TTL)'], ['', 'used_at ?', 'date'] ] },
  USER: { x: COL.a, y: 300, w: 236, rows: [
    ['PK', 'user_id', 'ObjectId'], ['', 'full_name', 'string'], ['UQ', 'email', 'string'],
    ['', 'password_hash ?', 'string'], ['UQ', 'google_id ?', 'string', true],
    ['', 'role', 'LEARNER | ADMIN'], ['', 'is_verified', 'bool'],
    ['', 'two_factor_enabled', 'bool', true],
    ['', 'status', 'ACTIVE | SUSPENDED'], ['', 'locked_until ?', 'date'],
    ['', 'failed_login_attempts', 'int', true],
    ['', 'theme', 'LIGHT | DARK | SYSTEM', true],
    ['', 'animation_speed', 'number (0.25–4)', true],
    ['', 'created_at', 'date'] ] },
  AUDIT_LOG: { x: COL.a, y: 594, w: 236, rows: [
    ['PK', 'log_id', 'ObjectId'], ['FK', 'admin_id', 'ObjectId'], ['', 'action', 'string'],
    ['', 'target_type', 'string'], ['', 'target_id', 'ObjectId'], ['', 'created_at', 'date'] ] },

  DATASET: { x: COL.b, y: 90, rows: [
    ['PK', 'dataset_id', 'ObjectId'], ['FK', 'owner_id ?', 'ObjectId'], ['', 'name', 'string'],
    ['', 'file_ref', 'GridFS id'], ['', 'row_count', 'int'], ['', 'columns', 'string[]'], ['', 'uploaded_at', 'date'] ] },
  BOOKMARK: { x: COL.b, y: 296, rows: [
    ['PK', 'bookmark_id', 'ObjectId'], ['FK', 'user_id', 'ObjectId'], ['FK', 'algorithm_id', 'ObjectId'], ['', 'created_at', 'date'] ] },
  FEEDBACK: { x: COL.b, y: 410, rows: [
    ['PK', 'feedback_id', 'ObjectId'], ['FK', 'user_id ?', 'ObjectId'], ['FK', 'algorithm_id', 'ObjectId'],
    ['', 'type', 'RATING | BUG | SUGGESTION'], ['', 'rating ?', 'int (1-5)'], ['', 'message ?', 'string'],
    ['', 'status', 'OPEN | IN_REVIEW | RESOLVED'], ['', 'created_at', 'date'] ] },
  SIMULATION_RUN: { x: COL.b, y: 608, rows: [
    ['PK', 'run_id', 'ObjectId'], ['FK', 'user_id', 'ObjectId'], ['FK', 'algorithm_id', 'ObjectId'],
    ['', 'input_size', 'int'], ['', 'total_steps', 'int'], ['', 'steps_viewed', 'int'],
    ['', 'reached_end', 'bool'], ['', 'started_at', 'date'] ] },
  EXPORT: { x: COL.b, y: 806, rows: [
    ['PK', 'export_id', 'ObjectId'], ['FK', 'user_id', 'ObjectId'], ['FK', 'algorithm_id', 'ObjectId'],
    ['', 'format', 'PNG | SVG | CSV | GIF'], ['', 'step ?', 'int'], ['', 'created_at', 'date'] ] },

  COURSE: { x: COL.c, y: 90, w: 236, rows: [
    ['PK', 'course_id', 'ObjectId'], ['UQ', 'code', 'string'], ['', 'name', 'string'],
    ['', 'display_order', 'int'], ['', 'is_published', 'bool'] ] },
  TOPIC: { x: COL.c, y: 236, w: 236, rows: [
    ['PK', 'topic_id', 'ObjectId'], ['FK', 'course_id', 'ObjectId'], ['', 'name', 'string'],
    ['', 'display_order', 'int'], ['', 'is_published', 'bool'] ] },
  ALGORITHM: { x: COL.c, y: 382, w: 236, rows: [
    ['PK', 'algorithm_id', 'ObjectId'], ['FK', 'topic_id', 'ObjectId'], ['', 'name', 'string'],
    ['UQ', 'slug', 'string'], ['', 'summary', 'string'], ['', 'pseudocode', 'string'],
    ['', 'time_best', 'string'], ['', 'time_average', 'string'], ['', 'time_worst', 'string'],
    ['', 'space_complexity', 'string'], ['', 'difficulty', 'BEGINNER | INTERM. | ADVANCED'],
    ['', 'max_input_size', 'int'], ['', 'is_published', 'bool'],
    ['', 'guest_access', 'bool', true] ] },

  ALGORITHM_PARAMETER: { x: COL.d, y: 420, rows: [
    ['PK', 'param_id', 'ObjectId'], ['FK', 'algorithm_id', 'ObjectId'], ['', 'name', 'string'],
    ['', 'data_type', 'string'], ['', 'default_value', 'any'], ['', 'min_value ?', 'number'],
    ['', 'max_value ?', 'number'], ['', 'options ?', 'string[]'] ] },
  PRESET_EXAMPLE: { x: COL.d, y: 640, rows: [
    ['PK', 'preset_id', 'ObjectId'], ['FK', 'algorithm_id', 'ObjectId'], ['', 'title', 'string'],
    ['', 'input_data', 'object'], ['', 'parameter_values', 'object'], ['', 'expected_output ?', 'object'] ] },
};

// Links. One side is the parent (usually "one"), the other the child ("many").
// ends: 'one' (exactly one), 'zeroOne' (zero or one), 'many' (zero or many)
// route: 'v' = vertical between stacked cards; 'h' = horizontal via bus x (optional), with
// fromY / toRow choosing where the line attaches.
const LINKS = [
  { from: 'USER', to: 'AUTH_TOKEN', route: 'up', fromEnd: 'one', toEnd: 'many', label: 'has' },
  { from: 'USER', to: 'AUDIT_LOG', route: 'down', fromEnd: 'one', toEnd: 'many', label: 'admin performs' },
  { from: 'USER', fromRow: 0, to: 'DATASET', toRow: 'owner_id ?', bus: 300, fromEnd: 'zeroOne', toEnd: 'many', label: 'uploads' },
  { from: 'USER', to: 'BOOKMARK', toRow: 'user_id', fromEnd: 'one', toEnd: 'many', label: 'saves' },
  { from: 'USER', to: 'FEEDBACK', toRow: 'user_id ?', fromEnd: 'zeroOne', toEnd: 'many', label: 'submits' },
  { from: 'USER', fromRow: 'theme', to: 'SIMULATION_RUN', toRow: 'user_id', bus: 296, fromEnd: 'one', toEnd: 'many', label: 'performs' },
  { from: 'USER', fromRow: 'animation_speed', to: 'EXPORT', toRow: 'user_id', bus: 282, fromEnd: 'one', toEnd: 'many', label: 'creates' },

  { from: 'ALGORITHM', fromRow: 0, to: 'BOOKMARK', toRow: 'algorithm_id', bus: 625, fromEnd: 'one', toEnd: 'many', label: 'refers to' },
  { from: 'ALGORITHM', to: 'FEEDBACK', toRow: 'algorithm_id', fromEnd: 'one', toEnd: 'many', label: 'about' },
  { from: 'ALGORITHM', fromRow: 'max_input_size', to: 'SIMULATION_RUN', toRow: 'algorithm_id', bus: 640, fromEnd: 'one', toEnd: 'many', label: 'of' },
  { from: 'ALGORITHM', fromRow: 'is_published', to: 'EXPORT', toRow: 'algorithm_id', bus: 656, fromEnd: 'one', toEnd: 'many', label: 'from' },

  { from: 'COURSE', to: 'TOPIC', route: 'down', fromEnd: 'one', toEnd: 'many', label: 'contains' },
  { from: 'TOPIC', to: 'ALGORITHM', route: 'down', fromEnd: 'one', toEnd: 'many', label: 'contains' },
  { from: 'ALGORITHM', to: 'ALGORITHM_PARAMETER', toRow: 'algorithm_id', fromEnd: 'one', toEnd: 'many', label: 'has' },
  { from: 'ALGORITHM', fromRow: 'max_input_size', to: 'PRESET_EXAMPLE', toRow: 'algorithm_id', bus: 980, fromEnd: 'one', toEnd: 'many', label: 'has' },
];

const NOTES = [
  'BOOKMARK: one per (user_id, algorithm_id)',
  'DATASET: owner_id empty = built-in dataset',
  'AUDIT_LOG.admin_id: users with role ADMIN',
  'SIMULATION_RUN, EXPORT: logged-in learners only',
  'AUTH_TOKEN: auto-deleted after expires_at (TTL)',
  'FEEDBACK.user_id: emptied if the user is deleted',
  'USER: 5 failed logins → locked for 15 min',
  'USER.password_hash empty: Google-only account',
  'ALGORITHM.guest_access: open without an account (presets only)',
  'Highlighted rows: added in v2',
];

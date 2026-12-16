import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const DB_PATH = path.join(DATA_DIR, 'physics_arena.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  initSchema(db);
  dbInstance = db;
  return db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
      password_hash TEXT NOT NULL,
      must_change_password INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS academic_years (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS physics_units (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_year_id INTEGER NOT NULL,
      unit_number INTEGER NOT NULL CHECK (unit_number BETWEEN 1 AND 5),
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      syllabus TEXT NOT NULL DEFAULT '',
      learning_materials_json TEXT NOT NULL DEFAULT '[]',
      UNIQUE (academic_year_id, unit_number),
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      user_id INTEGER PRIMARY KEY,
      register_number TEXT NOT NULL UNIQUE,
      academic_year_id INTEGER NOT NULL,
      dob_hash TEXT NOT NULL,
      total_points INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      last_active_date TEXT,
      total_challenges INTEGER NOT NULL DEFAULT 0,
      total_correct INTEGER NOT NULL DEFAULT 0,
      total_answered INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id)
    );

    CREATE TABLE IF NOT EXISTS faculty_profiles (
      user_id INTEGER PRIMARY KEY,
      department TEXT NOT NULL DEFAULT 'Department of Physics',
      designation TEXT NOT NULL DEFAULT 'Assistant Professor',
      assigned_year_ids_json TEXT NOT NULL DEFAULT '[]',
      assigned_unit_ids_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_year_id INTEGER NOT NULL,
      unit_id INTEGER NOT NULL,
      category TEXT NOT NULL CHECK (category IN (
        'physics_quiz',
        'equation_challenge',
        'numerical_challenge',
        'true_false',
        'match_formula',
        'abbreviation'
      )),
      difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'difficult')),
      subtype TEXT,
      prompt TEXT NOT NULL,
      formula_latex TEXT,
      given_values_json TEXT NOT NULL DEFAULT '[]',
      required_quantity TEXT,
      correct_answer TEXT NOT NULL,
      numerical_tolerance REAL NOT NULL DEFAULT 2.0,
      expected_unit TEXT,
      options_json TEXT NOT NULL DEFAULT '[]',
      pairs_json TEXT NOT NULL DEFAULT '[]',
      explanation TEXT NOT NULL,
      step_by_step_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'pending_approval', 'published')),
      created_by INTEGER,
      approved_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
      FOREIGN KEY (unit_id) REFERENCES physics_units(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS document_imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      file_type TEXT NOT NULL,
      academic_year_id INTEGER NOT NULL,
      unit_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      uploaded_by INTEGER NOT NULL,
      extracted_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'published')),
      raw_preview_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
      FOREIGN KEY (unit_id) REFERENCES physics_units(id),
      FOREIGN KEY (uploaded_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS challenge_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      academic_year_id INTEGER NOT NULL,
      unit_id INTEGER,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      question_count INTEGER NOT NULL,
      timer_seconds INTEGER NOT NULL,
      is_daily INTEGER NOT NULL DEFAULT 0,
      daily_type TEXT,
      question_ids_json TEXT NOT NULL,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      submitted_at TEXT,
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
      correct_count INTEGER NOT NULL DEFAULT 0,
      wrong_count INTEGER NOT NULL DEFAULT 0,
      unanswered_count INTEGER NOT NULL DEFAULT 0,
      academic_marks INTEGER NOT NULL DEFAULT 0,
      max_academic_marks INTEGER NOT NULL DEFAULT 0,
      points_awarded INTEGER NOT NULL DEFAULT 0,
      accuracy_pct REAL NOT NULL DEFAULT 0,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      client_submission_id TEXT,
      source_platform TEXT NOT NULL DEFAULT 'web',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
      FOREIGN KEY (unit_id) REFERENCES physics_units(id)
    );

    CREATE TABLE IF NOT EXISTS student_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      selected_answer TEXT NOT NULL DEFAULT '',
      is_correct INTEGER NOT NULL DEFAULT 0,
      answer_status TEXT NOT NULL CHECK (answer_status IN ('correct', 'wrong', 'unanswered')),
      time_spent_seconds INTEGER NOT NULL DEFAULT 0,
      points_earned INTEGER NOT NULL DEFAULT 0,
      UNIQUE (session_id, question_id),
      FOREIGN KEY (session_id) REFERENCES challenge_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS points_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      session_id INTEGER,
      daily_challenge_id INTEGER,
      points INTEGER NOT NULL,
      reason TEXT NOT NULL,
      kolkata_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (session_id) REFERENCES challenge_sessions(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS daily_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kolkata_date TEXT NOT NULL,
      daily_type TEXT NOT NULL CHECK (daily_type IN ('question', 'equation', 'numerical', 'five_quiz')),
      title TEXT NOT NULL,
      question_ids_json TEXT NOT NULL,
      reward_bonus INTEGER NOT NULL DEFAULT 50,
      published_by INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (kolkata_date, daily_type)
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      threshold_type TEXT NOT NULL,
      threshold_value INTEGER NOT NULL,
      icon_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS student_achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      achievement_id INTEGER NOT NULL,
      unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, achievement_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_year_id INTEGER NOT NULL,
      unit_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      duration_label TEXT NOT NULL DEFAULT '12:40',
      video_url TEXT NOT NULL,
      topic_tag TEXT NOT NULL DEFAULT 'Lecture',
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
      FOREIGN KEY (unit_id) REFERENCES physics_units(id)
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      target_year_id INTEGER,
      priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'important')),
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      reset_token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS simulation_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      sim_id TEXT NOT NULL,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, sim_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_questions_lookup ON questions(academic_year_id, unit_id, category, difficulty, status);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON challenge_sessions(user_id, status, submitted_at);
    CREATE INDEX IF NOT EXISTS idx_points_user_date ON points_transactions(user_id, kolkata_date);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
  `);

  // Safe migration for existing SQLite databases created before client_submission_id
  const sessionCols = db.prepare(`PRAGMA table_info(challenge_sessions)`).all() as Array<{ name: string }>;
  const colNames = new Set(sessionCols.map((c) => c.name));
  if (!colNames.has('client_submission_id')) {
    db.exec(`ALTER TABLE challenge_sessions ADD COLUMN client_submission_id TEXT;`);
  }
  if (!colNames.has('source_platform')) {
    db.exec(`ALTER TABLE challenge_sessions ADD COLUMN source_platform TEXT NOT NULL DEFAULT 'web';`);
  }
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_client_sub
    ON challenge_sessions(user_id, client_submission_id)
    WHERE client_submission_id IS NOT NULL;
  `);
}

export function writeAuditLog(
  db: DatabaseSync,
  entry: {
    userId?: number | null;
    action: string;
    entityType: string;
    entityId?: string | number | null;
    details?: string;
    ipAddress?: string;
  }
): void {
  db.prepare(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    entry.userId ?? null,
    entry.action,
    entry.entityType,
    entry.entityId != null ? String(entry.entityId) : null,
    entry.details ?? '',
    entry.ipAddress ?? ''
  );
}

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import pg from 'pg';

export type SqlParam = string | number | boolean | null | undefined | Buffer;

export interface ExecuteResult<T extends object = Record<string, unknown>> {
  rowCount: number;
  rows: T[];
}

export interface DbClient {
  dialect: 'sqlite' | 'postgres';
  query<T extends object = Record<string, unknown>>(
    sql: string,
    params?: readonly SqlParam[]
  ): Promise<T[]>;
  queryOne<T extends object = Record<string, unknown>>(
    sql: string,
    params?: readonly SqlParam[]
  ): Promise<T | undefined>;
  execute<T extends object = Record<string, unknown>>(
    sql: string,
    params?: readonly SqlParam[]
  ): Promise<ExecuteResult<T>>;
  insertReturningId(sql: string, params?: readonly SqlParam[]): Promise<number>;
  exec(sql: string): Promise<void>;
}

export interface AppDatabase extends DbClient {
  prepare(sql: string): {
    all(...params: readonly SQLInputValue[]): unknown[];
    get(...params: readonly SQLInputValue[]): unknown | undefined;
    run(...params: readonly SQLInputValue[]): { changes: number; lastInsertRowid: number | bigint };
  };
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface AuthUser {
  id: number;
  userCode: string;
  name: string;
  email: string;
  role: 'student' | 'faculty' | 'admin';
  mustChangePassword: boolean;
  isActive?: boolean;
  registerNumber?: string;
  academicYearId?: number;
  academicYearName?: string;
  department?: string;
  designation?: string;
  assignedYearIds?: number[];
  assignedUnitIds?: number[];
}

const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const DB_PATH = path.join(DATA_DIR, 'physics_arena.db');

let dbInstance: AppDatabase | null = null;

function translatePgSqlToSqlite(
  sql: string,
  params: readonly SqlParam[] = []
): { sql: string; params: SQLInputValue[] } {
  let translated = sql
    .replace(/\bFOR\s+UPDATE(\s+SKIP\s+LOCKED)?/gi, '')
    .replace(/::\s*(date|timestamptz|timestamp|numeric|bigint|integer|text)\b/gi, '')
    .replace(/CURRENT_TIMESTAMP\s*-\s*INTERVAL\s*'1 hour'/gi, "datetime('now', '-1 hour')")
    .replace(/CURRENT_TIMESTAMP\s*\+\s*\$\d+/gi, "datetime('now')")
    .replace(/date_trunc\('month',\s*CURRENT_TIMESTAMP\)/gi, "datetime('now', 'start of month')")
    .replace(/to_char\(([^,]+),\s*'YYYY-MM'\)/gi, 'substr($1, 1, 7)')
    .replace(/\(([^()]+)::date\)/gi, 'date($1)')
    .replace(/\bEXCLUDED\./g, 'excluded.');

  const orderedParams: SQLInputValue[] = [];
  translated = translated.replace(/\$(\d+)/g, (_match, idxStr: string) => {
    const idx = Number(idxStr) - 1;
    const val = params[idx];
    orderedParams.push(val == null ? null : typeof val === 'boolean' ? (val ? 1 : 0) : val);
    return '?';
  });

  translated = translated.replace(/(\b[a-zA-Z_]+\.submitted_at)\s*::\s*date/gi, 'date($1)');
  return { sql: translated, params: orderedParams };
}

function createSqliteAppDatabase(sqlite: DatabaseSync): AppDatabase {
  const base: DbClient = {
    dialect: 'sqlite',
    async query<T extends object = Record<string, unknown>>(
      sql: string,
      params: readonly SqlParam[] = []
    ): Promise<T[]> {
      const converted = translatePgSqlToSqlite(sql, params);
      return sqlite.prepare(converted.sql).all(...converted.params) as unknown as T[];
    },
    async queryOne<T extends object = Record<string, unknown>>(
      sql: string,
      params: readonly SqlParam[] = []
    ): Promise<T | undefined> {
      const converted = translatePgSqlToSqlite(sql, params);
      return sqlite.prepare(converted.sql).get(...converted.params) as unknown as T | undefined;
    },
    async execute<T extends object = Record<string, unknown>>(
      sql: string,
      params: readonly SqlParam[] = []
    ): Promise<ExecuteResult<T>> {
      const converted = translatePgSqlToSqlite(sql, params);
      if (/\bRETURNING\b/i.test(sql)) {
        const rows = sqlite.prepare(converted.sql).all(...converted.params) as unknown as T[];
        return { rowCount: rows.length, rows };
      }
      const result = sqlite.prepare(converted.sql).run(...converted.params);
      return { rowCount: Number(result.changes ?? 0), rows: [] };
    },
    async insertReturningId(sql: string, params: readonly SqlParam[] = []): Promise<number> {
      const stripped = sql.replace(/\s+RETURNING\s+id\s*$/i, '');
      const converted = translatePgSqlToSqlite(stripped, params);
      const result = sqlite.prepare(converted.sql).run(...converted.params);
      return Number(result.lastInsertRowid);
    },
    async exec(sql: string): Promise<void> {
      sqlite.exec(sql);
    },
  };

  return {
    ...base,
    prepare(sql: string) {
      return sqlite.prepare(sql) as AppDatabase['prepare'] extends (sql: string) => infer T ? T : never;
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(base);
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    async close(): Promise<void> {
      sqlite.close();
    },
  };
}

export function getDb(): AppDatabase {
  if (dbInstance) return dbInstance;

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    const pool = new pg.Pool({ connectionString: databaseUrl });
    const base: DbClient = {
      dialect: 'postgres',
      async query<T extends object = Record<string, unknown>>(sql: string, params: readonly SqlParam[] = []) {
        const result = await pool.query(sql, [...params]);
        return result.rows as unknown as T[];
      },
      async queryOne<T extends object = Record<string, unknown>>(sql: string, params: readonly SqlParam[] = []) {
        const result = await pool.query(sql, [...params]);
        return result.rows[0] as unknown as T | undefined;
      },
      async execute<T extends object = Record<string, unknown>>(sql: string, params: readonly SqlParam[] = []) {
        const result = await pool.query(sql, [...params]);
        return { rowCount: result.rowCount ?? 0, rows: (result.rows ?? []) as unknown as T[] };
      },
      async insertReturningId(sql, params = []) {
        const result = await pool.query(sql, [...params]);
        return Number(result.rows[0]?.id);
      },
      async exec(sql) {
        await pool.query(sql);
      },
    };
    dbInstance = {
      ...base,
      prepare() {
        throw new Error('Prepared SQLite statements are unavailable when using PostgreSQL.');
      },
      async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const tx: DbClient = {
            dialect: 'postgres',
            async query<T extends object = Record<string, unknown>>(sql: string, params: readonly SqlParam[] = []) {
              const result = await client.query(sql, [...params]);
              return result.rows as unknown as T[];
            },
            async queryOne<T extends object = Record<string, unknown>>(sql: string, params: readonly SqlParam[] = []) {
              const result = await client.query(sql, [...params]);
              return result.rows[0] as unknown as T | undefined;
            },
            async execute<T extends object = Record<string, unknown>>(sql: string, params: readonly SqlParam[] = []) {
              const result = await client.query(sql, [...params]);
              return { rowCount: result.rowCount ?? 0, rows: (result.rows ?? []) as unknown as T[] };
            },
            async insertReturningId(sql, params = []) {
              const result = await client.query(sql, [...params]);
              return Number(result.rows[0]?.id);
            },
            async exec(sql) {
              await client.query(sql);
            },
          };
          const result = await fn(tx);
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      },
      async close(): Promise<void> {
        await pool.end();
      },
    };
  } else {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const sqlite = new DatabaseSync(DB_PATH);
    sqlite.exec('PRAGMA foreign_keys = ON;');
    sqlite.exec('PRAGMA journal_mode = WAL;');
    initSchema(sqlite);
    dbInstance = createSqliteAppDatabase(sqlite);
  }
  return dbInstance;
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
      password_changed_at TEXT NOT NULL DEFAULT (datetime('now')),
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
      unit_number INTEGER NOT NULL CHECK (unit_number >= 1),
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      syllabus TEXT NOT NULL DEFAULT '',
      learning_materials_json TEXT NOT NULL DEFAULT '[]',
      is_hidden INTEGER NOT NULL DEFAULT 0,
      UNIQUE (academic_year_id, unit_number),
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      user_id INTEGER PRIMARY KEY,
      register_number TEXT NOT NULL UNIQUE,
      department TEXT,
      academic_year_id INTEGER NOT NULL,
      dob_hash TEXT NOT NULL,
      total_points INTEGER NOT NULL DEFAULT 0,
      coins INTEGER NOT NULL DEFAULT 0,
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

    CREATE TABLE IF NOT EXISTS study_materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_year_id INTEGER NOT NULL,
      unit_id INTEGER,
      semester TEXT,
      topic TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      source_filename TEXT NOT NULL DEFAULT '',
      file_type TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      uploaded_by INTEGER,
      reviewed_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
      FOREIGN KEY (unit_id) REFERENCES physics_units(id) ON DELETE SET NULL,
      FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS question_import_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_year_id INTEGER NOT NULL,
      unit_id INTEGER,
      semester TEXT,
      topic TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('physics_quiz', 'true_false')),
      difficulty TEXT CHECK (difficulty IN ('easy', 'medium', 'difficult')),
      prompt TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_answer TEXT,
      explanation TEXT,
      source_filename TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'rejected')),
      published_question_id INTEGER,
      uploaded_by INTEGER,
      reviewed_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
      FOREIGN KEY (unit_id) REFERENCES physics_units(id) ON DELETE SET NULL,
      FOREIGN KEY (published_question_id) REFERENCES questions(id) ON DELETE SET NULL,
      FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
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
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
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

    CREATE TABLE IF NOT EXISTS ai_conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_by INTEGER NOT NULL,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_type TEXT NOT NULL CHECK (job_type IN (
        'assistant',
        'question_generation',
        'document_analysis',
        'performance',
        'recommendations',
        'report'
      )),
      status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
      requested_by INTEGER NOT NULL,
      conversation_id INTEGER,
      input_json TEXT NOT NULL,
      result_json TEXT,
      error_code TEXT,
      error_message TEXT,
      model TEXT,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      estimated_cost_usd REAL,
      cancel_requested INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT,
      completed_at TEXT,
      FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ai_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL,
      original_filename TEXT NOT NULL,
      file_hash TEXT NOT NULL,
      file_type TEXT NOT NULL,
      extracted_characters INTEGER NOT NULL DEFAULT 0,
      uploaded_by INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (job_id) REFERENCES ai_jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_generated_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL,
      document_id INTEGER,
      source TEXT NOT NULL CHECK (source IN ('generated', 'document')),
      academic_year_id INTEGER NOT NULL,
      unit_id INTEGER NOT NULL,
      question_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'rejected')),
      duplicate_of INTEGER,
      created_by INTEGER NOT NULL,
      published_question_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      FOREIGN KEY (job_id) REFERENCES ai_jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (document_id) REFERENCES ai_documents(id) ON DELETE SET NULL,
      FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
      FOREIGN KEY (unit_id) REFERENCES physics_units(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (published_question_id) REFERENCES questions(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL UNIQUE,
      model TEXT NOT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      estimated_cost_usd REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (job_id) REFERENCES ai_jobs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL,
      student_user_id INTEGER NOT NULL,
      unit_id INTEGER NOT NULL,
      recommendation_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'disabled')),
      baseline_accuracy REAL NOT NULL DEFAULT 0,
      reviewed_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      FOREIGN KEY (job_id) REFERENCES ai_jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (unit_id) REFERENCES physics_units(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_questions_lookup ON questions(academic_year_id, unit_id, category, difficulty, status);
    CREATE INDEX IF NOT EXISTS idx_study_materials_year_status ON study_materials(academic_year_id, status);
    CREATE INDEX IF NOT EXISTS idx_question_import_status ON question_import_drafts(status, academic_year_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON challenge_sessions(user_id, status, submitted_at);
    CREATE INDEX IF NOT EXISTS idx_points_user_date ON points_transactions(user_id, kolkata_date);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_jobs_status_created ON ai_jobs(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_jobs_requester_created ON ai_jobs(requested_by, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON ai_messages(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_questions_review ON ai_generated_questions(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_recommendations_review ON ai_recommendations(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_recommendations_student ON ai_recommendations(student_user_id, unit_id);
  `);

  const videoCols = db.prepare(`PRAGMA table_info(videos)`).all() as Array<{ name: string }>;
  if (!videoCols.some((column) => column.name === 'status')) {
    db.exec(`ALTER TABLE videos ADD COLUMN status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published'));`);
  }

  // Safe migration for existing SQLite databases created before client_submission_id
  const sessionCols = db.prepare(`PRAGMA table_info(challenge_sessions)`).all() as Array<{ name: string }>;
  const colNames = new Set(sessionCols.map((c) => c.name));
  if (!colNames.has('client_submission_id')) {
    db.exec(`ALTER TABLE challenge_sessions ADD COLUMN client_submission_id TEXT;`);
  }
  if (!colNames.has('source_platform')) {
    db.exec(`ALTER TABLE challenge_sessions ADD COLUMN source_platform TEXT NOT NULL DEFAULT 'web';`);
  }
  const studentProfileCols = db.prepare(`PRAGMA table_info(student_profiles)`).all() as Array<{ name: string }>;
  if (!studentProfileCols.some((column) => column.name === 'department')) {
    db.exec(`ALTER TABLE student_profiles ADD COLUMN department TEXT;`);
  }
  if (!studentProfileCols.some((column) => column.name === 'coins')) {
    db.exec(`ALTER TABLE student_profiles ADD COLUMN coins INTEGER NOT NULL DEFAULT 0;`);
    db.exec(`UPDATE student_profiles SET coins = total_correct * 10 WHERE coins = 0;`);
  }
  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  if (!userCols.some((column) => column.name === 'password_changed_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN password_changed_at TEXT;`);
  }
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS users_password_changed_at_insert
    AFTER INSERT ON users
    WHEN NEW.password_changed_at IS NULL
    BEGIN
      UPDATE users SET password_changed_at = datetime('now') WHERE id = NEW.id;
    END;
  `);
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_client_sub
    ON challenge_sessions(user_id, client_submission_id)
    WHERE client_submission_id IS NOT NULL;
  `);

  const physicsUnitsTable = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'physics_units'`)
    .get() as { sql: string } | undefined;
  if (physicsUnitsTable?.sql.includes('unit_number BETWEEN 1 AND 5')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    let transactionStarted = false;
    try {
      db.exec('BEGIN IMMEDIATE;');
      transactionStarted = true;
      db.exec(`
        CREATE TABLE physics_units_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          academic_year_id INTEGER NOT NULL,
          unit_number INTEGER NOT NULL CHECK (unit_number >= 1),
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          syllabus TEXT NOT NULL DEFAULT '',
          learning_materials_json TEXT NOT NULL DEFAULT '[]',
          is_hidden INTEGER NOT NULL DEFAULT 0,
          UNIQUE (academic_year_id, unit_number),
          FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE
        );
        INSERT INTO physics_units_new (
          id, academic_year_id, unit_number, name, description, syllabus, learning_materials_json,
          is_hidden
        )
        SELECT id, academic_year_id, unit_number, name, description, syllabus, learning_materials_json,
               0
        FROM physics_units;
        DROP TABLE physics_units;
        ALTER TABLE physics_units_new RENAME TO physics_units;
      `);
      db.exec('COMMIT;');
      transactionStarted = false;
    } catch (error) {
      if (transactionStarted) {
        db.exec('ROLLBACK;');
      }
      throw error;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
  const physicsUnitCols = db.prepare('PRAGMA table_info(physics_units)').all() as Array<{ name: string }>;
  if (!physicsUnitCols.some((column) => column.name === 'is_hidden')) {
    db.exec('ALTER TABLE physics_units ADD COLUMN is_hidden INTEGER NOT NULL DEFAULT 0;');
  }
}

export async function initDatabase(db: AppDatabase): Promise<void> {
  if (db.dialect === 'postgres') {
    const migrationPath = path.resolve(process.cwd(), 'supabase', 'migrations', '0001_initial_schema.sql');
    if (fs.existsSync(migrationPath)) {
      await db.exec(fs.readFileSync(migrationPath, 'utf8'));
    }
  }
}

export async function closeDb(): Promise<void> {
  if (!dbInstance) return;
  await dbInstance.close();
  dbInstance = null;
}

export function isUniqueConstraintError(error: unknown, _constraintNames?: readonly string[]): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; message?: unknown };
  if (record.code === '23505' || record.code === 'SQLITE_CONSTRAINT_UNIQUE') return true;
  return typeof record.message === 'string' &&
    (/unique constraint/i.test(record.message) || /duplicate key/i.test(record.message));
}

export async function writeAuditLog(
  db: DbClient,
  entry: {
    userId?: number | null;
    action: string;
    entityType: string;
    entityId?: string | number | null;
    details?: string;
    ipAddress?: string;
  }
): Promise<void> {
  await db.execute(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      entry.userId ?? null,
      entry.action,
      entry.entityType,
      entry.entityId != null ? String(entry.entityId) : null,
      entry.details ?? '',
      entry.ipAddress ?? '',
    ]
  );
}

/**
 * Helper to fetch a full AuthUser record from PostgreSQL.
 */
export async function getAuthUserById(db: DbClient, id: number): Promise<AuthUser | null> {
  const row = await db.queryOne<Record<string, unknown>>(
    `SELECT u.id, u.user_code, u.name, u.email, u.role, u.must_change_password, u.is_active,
            sp.register_number, sp.academic_year_id, ay.name AS academic_year_name,
            COALESCE(fp.department, sp.department) AS department,
            fp.designation, fp.assigned_year_ids_json, fp.assigned_unit_ids_json
     FROM users u
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     LEFT JOIN academic_years ay ON ay.id = sp.academic_year_id
     LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
     WHERE u.id = $1 AND u.is_active = 1`,
    [id]
  );

  if (!row) return null;

  return {
    id: Number(row.id),
    userCode: String(row.user_code),
    name: String(row.name),
    email: String(row.email),
    role: row.role as AuthUser['role'],
    mustChangePassword: Boolean(row.must_change_password),
    registerNumber: row.register_number ? String(row.register_number) : undefined,
    academicYearId: row.academic_year_id ? Number(row.academic_year_id) : undefined,
    academicYearName: row.academic_year_name ? String(row.academic_year_name) : undefined,
    department: row.department ? String(row.department) : undefined,
    designation: row.designation ? String(row.designation) : undefined,
    assignedYearIds: row.assigned_year_ids_json
      ? (JSON.parse(String(row.assigned_year_ids_json)) as number[])
      : undefined,
    assignedUnitIds: row.assigned_unit_ids_json
      ? (JSON.parse(String(row.assigned_unit_ids_json)) as number[])
      : undefined,
  };
}

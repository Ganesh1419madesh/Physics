import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';
import {
  SEED_QUESTIONS,
  SEED_UNITS,
  SEED_YEARS,
  REFERENCE_EQUATION_QUESTIONS,
  REFERENCE_FORMULA_QUESTIONS,
  SOUND_DOCX_QUESTIONS,
  SOUND_DOCX_TOPICS,
} from './seedData.ts';
import { getKolkataDateKey } from '../../frontend/src/shared/physicsRules.ts';

export function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const yearCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM academic_years').get() as { cnt: number };
  if (yearCountRow.cnt > 0) {
    applyStudyContentMigrations(db);
    // Ensure required student account and today's daily challenges exist even on existing DBs
    ensureRequestedStudentAccount(db);
    ensureTodayDailyChallenges(db);
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const yearIdMap = new Map<string, number>();
    const insertYear = db.prepare(
      'INSERT INTO academic_years (code, name, description, sort_order) VALUES (?, ?, ?, ?)'
    );
    for (const y of SEED_YEARS) {
      const res = insertYear.run(y.code, y.name, y.description, y.sortOrder);
      yearIdMap.set(y.code, Number(res.lastInsertRowid));
    }

    const unitIdMap = new Map<string, number>();
    const insertUnit = db.prepare(
      `INSERT INTO physics_units (academic_year_id, unit_number, name, description, syllabus, learning_materials_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const u of SEED_UNITS) {
      const yId = yearIdMap.get(u.yearCode)!;
      const res = insertUnit.run(
        yId,
        u.unitNumber,
        u.name,
        u.description,
        u.syllabus,
        JSON.stringify(u.materials)
      );
      unitIdMap.set(`${u.yearCode}-${u.unitNumber}`, Number(res.lastInsertRowid));
    }

    const insertUser = db.prepare(
      `INSERT INTO users (user_code, name, email, role, password_hash, must_change_password, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    );

    // Admin account: uses ADMIN_DEFAULT_PASSCODE env var if set, otherwise awaits first-run Admin setup/claim
    const envAdminPass = process.env.ADMIN_DEFAULT_PASSCODE?.trim();
    const adminHash = envAdminPass ? hashPassword(envAdminPass) : '';
    const adminRes = insertUser.run(
      'ADMIN001',
      'Prof. Meenakshi Sundaram',
      'hod.physics@college.edu',
      'admin',
      adminHash,
      0
    );
    const adminId = Number(adminRes.lastInsertRowid);

    // Faculty account
    const facRes = insertUser.run(
      'FAC001',
      'Dr. Arvind Menon',
      'arvind.menon@college.edu',
      'faculty',
      hashPassword('Faculty@2026'),
      0
    );
    const facId = Number(facRes.lastInsertRowid);
    const ug1Id = yearIdMap.get('UG1')!;
    const ug2Id = yearIdMap.get('UG2')!;
    const ug3Id = yearIdMap.get('UG3')!;

    db.prepare(
      `INSERT INTO faculty_profiles (user_id, department, designation, assigned_year_ids_json, assigned_unit_ids_json)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      facId,
      'Department of Physics',
      'Associate Professor',
      JSON.stringify([ug1Id, ug2Id]),
      JSON.stringify([
        unitIdMap.get('UG1-1')!,
        unitIdMap.get('UG1-4')!,
        unitIdMap.get('UG1-5')!,
        unitIdMap.get('UG2-2')!,
        unitIdMap.get('UG2-3')!,
      ])
    );

    // Sample Students
    const todayKolkata = getKolkataDateKey();
    const students = [
      {
        code: 'BU24PHY001',
        name: 'Ananya Krishnan',
        email: 'ananya.k@college.edu',
        regNo: '24BSC101',
        yearId: ug1Id,
        dob: '2006-04-15',
        initialPass: '2006-04-15',
        mustChange: 1,
        points: 1180,
        streak: 4,
        challenges: 3,
        correct: 21,
        answered: 27,
      },
      {
        code: 'BU24PHY002',
        name: 'Karthik Subramanian',
        email: 'karthik.s@college.edu',
        regNo: '24BSC102',
        yearId: ug1Id,
        dob: '2006-08-21',
        initialPass: 'Physics@2026',
        mustChange: 0,
        points: 1640,
        streak: 7,
        challenges: 4,
        correct: 30,
        answered: 36,
      },
      {
        code: 'BU23PHY014',
        name: 'Divya Bharathi',
        email: 'divya.b@college.edu',
        regNo: '23BSC214',
        yearId: ug2Id,
        dob: '2005-03-10',
        initialPass: 'Physics@2026',
        mustChange: 0,
        points: 2150,
        streak: 11,
        challenges: 5,
        correct: 39,
        answered: 45,
      },
      {
        code: 'BU22PHY008',
        name: 'Rohan Venkat',
        email: 'rohan.v@college.edu',
        regNo: '22BSC308',
        yearId: ug3Id,
        dob: '2004-11-05',
        initialPass: 'Physics@2026',
        mustChange: 0,
        points: 1920,
        streak: 6,
        challenges: 4,
        correct: 35,
        answered: 41,
      },
      {
        code: 'BU24PHY005',
        name: 'Meera Nair',
        email: 'meera.n@college.edu',
        regNo: '24BSC105',
        yearId: ug1Id,
        dob: '2006-01-19',
        initialPass: '2006-01-19',
        mustChange: 1,
        points: 890,
        streak: 2,
        challenges: 2,
        correct: 16,
        answered: 20,
      },
      {
        code: 'BU240507',
        name: 'Student BU240507',
        email: 'bu240507@college.edu',
        regNo: 'BU240507',
        yearId: ug1Id,
        dob: '14/10/2006',
        initialPass: '14/10/2006',
        mustChange: 1,
        points: 0,
        streak: 0,
        challenges: 0,
        correct: 0,
        answered: 0,
      },
      {
        code: 'BUZ48587',
        name: 'Student BUZ48587',
        email: 'buz48587@college.edu',
        regNo: 'BUZ48587',
        yearId: ug1Id,
        dob: '14/10/2006',
        initialPass: '14/10/2006',
        mustChange: 1,
        points: 0,
        streak: 0,
        challenges: 0,
        correct: 0,
        answered: 0,
      },
    ];

    const studentUserIds: number[] = [];
    const insertStudentProfile = db.prepare(
      `INSERT INTO student_profiles (
        user_id, register_number, academic_year_id, dob_hash,
        total_points, current_streak, longest_streak, last_active_date,
        total_challenges, total_correct, total_answered
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const st of students) {
      const res = insertUser.run(
        st.code,
        st.name,
        st.email,
        'student',
        hashPassword(st.initialPass),
        st.mustChange
      );
      const uId = Number(res.lastInsertRowid);
      studentUserIds.push(uId);
      insertStudentProfile.run(
        uId,
        st.regNo,
        st.yearId,
        hashPassword(st.dob),
        st.points,
        st.streak,
        st.streak,
        todayKolkata,
        st.challenges,
        st.correct,
        st.answered
      );
    }

    // Questions
    const insertQuestion = db.prepare(
      `INSERT INTO questions (
        academic_year_id, unit_id, category, difficulty, subtype, prompt, formula_latex,
        given_values_json, required_quantity, correct_answer, numerical_tolerance, expected_unit,
        options_json, pairs_json, explanation, step_by_step_json, status, created_by, approved_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`
    );

    for (const q of SEED_QUESTIONS) {
      const yId = yearIdMap.get(q.yearCode)!;
      const uId = unitIdMap.get(`${q.yearCode}-${q.unitNumber}`)!;
      insertQuestion.run(
        yId,
        uId,
        q.category,
        q.difficulty,
        q.subtype ?? null,
        q.prompt,
        q.formulaLatex ?? null,
        JSON.stringify(q.givenValues ?? []),
        q.requiredQuantity ?? null,
        q.correctAnswer,
        q.numericalTolerance ?? 2.0,
        q.expectedUnit ?? null,
        JSON.stringify(q.options ?? []),
        JSON.stringify(q.pairs ?? []),
        q.explanation,
        JSON.stringify(q.stepByStep ?? []),
        facId,
        adminId
      );
    }

    // Achievements
    const achievements = [
      ['FIRST_SPARK', 'First Quantum Spark', 'Complete your very first Physics Arena challenge.', 'challenges', 1, 'Zap'],
      ['STREAK_3', '3-Day Lab Streak', 'Stay active for 3 consecutive days in Asia/Kolkata.', 'streak', 3, 'Flame'],
      ['STREAK_7', '7-Day Momentum', 'Maintain a 7-day learning streak.', 'streak', 7, 'Award'],
      ['POINTS_1000', 'Kilopoint Scholar', 'Accumulate 1,000+ total points across challenges.', 'points', 1000, 'Trophy'],
      ['POINTS_2000', 'Relativistic Master', 'Accumulate 2,000+ total points in Physics Arena.', 'points', 2000, 'Star'],
      ['ACCURACY_90', 'Precision Experimenter', 'Achieve 90% or higher accuracy in a challenge.', 'accuracy', 90, 'Target'],
    ];
    const insertAch = db.prepare(
      `INSERT INTO achievements (code, title, description, threshold_type, threshold_value, icon_name)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const achIdMap = new Map<string, number>();
    for (const a of achievements) {
      const res = insertAch.run(a[0], a[1], a[2], a[3], a[4], a[5]);
      achIdMap.set(a[0] as string, Number(res.lastInsertRowid));
    }

    // Unlock initial achievements for top seeded students
    db.prepare('INSERT INTO student_achievements (user_id, achievement_id) VALUES (?, ?)').run(
      studentUserIds[0],
      achIdMap.get('FIRST_SPARK')!
    );
    db.prepare('INSERT INTO student_achievements (user_id, achievement_id) VALUES (?, ?)').run(
      studentUserIds[0],
      achIdMap.get('STREAK_3')!
    );
    db.prepare('INSERT INTO student_achievements (user_id, achievement_id) VALUES (?, ?)').run(
      studentUserIds[0],
      achIdMap.get('POINTS_1000')!
    );
    db.prepare('INSERT INTO student_achievements (user_id, achievement_id) VALUES (?, ?)').run(
      studentUserIds[1],
      achIdMap.get('STREAK_7')!
    );
    db.prepare('INSERT INTO student_achievements (user_id, achievement_id) VALUES (?, ?)').run(
      studentUserIds[2],
      achIdMap.get('POINTS_2000')!
    );

    // Sample historical completed sessions & points transactions so reports/leaderboards are immediately rich
    const insertSession = db.prepare(
      `INSERT INTO challenge_sessions (
        user_id, academic_year_id, unit_id, category, difficulty, question_count, timer_seconds,
        is_daily, question_ids_json, started_at, submitted_at, status,
        correct_count, wrong_count, unanswered_count, academic_marks, max_academic_marks,
        points_awarded, accuracy_pct, time_taken_seconds
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, datetime('now', ?), datetime('now', ?), 'completed', ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertTx = db.prepare(
      `INSERT INTO points_transactions (user_id, session_id, points, reason, kolkata_date, created_at)
       VALUES (?, ?, ?, ?, ?, datetime('now', ?))`
    );

    const sampleHistory = [
      { sIdx: 0, yId: ug1Id, uId: unitIdMap.get('UG1-1')!, cat: 'physics_quiz', diff: 'easy', cnt: 10, c: 8, w: 2, u: 0, pts: 420, offset: '-2 days' },
      { sIdx: 0, yId: ug1Id, uId: unitIdMap.get('UG1-5')!, cat: 'equation_challenge', diff: 'medium', cnt: 10, c: 7, w: 2, u: 1, pts: 370, offset: '-1 days' },
      { sIdx: 0, yId: ug1Id, uId: unitIdMap.get('UG1-4')!, cat: 'true_false', diff: 'easy', cnt: 10, c: 7, w: 3, u: 0, pts: 380, offset: '-3 hours' },
      { sIdx: 1, yId: ug1Id, uId: unitIdMap.get('UG1-1')!, cat: 'numerical_challenge', diff: 'medium', cnt: 10, c: 8, w: 2, u: 0, pts: 420, offset: '-1 days' },
      { sIdx: 1, yId: ug1Id, uId: unitIdMap.get('UG1-3')!, cat: 'physics_quiz', diff: 'easy', cnt: 10, c: 9, w: 1, u: 0, pts: 460, offset: '-2 hours' },
      { sIdx: 2, yId: ug2Id, uId: unitIdMap.get('UG2-3')!, cat: 'physics_quiz', diff: 'medium', cnt: 10, c: 9, w: 1, u: 0, pts: 460, offset: '-4 hours' },
      { sIdx: 3, yId: ug3Id, uId: unitIdMap.get('UG3-1')!, cat: 'equation_challenge', diff: 'difficult', cnt: 10, c: 8, w: 2, u: 0, pts: 420, offset: '-5 hours' },
    ];

    for (const h of sampleHistory) {
      const sRes = insertSession.run(
        studentUserIds[h.sIdx],
        h.yId,
        h.uId,
        h.cat,
        h.diff,
        h.cnt,
        15,
        '[]',
        h.offset,
        h.offset,
        h.c,
        h.w,
        h.u,
        h.c,
        h.cnt,
        h.pts,
        Math.round((h.c / h.cnt) * 1000) / 10,
        118
      );
      insertTx.run(
        studentUserIds[h.sIdx],
        Number(sRes.lastInsertRowid),
        h.pts,
        `Completed ${h.cat}`,
        todayKolkata,
        h.offset
      );
    }

    // Learning Videos
    const videos = [
      [ug1Id, unitIdMap.get('UG1-1')!, 'Kepler Laws & Orbital Mechanics Visualized', 'Derivation of central-force conservation and planetary ellipses.', '14:20', 'https://www.youtube.com/embed/5c_lL6I3OaA', 'Mechanics'],
      [ug1Id, unitIdMap.get('UG1-4')!, 'Wave Interference & Michelson Interferometer', 'Coherent path difference, fringe shift, and precision metrology.', '18:05', 'https://www.youtube.com/embed/Iuv6hY6zsd0', 'Optics'],
      [ug2Id, unitIdMap.get('UG2-2')!, 'Maxwell Displacement Current & EM Waves', 'Connecting Gauss, Faraday, and Ampere-Maxwell equations into c = 1/sqrt(mu0 eps0).', '21:15', 'https://www.youtube.com/embed/K40lNL3KsJ4', 'Electrodynamics'],
      [ug3Id, unitIdMap.get('UG3-2')!, 'Bragg Diffraction & Reciprocal Lattice', 'X-ray crystallography and Miller planes in cubic crystals.', '16:45', 'https://www.youtube.com/embed/QHMzFUo0NL8', 'Solid State'],
    ];
    const insertVid = db.prepare(
      `INSERT INTO videos (academic_year_id, unit_id, title, description, duration_label, video_url, topic_tag, created_by, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published')`
    );
    for (const v of videos) {
      insertVid.run(v[0], v[1], v[2], v[3], v[4], v[5], v[6], facId);
    }

    // Announcements
    db.prepare(
      `INSERT INTO announcements (title, body, target_year_id, priority, created_by)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      'Department Physics Olympiad — Weekly Leaderboard Cup',
      'Complete daily challenges across Mechanics, Optics, and Quantum Physics before Sunday 11:59 PM IST to qualify for the monthly honor roll.',
      null,
      'important',
      adminId
    );
    db.prepare(
      `INSERT INTO announcements (title, body, target_year_id, priority, created_by)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      'UG First Year Lab: Simple Pendulum & Optics Viva Prep',
      'Review Units 2 and 4 in the Interactive Physics Lab Simulations before next week’s internal practical evaluation.',
      ug1Id,
      'normal',
      facId
    );

    // System Settings
    db.prepare('INSERT INTO system_settings (key, value_json) VALUES (?, ?)').run(
      'challenge_defaults',
      JSON.stringify({
        allowedCounts: [10, 15, 20, 25, 50],
        minTimerSeconds: 10,
        maxTimerSeconds: 50,
        defaultTimerSeconds: 15,
        warningSeconds: 5,
        maxScore: 1000,
        baseMaxScore: 950,
        finalSecondBonus: 50,
        correctPoints: 1000,
        wrongPoints: 0,
        unansweredPoints: 0,
        timezone: 'Asia/Kolkata',
      })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  applyStudyContentMigrations(db);
  ensureTodayDailyChallenges(db);
}

export function applyStudyContentMigrations(db: DatabaseSync): void {
  applySoundNotesMigration(db);
  applySoundDocumentImportMigration(db);
  applyPhysicsChallengeQuestionsMigration(db);
  applyPhysicsReferenceMigration(db);
}

export function applyPhysicsChallengeQuestionsMigration(db: DatabaseSync): void {
  const migrationId = 'seed-equation-and-formula-challenge-questions-v1';
  db.exec(`
    CREATE TABLE IF NOT EXISTS content_migrations (
      migration_id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  if (db.prepare('SELECT 1 FROM content_migrations WHERE migration_id = ?').get(migrationId)) return;

  const years = db.prepare('SELECT id, code FROM academic_years').all() as Array<{ id: number; code: string }>;
  const units = db
    .prepare('SELECT id, academic_year_id, unit_number FROM physics_units')
    .all() as Array<{ id: number; academic_year_id: number; unit_number: number }>;
  const yearIds = new Map(years.map((year) => [year.code, year.id]));
  if (yearIds.size === 0) return;
  const unitIds = new Map(units.map((unit) => [`${unit.academic_year_id}-${unit.unit_number}`, unit.id]));
  const faculty = db.prepare(`SELECT id FROM users WHERE role = 'faculty' ORDER BY id LIMIT 1`).get() as
    | { id: number }
    | undefined;
  const admin = db.prepare(`SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1`).get() as
    | { id: number }
    | undefined;

  db.exec('BEGIN IMMEDIATE');
  try {
    const publishBuiltInQuestion = db.prepare(
      `UPDATE questions SET status = 'published', approved_by = ?
       WHERE academic_year_id = ? AND unit_id = ? AND category = ? AND prompt = ?
         AND status = 'draft' AND created_by = ?`
    );
    const insertQuestion = db.prepare(
      `INSERT INTO questions (
        academic_year_id, unit_id, category, difficulty, subtype, prompt, formula_latex,
        given_values_json, required_quantity, correct_answer, numerical_tolerance, expected_unit,
        options_json, pairs_json, explanation, step_by_step_json, status, created_by, approved_by
      )
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?
      WHERE NOT EXISTS (
        SELECT 1 FROM questions
        WHERE academic_year_id = ? AND unit_id = ? AND category = ? AND prompt = ?
      )`
    );

    for (const question of SEED_QUESTIONS.filter((item) =>
      ['equation_challenge', 'numerical_challenge', 'match_formula'].includes(item.category)
    )) {
      const yearId = yearIds.get(question.yearCode);
      if (yearId === undefined) continue;
      const unitId = unitIds.get(`${yearId}-${question.unitNumber}`);
      if (unitId === undefined) continue;
      if (faculty) {
        publishBuiltInQuestion.run(
          admin?.id ?? null,
          yearId,
          unitId,
          question.category,
          question.prompt,
          faculty.id
        );
      }
      insertQuestion.run(
        yearId,
        unitId,
        question.category,
        question.difficulty,
        question.subtype ?? null,
        question.prompt,
        question.formulaLatex ?? null,
        JSON.stringify(question.givenValues ?? []),
        question.requiredQuantity ?? null,
        question.correctAnswer,
        question.numericalTolerance ?? 2.0,
        question.expectedUnit ?? null,
        JSON.stringify(question.options ?? []),
        JSON.stringify(question.pairs ?? []),
        question.explanation,
        JSON.stringify(question.stepByStep ?? []),
        faculty?.id ?? null,
        admin?.id ?? null,
        yearId,
        unitId,
        question.category,
        question.prompt
      );
    }

    db.prepare('INSERT INTO content_migrations (migration_id) VALUES (?)').run(migrationId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function applyPhysicsReferenceMigration(db: DatabaseSync): void {
  const migrationId = 'import-physics-arena-formula-equation-reference-v1';
  db.exec(`
    CREATE TABLE IF NOT EXISTS content_migrations (
      migration_id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  if (db.prepare('SELECT 1 FROM content_migrations WHERE migration_id = ?').get(migrationId)) return;

  const years = db.prepare('SELECT id, code FROM academic_years ORDER BY sort_order, id').all() as
    Array<{ id: number; code: string }>;
  const yearId = years.find((year) => year.code === 'UG1')?.id ?? years[0]?.id;
  if (yearId === undefined) return;
  const units = db
    .prepare('SELECT id, academic_year_id, unit_number FROM physics_units WHERE academic_year_id = ? ORDER BY unit_number, id')
    .all(yearId) as Array<{ id: number; academic_year_id: number; unit_number: number }>;
  if (units.length === 0) return;

  const faculty = db.prepare(`SELECT id FROM users WHERE role = 'faculty' ORDER BY id LIMIT 1`).get() as
    | { id: number }
    | undefined;
  const admin = db.prepare(`SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1`).get() as
    | { id: number }
    | undefined;
  const referenceQuestions = [...REFERENCE_EQUATION_QUESTIONS, ...REFERENCE_FORMULA_QUESTIONS];

  db.exec('BEGIN IMMEDIATE');
  try {
    const insertQuestion = db.prepare(
      `INSERT INTO questions (
        academic_year_id, unit_id, category, difficulty, subtype, prompt, formula_latex,
        given_values_json, required_quantity, correct_answer, numerical_tolerance, expected_unit,
        options_json, pairs_json, explanation, step_by_step_json, status, created_by, approved_by
      )
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?
      WHERE NOT EXISTS (
        SELECT 1 FROM questions
        WHERE academic_year_id = ? AND unit_id = ? AND category = ? AND prompt = ?
      )`
    );
    for (const question of referenceQuestions) {
      const targetUnit =
        units.find((unit) => unit.unit_number === question.unitNumber) ?? units[0];
      if (!targetUnit) continue;
      insertQuestion.run(
        yearId,
        targetUnit.id,
        question.category,
        question.difficulty,
        question.subtype ?? null,
        question.prompt,
        question.formulaLatex ?? null,
        JSON.stringify(question.givenValues ?? []),
        question.requiredQuantity ?? null,
        question.correctAnswer,
        question.numericalTolerance ?? 2.0,
        question.expectedUnit ?? null,
        JSON.stringify(question.options ?? []),
        JSON.stringify(question.pairs ?? []),
        question.explanation,
        JSON.stringify(question.stepByStep ?? []),
        faculty?.id ?? null,
        admin?.id ?? null,
        yearId,
        targetUnit.id,
        question.category,
        question.prompt
      );
    }
    db.prepare('INSERT INTO content_migrations (migration_id) VALUES (?)').run(migrationId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function applySoundNotesMigration(db: DatabaseSync): void {
  const migrationId = 'replace-learning-notes-with-sound-docx-v1';
  db.exec(`
    CREATE TABLE IF NOT EXISTS content_migrations (
      migration_id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  const migrationAlreadyApplied = Boolean(
    db.prepare('SELECT 1 FROM content_migrations WHERE migration_id = ?').get(migrationId)
  );

  const ug1Unit = db
    .prepare(
      `SELECT pu.id, pu.learning_materials_json
       FROM physics_units pu
       JOIN academic_years ay ON ay.id = pu.academic_year_id
       WHERE ay.code = 'UG1' AND pu.unit_number = 2`
    )
    .get() as { id: number; learning_materials_json: string } | undefined;
  if (!ug1Unit) return;

  const knownDefaultTitle = 'Sound and Rainbow Review Questions';
  const materials: unknown = JSON.parse(ug1Unit.learning_materials_json || '[]');
  if (!Array.isArray(materials)) {
    throw new Error(`Learning materials for UG1 Unit 2 (${ug1Unit.id}) are not a JSON array.`);
  }
  const retainedMaterials = materials.filter(
    (material) =>
      !(
        typeof material === 'object' &&
        material !== null &&
        'title' in material &&
        material.title === knownDefaultTitle &&
        'type' in material &&
        material.type === 'notes'
      )
  );
  if (migrationAlreadyApplied && retainedMaterials.length === materials.length) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    if (retainedMaterials.length !== materials.length) {
      db.prepare('UPDATE physics_units SET learning_materials_json = ? WHERE id = ?').run(
        JSON.stringify(retainedMaterials),
        ug1Unit.id
      );
    }
    if (!migrationAlreadyApplied) {
      db.prepare('INSERT INTO content_migrations (migration_id) VALUES (?)').run(migrationId);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function applySoundDocumentImportMigration(db: DatabaseSync): void {
  const migrationId = 'import-sound-docx-materials-and-question-drafts-v2';
  db.exec(`
    CREATE TABLE IF NOT EXISTS content_migrations (
      migration_id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  if (db.prepare('SELECT 1 FROM content_migrations WHERE migration_id = ?').get(migrationId)) return;

  const year = db.prepare(`SELECT id FROM academic_years WHERE code = 'UG1'`).get() as
    | { id: number }
    | undefined;
  if (!year) return;
  const admin = db.prepare(`SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1`).get() as
    | { id: number }
    | undefined;
  const faculty = db.prepare(`SELECT id FROM users WHERE user_code = 'FAC001'`).get() as
    | { id: number }
    | undefined;

  db.exec('BEGIN IMMEDIATE');
  try {
    const insertMaterial = db.prepare(
      `INSERT INTO study_materials (
        academic_year_id, unit_id, semester, topic, title, summary, content,
        source_filename, file_type, status, uploaded_by, reviewed_by, reviewed_at
      ) VALUES (?, NULL, NULL, ?, ?, ?, ?, 'Sound.docx', 'docx', 'published', ?, ?, datetime('now'))`
    );
    for (const topic of SOUND_DOCX_TOPICS) {
      insertMaterial.run(
        year.id,
        topic.topic,
        topic.title,
        topic.summary,
        topic.content,
        admin?.id ?? null,
        admin?.id ?? null
      );
    }

    const insertQuestionDraft = db.prepare(
      `INSERT INTO question_import_drafts (
        academic_year_id, unit_id, semester, topic, category, difficulty, prompt,
        options_json, correct_answer, explanation, source_filename, status, uploaded_by
      ) VALUES (?, NULL, NULL, ?, ?, NULL, ?, ?, NULL, NULL, 'Sound.docx', 'draft', ?)`
    );
    for (const question of SOUND_DOCX_QUESTIONS) {
      insertQuestionDraft.run(
        year.id,
        question.topic,
        question.category,
        question.prompt,
        JSON.stringify(question.options),
        admin?.id ?? null
      );
    }

    if (faculty) {
      const units = db
        .prepare('SELECT id, unit_number FROM physics_units WHERE academic_year_id = ?')
        .all(year.id) as Array<{ id: number; unit_number: number }>;
      const unitIds = new Map(units.map((unit) => [unit.unit_number, unit.id]));
      const demoteSeedQuestion = db.prepare(
        `UPDATE questions SET status = 'draft'
         WHERE academic_year_id = ? AND unit_id = ? AND created_by = ?
           AND prompt = ? AND status = 'published'`
      );
      for (const question of SEED_QUESTIONS.filter((item) => item.yearCode === 'UG1')) {
        const unitId = unitIds.get(question.unitNumber);
        if (unitId) demoteSeedQuestion.run(year.id, unitId, faculty.id, question.prompt);
      }
    }

    db.prepare('INSERT INTO content_migrations (migration_id) VALUES (?)').run(migrationId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function ensureTodayDailyChallenges(db: DatabaseSync): void {
  const today = getKolkataDateKey();
  const existing = db
    .prepare('SELECT COUNT(*) AS cnt FROM daily_challenges WHERE kolkata_date = ?')
    .get(today) as { cnt: number };

  if (existing.cnt > 0) return;

  const pickIds = (category: string, limit: number): number[] => {
    const rows = db
      .prepare(
        `SELECT id FROM questions WHERE category = ? AND status = 'published' ORDER BY RANDOM() LIMIT ?`
      )
      .all(category, limit) as Array<{ id: number }>;
    return rows.map((r) => r.id);
  };

  const insertDaily = db.prepare(
    `INSERT OR IGNORE INTO daily_challenges (kolkata_date, daily_type, title, question_ids_json, reward_bonus, is_active)
     VALUES (?, ?, ?, ?, ?, 1)`
  );

  const qIds = pickIds('physics_quiz', 1);
  const eqIds = pickIds('equation_challenge', 1);
  const numIds = pickIds('numerical_challenge', 1);
  const fiveIds = db
    .prepare(`SELECT id FROM questions WHERE category IN ('physics_quiz','true_false','equation_challenge') AND status = 'published' ORDER BY RANDOM() LIMIT 5`)
    .all() as Array<{ id: number }>;

  if (qIds.length) {
    insertDaily.run(today, 'question', 'Daily Physics Question', JSON.stringify(qIds), 50);
  }
  if (eqIds.length) {
    insertDaily.run(today, 'equation', 'Daily Equation Challenge', JSON.stringify(eqIds), 50);
  }
  if (numIds.length) {
    insertDaily.run(today, 'numerical', 'Daily Numerical Problem', JSON.stringify(numIds), 75);
  }
  if (fiveIds.length) {
    insertDaily.run(
      today,
      'five_quiz',
      'Daily Five-Question Sprint',
      JSON.stringify(fiveIds.map((r) => r.id)),
      100
    );
  }
}

function ensureRequestedStudentAccount(db: DatabaseSync): void {
  const ug1 = db
    .prepare(`SELECT id FROM academic_years WHERE code = 'UG1' ORDER BY sort_order LIMIT 1`)
    .get() as { id: number } | undefined;
  if (!ug1) return;

  for (const code of ['BU240507', 'BUZ48587']) {
    const existing = db
      .prepare(`SELECT id FROM users WHERE UPPER(user_code) = ?`)
      .get(code) as { id: number } | undefined;
    if (existing) continue;

    const dobHash = hashPassword('14/10/2006');
    db.exec('BEGIN IMMEDIATE');
    try {
      const res = db
        .prepare(
          `INSERT INTO users (user_code, name, email, role, password_hash, must_change_password, is_active)
           VALUES (?, ?, ?, 'student', ?, 1, 1)`
        )
        .run(code, `Student ${code}`, `${code.toLowerCase()}@college.edu`, dobHash);
      db.prepare(
        `INSERT INTO student_profiles (user_id, register_number, academic_year_id, dob_hash)
         VALUES (?, ?, ?, ?)`
      ).run(Number(res.lastInsertRowid), code, ug1.id, dobHash);
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
    }
  }
}

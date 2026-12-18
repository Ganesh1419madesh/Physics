import crypto from 'node:crypto';
import { type Express, type Response } from 'express';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, requireRole, type AuthenticatedRequest } from './auth.ts';
import { writeAuditLog } from './db.ts';
import { extractQuestionsFromBuffer, validateUploadFile } from './docParser.ts';
import {
  cancelAiJob,
  checkAiConfiguration,
  enqueueAiJob,
  getAiJobSnapshot,
  getAiSettings,
  getQuestionDrafts,
  saveAiSettings,
  validateAiQuestion,
  type AiModuleKey,
} from './aiService.ts';
import type { ChallengeCategory, Difficulty } from '../../frontend/src/shared/types.ts';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

export function registerAiAdminRoutes(
  app: Express,
  db: DatabaseSync,
  requireAuth: ReturnType<typeof createAuthMiddleware>
): void {
  const requireAdmin = requireRole(['admin']);
  const assertAiReady = (module: AiModuleKey, res: Response): boolean => {
    const configuration = checkAiConfiguration();
    if (!configuration.configured) {
      res.status(503).json({
        error: 'AI is not configured. Set OPENAI_API_KEY in backend/.env and restart the server.',
        code: 'configuration_required',
      });
      return false;
    }
    if (!getAiSettings(db).modules[module]) {
      res.status(403).json({ error: 'This AI module is disabled in administrator settings.' });
      return false;
    }
    return true;
  };
  const hasRequestCapacity = (userId: number, res: Response): boolean => {
    const settings = getAiSettings(db);
    const result = db
      .prepare(
        `SELECT COUNT(*) AS count FROM ai_jobs
         WHERE requested_by = ? AND created_at >= datetime('now', '-1 hour')`
      )
      .get(userId) as { count: number };
    if (Number(result.count) >= settings.maxRequestsPerHour) {
      res.status(429).json({ error: 'AI request limit reached. Try again later.', code: 'rate_limited' });
      return false;
    }
    return true;
  };

  app.get('/api/admin/ai/status', requireAuth, requireAdmin, (_req, res) => {
    const settings = getAiSettings(db);
    const configuration = checkAiConfiguration();
    const usage = db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM ai_jobs WHERE created_at >= datetime('now', 'start of month')) AS jobs,
                COALESCE(SUM(input_tokens), 0) AS input_tokens,
                COALESCE(SUM(output_tokens), 0) AS output_tokens,
                COALESCE(SUM(estimated_cost_usd), 0) AS estimated_cost_usd
         FROM ai_usage_logs WHERE created_at >= datetime('now', 'start of month')`
      )
      .get() as Record<string, unknown>;
    res.json({
      configured: configuration.configured,
      model: settings.model,
      pricingConfigured: configuration.pricingConfigured,
      settings,
      usage: {
        jobsThisMonth: Number(usage.jobs),
        inputTokens: Number(usage.input_tokens),
        outputTokens: Number(usage.output_tokens),
        estimatedCostUsd: Number(usage.estimated_cost_usd),
      },
    });
  });

  app.put('/api/admin/ai/settings', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const current = getAiSettings(db);
    const model = typeof body.model === 'string' ? body.model.trim() : current.model;
    const maxGenerationCount = Number(body.maxGenerationCount);
    const maxDocumentSizeMb = Number(body.maxDocumentSizeMb);
    const maxRequestsPerHour = Number(body.maxRequestsPerHour);
    const modules = body.modules;
    if (
      !/^[A-Za-z0-9._-]{1,80}$/.test(model) ||
      !Number.isInteger(maxGenerationCount) || maxGenerationCount < 1 || maxGenerationCount > 50 ||
      !Number.isInteger(maxDocumentSizeMb) || maxDocumentSizeMb < 1 || maxDocumentSizeMb > 5 ||
      !Number.isInteger(maxRequestsPerHour) || maxRequestsPerHour < 1 || maxRequestsPerHour > 500 ||
      typeof modules !== 'object' || modules === null || Array.isArray(modules)
    ) {
      res.status(400).json({ error: 'AI settings are invalid or outside the allowed limits.' });
      return;
    }
    const moduleKeys: AiModuleKey[] = [
      'assistant',
      'questionGenerator',
      'documentAnalyzer',
      'performanceAnalyzer',
      'recommendations',
      'reportGenerator',
    ];
    const moduleRecord = modules as Record<string, unknown>;
    if (moduleKeys.some((key) => typeof moduleRecord[key] !== 'boolean')) {
      res.status(400).json({ error: 'Every AI module must have an enabled or disabled setting.' });
      return;
    }
    const settings = {
      model,
      maxGenerationCount,
      maxDocumentSizeMb,
      maxRequestsPerHour,
      modules: Object.fromEntries(moduleKeys.map((key) => [key, moduleRecord[key]])) as Record<AiModuleKey, boolean>,
    };
    saveAiSettings(db, settings);
    writeAuditLog(db, {
      userId: req.authUser!.id,
      action: 'AI_SETTINGS_UPDATED',
      entityType: 'system_settings',
      entityId: 'ai_settings',
      ipAddress: req.ip,
    });
    res.json({ ok: true, settings });
  });

  app.get('/api/admin/ai/jobs', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT id, job_type, status, conversation_id, error_code, error_message, model, input_tokens,
                output_tokens, estimated_cost_usd, created_at, started_at, completed_at
         FROM ai_jobs WHERE requested_by = ? ORDER BY id DESC LIMIT 50`
      )
      .all(req.authUser!.id) as Array<Record<string, unknown>>;
    res.json({
      jobs: rows.map((row) => ({
        id: Number(row.id),
        jobType: String(row.job_type),
        status: String(row.status),
        conversationId: row.conversation_id === null ? null : Number(row.conversation_id),
        errorCode: row.error_code ? String(row.error_code) : null,
        errorMessage: row.error_message ? String(row.error_message) : null,
        model: row.model ? String(row.model) : null,
        inputTokens: Number(row.input_tokens),
        outputTokens: Number(row.output_tokens),
        estimatedCostUsd: row.estimated_cost_usd === null ? null : Number(row.estimated_cost_usd),
        createdAt: String(row.created_at),
        startedAt: row.started_at ? String(row.started_at) : null,
        completedAt: row.completed_at ? String(row.completed_at) : null,
      })),
    });
  });

  app.get('/api/admin/ai/jobs/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const owner = db.prepare('SELECT requested_by FROM ai_jobs WHERE id = ?').get(id) as
      | { requested_by: number }
      | undefined;
    if (!owner || Number(owner.requested_by) !== req.authUser!.id) {
      res.status(404).json({ error: 'AI job not found.' });
      return;
    }
    res.json({ job: getAiJobSnapshot(db, id) });
  });

  app.delete('/api/admin/ai/jobs/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const cancelled = cancelAiJob(db, id, req.authUser!.id);
    if (!cancelled) {
      res.status(409).json({ error: 'AI job was not found or is no longer cancellable.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/ai/conversations', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const conversations = db
      .prepare(
        `SELECT c.id, c.title, c.created_at, c.updated_at,
                (SELECT content FROM ai_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message
         FROM ai_conversations c WHERE c.created_by = ? ORDER BY c.updated_at DESC LIMIT 50`
      )
      .all(req.authUser!.id);
    res.json({ conversations });
  });

  app.post('/api/admin/ai/conversations', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    if (!assertAiReady('assistant', res)) return;
    const result = db
      .prepare('INSERT INTO ai_conversations (created_by, title) VALUES (?, ?)')
      .run(req.authUser!.id, 'New conversation');
    res.status(201).json({ conversationId: Number(result.lastInsertRowid) });
  });

  app.get('/api/admin/ai/conversations/:id/messages', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const conversationId = Number(req.params.id);
    const conversation = db
      .prepare('SELECT id FROM ai_conversations WHERE id = ? AND created_by = ?')
      .get(conversationId, req.authUser!.id);
    if (!conversation) {
      res.status(404).json({ error: 'AI conversation not found.' });
      return;
    }
    const messages = db
      .prepare(
        `SELECT id, role, content, created_at FROM ai_messages
         WHERE conversation_id = ? ORDER BY id LIMIT 200`
      )
      .all(conversationId);
    res.json({ messages });
  });

  app.post(
    '/api/admin/ai/conversations/:id/messages',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      if (!assertAiReady('assistant', res) || !hasRequestCapacity(req.authUser!.id, res)) return;
      const conversationId = Number(req.params.id);
      const prompt = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      if (!prompt || prompt.length > 2000) {
        res.status(400).json({ error: 'Message must contain between 1 and 2,000 characters.' });
        return;
      }
      const conversation = db
        .prepare('SELECT id, title FROM ai_conversations WHERE id = ? AND created_by = ?')
        .get(conversationId, req.authUser!.id) as { id: number; title: string } | undefined;
      if (!conversation) {
        res.status(404).json({ error: 'AI conversation not found.' });
        return;
      }
      const activeConversationJob = db
        .prepare(
          `SELECT id FROM ai_jobs
           WHERE conversation_id = ? AND status IN ('queued', 'running') LIMIT 1`
        )
        .get(conversationId);
      if (activeConversationJob) {
        res.status(409).json({ error: 'Wait for the current assistant response before sending another message.' });
        return;
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare("INSERT INTO ai_messages (conversation_id, role, content) VALUES (?, 'user', ?)")
          .run(conversationId, prompt);
        if (conversation.title === 'New conversation') {
          db.prepare('UPDATE ai_conversations SET title = ? WHERE id = ?')
            .run(prompt.slice(0, 60), conversationId);
        }
        db.prepare("UPDATE ai_conversations SET updated_at = datetime('now') WHERE id = ?")
          .run(conversationId);
        const jobId = enqueueAiJob(
          db,
          req.authUser!.id,
          'assistant',
          { prompt },
          conversationId
        );
        db.exec('COMMIT');
        res.status(202).json({ jobId });
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
  );

  app.post('/api/admin/ai/questions/generate', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    if (!assertAiReady('questionGenerator', res) || !hasRequestCapacity(req.authUser!.id, res)) return;
    const settings = getAiSettings(db);
    const body = req.body as Record<string, unknown>;
    const count = Number(body.count);
    const category = String(body.category);
    const difficulty = String(body.difficulty);
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 160) : '';
    const academicYearId = Number(body.academicYearId);
    const unitId = Number(body.unitId);
    if (
      !Number.isInteger(count) || count < 1 || count > settings.maxGenerationCount ||
      !['physics_quiz', 'equation_challenge', 'numerical_challenge', 'true_false', 'match_formula', 'abbreviation'].includes(category) ||
      !['easy', 'medium', 'difficult', 'mixed'].includes(difficulty)
    ) {
      res.status(400).json({ error: 'Generation request has invalid category, difficulty, or question count.' });
      return;
    }
    const unit = db
      .prepare('SELECT id FROM physics_units WHERE id = ? AND academic_year_id = ?')
      .get(unitId, academicYearId);
    if (!unit) {
      res.status(400).json({ error: 'Selected academic year and unit do not match.' });
      return;
    }
    const jobId = enqueueAiJob(db, req.authUser!.id, 'question_generation', {
      academicYearId,
      unitId,
      category,
      difficulty,
      count,
      topic,
    });
    res.status(202).json({ jobId });
  });

  app.post(
    '/api/admin/ai/documents/analyze',
    requireAuth,
    requireAdmin,
    upload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      if (!assertAiReady('documentAnalyzer', res) || !hasRequestCapacity(req.authUser!.id, res)) return;
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Choose a document to analyze.' });
        return;
      }
      const settings = getAiSettings(db);
      const validation = validateUploadFile(file.originalname, file.size);
      if (!validation.ok || file.size > settings.maxDocumentSizeMb * 1024 * 1024) {
        res.status(400).json({
          error: validation.error || `Document exceeds the ${settings.maxDocumentSizeMb} MB AI upload limit.`,
        });
        return;
      }
      const body = req.body as Record<string, string>;
      const academicYearId = Number(body.academicYearId);
      const unitId = Number(body.unitId);
      const category = body.category as ChallengeCategory;
      const difficulty = body.difficulty as Exclude<Difficulty, 'mixed'>;
      const unit = db
        .prepare('SELECT id FROM physics_units WHERE id = ? AND academic_year_id = ?')
        .get(unitId, academicYearId);
      if (!unit || !isAiCategory(category) || !['easy', 'medium', 'difficult'].includes(difficulty)) {
        res.status(400).json({ error: 'Select a valid academic year, unit, category, and difficulty.' });
        return;
      }
      let extracted: Awaited<ReturnType<typeof extractQuestionsFromBuffer>>;
      try {
        extracted = await extractQuestionsFromBuffer({
          buffer: file.buffer,
          filename: file.originalname,
          category,
          difficulty,
        });
      } catch (error) {
        console.error('Unable to extract uploaded AI document.');
        res.status(422).json({
          error: error instanceof Error ? `Document could not be read: ${error.message}` : 'Document could not be read.',
        });
        return;
      }
      const wantsVisualPdf = validation.ext === '.pdf' && extracted.extractedText.trim().length === 0;
      if (!extracted.extractedText.trim() && !wantsVisualPdf) {
        res.status(422).json({ error: 'No readable text was found in the document.' });
        return;
      }
      const filename = file.originalname.replace(/[\\/]/g, '_').slice(0, 180);
      const sourceContent =
        ['.xlsx', '.xls', '.csv'].includes(validation.ext) && extracted.questions.length > 0
          ? `Structured spreadsheet rows:\n${JSON.stringify(extracted.questions.slice(0, 200))}`
          : extracted.extractedText;
      const documentInput: Record<string, unknown> = {
        academicYearId,
        unitId,
        category,
        difficulty,
        count: 1,
        filename,
        documentText: sourceContent.slice(0, 60_000),
        ocrNote: extracted.ocrNote,
      };
      if (wantsVisualPdf) documentInput.pdfBase64 = file.buffer.toString('base64');
      db.exec('BEGIN IMMEDIATE');
      try {
        const jobId = enqueueAiJob(db, req.authUser!.id, 'document_analysis', documentInput);
        const document = db
          .prepare(
            `INSERT INTO ai_documents
             (job_id, original_filename, file_hash, file_type, extracted_characters, uploaded_by)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(
            jobId,
            filename,
            crypto.createHash('sha256').update(file.buffer).digest('hex'),
            validation.ext.slice(1),
            sourceContent.length,
            req.authUser!.id
          );
        documentInput.documentId = Number(document.lastInsertRowid);
        db.prepare('UPDATE ai_jobs SET input_json = ? WHERE id = ?')
          .run(JSON.stringify(documentInput), jobId);
        db.exec('COMMIT');
        res.status(202).json({
          jobId,
          extractedCharacters: extracted.extractedText.length,
          parserQuestionCount: extracted.questions.length,
          notice: extracted.ocrNote || null,
        });
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
  );

  app.get('/api/admin/ai/questions/drafts', requireAuth, requireAdmin, (req, res) => {
    const status = String(req.query.status || 'draft');
    if (!['draft', 'published', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Unsupported draft status.' });
      return;
    }
    res.json({ drafts: getQuestionDrafts(db, status as 'draft' | 'published' | 'rejected') });
  });

  app.post('/api/admin/ai/questions/drafts/:id/approve', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const draft = db
      .prepare(
        `SELECT * FROM ai_generated_questions
         WHERE id = ? AND status = 'draft'`
      )
      .get(id) as Record<string, unknown> | undefined;
    if (!draft) {
      res.status(404).json({ error: 'AI question draft not found.' });
      return;
    }
    const raw = JSON.parse(String(draft.question_json)) as Record<string, unknown>;
    const existingQuestion = db
      .prepare(
        `SELECT id FROM questions
         WHERE unit_id = ? AND lower(trim(prompt)) = lower(trim(?)) LIMIT 1`
      )
      .get(Number(draft.unit_id), String(raw.prompt || ''));
    if (draft.duplicate_of || existingQuestion) {
      res.status(409).json({ error: 'This draft appears to duplicate an existing question. Review it before publishing.' });
      return;
    }
    const question = validateAiQuestion(
      raw,
      String(raw.category) as ChallengeCategory,
      String(raw.difficulty) as Difficulty
    );
    db.exec('BEGIN IMMEDIATE');
    try {
      const created = db
        .prepare(
          `INSERT INTO questions (
            academic_year_id, unit_id, category, difficulty, subtype, prompt, formula_latex,
            given_values_json, required_quantity, correct_answer, numerical_tolerance, expected_unit,
            options_json, pairs_json, explanation, step_by_step_json, image_url, status, created_by, approved_by
          ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'published', ?, ?)`
        )
        .run(
          Number(draft.academic_year_id),
          Number(draft.unit_id),
          question.category,
          question.difficulty,
          question.prompt,
          question.formulaLatex,
          JSON.stringify(question.givenValues),
          question.requiredQuantity,
          question.correctAnswer,
          question.numericalTolerance,
          question.expectedUnit,
          JSON.stringify(question.options),
          JSON.stringify(question.pairs),
          question.explanation,
          JSON.stringify(question.stepByStep),
          req.authUser!.id,
          req.authUser!.id
        );
      const questionId = Number(created.lastInsertRowid);
      db.prepare(
        `UPDATE ai_generated_questions SET status = 'published', published_question_id = ?,
         reviewed_at = datetime('now') WHERE id = ?`
      ).run(questionId, id);
      writeAuditLog(db, {
        userId: req.authUser!.id,
        action: 'AI_QUESTION_APPROVED',
        entityType: 'question',
        entityId: questionId,
        details: `Approved AI-generated question draft ${id}.`,
        ipAddress: req.ip,
      });
      db.exec('COMMIT');
      res.json({ ok: true, questionId });
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  });

  app.post('/api/admin/ai/questions/drafts/:id/reject', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
    const result = db
      .prepare(
        `UPDATE ai_generated_questions SET status = 'rejected', reviewed_at = datetime('now')
         WHERE id = ? AND status = 'draft'`
      )
      .run(Number(req.params.id));
    if (Number(result.changes) === 0) {
      res.status(404).json({ error: 'AI question draft not found.' });
      return;
    }
    writeAuditLog(db, {
      userId: req.authUser!.id,
      action: 'AI_QUESTION_REJECTED',
      entityType: 'ai_generated_question',
      entityId: Number(req.params.id),
      ipAddress: req.ip,
    });
    res.json({ ok: true });
  });

  app.post('/api/admin/ai/performance/analyze', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    if (!assertAiReady('performanceAnalyzer', res) || !hasRequestCapacity(req.authUser!.id, res)) return;
    const filters = validateAiReportFilters(req.body, res);
    if (!filters) return;
    const jobId = enqueueAiJob(db, req.authUser!.id, 'performance', filters);
    res.status(202).json({ jobId });
  });

  app.post('/api/admin/ai/recommendations/generate', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    if (!assertAiReady('recommendations', res) || !hasRequestCapacity(req.authUser!.id, res)) return;
    const studentUserId = Number(req.body?.studentUserId);
    if (!Number.isSafeInteger(studentUserId) || studentUserId <= 0) {
      res.status(400).json({ error: 'Choose a valid student.' });
      return;
    }
    const jobId = enqueueAiJob(db, req.authUser!.id, 'recommendations', { studentUserId });
    res.status(202).json({ jobId });
  });

  app.get('/api/admin/ai/recommendations', requireAuth, requireAdmin, (req, res) => {
    const status = String(req.query.status || 'pending');
    if (!['pending', 'approved', 'disabled'].includes(status)) {
      res.status(400).json({ error: 'Unsupported recommendation status.' });
      return;
    }
    const rows = db
      .prepare(
        `SELECT ar.id, ar.student_user_id, ar.unit_id, ar.recommendation_json, ar.status,
                ar.baseline_accuracy, ar.created_at, u.name AS student_name,
                sp.register_number, pu.name AS unit_name
         FROM ai_recommendations ar
         JOIN users u ON u.id = ar.student_user_id
         JOIN student_profiles sp ON sp.user_id = u.id
         JOIN physics_units pu ON pu.id = ar.unit_id
         WHERE ar.status = ? ORDER BY ar.id DESC LIMIT 100`
      )
      .all(status) as Array<Record<string, unknown>>;
    res.json({
      recommendations: rows.map((row) => ({
        id: Number(row.id),
        studentUserId: Number(row.student_user_id),
        studentName: String(row.student_name),
        registerNumber: String(row.register_number),
        unitId: Number(row.unit_id),
        unitName: String(row.unit_name),
        recommendation: JSON.parse(String(row.recommendation_json)),
        status: String(row.status),
        baselineAccuracy: Number(row.baseline_accuracy),
        createdAt: String(row.created_at),
      })),
    });
  });

  app.post('/api/admin/ai/recommendations/:id/review', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const approved = req.body?.approved;
    if (typeof approved !== 'boolean') {
      res.status(400).json({ error: 'Choose whether to approve or disable this recommendation.' });
      return;
    }
    const result = db
      .prepare(
        `UPDATE ai_recommendations
         SET status = ?, reviewed_by = ?, reviewed_at = datetime('now')
         WHERE id = ? AND status = 'pending'`
      )
      .run(approved ? 'approved' : 'disabled', req.authUser!.id, Number(req.params.id));
    if (Number(result.changes) === 0) {
      res.status(404).json({ error: 'Pending recommendation not found.' });
      return;
    }
    writeAuditLog(db, {
      userId: req.authUser!.id,
      action: approved ? 'AI_RECOMMENDATION_APPROVED' : 'AI_RECOMMENDATION_DISABLED',
      entityType: 'ai_recommendation',
      entityId: Number(req.params.id),
      ipAddress: req.ip,
    });
    res.json({ ok: true, status: approved ? 'approved' : 'disabled' });
  });

  app.post('/api/admin/ai/reports/generate', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    if (!assertAiReady('reportGenerator', res) || !hasRequestCapacity(req.authUser!.id, res)) return;
    const reportType = String(req.body?.reportType || 'overall');
    if (!['overall', 'question_accuracy', 'topic', 'semester', 'faculty'].includes(reportType)) {
      res.status(400).json({ error: 'Unsupported AI report type.' });
      return;
    }
    const filters = validateAiReportFilters(req.body, res);
    if (!filters) return;
    const jobId = enqueueAiJob(db, req.authUser!.id, 'report', { ...filters, reportType });
    res.status(202).json({ jobId });
  });

  app.get('/api/admin/ai/students', requireAuth, requireAdmin, (_req, res) => {
    const students = db
      .prepare(
        `SELECT u.id, u.name, u.user_code, sp.register_number, ay.name AS academic_year_name
         FROM users u JOIN student_profiles sp ON sp.user_id = u.id
         JOIN academic_years ay ON ay.id = sp.academic_year_id
         WHERE u.role = 'student' AND u.is_active = 1 ORDER BY u.name LIMIT 1000`
      )
      .all();
    res.json({ students });
  });
}

function validateAiReportFilters(
  body: unknown,
  res: Response
): Record<string, unknown> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Report filters must be an object.' });
    return null;
  }
  const value = body as Record<string, unknown>;
  const dateFrom = value.dateFrom ? String(value.dateFrom) : '';
  const dateTo = value.dateTo ? String(value.dateTo) : '';
  const academicYearId = value.academicYearId === undefined || value.academicYearId === null || value.academicYearId === ''
    ? undefined
    : Number(value.academicYearId);
  const unitId = value.unitId === undefined || value.unitId === null || value.unitId === ''
    ? undefined
    : Number(value.unitId);
  if (
    (dateFrom && !isValidIsoDate(dateFrom)) ||
    (dateTo && !isValidIsoDate(dateTo)) ||
    (dateFrom && dateTo && dateFrom > dateTo)
  ) {
    res.status(400).json({ error: 'Report date range is invalid.' });
    return null;
  }
  if (
    (academicYearId !== undefined && (!Number.isSafeInteger(academicYearId) || academicYearId < 1)) ||
    (unitId !== undefined && (!Number.isSafeInteger(unitId) || unitId < 1)) ||
    (value.category !== undefined && value.category !== '' && !isAiCategory(value.category))
  ) {
    res.status(400).json({ error: 'Report filters contain an invalid year, unit, or category.' });
    return null;
  }
  return {
    academicYearId,
    unitId,
    category: isAiCategory(value.category) ? value.category : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  };
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isAiCategory(value: unknown): value is ChallengeCategory {
  return [
    'physics_quiz',
    'equation_challenge',
    'numerical_challenge',
    'true_false',
    'match_formula',
    'abbreviation',
  ].includes(String(value));
}

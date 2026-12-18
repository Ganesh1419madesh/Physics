import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChallengeScore,
  evaluateChallengeAnswer,
  formatChallengeAnswerForDisplay,
  evaluateNumericalAnswer,
  parseNumericInput,
  isValidCollegeUserId,
  isValidDobFormat,
  computeUpdatedStreak,
  parseDocumentTextToQuestions,
  normalizeSpreadsheetRows,
  formatInlinePhysicsNotation,
} from './physicsRules.ts';
import {
  buildOfflineChallengeSession,
  gradeOfflineChallenge,
  enqueueOutboxUnique,
  type OfflineLearningPack,
} from './offlineSync.ts';

test('formatInlinePhysicsNotation converts bare LaTeX symbols in prose cleanly', () => {
  assert.equal(
    formatInlinePhysicsNotation('A capacitor of 10 \\mu F with 4 \\Omega resistor'),
    'A capacitor of 10 μ F with 4 Ω resistor'
  );
  assert.equal(formatInlinePhysicsNotation('\\lambda \\approx 600 nm'), 'λ ≈ 600 nm');
});

test('calculateChallengeScore enforces +50 correct, +10 wrong, 0 unanswered and separates academic marks', () => {
  const result = calculateChallengeScore([
    'correct',
    'correct',
    'correct',
    'correct',
    'correct',
    'correct',
    'correct',
    'wrong',
    'wrong',
    'wrong',
  ]);
  assert.equal(result.correctCount, 7);
  assert.equal(result.wrongCount, 3);
  assert.equal(result.unansweredCount, 0);
  assert.equal(result.academicMarks, 7);
  assert.equal(result.maxAcademicMarks, 10);
  assert.equal(result.gamificationPoints, 380);
  assert.equal(result.accuracyPct, 70);
});

test('calculateChallengeScore awards 0 points for unanswered questions with no negative marking', () => {
  const result = calculateChallengeScore(['correct', 'unanswered', 'wrong']);
  assert.equal(result.gamificationPoints, 60);
  assert.equal(result.academicMarks, 1);
  assert.equal(result.unansweredCount, 1);
});

test('evaluateChallengeAnswer validates regular, numerical, and formula-match answers consistently', () => {
  assert.equal(
    evaluateChallengeAnswer({
      category: 'physics_quiz',
      submittedAnswer: 'Newton',
      correctAnswer: 'Newton',
    }),
    'correct'
  );
  assert.equal(
    evaluateChallengeAnswer({
      category: 'true_false',
      submittedAnswer: 'false',
      correctAnswer: 'true',
    }),
    'wrong'
  );
  assert.equal(
    evaluateChallengeAnswer({
      category: 'numerical_challenge',
      submittedAnswer: '150',
      submittedUnit: 'cm',
      correctAnswer: '1.5',
      expectedUnit: 'm',
    }),
    'correct'
  );
  assert.equal(
    evaluateChallengeAnswer({
      category: 'match_formula',
      submittedAnswer: JSON.stringify({ F: 'ma', W: 'mg' }),
      correctAnswer: JSON.stringify({ F: 'ma', W: 'mg' }),
    }),
    'correct'
  );
  assert.equal(
    evaluateChallengeAnswer({
      category: 'match_formula',
      submittedAnswer: 'not-json',
      correctAnswer: JSON.stringify({ F: 'ma' }),
    }),
    'wrong'
  );
  assert.equal(
    evaluateChallengeAnswer({
      category: 'abbreviation',
      submittedAnswer: ' ',
      correctAnswer: 'Light Amplification by Stimulated Emission of Radiation',
    }),
    'unanswered'
  );
});

test('formatChallengeAnswerForDisplay renders formula matches without changing other answers', () => {
  assert.equal(
    formatChallengeAnswerForDisplay('match_formula', JSON.stringify({ F: 'ma', W: 'mg' })),
    'F → ma · W → mg'
  );
  assert.equal(formatChallengeAnswerForDisplay('physics_quiz', 'Newton'), 'Newton');
});

test('parseNumericInput and evaluateNumericalAnswer support decimals, scientific notation, and SI unit conversion', () => {
  assert.equal(parseNumericInput('1.5e-3'), 0.0015);
  assert.equal(parseNumericInput('2.5 × 10^2'), 250);
  assert.equal(parseNumericInput('3/4'), 0.75);

  // Exact tolerance match
  assert.equal(
    evaluateNumericalAnswer({
      submittedValue: '9.81',
      submittedUnit: 'm/s^2',
      expectedValue: '9.8',
      expectedUnit: 'm/s^2',
      tolerancePct: 2,
    }),
    true
  );

  // Unit conversion: 150 cm == 1.5 m
  assert.equal(
    evaluateNumericalAnswer({
      submittedValue: '150',
      submittedUnit: 'cm',
      expectedValue: '1.5',
      expectedUnit: 'm',
      tolerancePct: 2,
    }),
    true
  );

  // Wrong unit dimension rejected
  assert.equal(
    evaluateNumericalAnswer({
      submittedValue: '1.5',
      submittedUnit: 'kg',
      expectedValue: '1.5',
      expectedUnit: 'm',
      tolerancePct: 2,
    }),
    false
  );
});

test('isValidCollegeUserId, isValidAdminManagedUserId, and isValidDobFormat validate student IDs and DOB formats', () => {
  assert.equal(isValidCollegeUserId('BU24PHY001'), true);
  assert.equal(isValidCollegeUserId('BU240507'), true);
  assert.equal(isValidCollegeUserId('bu23msc109'), true);
  assert.equal(isValidCollegeUserId('ST24001'), false);
  assert.equal(isValidDobFormat('14/10/2006'), true);
  assert.equal(isValidDobFormat('2006-10-14'), true);
  assert.equal(isValidDobFormat('32/13/2006'), false);
});

test('computeUpdatedStreak increments consecutive days and resets after gap', () => {
  assert.deepEqual(computeUpdatedStreak(null, 0, '2026-12-14'), {
    newStreak: 1,
    incremented: true,
  });
  assert.deepEqual(computeUpdatedStreak('2026-12-13', 4, '2026-12-14'), {
    newStreak: 5,
    incremented: true,
  });
  assert.deepEqual(computeUpdatedStreak('2026-12-14', 5, '2026-12-14'), {
    newStreak: 5,
    incremented: false,
  });
  assert.deepEqual(computeUpdatedStreak('2026-12-10', 5, '2026-12-14'), {
    newStreak: 1,
    incremented: true,
  });
});

test('parseDocumentTextToQuestions extracts structured MCQ questions with formula and explanation', () => {
  const sample = `
1. What is the SI unit of magnetic flux?
A) Tesla
B) Weber
C) Henry
D) Gauss
Answer: B
Formula: \\Phi_B = B A \\cos\\theta
Explanation: Magnetic flux has the SI unit Weber (Wb).

2. State the relation between force and momentum.
A) F = dp/dt
B) F = mv
C) F = p/t^2
D) F = m/a
Answer: A
Formula: F = \\frac{dp}{dt}
Explanation: Newton's second law expresses force as rate of change of momentum.
`;
  const parsed = parseDocumentTextToQuestions(sample, {
    category: 'physics_quiz',
    difficulty: 'medium',
  });
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].valid, true);
  assert.equal(parsed[0].correctAnswer, 'Weber');
  assert.equal(parsed[1].correctAnswer, 'F = dp/dt');
});

test('parseDocumentTextToQuestions maps a numbered answer key and section difficulties', () => {
  const sample = `
Easy Questions
1. What produces sound?
A) Light
B) Vibrations
C) Heat
D) Electricity

Tough Questions
2. What is the wave speed?
A) 100 m/s
B) 200 m/s
C) 400 m/s
D) 500 m/s

Answer Key
Easy
1. B) Vibrations
Tough
2. C) 400 m/s

Practice Test – Without Answers
1. What is frequency?
`;
  const parsed = parseDocumentTextToQuestions(sample, {
    category: 'physics_quiz',
    difficulty: 'medium',
  });
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].valid, true);
  assert.equal(parsed[0].correctAnswer, 'Vibrations');
  assert.equal(parsed[0].difficulty, 'easy');
  assert.equal(parsed[1].valid, true);
  assert.equal(parsed[1].correctAnswer, '400 m/s');
  assert.equal(parsed[1].difficulty, 'difficult');
});

test('normalizeSpreadsheetRows parses Excel rows into validated questions', () => {
  const rows = [
    {
      Question: 'Calculate the escape velocity from Earth surface.',
      Option_A: '11.2 km/s',
      Option_B: '7.9 km/s',
      Option_C: '9.8 km/s',
      Option_D: '3.0 km/s',
      Answer: 'A',
      Formula: 'v_e = \\sqrt{2gR}',
      Explanation: 'Standard Earth escape velocity is 11.2 km/s.',
    },
  ];
  const parsed = normalizeSpreadsheetRows(rows, {
    category: 'physics_quiz',
    difficulty: 'easy',
  });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].valid, true);
  assert.equal(parsed[0].correctAnswer, '11.2 km/s');
});

test('offlineSync builds offline session, grades locally as pending_sync, and deduplicates outbox', () => {
  const pack: OfflineLearningPack = {
    downloadedAt: '2026-12-14T10:00:00.000Z',
    userCode: 'BU24PHY002',
    years: [{ id: 1, code: 'UG1', name: 'UG First Year', description: 'Year 1', sortOrder: 1 }],
    units: [
      {
        id: 1,
        academicYearId: 1,
        unitNumber: 1,
        name: 'Mechanics',
        description: 'Laws of motion',
        syllabus: 'Newtonian mechanics',
        learningMaterials: [],
      },
    ],
    questions: [
      {
        id: 101,
        academicYearId: 1,
        unitId: 1,
        category: 'physics_quiz',
        difficulty: 'easy',
        prompt: 'What is the SI unit of force?',
        options: ['Newton', 'Joule', 'Watt', 'Pascal'],
        correctAnswer: 'Newton',
        numericalTolerance: 2,
        explanation: 'Force is measured in Newtons (N).',
      },
      {
        id: 102,
        academicYearId: 1,
        unitId: 1,
        category: 'physics_quiz',
        difficulty: 'easy',
        prompt: 'What is the SI unit of work?',
        options: ['Newton', 'Joule', 'Watt', 'Pascal'],
        correctAnswer: 'Joule',
        numericalTolerance: 2,
        explanation: 'Work is measured in Joules (J).',
      },
    ],
  };

  const session = buildOfflineChallengeSession(pack, {
    category: 'physics_quiz',
    academicYearId: 1,
    unitId: 1,
    difficulty: 'easy',
    questionCount: 10,
    timerSeconds: 15,
  });

  assert.equal(session.isOffline, true);
  assert.equal(session.questions.length, 2);

  const { result, outboxItem } = gradeOfflineChallenge({
    session,
    pack,
    clientSubmissionId: 'offline-sub-1',
    answers: [
      { questionId: 101, selectedAnswer: 'Newton', timeSpentSeconds: 4 },
      { questionId: 102, selectedAnswer: 'Watt', timeSpentSeconds: 6 },
    ],
  });

  assert.equal(result.syncStatus, 'pending_sync');
  assert.equal(result.academicMarks, 1);
  assert.equal(result.maxAcademicMarks, 2);
  assert.equal(result.pointsAwarded, 60);

  const once = enqueueOutboxUnique([], outboxItem);
  const twice = enqueueOutboxUnique(once, outboxItem);
  assert.equal(once.length, 1);
  assert.equal(twice.length, 1);
});

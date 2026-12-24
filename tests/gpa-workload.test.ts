import { describe, expect, it, vi } from 'vitest';
import { applyCreditKnowledge } from '@/lib/gpa/credit-knowledge';
import { applyPrintedKey, applyReview, reviewAudit, type Extraction, type Reading } from '@/lib/gpa/review';
import { courseRow, courseSummary } from '@/lib/gpa/courses';
import { applyHourKey, roundedAcademicCredit } from '@/lib/gpa/workload';

vi.mock('server-only', () => ({}));
type Row = Reading['courses'][number];
const row: Row = { name: 'Biochemistry', credits: '3', grade: 'B', letter: null, evidence: null, review: false };
const context = { country: 'GD', institution: 'St. George’s University School of Medicine', year: 2016,
  level: 'professional', program: 'Doctor of Medicine', unit: 'local', creditColumn: 'credit',
  discipline: 'medicine', scale: 'letters' } as const;
const legend = 'Clinical rotations: 1 week = 40 hours = 1 credit (credit value is doubled for core rotations)';
const read = (courses: Row[]): Reading => ({ complete: true, context, courses, hourKey: [legend] });
const summary = (file: Extraction) => courseSummary(file.courses.map((r,i) => courseRow(i,r)), !file.complete);

describe('documented transfer credit and missing marks', () => {
  it('counts a transfer label only with positive weight, without displacing a grade', () => {
    const transfer = { ...row, grade: null, evidence: 'Transfer Credit - Equivalent' };
    const result = applyPrintedKey(read([transfer, { ...transfer, grade: 'F' }, { ...transfer, grade: 'A' },
      { ...transfer, evidence: 'Advanced Standing' }]));
    expect(result.courses.map(r => r.grade)).toEqual(['T', 'F', 'A', 'T']);
    expect(summary(result)).toMatchObject({ totalCredits: 12, gpaCredits: 6, gpa: 2 });
    for (const patch of [{ credits: '0' }, { credits: null }, { name: 'Transfer Credit', evidence: null },
      { evidence: 'Transfer pending' }, { evidence: 'Before transfer credit' }]) {
      expect(summary(applyPrintedKey(read([row, { ...transfer, ...patch }]))).gpa).toBeNull();
    }
  });

  it('requires the recovered mark in the row excerpt and refuses to allocate a board mark', () => {
    const blank = read([{ ...row, grade: null }]);
    const repair = (source: string) => applyReview(blank, { complete: true, additions: [], repairs: [{ row: 1, course: row, source }] });
    expect(repair('p.1 Biochemistry 3 B').courses[0].grade).toBe('B');
    expect(repair('p.1 Biochemistry 3')).toBe(blank);
    expect(repair('p.1 board result B')).toBe(blank);
  });

  it('blocks unsupported pending-grade equivalents and changes even with a review flag', () => {
    for (const grade of ['IP', 'NO RECORDED GRADE', 'W', 'IN PROGRESS', 'NG', 'INC']) {
      const raw = read([row, { ...row, review: true, grade, letter: 'B', evidence: 'legend' }]);
      const result = applyPrintedKey(raw);
      expect(summary(result).gpa).toBeNull();
      expect(result.courses[1].letter).toBeNull();
      expect(applyReview(result, { complete: true, additions: [],
        repairs: [{ row: 2, course: row, source: 'page 1 B' }] })).toBe(result);
    }
  });
});

describe('clinical rotations', () => {
  const input = read([row, { ...row, name: 'Surgery — Core', credits: '12', grade: 'A' },
    { ...row, name: 'Family Medicine — Primary Care', grade: 'P', credits: '6' },
    { ...row, name: 'Core Clerkship in Psychiatry', credits: '12', grade: 'IN PROGRESS' },
    { ...row, name: 'Elective in Medicine', grade: 'NG' }]);
  it('counts completed work, preserves grades, and keeps unfinished rows editable outside both totals', () => {
    const result = applyCreditKnowledge(input)!;
    expect(result.courses.map(r => r.credits)).toEqual(['3','6','6','6','3']);
    expect(result.courses.map((r,i) => courseRow(i,r).mapped)).toEqual(['B','A','P','exclude','exclude']);
    expect(result.courses[3]).toMatchObject({ grade: 'IN PROGRESS', originalCredits: '12', excludePending: true });
    expect(reviewAudit(input,result).issues).toEqual([]);
    expect(summary(result)).toMatchObject({ totalCredits: 15, gpaCredits: 9, gpa: 33/9 });
    expect(summary(applyCreditKnowledge(read([row, { ...row, grade: null }]))!).gpa).toBeNull();
    expect(summary(applyCreditKnowledge(read([row, { ...row, name: 'Core Seminar' }]))!).gpa).toBeNull();
  });

  it('requires the printed rule, matching period, school, country and program', () => {
    expect(applyCreditKnowledge({ ...input, hourKey: ['1 week = 40 hours'] })).toBeNull();
    for (const change of [{ country: 'US' }, { year: 2002 }, { institution: 'A medical school' }, { program: 'Veterinary Medicine' }]) {
      expect(applyCreditKnowledge({ ...input, context: { ...context, ...change } })).toBeNull();
    }
  });
});

describe('instructional workload', () => {
  const hoursContext = { ...context, creditColumn: 'hours', unit: 'hours' } as const;
  const split: Row = { ...row, credits: null, hours: [{ kind: 'theory', amount: 30 }, { kind: 'clinical', amount: 90 }] };
  const reading: Reading = { complete: true, context: hoursContext, courses: [split],
    hourKey: ['15 theory hours = 1 US semester credit', '1 U.S. semester credit = 45 clinical hours'] };
  it('combines named rates only once and never fills a missing grade', () => {
    const result = applyHourKey(reading)!;
    expect(result.courses[0]).toMatchObject({ credits: '4', creditSource: 1, originalCredits: '30 theory h + 90 clinical h' });
    expect(summary(result)).toMatchObject({ gpaCredits: 4, gpa: 3 });
    expect(applyHourKey({ ...reading, courses: result.courses })).toBeNull();
    expect(summary(applyHourKey({ ...reading, courses: [{ ...split, grade: null }] })!).gpa).toBeNull();
  });

  it('rejects missing, overlapping, local and range-based ratios and raw hours as credits', () => {
    for (const hourKey of [[], ['15 theory hours = 1 US semester credit'],
      ['15–16 theory hours = 1 US semester credit'], ['1 credit = 15 hours'],
      [...reading.hourKey!, '30 clinical hours = 1 US semester credit']]) {
      expect(applyHourKey({ ...reading, hourKey })).toBeNull();
    }
    const doubled = { ...split, hours: [...split.hours!, ...split.hours!] };
    expect(applyHourKey({ ...reading, courses: [doubled] })).toBeNull();
    expect(applyPrintedKey({ ...reading, courses: [{ ...row, credits: '120' }] }).courses[0].credits).toBeNull();
  });

  it('requires a matching academic hour subtotal and keeps weeks and unsized work unresolved', () => {
    const law = { ...hoursContext, country: 'RU', institution: 'Russian State University of Justice named after V.M. Lebedev',
      program: "Bachelor's program in Jurisprudence, Civil Law Division", level: 'undergraduate', year: null } as const;
    const academic: Row = { ...row, name: 'Law', grade: 'хорошо', credits: null, hours: [{ kind: 'academic', amount: 240 }] };
    const input: Reading = { ...reading, context: law, hourKey: ['академических часов'], academicHoursTotal: 240,
      courses: [academic, { ...row, name: 'Internship', credits: null }] };
    const result = applyCreditKnowledge(input)!;
    expect(result.courses[0]).toMatchObject({ letter: 'B', credits: '3.33', originalCredits: '240 h' });
    expect(summary(result).gpa).toBeNull();
    expect([72,126,168,192,218].map(roundedAcademicCredit)).toEqual([1,1.75,2.33,2.66,3]);
    expect(applyCreditKnowledge({ ...input, academicHoursTotal: 241 })).toBeNull();
    expect(applyCreditKnowledge({ ...input, context: { ...law, program: 'Law' } })).toBeNull();
    expect(applyCreditKnowledge({ ...input, courses: [{ ...academic, hours: [{ kind: 'clock', amount: 240 }] }] })).toBeNull();
  });
});

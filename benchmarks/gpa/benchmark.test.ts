import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { calculateGPA, type ScaleGrade } from '@/lib/crm/gpa';
import { evaluateProgram } from '@/lib/gpa/evaluate';
import { selectTranscripts } from '@/lib/gpa/transcripts';
import { samples } from './benchmark.json';
import controls from './expected/grade-credits.json';

const root = new URL('./', import.meta.url);
const expected: Record<string, {
  graded_credits_by_grade: Record<string, number>;
  grade_point_overrides?: Partial<Record<ScaleGrade, number>>;
}> = controls;

describe('single-program GPA benchmark', () => {
  it('pairs each unique sample with one transcript and one arithmetic control', () => {
    const ids = samples.map(s => s.sample_id);
    expect(ids).toHaveLength(19);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(samples.map(s => s.pdf_sha256)).size).toBe(ids.length);
    expect(Object.keys(expected).sort()).toEqual(ids.sort());
    const files = readdirSync(new URL('transcripts/', root)).filter(name => !name.startsWith('.'));
    expect(files.sort()).toEqual(ids.map(id => id + '.pdf').sort());
  });

  it.each(samples)('$sample_id has a portable, uploadable PDF', async sample => {
    expect(sample.sample_id).toMatch(/^\d{2}(?:-\d+)?$/);
    expect(sample.pdf_path).toBe(`transcripts/${sample.sample_id}.pdf`);
    const bytes = readFileSync(new URL(sample.pdf_path, root));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(sample.pdf_sha256);
    const file = new File([bytes], sample.sample_id + '.pdf', { type: 'application/pdf' });
    expect(selectTranscripts([], [file]).errors).toEqual([]);
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(pdf.getPageCount()).toBe(sample.page_count);
    expect(pdf.context.trailerInfo.Info).toBeUndefined();
    expect(pdf.catalog.keys().map(key => key.toString()).sort()).toEqual(['/Pages', '/Type']);
    for (const page of pdf.getPages()) {
      expect(page.node.Annots()?.size() ?? 0).toBe(0);
    }
  });

  it.each(samples)('$sample_id reproduces the reference credits and GPA', sample => {
    const control = expected[sample.sample_id];
    const rows = Object.entries(control.graded_credits_by_grade)
      .map(([grade, credits]) => `Subtotal\t${credits}\t${grade}`);
    const { result, issues } = calculateGPA(rows.join('\n'), control.grade_point_overrides);
    expect(issues).toEqual([]);
    expect(result?.gpaCredits).toBeCloseTo(sample.gpa_credits, 6);
    expect(result?.finalGPA.toFixed(2)).toBe(sample.gpa.toFixed(2));
    if (sample.reported_gpa_6dp !== null) {
      expect(result?.finalGPA.toFixed(6)).toBe(sample.reported_gpa_6dp.toFixed(6));
    }
  });

  it.each(samples)('$sample_id checks the offline evaluator against grade subtotals only', sample => {
    const control = expected[sample.sample_id];
    const audit = evaluateProgram({
      program: sample.sample_id, unit: sample.credit_unit, complete: true,
      creditRules: [{ id: 'identity', unit: sample.credit_unit, from: 1, to: 1, source: 'converted subtotals' }],
      historicalScale: control.grade_point_overrides &&
        { source: 'documented historical control', points: control.grade_point_overrides },
      courses: Object.entries(control.graded_credits_by_grade).map(([grade, units]) =>
        ({ name: 'Subtotal', source: 'grade-credits.json', rule: 'identity', units, grade })),
    });
    expect(audit.issues).toEqual([]);
    expect(audit.allAttempts?.gpaCredits).toBeCloseTo(sample.gpa_credits, 6);
    expect(audit.allAttempts?.gpa?.toFixed(2)).toBe(sample.gpa.toFixed(2));
    if (sample.reported_gpa_6dp !== null) {
      expect(audit.allAttempts?.gpa?.toFixed(6)).toBe(sample.reported_gpa_6dp.toFixed(6));
    }
  });
});

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PDFDocument, PDFName, PDFStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { calculateGPA, type ScaleGrade } from '@/lib/crm/gpa';
import { evaluateProgram } from '@/lib/gpa/evaluate';
import { selectTranscripts } from '@/lib/gpa/transcripts';
import { samples } from './benchmark.json';
import academic from './academic/inputs.json';
import fields from './academic/context.json';
import diploma from './diploma/inputs.json';
import certificates from './diploma/certificates.json';
import { assembleDiploma } from '../../scripts/gpa/prepare-diploma.mjs';
import controls from './expected/grade-credits.json';

const root = new URL('./', import.meta.url);
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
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
    expect(digest(bytes)).toBe(sample.pdf_sha256);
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

  it('pairs the reviewed context with all and only the original cases', () => {
    const ids = samples.map(s => s.sample_id);
    expect(academic.samples.map(s => s.sample_id)).toEqual(ids);
    expect(Object.keys(fields).sort()).toEqual([...ids].sort());
    expect(digest(readFileSync(new URL('academic/context.json', root)))).toBe(academic.context_sha256);
    expect(readdirSync(new URL('academic/transcripts/', root)).filter(f => !f.startsWith('.')).sort())
      .toEqual(ids.map(id => id + '.pdf').sort());
    expect(fields['11-1'].institution).toBeNull();
    expect(fields['09'].studyYears).toBeNull();
    expect(fields['23'].studyYears).toContain('exams only');
  });

  it.each(samples)('$sample_id adds one raster header and preserves every course stream', async sample => {
    const file = academic.samples.find(s => s.sample_id === sample.sample_id)!;
    expect(file.source_sha256).toBe(sample.pdf_sha256);
    expect(file.pdf_path).toBe(sample.pdf_path);
    const bytes = readFileSync(new URL('academic/' + file.pdf_path, root));
    expect(digest(bytes)).toBe(file.pdf_sha256);
    expect(selectTranscripts([], [new File([bytes], sample.sample_id + '.pdf', { type: 'application/pdf' })]).errors)
      .toEqual([]);
    const original = await PDFDocument.load(readFileSync(new URL(sample.pdf_path, root)), { updateMetadata: false });
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(pdf.getPageCount()).toBe(sample.page_count);
    expect(pdf.context.trailerInfo.Info).toBeUndefined();
    expect(pdf.catalog.keys().map(String).sort()).toEqual(['/Pages', '/Type']);
    for (const [ref, stream] of original.context.enumerateIndirectObjects()) {
      if (stream instanceof PDFStream) {
        expect(digest(pdf.context.lookup(ref, PDFStream).getContents())).toBe(digest(stream.getContents()));
      }
    }
    for (const [index, page] of pdf.getPages().entries()) {
      const before = original.getPage(index);
      expect(page.getWidth()).toBe(before.getWidth());
      expect(page.getHeight()).toBeCloseTo(before.getHeight() + (index ? 0 : 82));
      expect(page.node.Annots()?.size() ?? 0).toBe(0);
      const { Font, XObject } = page.node.normalizedEntries();
      expect(Font.keys()).toHaveLength(0);
      expect(XObject.keys()).toHaveLength(before.node.normalizedEntries().XObject.keys().length + (index ? 0 : 1));
      for (const key of XObject.keys()) {
        expect(XObject.lookup(key, PDFStream).dict.get(PDFName.of('Subtype'))?.toString()).toBe('/Image');
      }
    }
  });

  it('records only reviewed certificates for the matching program', () => {
    expect(diploma.samples.map(s => s.sample_id)).toEqual(academic.samples.map(s => s.sample_id));
    expect(diploma.samples.filter(s => !s.certificate_sha256).map(s => s.sample_id)).toEqual(['01', '13']);
    expect(digest(readFileSync(new URL('diploma/certificates.json', root)))).toBe(diploma.certificates_sha256);
    const ids = diploma.samples.filter(s => s.certificate_sha256).map(s => s.sample_id).sort();
    expect(Object.keys(certificates).sort()).toEqual(ids);
    expect(readdirSync(new URL('diploma/certificates/', root)).filter(f => !f.startsWith('.')).sort())
      .toEqual(ids.map(id => id + '.jpg').sort());
    for (const record of Object.values(certificates)) {
      expect(Object.keys(record).sort()).toEqual(['kind', 'sha256', 'sourcePage']);
      expect(['diploma', 'translation']).toContain(record.kind);
      expect(Number.isInteger(record.sourcePage) && record.sourcePage > 0).toBe(true);
    }
  });

  it.each(academic.samples)('$sample_id keeps B intact and appends only the reviewed image', async sample => {
    const { bytes, entry } = await assembleDiploma(sample);
    expect(entry).toEqual(diploma.samples.find(s => s.sample_id === sample.sample_id));
    const original = readFileSync(new URL('academic/' + sample.pdf_path, root));
    expect(selectTranscripts([], [new File([bytes], sample.sample_id + '.pdf', { type: 'application/pdf' })]).errors)
      .toEqual([]);
    if (!entry.certificate_sha256) {
      expect(bytes.equals(original)).toBe(true);
      return;
    }
    const before = await PDFDocument.load(original, { updateMetadata: false });
    const after = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(after.getPageCount()).toBe(before.getPageCount() + 1);
    expect(after.context.trailerInfo.Info).toBeUndefined();
    expect(after.catalog.keys().map(String).sort()).toEqual(['/Pages', '/Type']);
    for (const [ref, stream] of before.context.enumerateIndirectObjects()) {
      if (stream instanceof PDFStream) {
        expect(digest(after.context.lookup(ref, PDFStream).getContents())).toBe(digest(stream.getContents()));
      }
    }
    const page = after.getPage(before.getPageCount());
    expect(page.node.Annots()?.size() ?? 0).toBe(0);
    const { Font, XObject } = page.node.normalizedEntries();
    expect(Font.keys()).toHaveLength(0);
    expect(XObject.keys()).toHaveLength(1);
    const image = XObject.lookup(XObject.keys()[0], PDFStream);
    expect(image.dict.get(PDFName.of('Subtype'))?.toString()).toBe('/Image');
    expect(digest(image.getContents())).toBe(entry.certificate_sha256);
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

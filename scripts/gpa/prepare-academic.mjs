// Rebuild an image-only benchmark variant from reviewed public academic fields.
// Never open private scans, reports, references or expected results as page content.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { z } from 'zod';

const root = 'benchmarks/gpa';
const out = root + '/academic';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const { samples } = read(root + '/benchmark.json');
const field = z.string().trim().min(1).max(100).regex(/^[\p{L}0-9 .,'&()/-]+$/u);
const context = z.record(z.string(), z.object({
  institution: field.nullable(), country: field, program: field, studyYears: field.nullable(),
  reportPages: z.array(z.number().int().positive()).min(1),
  examYearsFromTranscriptPage: z.number().int().positive().optional(),
}).strict()).parse(read(out + '/context.json'));
assert.deepEqual(Object.keys(context).sort(), samples.map(s => s.sample_id).sort());

async function header(width, info) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const height = 80;
  const page = doc.addPage([width, height]);
  const rows = [
    ['Institution', info.institution], ['Country', info.country],
    ['Program', info.program], ['Study years', info.studyYears],
  ];
  for (const [i, [label, value]] of rows.entries()) {
    const y = height - 16 - 16 * i;
    const text = value ?? 'Not specified';
    const size = Math.min(11, (width - 110) / font.widthOfTextAtSize(text, 1));
    assert(size >= 9, 'Check label width for ' + label);
    page.drawText(label, { x: 12, y, font: bold, size: 10, color: rgb(0.22, 0.32, 0.4) });
    page.drawText(text, { x: 96, y, font, size });
  }
  page.drawLine({ start: { x: 12, y: 5 }, end: { x: width - 12, y: 5 },
    thickness: 0.6, color: rgb(0.7, 0.75, 0.8) });
  // Render the isolated strip so neither variant gains a machine-readable text layer.
  const png = execFileSync('pdftoppm', ['-singlefile', '-png', '-r', '180', '-'], { input: await doc.save() });
  return { height, png };
}

mkdirSync(out + '/transcripts', { recursive: true });
const files = [];
for (const { sample_id: id, pdf_sha256: original, page_count } of samples) {
  assert(/^\d{2}(-\d+)?$/.test(id));
  const pdf_path = 'transcripts/' + id + '.pdf';
  const bytes = readFileSync(root + '/' + pdf_path);
  assert.equal(sha(bytes), original);
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  assert.equal(doc.getPageCount(), page_count);
  const page = doc.getPage(0);
  const { width, height } = page.getSize();
  const strip = await header(width, context[id]);
  // Extend upward in PDF coordinates. Never rescale or cover the course region.
  const gap = 2;
  page.setHeight(height + gap + strip.height);
  page.drawImage(await doc.embedPng(strip.png), { x: 0, y: height + gap, width, height: strip.height });
  const pdf = await doc.save({ addDefaultPage: false, updateFieldAppearances: false });
  writeFileSync(out + '/' + pdf_path, pdf);
  files.push({ sample_id: id, pdf_path, pdf_sha256: sha(pdf), source_sha256: original });
}
const manifest = { context_sha256: sha(readFileSync(out + '/context.json')), samples: files };
writeFileSync(out + '/inputs.json', JSON.stringify(manifest, null, 2) + '\n');
console.log('Prepared', files.length, 'academic PDFs');

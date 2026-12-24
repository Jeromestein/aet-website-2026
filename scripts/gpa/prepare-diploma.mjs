import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PDFDocument } from 'pdf-lib';

const parent = 'benchmarks/gpa/academic';
const out = 'benchmarks/gpa/diploma';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const registry = readFileSync(out + '/certificates.json');
const awards = JSON.parse(registry);
const { samples } = JSON.parse(readFileSync(parent + '/inputs.json', 'utf8'));

// The two incomplete programs have no corresponding diploma. Keep their exact
// B bytes to measure repeat-run variation separately from the certificate arm.
export async function assembleDiploma(sample) {
  const { sample_id: id, pdf_path, pdf_sha256: source_sha256 } = sample;
  assert(/^\d{2}(-\d+)?$/.test(id));
  assert.equal(pdf_path, 'transcripts/' + id + '.pdf');
  const original = readFileSync(parent + '/' + pdf_path);
  assert.equal(sha(original), source_sha256);
  const award = awards[id];
  let bytes = original;
  if (award) {
    const image = readFileSync(out + '/certificates/' + id + '.jpg');
    assert.equal(sha(image), award.sha256, 'Unreviewed certificate for ' + id);
    const pdf = await PDFDocument.load(original, { updateMetadata: false });
    // pdf-lib reads the backing ArrayBuffer starting at zero, even for a pooled Buffer.
    const raster = await pdf.embedJpg(Uint8Array.from(image));
    const { width, height } = raster.scaleToFit(540, 700);
    const page = pdf.addPage([width + 48, height + 48]);
    page.drawImage(raster, { x: 24, y: 24, width, height });
    bytes = Buffer.from(await pdf.save({ updateFieldAppearances: false }));
  }
  assert(bytes.length <= 4 * 1024 * 1024);
  return { bytes, entry: { sample_id: id, pdf_path, pdf_sha256: sha(bytes),
    source_sha256, certificate_sha256: award?.sha256 ?? null } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.deepEqual(samples.filter(s => !awards[s.sample_id]).map(s => s.sample_id), ['01', '13']);
  assert.equal(Object.keys(awards).length, 17);
  assert.deepEqual(readdirSync(out + '/certificates').filter(f => !f.startsWith('.')).sort(),
    Object.keys(awards).map(id => id + '.jpg').sort());
  mkdirSync(out + '/transcripts', { recursive: true });
  const files = [];
  for (const s of samples) {
    const { bytes, entry } = await assembleDiploma(s);
    writeFileSync(out + '/' + entry.pdf_path, bytes);
    files.push(entry);
  }
  writeFileSync(out + '/inputs.json', JSON.stringify({
    certificates_sha256: sha(registry), samples: files,
  }, null, 2) + '\n');
  console.log('Prepared', files.length, 'PDFs with', Object.keys(awards).length, 'award excerpts');
}

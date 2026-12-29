import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ReportDraftUpload } from '@/components/crm/report-draft-upload';

function render(disabled: boolean) {
  return renderToStaticMarkup(<ReportDraftUpload disabled={disabled} onUpload={async () => true} />);
}

describe('CRM report draft picker', () => {
  it('offers a single PDF selection without an upload action until a file is chosen', () => {
    const html = render(false);
    const input = html.match(/<input\b[^>]*>/)?.[0] ?? '';
    expect(input).toContain('hidden=""');
    expect(input).toContain('type="file"');
    expect(input).toContain('accept="application/pdf"');
    expect(input).not.toContain('multiple');
    expect(html).toContain('Choose PDF');
    expect(html).toContain('type="button"');
    expect(html).not.toContain('type="submit"');
  });

  it('disables both the picker and its visible trigger when locked', () => {
    const controls = render(true).match(/<(?:input|button)\b[^>]*>/g) ?? [];
    expect(controls).toHaveLength(2);
    for (const control of controls) expect(control).toContain(' disabled=""');
  });
});

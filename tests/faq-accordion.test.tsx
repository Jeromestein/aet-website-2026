import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { FaqAccordion } from '@/components/faq-accordion';

const items = [
  { id: 'collapse1', question: 'Sample?', answer: <a href="/sample.pdf">Download sample</a> },
  { id: 'collapse2', question: 'Format?', answer: 'PDF' },
];

it('keeps anchors and rich answers in the initially closed native FAQ', () => {
  const html = renderToStaticMarkup(<FaqAccordion items={items} />);
  expect(html.match(/<details\b/g)).toHaveLength(2);
  expect(html).not.toMatch(/<details[^>]*\bopen\b/);
  expect(html).toContain('id="collapse1"');
  expect(html).toContain('id="collapse2"');
  expect(html).toContain('<a href="/sample.pdf">Download sample</a>');
});

it('renders every answer open before the glass controls load when requested', () => {
  const html = renderToStaticMarkup(<FaqAccordion items={items} defaultOpen />);
  expect(html.match(/<details[^>]*\bopen\b/g)).toHaveLength(items.length);
});

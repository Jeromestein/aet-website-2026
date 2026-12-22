import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SearchEmptyState, SearchField } from '@/components/ui/search';
import { blogCopy } from '@/lib/blog';
import { directoryCopy } from '@/lib/institution-directory';
import { createKeywordMatcher } from '@/lib/search';

describe('keyword search', () => {
  it('matches every word across fields regardless of order, case or spacing', () => {
    const matches = createKeywordMatcher('  BOSTON\t   evalu  ');
    expect(matches('Credential evaluation', null, 'Boston')).toBe(true);
    expect(matches('Credential evaluation', undefined, 'Miami')).toBe(false);
    expect(matches('Translation', 'Boston')).toBe(false);
    expect(createKeywordMatcher('机构　大学')('波士顿大学', '合作机构')).toBe(true);
  });

  it('keeps all records for whitespace and ignores absent fields', () => {
    expect(createKeywordMatcher('  \n ')(null, undefined)).toBe(true);
    expect(createKeywordMatcher('null')(null, 'University')).toBe(false);
    expect(createKeywordMatcher('undefined')(undefined, 'University')).toBe(false);
  });
});

describe('search controls', () => {
  it.each([
    [blogCopy, 'h3'],
    [directoryCopy.en, 'h2'],
    [directoryCopy.zh, 'h2'],
    [directoryCopy.es, 'h2'],
  ] as const)('distinguishes clearing the query from resetting filters for $search', (copy, heading) => {
    const field = (value: string) => renderToStaticMarkup(
      <SearchField label={copy.search} placeholder={copy.placeholder} clearLabel={copy.clearSearch}
        controls="results" value={value} onChange={() => {}} />,
    );
    const populated = field('test');
    const empty = renderToStaticMarkup(<SearchEmptyState copy={copy} heading={heading} onReset={() => {}} />);
    expect(field('')).not.toContain('<button');
    expect(populated).toContain(`aria-label="${copy.search}"`);
    expect(populated).toContain('aria-controls="results"');
    expect(populated).toContain(`aria-label="${copy.clearSearch}"`);
    expect(empty).toContain(`<${heading}>${copy.empty}</${heading}>`);
    expect(empty).toContain(`>${copy.reset}</button>`);
  });
});

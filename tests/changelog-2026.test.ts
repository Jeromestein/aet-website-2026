import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  getRewrittenUrl,
  unstable_doesMiddlewareMatch,
  unstable_getResponseFromNextConfig,
} from 'next/experimental/testing/server';
import nextConfig from '../next.config';
import { config } from '../proxy';
import { siteOrigin } from '../lib/site-origin';

vi.mock('next-intl/middleware', () => ({ default: () => vi.fn() }));
vi.mock('../lib/staff/proxy', () => ({ refreshStaff: vi.fn() }));

describe('2026 changelog', () => {
  const path = '/changelog/2026';

  it('serves the standalone page without locale negotiation or a redirect', async () => {
    const url = siteOrigin + path;
    const response = await unstable_getResponseFromNextConfig({ nextConfig, url });
    expect(getRewrittenUrl(response)).toBe(url + '/index.html');
    expect(unstable_doesMiddlewareMatch({ config, url: path + '?ref=review' })).toBe(false);
    expect(unstable_doesMiddlewareMatch({ config, url: path + '-preview' })).toBe(true);
    expect(unstable_doesMiddlewareMatch({ config, url: path + '/other' })).toBe(true);
  });

  it('ships only the player and referenced screenshots, without the offline report bundle', () => {
    const directory = new URL('../public/changelog/2026/', import.meta.url);
    const html = readFileSync(new URL('index.html', directory), 'utf8');
    expect(html).toContain(`rel="canonical" href="${siteOrigin}${path}"`);
    expect(html).not.toMatch(/data:image|file:\/\/|IT汇报/);
    const images = [...html.matchAll(/data-src="\/changelog\/2026\/([\w-]+\.webp)"/g)].map(
      (match) => match[1],
    );
    expect(images.length).toBeGreaterThan(0);
    expect(
      readdirSync(directory)
        .filter((file) => file !== '.DS_Store')
        .sort(),
    ).toEqual(['index.html', 'changelog.css', 'player.js', 'illustrations.js', ...new Set(images)].sort());
  });
});

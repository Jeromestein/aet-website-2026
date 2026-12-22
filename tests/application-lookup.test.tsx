import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { StatusPage } from '@/components/customer-status/status-page';
import { DocumentsAccess } from '@/components/documents/file-manager';
import { LookupButton } from '@/components/ui/application-lookup';

it.each(['en', 'zh', 'es'] as const)('shares the %s ID prompt while keeping document verification separate', async locale => {
  const { default: messages } = await import(`../messages/${locale}.json`);
  const render = (children: ReactNode) => renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      {children}
    </NextIntlClientProvider>,
  );
  const status = render(<StatusPage locale={locale} initialId="" showPreEvaluationCancel={false} />);
  const documents = render(<DocumentsAccess enabled />);
  for (const html of [status, documents]) {
    expect(html).toContain(`>${messages.applicationLookup.id}</label>`);
    expect(html).toContain(`placeholder="${messages.applicationLookup.placeholder}"`);
    expect(html).not.toContain('xxxxxxxx-');
    expect(html).toContain('name="applicationId"');
    expect(html).toMatch(/<button[^>]*aria-busy="false"/);
  }
  expect(status).not.toContain('name="email"');
  expect(documents).toContain('role="combobox"');
  expect(documents).toMatch(/<input[^>]*pattern="[^"]+"[^>]*>/);
  expect(documents).toContain('type="email"');
  expect(render(<DocumentsAccess enabled={false} />)).not.toContain('<form');
});

it('keeps the glass submit action accessible and disabled while the spinner is active', () => {
  const button = renderToStaticMarkup(<LookupButton busy label="Check Status" loadingLabel="Checking…" />);
  expect(button).toMatch(/<button[^>]*data-glass-host/);
  expect(button).toContain('aria-busy="true"');
  expect(button).toContain('aria-label="Checking…"');
  expect(button).toContain('disabled=""');
  expect(button).toMatch(/<svg[^>]*data-glass-spin/);
});

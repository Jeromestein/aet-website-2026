import { applicationsEnabled } from '@/lib/application-release';
import { money } from '@/lib/crm/contracts';
import { readLink } from '@/lib/crm/payment-link-server';
import { configuration } from '@/lib/preeval/config';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import styles from './pay.module.css';

export const metadata = {
  title: 'Payment | AET',
  robots: { index: false, follow: false },
  referrer: 'same-origin' as const,
};
export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ retry?: string; return?: string }>;
};
export default async function PaymentRequest({ params, searchParams }: Props) {
  const { token } = await params;
  const query = await searchParams;
  const link = applicationsEnabled() ? await readLink(token).catch(() => null) : null;
  const quote = link?.quote;
  const checking = !link?.paid && query.return === '1';
  return (
    <main className={styles.page}>
      <section>
        <div className={styles.office}>AET {quote?.office}</div>
        <h1>
          {!quote
            ? 'Link unavailable'
            : link?.paid
              ? 'Payment received'
              : checking
                ? 'Confirming payment'
                : 'Review payment'}
        </h1>
        {!quote ? (
          <p>
            This link may have expired or the balance changed. Contact your AET office before making another
            payment.
          </p>
        ) : (
          <>
            {!configuration().production && <p>Test payment only. No money will be charged.</p>}
            <p>{quote.description}</p>
            <dl>
              <dt>Service amount</dt>
              <dd>{money(quote.amount)}</dd>
              <dt>Processing fee</dt>
              <dd>{money(quote.total - quote.amount)}</dd>
              <dt>Total (USD)</dt>
              <dd>{money(quote.total)}</dd>
            </dl>
            {checking ? (
              <p>Refresh to check for confirmation. Please do not pay again.</p>
            ) : (
              !link?.paid && (
                <>
                  {query.retry && (
                    <p>Checkout is unavailable. Please contact your AET office if this continues.</p>
                  )}
                  <form method="post" action="/api/payment/link">
                    <input type="hidden" name="token" value={token} />
                    <GlassButton type="submit" material="tinted" size="lg">
                      Continue to Stripe
                    </GlassButton>
                  </form>
                </>
              )
            )}
          </>
        )}
      </section>
    </main>
  );
}

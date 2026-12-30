'use client';

import { createContext, useContext, useId, useState } from 'react';
import { Check, Copy, Link2, X } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { confirmationGlass } from '@/components/ui/glass-presets';
import { money } from '@/lib/crm/contracts';
import type { LinkQuote } from '@/lib/crm/payment-link';
import { standaloneStripeQuote } from '@/lib/payment-pricing';
import { request, WorkspaceError } from './ui';
import s from './payment-link.module.css';

export const LinkPreview = createContext(false);
const fieldOptics = { shadow: 0.38, shadowOffset: 0.55, shadowSoftness: 1.8 };
type Result = { url: string; expires: string; test: boolean };
type Props = { onClose: () => void } & (
  | { quote: LinkQuote; container: HTMLDialogElement | null; offices?: never; initialOffice?: never }
  | { quote?: never; container?: never; offices: string[]; initialOffice: string }
);

export function CasePaymentLink({ quote }: { quote: LinkQuote | null }) {
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  if (!quote) return null;
  return (
    <div data-crm-glass-ui="" className={s.entry}>
      <GlassButton
        size="md"
        icon={<Link2 />}
        iconPosition="start"
        pull={false}
        onClick={(event) => setTrigger(event.currentTarget)}
      >
        Create payment link
      </GlassButton>
      {trigger && (
        <PaymentLinkDialog
          quote={quote}
          container={trigger.closest('dialog')}
          onClose={() => {
            setTrigger(null);
            trigger.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}

export function PaymentLinkDialog({ quote, container, offices = [], initialOffice, onClose }: Props) {
  const id = useId();
  const preview = useContext(LinkPreview);
  const [office, setOffice] = useState(
    quote?.office ??
      (initialOffice && offices.includes(initialOffice)
        ? initialOffice
        : offices.length === 1
          ? offices[0]
          : ''),
  );
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const price = standaloneStripeQuote(amount.trim());
  const base = quote?.amount ?? price?.baseCents;
  const total = quote?.total ?? price?.totalCents;
  const valid = !!office && !!base && !!total && (!!quote || !!description.trim());

  async function create() {
    if (preview || !valid || busy) return;
    setBusy(true);
    setError('');
    try {
      setResult(
        await request<Result>(
          '/api/staff-workspace/payment-link',
          quote ?? {
            target: null,
            office,
            amount: base,
            total,
            description: description.trim(),
          },
        ),
      );
    } catch (err) {
      setError(
        err instanceof WorkspaceError && err.status === 409
          ? 'Payment details changed or payment is unavailable. Refresh the application.'
          : err instanceof WorkspaceError && err.status === 403
            ? 'Payment links are unavailable for this office or account.'
            : 'Could not create a payment link. Check the payment setup or try again later.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.url);
      setCopied(true);
      setError('');
    } catch {
      setError('Select and copy the link above.');
    }
  }
  return (
    <GlassDialog
      open
      container={container}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <GlassDialogContent className={s.panel} {...confirmationGlass} data-crm-glass-ui="">
        <div className={s.top}>
          <GlassDialogTitle className={s.title}>
            {result ? 'Payment link ready' : 'Create payment link'}
          </GlassDialogTitle>
          <GlassDialogClose aria-label="Close" className={s.close} disabled={busy}>
            <X size={19} />
          </GlassDialogClose>
        </div>
        <GlassDialogDescription className={s.note}>
          {result
            ? result.test
              ? 'Test payment only. No money will be charged.'
              : 'Share this single-use link with the customer.'
            : quote
              ? 'Payment will be applied to this application.'
              : 'One-time payment without an application.'}
        </GlassDialogDescription>
        <form
          className={s.form}
          onSubmit={(event) => {
            event.preventDefault();
            if (result) void copy();
            else void create();
          }}
        >
          {result ? (
            <div className={s.result}>
              <input
                aria-label="Payment link"
                readOnly
                onFocus={(e) => e.target.select()}
                value={result.url}
              />
              <span>
                Open by{' '}
                {new Date(result.expires).toLocaleString('en-US', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>
          ) : quote ? (
            <div className={s.case}>
              <strong>{quote.description}</strong>
              <span>{office}</span>
              <small>{quote.target?.id}</small>
            </div>
          ) : (
            <>
              <div className={s.fields}>
                <div>
                  <label htmlFor={id + 'office'}>Office</label>
                  <GlassSelect
                    className={s.field}
                    triggerId={id + 'office'}
                    accessibleLabel="Office"
                    value={office || null}
                    placeholder="Select office"
                    options={offices.map((value) => ({ value, label: value }))}
                    onValueChange={(value) => setOffice(value ?? '')}
                    disabled={busy}
                  />
                </div>
                <div>
                  <label htmlFor={id + 'due'}>Due amount</label>
                  <GlassInput
                    className={s.field}
                    optics={fieldOptics}
                    clearable={false}
                    size="lg"
                    id={id + 'due'}
                    aria-label="Due amount"
                    start="$"
                    placeholder="0.00"
                    inputMode="decimal"
                    value={amount}
                    onValueChange={setAmount}
                    disabled={busy}
                    maxLength={9}
                  />
                </div>
              </div>
              {amount && !price && (
                <p role="alert" className={s.error}>
                  Enter at least $0.50 with up to two decimal places.
                </p>
              )}
              <div>
                <label htmlFor={id + 'desc'}>Description</label>
                <GlassInput
                  className={s.field}
                  optics={fieldOptics}
                  clearable={false}
                  size="lg"
                  id={id + 'desc'}
                  placeholder="e.g. Additional report copies"
                  value={description}
                  onValueChange={setDescription}
                  maxLength={150}
                  disabled={busy}
                />
              </div>
            </>
          )}
          <dl className={s.summary}>
            {!result && (
              <>
                <dt>Service amount</dt>
                <dd>{money(base ?? 0)}</dd>
                <dt>Processing fee</dt>
                <dd>{money(total && base ? total - base : 0)}</dd>
              </>
            )}
            <dt>Total (USD)</dt>
            <dd>{money(total ?? 0)}</dd>
          </dl>
          {preview && <p className={s.note}>Read-only preview. No payment link will be created.</p>}
          {error && (
            <p role="alert" className={s.error}>
              {error}
            </p>
          )}
          <GlassButton
            type="submit"
            material="tinted"
            size="lg"
            pull={false}
            className={s.primary}
            disabled={preview || busy || (!result && !valid)}
            icon={result ? copied ? <Check /> : <Copy /> : <Link2 />}
            iconPosition="start"
          >
            {result ? (copied ? 'Copied' : 'Copy link') : busy ? 'Creating…' : 'Create payment link'}
          </GlassButton>
        </form>
      </GlassDialogContent>
    </GlassDialog>
  );
}

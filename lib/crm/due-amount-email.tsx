import 'server-only';
import { render, Text } from 'react-email';
import { BrandedEmailLayout } from '../email/branded-layout';
import {
  EmailAmount,
  EmailContent,
  EmailDetail,
  EmailHero,
  EmailReference,
  EmailClosing,
  EmailDivider,
  ReviewApplication,
  paragraph,
} from '../email/parts';
import { officeCc } from '../email/office-routing';
import type { EmailTransport } from '../email/delivery';
import { resultPath } from '../preeval/domain';
import { legacyEvaluationLinks } from '../public-application';
import { legacyAppOrigin, siteOrigin } from '../site-origin';
import { configuration, required } from '../preeval/config';
import { applicationRecipient } from '../preeval/recipients';
import { services } from './live-domain';
import { paymentPreview } from './payment-preview';

export type SavedFee = {
  id: string;
  event_id: string;
  amount: number | null;
  updated_at: string;
  first_name: string;
  last_name: string;
  service_type: Record<string, unknown> | null;
  email: string;
  office: string | null;
};

export async function notifyDueAmount(saved: SavedFee, transport: EmailTransport) {
  if (saved.amount === null || saved.amount === 0) return;
  const config = configuration();
  const recipient = paymentPreview() ? 'delivered@resend.dev' : applicationRecipient(saved.email);
  const cc = config.production ? officeCc(saved.office ?? '', recipient) : [];
  const origin = config.production ? siteOrigin : config.origin;
  const statusUrl = (legacyEvaluationLinks(config.production) ? legacyAppOrigin : origin) + resultPath('en', saved.id);
  const action = { href: statusUrl, label: 'View Status' };
  const html = await render(
    <BrandedEmailLayout
      origin={origin}
      statusUrl={statusUrl}
      preview="Review the updated service fee for your AET application."
    >
      <EmailHero
        eyebrow="SERVICE FEE UPDATE"
        description="Check your updated fee before payment."
        action={action}
      >
        Service Fee
        <br />
        Updated
      </EmailHero>
      <EmailContent>
        <Text style={paragraph}>
          Dear {saved.first_name} {saved.last_name},
        </Text>
        <EmailReference id={saved.id} divider={false} />
        <EmailAmount title="UPDATED SERVICE FEE" cents={saved.amount} />
        <EmailDetail title="Services">{services(saved.service_type)}</EmailDetail>
        <EmailDivider />
        <EmailClosing action={action} hasOfficeCc={cc.length > 0} steps={[
          <><ReviewApplication href={statusUrl} /> and check the total.</>,
          'Pay any balance due online. If payment is unavailable, contact your office.',
        ]} />
      </EmailContent>
    </BrandedEmailLayout>,
  );
  await transport({
    id: saved.event_id,
    recipient,
    cc,
    from: `${required('RESEND_DEFAULT_FROM_NAME')} <${required('RESEND_DEFAULT_FROM_ADDRESS')}>`,
    subject: 'AET Services Service Fee Update',
    html,
  });
}

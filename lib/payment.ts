import type { Locale } from '@/i18n/routing';
import { paymentCopy } from './payment-copy';
import bankDetails from '@/content/payment/bank-details.json';
import { getOffice, type OfficeId } from '@/lib/contact';
const mailingRows = (rows: { label: string; value?: string; officeAddress?: string }[]) => rows.map(row => ({
  label: row.label, value: row.officeAddress ? getOffice(row.officeAddress as OfficeId).address : row.value ?? '',
}));
export const paymentBankDetails = { ...bankDetails, miami: mailingRows(bankDetails.miami), boston: mailingRows(bankDetails.boston), check: mailingRows(bankDetails.check) };

export const paymentOffices = ['miami', 'boston', 'california', 'nyc'] as const;
export const paymentServices = ['certified', 'evaluation', 'interpretation', 'other'] as const;
export type PaymentOffice = (typeof paymentOffices)[number];
export type PaymentService = (typeof paymentServices)[number];

export type PaymentContent = {
  title: string;
  description: string;
  card: { restriction: string };
  sections: { card: string; security: string; shipping: string };
  checkout: {
    chooseOffice: string; officeHint: string; officeRequired: string; details: string; summary: string;
    invalidAmount: string; total: string; depositHelp: string; contact: string;
  };
  form: {
    name: string; email: string; phone: string; address: string; address2: string;
    city: string; state: string; zip: string; service: string; serviceOther: string;
    addressGroup: string; office: string; amount: string; amountHelp: string; terms: string; termsLink: string;
    privacyLink: string; submit: string; newTab: string;
    provider: string; paypalDescription: string; stripe: string; stripeDescription: string;
    stripeNotice: string; stripeOfficeUnavailable: string; stripeBase: string; stripeAmountHelp: string; stripeSubmit: string; stripeNewTab: string; stripeTerms: string;
  };
  stripeLive: Pick<PaymentContent['form'], 'stripe' | 'stripeDescription' | 'stripeNotice' | 'stripeAmountHelp' | 'stripeSubmit' | 'stripeNewTab' | 'stripeTerms'>;
  services: Record<PaymentService, string>;
  offices: Record<PaymentOffice, string>;
  alternatives: {
    depositCheckTitle: string; deposit: string; check: string;
    stepsTitle: string; steps: string[]; bankTitle: string;
    offices: Record<PaymentOffice, string>; fields: Record<string, string>;
    businessName: string; zelleEmail: string; noteLabel: string; note: string;
  };
  security: {
    columns: string[]; methods: { method: string; details: string[][] }[];
    noteLabel: string; note: string;
  };
  shipping: {
    noteLabel: string; note: string; methods: Record<string, string>;
  };
};

export const paymentContent: Record<Locale, PaymentContent> = paymentCopy;

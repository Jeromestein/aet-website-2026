import type { Locale } from '@/i18n/routing';
import type { OfficeId } from '@/lib/contact';
import en from '@/content/contact/en.json';
import zh from '@/content/contact/zh.json';
import es from '@/content/contact/es.json';

export type ContactContent = {
  title: string;
  description: string;
  emailInstructions: string;
  map: {
    title: string;
    note: string;
    copyId: string;
    copied: string;
    copyFailed: string;
    cities: Record<Exclude<OfficeId, 'bj'>, string>;
    irvineLabel: string;
  };
  sections: { offices: string };
  officeHeading: string;
  officeHint: string;
  evaluationPrompt: string;
  introHeading: string;
  options: { id: string; title: string; body: string }[];
  priority?: string;
  labels: Record<'phone' | 'email' | 'address' | 'hours' | 'whatsapp' | 'wechat' | 'tollFreeChina' | 'fax' | 'qq' | 'more' | 'directions' | 'officeDetails', string>;
  offices: Record<OfficeId, { name: string; title: string; visitNote?: string; phoneNotes?: string[] }>;
  other: { heading: string; taiyuan: string; notice: string; mobile: string };
};

export const contactContent: Record<Locale, ContactContent> = { en, zh, es };

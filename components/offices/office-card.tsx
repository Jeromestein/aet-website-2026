import { ArrowRight, Clock3, Mail, MapPin, MessageCircle, MessageSquare, Phone, PhoneCall, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Locale } from '@/i18n/routing';
import { contactPath, officeAddress, officeDirections, officeHourLines, officeHours, officePath, phoneHref, type Office } from '@/lib/contact';
import type { ContactContent } from '@/lib/contact-content';
import { ApplyNowLink } from '@/components/ui/home-action';
import styles from './office-card.module.css';

type Props = {
  office: Office;
  content: ContactContent;
  locale: Locale;
  expanded?: boolean;
  wechatAction?: ReactNode;
};

export type QuoteAction = { label: string; subject: string };

function officeName(id: Office['id'], content: ContactContent) {
  const copy = content.offices[id];
  return id === 'miami' ? copy.title : id === 'la' ? `${copy.name} · ${content.map.cities.la}` : copy.name;
}

export function OfficeQuote({ office, content, locale, action, titleId }: Pick<Props, 'office' | 'content' | 'locale'> & {
  action: QuoteAction;
  titleId: string;
}) {
  const { id, phones: [phone], emails: [email] } = office;
  const href = `mailto:${email}?subject=${encodeURIComponent(action.subject)}`;
  return <article className={styles.quote} aria-labelledby={titleId} data-phone-office={id}>
    <h3 id={titleId}>
      <a href={contactPath(locale, id)} title={content.labels.officeDetails}>
        {officeName(id, content)}<ArrowRight size={18} aria-hidden="true" />
      </a>
    </h3>
    <div className={styles.lines}>
      {office.hours && <div>
        <Clock3 size={18} aria-hidden="true" />
        <span>{officeHourLines(office, locale).map(line => <span key={line}>{line}</span>)}</span>
      </div>}
      <a href={phoneHref(phone)}><Phone size={18} aria-hidden="true" />{phone}</a>
      <a href={href}><Mail size={18} aria-hidden="true" />{email}</a>
    </div>
    <ApplyNowLink className={styles.quoteAction} href={href} label={action.label} />
  </article>;
}

export function OfficeCard({ office, content, locale, expanded = false, wechatAction }: Props) {
  const { id, phones, emails, wechat, whatsapp, tollFreeChina, fax, qq } = office;
  const { labels } = content;
  const copy = content.offices[id];
  const address = officeAddress(office, locale);
  const hours = officeHours(office, locale);
  const phoneLinks = phones.map((phone, i) => <span key={phone}>
    <a href={phoneHref(phone)}>{phone}</a>
    {copy.phoneNotes?.[i] && <small>{copy.phoneNotes[i]}</small>}
  </span>);
  const emailLinks = emails.map(email => <a key={email} href={`mailto:${email}`}>{email}</a>);
  const channels = <>
    {whatsapp && <div>
      <dt>{!expanded && <MessageCircle size={18} aria-hidden="true" />}{labels.whatsapp}</dt>
      <dd><a href={`https://wa.me/${whatsapp.replace(/\D/g, '').replace(/^(?=\d{10}$)/, '1')}`} target="_blank" rel="noopener noreferrer">{whatsapp}</a></dd>
    </div>}
    {wechat && <div>
      <dt>{!expanded && <MessageCircle size={18} aria-hidden="true" />}{labels.wechat}</dt>
      <dd className={expanded ? undefined : styles.wechat}><span>{wechat}</span>{wechatAction}</dd>
    </div>}
    {tollFreeChina && <div className={styles.tollFree}>
      <dt>{!expanded && <PhoneCall size={18} aria-hidden="true" />}{labels.tollFreeChina}</dt>
      <dd>{tollFreeChina}</dd>
    </div>}
    {fax && <div>
      <dt>{!expanded && <Printer size={18} aria-hidden="true" />}{labels.fax}</dt>
      <dd>{fax}</dd>
    </div>}
    {qq && <div>
      <dt>{!expanded && <MessageSquare size={18} aria-hidden="true" />}{labels.qq}</dt>
      <dd>{qq}</dd>
    </div>}
  </>;

  if (expanded) {
    return <article id={id} className={`${styles.office} ${styles.expanded}`} aria-labelledby={`${id}-title`} data-phone-office={id}>
      <div className={styles.officeHead}><MapPin size={23} aria-hidden="true" /><h3 id={`${id}-title`}>{copy.title}</h3></div>
      {copy.visitNote && <p className={styles.visitNote}>{copy.visitNote}</p>}
      <dl className={styles.facts}>
        <div><dt>{labels.phone}</dt><dd>{phoneLinks}</dd></div>
        <div><dt>{labels.email}</dt><dd>{emailLinks}</dd></div>
        <div><dt>{labels.address}</dt><dd>
          <address>{address}</address>
          <a className={styles.directions} href={officeDirections(office)} target="_blank" rel="noopener noreferrer">{labels.directions}</a>
        </dd></div>
        {hours && <div><dt>{labels.hours}</dt><dd>{hours}</dd></div>}
      </dl>
      {(whatsapp || wechat || tollFreeChina || fax || qq) && <details className={styles.more} open>
        <summary>{labels.more}</summary>
        <dl>{channels}</dl>
      </details>}
    </article>;
  }

  const name = officeName(id, content);
  return <article className={styles.selected} aria-labelledby={`${id}-title`} data-phone-office={id}>
    <div className={styles.summary} data-call-clearance="">
      <h3 id={`${id}-title`}>
        {office.slug ? <a href={officePath(locale, office)} title={labels.officeDetails}>
          {name}<ArrowRight size={17} aria-hidden="true" />
        </a> : name}
      </h3>
      {hours && <span className={styles.hours}><Clock3 size={17} aria-hidden="true" />{hours}</span>}
      {copy.visitNote && <strong>{copy.visitNote}</strong>}
    </div>
    <dl className={styles.contacts}>
      <div>
        <dt><Phone size={18} aria-hidden="true" />{labels.phone}</dt>
        <dd>{phoneLinks}</dd>
      </div>
      <div className={emails.length > 1 ? styles.emailList : undefined}>
        <dt><Mail size={18} aria-hidden="true" />{labels.email}</dt>
        <dd>{emailLinks}</dd>
      </div>
      {channels}
      <div>
        <dt><MapPin size={18} aria-hidden="true" />{labels.address}</dt>
        <dd><address>{address}</address></dd>
      </div>
    </dl>
  </article>;
}

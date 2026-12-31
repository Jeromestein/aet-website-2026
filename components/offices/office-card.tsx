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
  standalone?: boolean;
  wechatAction?: ReactNode;
};

export type OfficeEmailAction = { label: string; subject: string; service?: 'evaluation' };

function officeName(id: Office['id'], content: ContactContent) {
  const copy = content.offices[id];
  return id === 'miami' ? copy.title : id === 'la' ? `${copy.name} · ${content.map.cities.la}` : copy.name;
}

export function OfficeSummary({ office, content, locale, action, titleId }: Pick<Props, 'office' | 'content' | 'locale'> & {
  action?: OfficeEmailAction;
  titleId: string;
}) {
  const { id, emails: [email] } = office;
  // Boston reserves the first number for certified and notarized translations.
  const phone = office.phones[id === 'boston' && action?.service === 'evaluation' ? 1 : 0];
  const href = action && `mailto:${email}?subject=${encodeURIComponent(action.subject)}`;
  return <article className={action ? styles.quote : styles.directory} aria-labelledby={titleId} data-phone-office={id}>
    <h3 id={titleId}>
      <a href={contactPath(locale, id)} title={content.labels.officeDetails}
        target={action ? undefined : "_blank"} rel={action ? undefined : "noopener noreferrer"}>
        {officeName(id, content)}<ArrowRight size={18} aria-hidden="true" />
      </a>
    </h3>
    <div className={styles.lines}>
      {!action && <a href={officeDirections(office)} title={content.labels.directions}
        target="_blank" rel="noopener noreferrer">
        <MapPin size={17} aria-hidden="true" />{officeAddress(office, locale)}
      </a>}
      {office.hours && <div>
        <Clock3 size={18} aria-hidden="true" />
        <span>{officeHourLines(office, locale).map(line => <span key={line}>{line}</span>)}</span>
      </div>}
      {action ? <>
        <a href={phoneHref(phone)}><Phone size={18} aria-hidden="true" />{phone}</a>
        <a href={href}><Mail size={18} aria-hidden="true" />{email}</a>
      </> : content.offices[id].visitNote && <strong>{content.offices[id].visitNote}</strong>}
    </div>
    {action && href && <ApplyNowLink className={styles.quoteAction} href={href} label={action.label} />}
  </article>;
}

export function OfficeCard({ office, content, locale, standalone = false, wechatAction }: Props) {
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
      <dt><MessageCircle size={18} aria-hidden="true" />{labels.whatsapp}</dt>
      <dd><a href={`https://wa.me/${whatsapp.replace(/\D/g, '').replace(/^(?=\d{10}$)/, '1')}`} target="_blank" rel="noopener noreferrer">{whatsapp}</a></dd>
    </div>}
    {wechat && <div>
      <dt><MessageCircle size={18} aria-hidden="true" />{labels.wechat}</dt>
      <dd className={styles.wechat}><span>{wechat}</span>{wechatAction}</dd>
    </div>}
    {tollFreeChina && <div className={styles.tollFree}>
      <dt><PhoneCall size={18} aria-hidden="true" />{labels.tollFreeChina}</dt>
      <dd>{tollFreeChina}</dd>
    </div>}
    {fax && <div>
      <dt><Printer size={18} aria-hidden="true" />{labels.fax}</dt>
      <dd>{fax}</dd>
    </div>}
    {qq && <div>
      <dt><MessageSquare size={18} aria-hidden="true" />{labels.qq}</dt>
      <dd>{qq}</dd>
    </div>}
  </>;

  const name = standalone ? copy.title : officeName(id, content);
  return <article id={standalone ? id : undefined} className={styles.selected} aria-labelledby={`${id}-title`} data-phone-office={id}>
    <div className={styles.summary} data-call-clearance="">
      <h3 id={`${id}-title`}>
        {office.slug && !standalone ? <a href={officePath(locale, office)} title={labels.officeDetails}>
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

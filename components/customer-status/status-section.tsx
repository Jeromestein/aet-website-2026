import { useEffect, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { ArrowDown, Upload } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import { statusCopy } from '@/lib/customer-status/copy';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { StatusGuide, type GuideSteps } from './status-guide';
import s from './status.module.css';

export function StatusLayout({ locale, steps, children }: {
  locale: Locale; steps?: GuideSteps; children: ReactNode;
}) {
  useEffect(() => {
    // A saved payment link may load before the application lookup completes.
    if (location.hash === '#status-payment') {
      document.getElementById('status-payment')?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, []);
  return <main className={`${s.main} ${s.resultPage}`} id="main-content">
    <div className={s.layout}>
      <div className={s.content}>{children}</div>
      <StatusGuide locale={locale} steps={steps} />
    </div>
  </main>;
}

export function StatusSection(props: ComponentPropsWithoutRef<'section'>) {
  return <section {...props} className={s.card} data-status-glass="" />;
}

export function StatusSummary({ title, status, label, notice, children }: {
  title: string; status: string; label: string; notice?: ReactNode; children: ReactNode;
}) {
  return <StatusSection aria-labelledby="status-summary-heading" aria-live="polite">
    {notice}
    <div className={s.sectionHeading}>
      <h1 id="status-summary-heading">{title}</h1>
      <span className={s.badge} data-status={status}>{label}</span>
    </div>
    {children}
  </StatusSection>;
}

export function StatusFacts({ locale, payment, paid, hasPaymentSection = true, children }: {
  locale: Locale; payment: string; paid: boolean; hasPaymentSection?: boolean; children: ReactNode;
}) {
  return <dl className={s.facts}>
    <div id={hasPaymentSection ? undefined : 'status-payment'} tabIndex={hasPaymentSection ? undefined : -1}>
      <dt>{statusCopy[locale].payment}</dt>
      <dd className={s.paymentFact}>
        <span className={paid ? s.paid : s.pending}>{payment}</span>
        {hasPaymentSection && <a href="#status-payment">
          {statusCopy[locale].paymentDetails}<ArrowDown size={15} aria-hidden="true" />
        </a>}
      </dd>
    </div>
    {children}
  </dl>;
}

export function statusDate(value: string, locale: Locale) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    : statusCopy[locale].unknown;
}

export function LocalTestNotice({ locale, source }: { locale: Locale; source: 'live' | 'preview' }) {
  return <p className={s.sectionNotice}>
    {source === 'live' ? {en:'Production application',zh:'生产申请',es:'Solicitud de producción'}[locale] : 'Preview'}
    {' · '}{({
    en:'Local testing · Uploads and payments do not change this application.',
    zh:'本地测试 · 上传文件和测试付款均不会更改原申请。',
    es:'Prueba local · Las cargas y los pagos de prueba no modifican la solicitud.',
   })[locale]}</p>;
}

export function ReadOnlyNotice({ locale }: { locale: Locale }) {
  return <p className={s.sectionNotice}>
    {{ en: 'Production application · Read only', zh: '生产环境申请 · 仅供查看', es: 'Solicitud de producción · Solo lectura' }[locale]}
  </p>;
}

export function OfficeRequest({ title, message, uploadLabel, href }: {
  title: string; message?: string | null; uploadLabel: string; href?: string;
}) {
  return <div className={s.officeRequest} data-status-glass="">
    {message && <><h3>{title}</h3><p>{message}</p></>}
    {href && <GlassButton asChild size="lg" material="tinted" className={s.primaryGlass} icon={<Upload />} iconPosition="start">
      <a href={href}>{uploadLabel}</a>
    </GlassButton>}
  </div>;
}

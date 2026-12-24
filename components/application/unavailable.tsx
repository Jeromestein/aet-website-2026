import { Navigation } from '@/components/navigation';
import { SiteFooter } from '@/components/site-footer';
import { contactPath } from '@/lib/contact';
import s from './application.module.css';

const copy = {
  en: {
    title: 'Applications and status checks are temporarily unavailable',
    help: 'Please try again later. If you already applied, keep your application ID and contact us for help.',
    contact: 'Contact us',
  },
  zh: {
    title: '申请和进度查询暂时无法使用',
    help: '请稍后再试。如果您已提交申请，请保留原申请编号，联系我们获取帮助。',
    contact: '联系我们',
  },
  es: {
    title: 'Las solicitudes y las consultas de estado no están disponibles temporalmente',
    help: 'Inténtelo más tarde. Si ya presentó una solicitud, conserve su número de solicitud y contáctenos.',
    contact: 'Contáctenos',
  },
};

// Keep the original URL so customers can retry without losing their application ID.
export function ApplicationUnavailable({ locale }: { locale: string }) {
  const language = locale === 'zh' || locale === 'es' ? locale : 'en';
  const t = copy[language];
  return <>
    <Navigation />
    <main id="main-content" className={s.main}>
      <div className={s.shell}>
        <div className={s.introduction}>
          <h1>{t.title}</h1>
          <p>{t.help}</p>
        </div>
        <a className="button primary" href={contactPath(language)}>{t.contact}</a>
      </div>
    </main>
    <SiteFooter />
  </>;
}

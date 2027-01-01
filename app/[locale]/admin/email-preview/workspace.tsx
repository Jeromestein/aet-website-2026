'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { AdminSidebar, type AdminAccess } from '@/components/admin/sidebar';
import { NavigationButton } from '@/components/crm/case-navigation';
import crm from '@/components/crm/crm.module.css';
import s from './preview.module.css';

type Props = AdminAccess & {
  selectedId: string;
  templates: { id: string; title: string; category: string; href: string }[];
  children: ReactNode;
};

export default function EmailWorkspace({ selectedId, templates, children, ...access }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return <div className={crm.workspace} lang="en">
    <a className={crm.skipLink} href="#email-main">Skip to email templates</a>
    <AdminSidebar {...access} view="email" open={open}
      onOpenChange={setOpen} onRefresh={() => router.refresh()} />
    <div className={crm.mainShell}>
      <main id="email-main" className={crm.main + ' ' + s.main}>
        <header className={s.heading}>
          <NavigationButton open={open} onOpen={() => setOpen(true)} />
          <h1>Email Templates</h1>
          <p className={s.safety}><ShieldCheck size={16} />Sample data only. Sending and links are disabled.</p>
        </header>
        <div className={s.layout}>
          <nav aria-label="Email templates" className={s.templates}>
            <p className={s.label}>Business emails <span>{templates.length}</span></p>
            {templates.map(item => <Link key={item.id} href={item.href}
              aria-current={selectedId === item.id ? 'page' : undefined}>
              {item.title}<small>{item.category}</small>
            </Link>)}
          </nav>
          <select className={s.picker} aria-label="Email template" value={templates.find(item => item.id === selectedId)?.href}
            onChange={event => router.push(event.currentTarget.value)}>
            {templates.map(item => <option key={item.id} value={item.href}>{item.title}</option>)}
          </select>
          <section aria-label="Selected email preview" className={s.content}>{children}</section>
        </div>
      </main>
    </div>
  </div>;
}

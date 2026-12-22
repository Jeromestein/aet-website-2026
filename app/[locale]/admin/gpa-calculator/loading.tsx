import gpa from '@/components/admin/gpa-calculator.module.css';
import crm from '@/components/crm/crm.module.css';
import s from '@/components/crm/loading.module.css';

export default function LoadingCalculator() {
  return (
    <div className={crm.workspace} role="status">
      <span className={s.srOnly}>Loading GPA calculator</span>
      <div className={crm.sidebar + ' ' + crm.workspaceCollapsed + ' ' + s.rail} aria-hidden="true">
        <i className={s.block} /><i className={s.block} /><i className={s.block} />
      </div>
      <div className={crm.mainShell}>
        <main className={crm.main + ' ' + gpa.main} aria-hidden="true">
          <div className={gpa.heading}><i className={s.block + ' ' + s.gpaTitle} /></div>
          <div className={gpa.grid}>
            <div>
              <i className={s.block + ' ' + s.formHeading} /><i className={s.block + ' ' + s.caption} />
              <i className={s.block + ' ' + s.field} />
            </div>
            <div>
              <i className={s.block + ' ' + s.formHeading} /><i className={s.block + ' ' + s.result} />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

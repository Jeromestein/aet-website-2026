import { CompactAction } from '@/components/ui/compact-action';
import { ApplicationStatus } from './application-status';
import { label, type WorkspaceRow } from '@/lib/crm/contracts';
import { CopyApplicationId } from './application-actions';
import { CaseDetailTabs } from './case-navigation';
import { NewWindowIcon } from './new-window-icon';
import { OfficeBadge } from './ui';
import s from './crm.module.css';

type CaseDetailHeaderProps = {
  id: string;
  name: string;
  office: string | null;
  service: string;
  status: string;
  statusRow?: Pick<WorkspaceRow, 'kind' | 'historical' | 'updated_at' | 'files'>;
  onStatusSaved?: () => void;
  paymentStatus: string;
  caption?: string;
  statusHref?: string;
  copyStatusLink?: boolean;
  tabs?: readonly string[];
  tab: string;
  onTab: (value: string) => void;
};

export function CaseDetailHeader({
  id, name, office, service, status, paymentStatus, statusRow, onStatusSaved, caption, statusHref, copyStatusLink, tabs, tab, onTab,
}: CaseDetailHeaderProps) {
  return <>
    <header className={s.caseIdentity} data-crm-glass-ui="">
      <OfficeBadge office={office} large />
      <div className={s.identityText}>
        <h2>{name}</h2>
        <p>{office || 'Unassigned'}</p>
      </div>
      {statusHref && (
        <CompactAction asChild icon={<NewWindowIcon />} className={s.statusShortcut}>
          <a href={statusHref} target="_blank" rel="noopener noreferrer">Status<span className={s.srOnly}> (opens in a new tab)</span></a>
        </CompactAction>
      )}
      <CopyApplicationId id={id} statusHref={copyStatusLink ? statusHref : undefined} />
      <div className={s.caseStates}>
        <strong>{service}</strong>
        {tab === 'overview' && statusRow
          ? <ApplicationStatus overview row={{ ...statusRow, id, name, office: office || null, status, payment_status: paymentStatus }}
              onDocuments={() => onTab('documents')} onSaved={onStatusSaved} />
          : <span data-state={status}>{label(status)}</span>}
        <span data-state={paymentStatus}>{label(paymentStatus)}</span>
        {caption && <span className={s.caseCaption}>{caption}</span>}
      </div>
    </header>
    <CaseDetailTabs tabs={tabs} tab={tab} onTab={onTab} />
  </>;
}

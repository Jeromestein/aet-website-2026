'use client';

import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { Menu, MenuContent } from '@ui-sdk/react/menu';
import { GlassLayer } from '@/components/liquid-glass/glass-layer';
import { ArrowRight, Ban, ChevronDown, CircleCheck, CirclePlay, FileCheck2, Files } from 'lucide-react';
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuGroup,
  GlassMenuItem,
  GlassMenuLabel,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu';
import { GlassPopupAnchor, GlassPopupContext } from '@/components/liquid-glass/glass-popup';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { confirmationGlass } from '@/components/ui/glass-presets';
import { label, type WorkspaceRow } from '@/lib/crm/contracts';
import {
  statusActions,
  type StatusAccess,
  type StatusAction,
  type StatusChange,
  type StatusResult,
  type StatusSource,
} from '@/lib/crm/application-status';
import { errorMessage, request, WorkspaceError } from './ui';
import s from './application-status.module.css';

const actions = {
  processing: { icon: CirclePlay, text: 'Mark as Processing', confirm: 'Start processing?', button: 'Start' },
  completed: { icon: CircleCheck, text: 'Mark as Completed', confirm: 'Mark as completed?', button: 'Complete' },
  cancelled: { icon: Ban, text: 'Cancel Application', confirm: 'Cancel application?', button: 'Cancel case' },
  documents: { icon: Files, text: 'Review documents' },
  report: { icon: FileCheck2, text: 'Review report for release' },
};
type Target = Pick<
  WorkspaceRow,
  'kind' | 'id' | 'name' | 'status' | 'payment_status' | 'office' | 'updated_at' | 'historical' | 'files'
>;
type Choice = {
  row: Target;
  source: StatusSource;
  next: StatusChange;
  trigger: HTMLButtonElement;
  onSaved?: () => void;
};
type Settings = { access?: StatusAccess; live: boolean; documents: (row: Target) => void };
const Context = createContext<(Settings & { choose: (choice: Choice) => void }) | null>(null);

export function StatusPill({ status, editable = false }: { status: string; editable?: boolean }) {
  return (
    <span className={s.pill} data-state={status}>
      {label(status)}
      {editable && <ChevronDown size={13} aria-hidden />}
    </span>
  );
}

// List rows only need the glass canvas while their menu is active.
function ActiveAnchor() {
  const popup = useContext(GlassPopupContext);
  return popup && <GlassPopupAnchor popup={popup} />;
}

export function StatusMenu({
  container,
  trigger,
  name,
  title,
  status,
  tinted = false,
  children,
}: {
  container: HTMLDialogElement | null;
  trigger?: React.Ref<HTMLButtonElement>;
  name: string;
  title: string;
  status: string;
  tinted?: boolean;
  children: ReactNode;
}) {
  const [active, setActive] = useState(false);
  // Keep the tinted button visible while its white menu is open.
  const Root = tinted ? Menu : GlassMenu;
  const Content = tinted ? MenuContent : GlassMenuContent;
  return (
    <Root
      container={container}
      onOpenChange={(open) => {
        if (open) setActive(true);
      }}
      onOpenChangeComplete={(open) => {
        if (!open) setActive(false);
      }}
    >
      <GlassMenuTrigger asChild>
        <button type="button" data-glass-host="" className={s.trigger} ref={trigger} aria-label={name}>
          {tinted ? <GlassLayer material="tinted" pull={false} /> : active && <ActiveAnchor />}
          <StatusPill status={status} editable />
        </button>
      </GlassMenuTrigger>
      <Content
        data-crm-glass-ui=""
        align="end"
        sideOffset={tinted ? 8 : 3}
        className={tinted ? `${s.menu} ${s.plainMenu}` : s.menu}
      >
        <GlassMenuGroup>
          <GlassMenuLabel className={s.menuLabel}>
            {title}
            <span>{label(status)}</span>
          </GlassMenuLabel>
          {children}
        </GlassMenuGroup>
      </Content>
    </Root>
  );
}

export function useLegacyCaption() {
  const context = useContext(Context);
  return (kind: WorkspaceRow['kind']) =>
    (context?.access?.legacy === 'enabled' && (kind === 'formal' || kind === 'external')) ||
    (kind === 'formal' &&
      (context?.access?.legacyAmount === 'enabled' ||
        context?.access?.legacyPaidAt === 'enabled' ||
        context?.access?.legacyPayment === 'enabled'))
      ? 'Legacy record'
      : 'Legacy · Read only';
}

export function ApplicationStatus({
  row,
  overview,
  onDocuments,
  onSaved,
}: {
  row: Target;
  overview?: boolean;
  onDocuments?: () => void;
  onSaved?: () => void;
}) {
  const context = useContext(Context);
  const button = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);
  const source = row.historical || context?.live ? 'legacy' : 'current';
  const access = context?.access;
  const enabled = access && (source === 'legacy' ? access.legacy !== 'off' : access.current);
  const options = enabled
    ? statusActions(
        row,
        source,
        row.files.some((f) => f.kind === 'document'),
      )
    : [];
  if (!context || !options.length)
    return overview ? (
      <span data-state={row.status}>{label(row.status)}</span>
    ) : (
      <StatusPill status={row.status} />
    );

  function select(next: StatusAction) {
    if (next === 'documents' || next === 'report') {
      if (onDocuments) onDocuments();
      else context?.documents(row);
    } else if (button.current) {
      context?.choose({ row, source, next, trigger: button.current, onSaved });
    }
  }
  return (
    <span
      className={s.control}
      data-crm-glass-ui=""
      onClick={(event) => event.stopPropagation()}
      ref={
        overview
          ? (node) => {
              if (node) setContainer(node.closest('dialog'));
            }
          : undefined
      }
    >
      <StatusMenu
        container={container}
        trigger={button}
        name={'Change status for ' + row.name + ', ' + label(row.status)}
        title="Change Status"
        status={row.status}
      >
        {options.map((next, index) => {
          const { icon: Icon, text } = actions[next];
          return (
            <div key={next}>
              {next === 'cancelled' && index > 0 && <GlassMenuSeparator />}
              <GlassMenuItem destructive={next === 'cancelled'} onSelect={() => select(next)}>
                <Icon aria-hidden />
                {text}
              </GlassMenuItem>
            </div>
          );
        })}
      </StatusMenu>
    </span>
  );
}

type Props = Settings & {
  preview: boolean;
  children: ReactNode;
  saved: (row: Target, result: StatusResult) => void;
};

export function ApplicationStatusProvider({ access, live, documents, saved, preview, children }: Props) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);
  const readOnly = choice?.source === 'legacy' && access?.legacy !== 'enabled';
  function close() {
    if (lock.current) return;
    const trigger = choice?.trigger;
    setChoice(null);
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
  }
  async function save() {
    if (!choice || lock.current || readOnly || blocked) return;
    const { row, next, source } = choice;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const { id, kind, office, status, updated_at, payment_status } = row;
      const result = await request<StatusResult>('/api/staff-workspace/status', {
        id,
        kind,
        office,
        status,
        payment_status,
        updated_at,
        next,
        source,
        preview,
      });
      saved(row, result);
      choice.onSaved?.();
      setChoice(null);
      const trigger = choice.trigger;
      const fallback = trigger.closest<HTMLElement>('tr, article, dialog');
      requestAnimationFrame(() => {
        if (trigger.isConnected) trigger.focus({ preventScroll: true });
        else fallback?.querySelector('button')?.focus({ preventScroll: true });
      });
    } catch (err) {
      setBlocked(err instanceof WorkspaceError && [401, 403, 409].includes(err.status));
      setError(
        err instanceof WorkspaceError && err.code === 'invalid_status'
          ? 'This action is no longer available. Refresh the application.'
          : errorMessage(err),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const cancel = choice?.next === 'cancelled';
  return (
    <Context.Provider
      value={{
        access,
        live,
        documents,
        choose: (value) => {
          setError('');
          setBlocked(false);
          setChoice(value);
        },
      }}
    >
      {children}
      {choice && (
        <GlassDialog
          alert
          open
          container={choice.trigger.closest('dialog')}
          onOpenChange={(open) => {
            if (!open) close();
          }}
        >
          <GlassDialogContent className={s.confirm} {...confirmationGlass}>
            <GlassDialogTitle>{actions[choice.next].confirm}</GlassDialogTitle>
            <GlassDialogDescription className={s.identity}>
              {choice.row.name} · {choice.row.office || 'Unassigned'}
            </GlassDialogDescription>
            <div className={s.change}>
              <StatusPill status={choice.row.status} />
              <ArrowRight size={17} aria-label="to" />
              <StatusPill status={choice.next} />
            </div>
            {cancel && (
              <p className={s.note}>
                {choice.source === 'legacy'
                  ? 'Payment stays unchanged. This action does not issue a refund.'
                  : 'Any open checkout will expire.'}
              </p>
            )}
            {readOnly && (
              <p className={s.note}>Preview only. This workspace has read-only access to live records.</p>
            )}
            {error && (
              <p role="alert" className={s.error}>
                {error}
              </p>
            )}
            <GlassDialogFooter>
              <GlassDialogClose disabled={busy} className={s.back}>
                {blocked || readOnly ? 'Close' : 'Back'}
              </GlassDialogClose>
              {!blocked && (
                <button
                  type="button"
                  className={s.save}
                  data-cancel={cancel}
                  disabled={busy || readOnly}
                  onClick={save}
                >
                  {busy ? 'Saving…' : actions[choice.next].button}
                </button>
              )}
            </GlassDialogFooter>
          </GlassDialogContent>
        </GlassDialog>
      )}
    </Context.Provider>
  );
}

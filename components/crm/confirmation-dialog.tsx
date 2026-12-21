import type { ReactNode } from 'react';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { confirmationGlass } from '@/components/ui/glass-presets';
import s from './application-status.module.css';

type Props = {
  container: HTMLDialogElement | null;
  title: string;
  identity: ReactNode;
  children: ReactNode;
  error?: string;
  busy: boolean;
  destructive: boolean;
  confirmLabel: string;
  confirmState: 'enabled' | 'disabled' | 'hidden';
  onClose: () => void;
  onConfirm: () => void;
};

export function ConfirmationDialog({
  container, title, identity, children, error, busy, destructive,
  confirmLabel, confirmState, onClose, onConfirm,
}: Props) {
  return (
    <GlassDialog
      alert
      open
      container={container}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <GlassDialogContent className={s.confirm} {...confirmationGlass}>
        <GlassDialogTitle>{title}</GlassDialogTitle>
        <GlassDialogDescription className={s.identity}>{identity}</GlassDialogDescription>
        {children}
        {error && <p role="alert" className={s.error}>{error}</p>}
        <GlassDialogFooter>
          <GlassDialogClose disabled={busy} className={s.back}>
            {confirmState === 'enabled' ? 'Back' : 'Close'}
          </GlassDialogClose>
          {confirmState !== 'hidden' && (
            <button
              type="button"
              className={s.save}
              data-cancel={destructive}
              disabled={busy || confirmState === 'disabled'}
              onClick={onConfirm}
            >
              {busy ? 'Saving…' : confirmLabel}
            </button>
          )}
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}

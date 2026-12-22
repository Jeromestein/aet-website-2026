'use client';

import { useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { CompactAction } from '@/components/ui/compact-action';
import { label } from '@/lib/crm/contracts';
import {
  applicantMessageLimit,
  reviewStatuses,
  staffNotesLimit,
  type ApplicationRecord,
} from '@/lib/evaluation-application/workflow';
import s from './crm.module.css';

type ReviewStatus = (typeof reviewStatuses)[number];
type ReviewRecord = Pick<ApplicationRecord, 'status' | 'customer_message' | 'staff_notes' | 'informationEmail'>;
type StatusAction = { action: 'status'; status: ReviewStatus; message: string };
type NotesAction = { action: 'notes'; notes: string };

function ApplicationStatusForm({
  record,
  onSave,
  requestInfo,
}: {
  requestInfo?: boolean;
  record: ReviewRecord;
  onSave: (action: StatusAction) => void;
}) {
  const [status, setStatus] = useState<ReviewStatus>(
    requestInfo ? 'needs_information' : (reviewStatuses.find((value) => value === record.status) ?? 'reviewing'),
  );
  const cancelled = record.status === 'cancelled';
  const requesting = status === 'needs_information';
  const messageInput = useRef<HTMLTextAreaElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = messageInput.current;
    if (!field || cancelled) return;
    const message = field.value.trim();
    if (requesting && message.length < 3) {
      field.setCustomValidity('Describe the information needed in at least 3 characters.');
      field.reportValidity();
      return;
    }
    onSave({ action: 'status', status, message });
  }

  return (
    <details className={s.disclosure} open={requestInfo || !!record.customer_message}>
      <summary>
        Message to Client &amp; Status
        <ChevronDown size={17} aria-hidden />
      </summary>
      <form className={s.form} onSubmit={submit}>
        <label>
          Application status
          <select
            name="status"
            value={cancelled ? 'cancelled' : status}
            disabled={cancelled}
            onChange={(event) => {
              setStatus(event.target.value as ReviewStatus);
              messageInput.current?.setCustomValidity('');
            }}
          >
            {cancelled && <option value="cancelled">{label('cancelled')}</option>}
            {reviewStatuses.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Message to applicant
          <textarea
            ref={messageInput}
            autoFocus={requestInfo && !cancelled}
            name="message"
            rows={4}
            defaultValue={record.customer_message}
            disabled={cancelled}
            maxLength={applicantMessageLimit}
            required={requesting}
            minLength={requesting ? 3 : undefined}
            onInput={(event) => event.currentTarget.setCustomValidity('')}
          />
        </label>
        <p className={s.helperText}>
          {cancelled ? (
            'Cancelled applications are read-only.'
          ) : (
            <>
              Messages appear on the applicant’s Status page.
              {requesting &&
                record.informationEmail === 'test' &&
                ' The request email goes to the test inbox only.'}
              {requesting &&
                record.informationEmail === 'applicant' &&
                ' Saving this request also emails the applicant.'}
              {status === 'processing' && ' Starting work requires payment and supporting documents.'}
              {record.status === 'completed' && ' Reopening this application hides the released report.'}
            </>
          )}
        </p>
        <div data-crm-glass-ui="">
          <CompactAction type="submit" disabled={cancelled}>
            {requesting ? 'Save information request' : 'Save status'}
          </CompactAction>
        </div>
      </form>
    </details>
  );
}

export function InternalNotesForm({
  notes,
  preEvaluation = false,
  disabled = false,
  onSave,
}: {
  notes?: string;
  preEvaluation?: boolean;
  disabled?: boolean;
  onSave: (action: NotesAction) => void;
}) {
  return (
    <details className={s.disclosure} open={!!notes}>
      <summary>
        Internal Notes
        <ChevronDown size={17} aria-hidden />
      </summary>
      <form
        className={s.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (!disabled)
            onSave({ action: 'notes', notes: String(new FormData(event.currentTarget).get('notes') ?? '') });
        }}
      >
        <label>
          Staff notes · Visible to staff only
          <textarea
            key={notes}
            name="notes"
            rows={3}
            defaultValue={notes}
            disabled={disabled}
            maxLength={preEvaluation ? 5000 : staffNotesLimit}
          />
        </label>
        <div data-crm-glass-ui="">
          <CompactAction type="submit" disabled={disabled}>
            Save internal notes
          </CompactAction>
        </div>
      </form>
    </details>
  );
}

export function FormalReviewForms({
  record,
  onSave,
  requestInfo,
}: {
  requestInfo?: boolean;
  record: ReviewRecord;
  onSave: (action: StatusAction | NotesAction) => void;
}) {
  // A sibling save changes the record version but must not reset the other draft.
  return (
    <>
      <ApplicationStatusForm
        requestInfo={requestInfo}
        key={record.status + ':' + record.customer_message}
        record={record}
        onSave={onSave}
      />
      <InternalNotesForm notes={record.staff_notes} disabled={record.status === 'cancelled'} onSave={onSave} />
    </>
  );
}

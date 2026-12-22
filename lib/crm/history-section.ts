import type { serviceDetails } from './detail-presentation';
import type { WorkspaceRow } from './contracts';

export const historySections = ['overview', 'education', 'service', 'payment'] as const;
export const applicationTabs = [...historySections, 'documents'] as const;
export type DrawerSection = (typeof applicationTabs)[number];

export function drawerTabs(kind: WorkspaceRow['kind']): readonly DrawerSection[] {
  if (kind === 'payment') return ['overview', 'payment'];
  if (kind === 'external') return ['overview', 'service', 'payment'];
  return applicationTabs;
}

export type HistorySection = (typeof historySections)[number];

type Assessment = { result: string; reasoning: string; school?: string | null };
export type PreEvaluationDetails = {
  status: string;
  payment_status: string;
  ai_status?: string;
  ai_error?: string;
  uploads_pending?: boolean;
  requires_review?: boolean;
  result?: Assessment | null;
  previous_result?: Assessment | null;
  results?: Assessment[];
  customer_notes?: string;
  customer_message?: string;
  base_cents?: number;
  zelle?: boolean;
};

export type HistoryContact = {
  results?: Assessment[];
  name?: string | null;
  first_name?: string;
  middle_name?: string | null;
  last_name?: string;
  email?: string;
  phone?: string;
  fax?: string | null;
  street_address?: string;
  street_address2?: string | null;
  city?: string;
  region?: string;
  zip_code?: string;
  country?: string;
  submitted_at?: string | null;
  notes?: string | null;
  purpose?: string | null;
};

export type HistoryPayment = {
  id: string;
  payment_id: string | null;
  created_at?: string;
  paid_at: string | null;
  status: string;
  amount_cents: number;
};

type StudyDate = { month?: number | string; year?: number | string } | null;
type HistoryEducation = {
  id: string;
  school_name: string | null;
  country_of_study: string | null;
  degree_obtained: string | null;
  study_start_date: StudyDate;
  study_end_date: StudyDate;
};

export type HistoryDetails = {
  overview: HistoryContact;
  education: { educations: HistoryEducation[] };
  service: { results?: Assessment[]; details?: ReturnType<typeof serviceDetails>; purpose?: string | null };
  payment: { payment_id?: string | null; paid_at?: string | null; payments?: HistoryPayment[] };
};

export function historySectionPath(row: WorkspaceRow, section: HistorySection) {
  const params = new URLSearchParams({
    source: 'legacy',
    kind: row.kind,
    id: row.id,
    office: row.office ?? '',
    updated_at: row.updated_at ?? '',
    section,
  });
  return '/api/staff-workspace/history?' + params;
}

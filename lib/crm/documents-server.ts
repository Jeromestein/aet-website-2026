import 'server-only';
import { canAccessOffice, requireStaff, requireStaffApplication } from '@/lib/staff/session';
import { initialStorage } from '@/lib/dropbox/paths';
import { liveEnabled } from './live-db';
import { requireCrmTestAccess } from './test-access';
import { liveDocumentIdentity } from './live-server';
import { readIntake, requireIntakePreview } from '@/lib/application/intake-server';
import { projectIntakeStatus } from '@/lib/customer-status/model';
import { AppError } from '@/lib/preeval/domain';
import { db } from '@/lib/preeval/db';
import { productionMode } from '@/lib/preeval/production';
import { contextFor } from '@/lib/dropbox/application';
import { statusDocumentContext } from '@/lib/customer-status/documents';
import { timestamp } from './live-domain';
import { accountForOffice, dropboxPreviewUrl, offices, type Office } from '@/lib/dropbox/shared';
import {
  clientForOffice,
  errorSummary,
  folderPath,
  listFiles,
  requireEnabled,
  seal,
  unseal,
  type ApplicationContext,
} from '@/lib/dropbox/server';

type Kind = 'formal' | 'preeval';
type HistorySource = { office: string; updated_at: string };
type Source = 'live' | 'preview' | HistorySource;
type Preview = { staff: string; folder: string; file: string; listedParent?: string };
const previewPurpose = (kind: Kind) => `crm-${kind}-preview`;
const parentFolder = (path: string) => path.slice(0, path.lastIndexOf('/')).toLowerCase();

async function historyIdentity(
  kind: Kind,
  id: string,
  source: HistorySource,
  staff: Awaited<ReturnType<typeof requireStaff>>,
) {
  if (!productionMode()) throw new AppError('not_found', 404);
  if (!canAccessOffice(staff, source.office || null)) throw new AppError('access_denied', 403);
  // The expected office is a version check. Only the stored office selects a Dropbox account.
  const [{ detail }] = await db()`select aet.crm_history_section(
    ${staff.id},${kind},${id},'documents',${source.office || null},${source.updated_at || null}::text::timestamptz) as detail`;
  if (!detail || detail.id !== id) throw new AppError('access_denied', 403);
  return detail;
}

/** Resolve folder identity only from a staff-authorized record, never request metadata. */
async function staffDocumentContext(kind: Kind, id: string, source: Source) {
  const staff = await requireStaff();
  let context: ApplicationContext;
  if (source === 'preview') {
    requireCrmTestAccess(staff.email);
    requireIntakePreview();
    if (kind !== 'formal') throw new AppError('not_found', 404);
    await requireStaffApplication('formal', id, staff);
    const record = projectIntakeStatus(await readIntake(id));
    context = statusDocumentContext(record);
  } else {
    if (source === 'live' && !liveEnabled()) throw new AppError('not_found', 404);
    const row =
      source === 'live' ? await liveDocumentIdentity(kind, id, staff) : await historyIdentity(kind, id, source, staff);
    if (kind === 'formal' && !offices.includes(row.office as Office))
      throw new AppError('office_required', 422);
    // Pre-evaluation authorization uses Unassigned. Miami is only its historic storage location.
    context = contextFor(
      { ...row, submitted_at: timestamp(row.submitted_at), created_at: timestamp(row.created_at) },
      kind === 'formal' ? 'legacy-formal' : 'pre-evaluation',
    );
    if (kind === 'preeval') context.legacyPreEvaluation = true;
  }
  requireEnabled();
  context.canUpload = false;
  return { context, staffId: staff.id };
}

export async function staffDocuments(kind: Kind, id: string, source: Source, cursor?: string | null) {
  const { context, staffId } = await staffDocumentContext(kind, id, source);
  const page = await listFiles(context, cursor);
  if (source === 'preview') return page;
  const folder = folderPath(context);
  const account = accountForOffice(context.office);
  return {
    nextCursor: page.nextCursor,
    files: page.files.map(({ id, name, size, uploadedAt, pathDisplay }) => ({
      id,
      name,
      size,
      uploadedAt,
      preview: seal<Preview>(account, previewPurpose(kind), {
        staff: staffId, folder, file: id,
        // A preview must stay in the spelling that actually supplied this file.
        listedParent: context.legacyFormal && context.fullName.endsWith(' ') ? parentFolder(pathDisplay) : undefined,
      }),
    })),
  };
}

/** Resolve only the clicked File ID. Renames within the same folder are safe. */
export async function historicalDocumentPreview(kind: Kind, id: string, source: Exclude<Source, 'preview'>, token: string) {
  const { context, staffId } = await staffDocumentContext(kind, id, source);
  const folder = folderPath(context);
  const { data, account } = unseal<Preview>(token, previewPurpose(kind));
  if (account !== accountForOffice(context.office) || data.folder !== folder || data.staff !== staffId) {
    throw new AppError('access_denied', 403);
  }
  const client = await clientForOffice(context.office);
  const { result } = await client.filesGetMetadata({ path: data.file }).catch((error) => {
    if (errorSummary(error).startsWith('path/not_found')) throw new AppError('document_unavailable', 404);
    throw error;
  });
  if (result['.tag'] !== 'file' || result.id !== data.file || !result.path_display) {
    throw new AppError('document_unavailable', 404);
  }
  const parent = parentFolder(result.path_display);
  if ((data.listedParent !== undefined && data.listedParent !== parent) ||
      !initialStorage(context).reads.some(({ path }) => path.toLowerCase() === parent)) {
    throw new AppError('document_unavailable', 404);
  }
  return dropboxPreviewUrl(result.path_display);
}

import 'server-only';
import type { files } from 'dropbox';
import { coreFileMetadata, downloadIndexedBytes } from '../application-core/documents';
import { formalFiles, reconcileFormalDocuments, readFormal } from '../application-core/formal-store';
import { db } from '../preeval/db';
import { applicationFolder } from './paths';
import { contextFor } from './application';
import { accountForOffice, DocumentError, type FilePage } from './shared';
import { clientForOffice, errorSummary, seal, unseal, type ApplicationContext } from './server';

const pageSize = 100;
type Position = { application: string; created: string; id: string };

/** The caller has authenticated the application. Never expose storage paths or reports. */
export async function listFormalDocuments(context: ApplicationContext, cursor?: string | null, sync = false): Promise<FilePage> {
  const account = accountForOffice(context.office);
  let position: Position | null = null;
  if (cursor) {
    const saved = unseal<Position>(cursor, 'formal-list');
    if (saved.account !== account || saved.data.application !== context.id || sync) throw new DocumentError('access', 403);
    position = saved.data;
  }
  if (sync) await synchronizeFormalDocuments(context.id, context.office);
  const sql = db();
  const rows = await sql`select id, storage_file_id, name, bytes, created_at, created_at::text as sort_time
    from (${formalFiles(sql)}) f where application_id=${context.id} and access_scope='customer_input'
    and state='ready' and storage_file_id is not null
    ${position ? sql`and (created_at,id)<(${position.created}::timestamptz,${position.id}::uuid)` : sql``}
    order by created_at desc, id desc limit ${pageSize + 1}`;
  const last = rows[pageSize - 1];
  return {
    files: rows.slice(0, pageSize).map(f => ({
      id: f.storage_file_id, name: f.name, size: f.bytes, uploadedAt: new Date(f.created_at).toISOString(), pathDisplay: '',
    })),
    nextCursor: rows.length > pageSize
      ? seal(account, 'formal-list', { application: context.id, created: last.sort_time, id: last.id })
      : null,
  };
}

export async function readFormalDocument(applicationId: string, fileId: string) {
  const sql = db();
  const [file] = await sql`select storage_location, storage_file_id, bytes from (${formalFiles(sql)}) f
    where application_id=${applicationId} and access_scope='customer_input'
    and state='ready' and storage_file_id=${fileId}`;
  if (!file) throw new DocumentError('access', 403);
  if (file.bytes > 50 * 1024 * 1024) throw new DocumentError('tooLarge', 413);
  return downloadIndexedBytes(file);
}

/** Only the authorized application folder can establish NEW associations.
 * A moved file remains readable by ID but never grants access to its siblings. */
export async function synchronizeFormalDocuments(id: string, expectedOffice?: string) {
  const current = await readFormal(id);
  if (expectedOffice && current.office !== expectedOffice) throw new DocumentError('access', 403);
  const context = contextFor({
    id, office: current.office, first_name: current.first_name, middle_name: current.middle_name,
    last_name: current.last_name, submitted_at: new Date(current.submitted_at || current.created_at).toISOString(),
  }, 'evaluation');
  const sql = db();
  const known = await sql`select storage_location,storage_file_id,storage_rev,storage_path from (${formalFiles(sql)}) f
    where application_id=${context.id} and access_scope='customer_input' and state='ready' and storage_file_id is not null`;
  const account = accountForOffice(context.office);
  let folder = applicationFolder(context);
  // A previous NYC upload can pin this application's exact Boston folder.
  // Never search both roots or trust an arbitrary parent of a moved file.
  if (context.office === 'New York' && known.length) {
    const previous = applicationFolder({ ...context, office: 'Boston' });
    if (known.every(row => row.storage_location === account && row.storage_path &&
        row.storage_path.slice(0, row.storage_path.lastIndexOf('/')).toLowerCase() === previous.toLowerCase())) {
      folder = previous;
    }
  }
  const dbx = await clientForOffice(context.office);
  const entries = new Map<string, files.FileMetadata>();
  let cursor: string | undefined;
  do {
    let page: files.ListFolderResult;
    try {
      page = (cursor ? await dbx.filesListFolderContinue({ cursor })
        : await dbx.filesListFolder({ path: folder, limit: 100 })).result;
    } catch (error) {
      if (!cursor && errorSummary(error).startsWith('path/not_found')) break;
      throw error;
    }
    for (const file of page.entries) {
      if (file['.tag'] === 'file' && file.path_display &&
          file.path_display.slice(0, file.path_display.lastIndexOf('/')).toLowerCase() === folder.toLowerCase()) {
        entries.set(file.id, file);
      }
    }
    cursor = page.has_more ? page.cursor : undefined;
  } while (cursor);

  // Resolve missing IDs before writing anything. Partial listings and provider
  // errors cannot prove deletion. Keep old associations and fail visibly.
  const changes: { location: string; file: files.FileMetadata }[] = [];
  let moved = false;
  for (const row of known) {
    const listed = row.storage_location === account && entries.get(row.storage_file_id);
    const file = listed || await coreFileMetadata(row);
    if (!listed) moved = true;
    else entries.delete(file.id);
    if (row.storage_rev !== file.rev || row.storage_path !== file.path_display) {
      changes.push({ location: row.storage_location, file });
    }
  }
  if (!moved) {
    for (const file of entries.values()) changes.push({ location: account, file });
  }
  if (changes.length) await reconcileFormalDocuments(context.id, current.version, changes);
  return changes.length > 0;
}

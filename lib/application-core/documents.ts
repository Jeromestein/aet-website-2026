import { coreTable } from './connection';
import 'server-only';
import type { TransactionSql } from 'postgres';
import { db, type Row } from '../preeval/db';
import { AppError } from '../preeval/domain';
import { clientForOffice, requireEnabled } from '../dropbox/server';
import { officeFolder } from '../dropbox/paths';
import { accountForOffice, safeSegment, offices, type Office } from '../dropbox/shared';
import { downloadBytes } from '../dropbox/download';
import { coreProfile } from './runtime';

// Connection identity is saved at upload, independent of a later office or path.
export function officeForConnection(connection: string): Office {
  if (connection==='AET_App') return 'Miami';
  if (connection==='AET_App_East') return 'Boston';
  throw new AppError('document_connection_unavailable',409);
}
export async function coreFileMetadata(file: Row) {
  requireEnabled();
  const client=await clientForOffice(officeForConnection(file.storage_location));
  const metadata=(await client.filesGetMetadata({path:file.storage_file_id})).result;
  if (metadata['.tag']!=='file' || metadata.id!==file.storage_file_id || !metadata.path_display)
    throw new AppError('document_unavailable',409);
  return metadata;
}
/** First upload uses the conventional ID/name directory. Once files exist,
 * resolve their current directories by File ID. Ambiguity stops the upload for
 * staff confirmation; never recreate a stale cached directory automatically. */
export async function coreUploadPath(id: string, fileId: string, name: string, tx?: TransactionSql) {
  const sql=tx || db();
  const profile=await coreProfile(sql,id);
  const documents=await sql`select * from ${coreTable(sql,'aet_documents')} where application_id=${id} and access_scope='customer_input' and storage_file_id is not null`;
  const locations=new Set<string>();
  for (const file of documents) {
    const metadata=await coreFileMetadata(file);
    locations.add(JSON.stringify([file.storage_location,metadata.path_display!.slice(0,metadata.path_display!.lastIndexOf('/'))]));
  }
  let directory: string;
  if (locations.size>1) throw new AppError('directory_confirmation_required',409);
  if (locations.size===1) {
    const [connection,path]=JSON.parse([...locations][0]);
    // The dedicated upload transport currently routes by its conventional root.
    // Moving outside it requires the shared staff-confirmed upload workflow.
    if (!offices.some(office=>accountForOffice(office)===connection && path.startsWith(officeFolder(office)+'/')) || !path.endsWith(` - ${id}`)) throw new AppError('directory_confirmation_required',409);
    directory=path;
  } else {
    const office=(profile.office || 'Miami') as Office;
    if (!offices.includes(office)) throw new AppError('directory_confirmation_required',409);
    directory=`${officeFolder(office,'pre-evaluation')}/${safeSegment([profile.first_name,profile.middle_name,profile.last_name].filter(Boolean).join(' ')+' - '+id)}`;
  }
  return `${directory}/${safeSegment(fileId)}-${safeSegment(name)}`;
}
/** Authorization of applicationId occurs in the caller. A File ID is never a token. */
export async function coreSupportingFile(applicationId: string, recordId: string) {
  const [file]=await db()`select * from ${coreTable(db(),'aet_documents')} where id=${recordId} and application_id=${applicationId} and access_scope='customer_input' and storage_file_id is not null`;
  if (!file) throw new AppError('not_found',404);
  return file;
}
export async function downloadCoreFile(applicationId: string, recordId: string) {
  return downloadIndexedBytes(await coreSupportingFile(applicationId, recordId));
}

/** Call only after application and file authorization. Check the metadata of
 * the actual downloaded bytes, including the published revision for reports. */
export async function downloadIndexedBytes(file: Row, publishedReport = false) {
  requireEnabled();
  if (!file.storage_file_id) throw new AppError('document_unavailable', 409);
  if (publishedReport && !file.storage_rev) throw new AppError('report_not_ready', 409);
  const client = await clientForOffice(officeForConnection(file.storage_location));
  const { result } = await client.filesDownload({ path: file.storage_file_id });
  if (result.id !== file.storage_file_id) throw new AppError('document_unavailable', 409);
  if (publishedReport && result.rev !== file.storage_rev) throw new AppError('report_not_ready', 409);
  return downloadBytes(result);
}

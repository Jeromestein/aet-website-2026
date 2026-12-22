import 'server-only';
import { z } from 'zod';
import { contextFor } from '@/lib/dropbox/application';
import { DocumentError } from '@/lib/dropbox/shared';
import { requireEnabled, seal, unseal, type ApplicationContext } from '@/lib/dropbox/server';
import { readLegacyRows } from './legacy-read';

const purpose = 'customer-legacy-pre-files';

export function legacyFileAccess(row: {
  id: string;
  created_at: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  email?: string | null;
}) {
  try {
    requireEnabled();
    const context = contextFor(
      {
        id: row.id,
        created_at: row.created_at,
        email: row.email ?? null,
        first_name: row.first_name ?? null,
        middle_name: row.middle_name ?? null,
        last_name: row.last_name ?? null,
      },
      'pre-evaluation',
    );
    return seal('AET_App', purpose, { ...context, legacyPreEvaluation: true, canUpload: false });
  } catch {
    // Missing Dropbox configuration must not hide a paid assessment.
    return null;
  }
}

export async function legacyFileContext(token: string, applicationId: string) {
  const { data, account } = unseal<ApplicationContext>(token, purpose);
  if (
    account !== 'AET_App' ||
    data.office !== 'Miami' ||
    data.kind !== 'pre-evaluation' ||
    !data.legacyPreEvaluation ||
    data.canUpload !== false ||
    data.id !== applicationId
  )
    throw new DocumentError('access', 403);

  // The legacy uploader used a name/email folder. Where ownership is ambiguous
  // or cannot be checked, expose only the folder unique to this application ID.
  const email = data.legacyFolderKey;
  delete data.legacyFolderKey;
  if (email && z.email().safeParse(email).success && !/[*,()\\]/.test(email)) {
    try {
      const matches = await readLegacyRows('aet_core_applications', {
        select: 'id',
        email: 'ilike.' + email,
        limit: '2',
      });
      if (Array.isArray(matches) && matches.length === 1 && matches[0]?.id === data.id)
        data.legacyFolderKey = email;
    } catch {
      /* The ID folder is still safe to read. */
    }
  }
  return data;
}
